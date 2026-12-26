// @vitest-environment node
// Migraciones 009 y 010: eliminar la cuenta y teléfonos privados.
import { afterAll, beforeAll, expect, it } from "vitest";
import { ANA, DUENO, LEO, SOL, crearBase } from "./base";

let base;
beforeAll(async () => {
  base = await crearBase();
  await base.sql("update profiles set full_name = 'Leo Paz', phone = '911', city = 'Temuco' where id = $1", [LEO]);
  await base.sql("update profiles set full_name = 'Sol Rey', phone = '922' where id = $1", [SOL]);
  await base.sql("update profiles set full_name = 'Dueño', phone = '933' where id = $1", [DUENO]);
}, 60000);
afterAll(() => base.cerrar());

const CHILE = "now() at time zone 'America/Santiago'";
const partido = async (creador, jugadores, cupos = 5) => {
  const [{ id }] = await base.sql(
    `insert into matches (creator_id, sport, match_date, start_time, end_time, max_players, description)
     select $1, 'Fútbol', t::date, '20:00', '21:00', $2, 'Llamar al 911' from (select ${CHILE} + interval '3 days' as t) x returning id`,
    [creador, cupos]
  );
  for (const p of jugadores) await base.sql("insert into match_participants (match_id, user_id) values ($1, $2)", [id, p]);
  return id;
};
const reserva = async (quien, cancha, hora) =>
  (
    await base.sql(
      `insert into bookings (court_id, user_id, booking_date, start_time, end_time, status)
       values ($1, $2, (${CHILE} + interval '2 days')::date, $3::time, $3::time + interval '1 hour', 'confirmed') returning id`,
      [cancha, quien, hora]
    )
  )[0].id;
const cancha = async () => {
  const [{ id }] = await base.sql(
    "insert into venues (owner_id, name, phone, address) values ($1, 'Complejo', '933', 'Calle 1') returning id", [DUENO]);
  return (await base.sql("insert into courts (venue_id, name) values ($1, 'Cancha 1') returning id", [id]))[0].id;
};
const textos = async (quien) => (await base.sql("select texto from avisos where user_id = $1", [quien])).map((a) => a.texto);

it("el teléfono lo ven solo la persona y el recinto donde reservó", async () => {
  const c = await cancha();
  await reserva(LEO, c, "10:00");
  const ver = async (quien) => (await base.como(quien, "select phone from telefonos_visibles() order by phone")).map((t) => t.phone);
  expect(await ver(LEO)).toEqual(["911"]);
  expect(await ver(SOL)).toEqual(["922"]);
  expect(await ver(DUENO)).toEqual(["911", "933"]);
  await expect(base.como(SOL, "select phone from profiles")).rejects.toThrow(/permission denied/);
  expect(await base.como(SOL, "select full_name, city, niveles from profiles where id = $1", [LEO])).toHaveLength(1);
  // Guardar el propio perfil sigue funcionando.
  expect(await base.como(LEO, "update profiles set phone = '911' where id = $1 returning id, full_name", [LEO])).toHaveLength(1);
});

it("al eliminar la cuenta se borran sus datos y se avisa a los demás", async () => {
  const c = await cancha();
  const suyo = await partido(LEO, [LEO, SOL]);
  const deAna = await partido(ANA, [LEO, ANA], 2);
  const jugado = await partido(ANA, [LEO, ANA]);
  await base.como(SOL, "select entrar_lista_espera($1)", [deAna]);
  await base.sql("update matches set match_date = match_date - 10 where id = $1", [jugado]);
  const suReserva = await reserva(LEO, c, "12:00");
  await base.sql("insert into avisos (user_id, match_id, tipo, texto) values ($1, $2, 'salio', 'Leo Paz salió de tu partido.')", [ANA, jugado]);
  for (const t of ["identities", "sessions"]) await base.sql(`insert into auth.${t} (user_id) values ($1)`, [LEO]);

  await base.como(LEO, "select eliminar_mi_cuenta()");

  const [perfil] = await base.sql("select full_name, phone, city from profiles where id = $1", [LEO]);
  expect(perfil).toEqual({ full_name: "Jugador eliminado", phone: "", city: "" });
  const [cuenta] = await base.sql("select email, deleted_at is not null as borrada from auth.users where id = $1", [LEO]);
  expect(cuenta).toEqual({ email: null, borrada: true });
  for (const t of ["identities", "sessions"]) expect(await base.sql(`select 1 from auth.${t} where user_id = $1`, [LEO])).toEqual([]);
  expect(await textos(LEO)).toEqual([]);

  const [cancelado] = await base.sql("select cancelled_at is not null as si, description from matches where id = $1", [suyo]);
  expect(cancelado).toEqual({ si: true, description: "" });
  expect((await textos(SOL)).join()).toMatch(/Se canceló el partido.*¡Entraste!/);
  const inscritos = async (id) => (await base.sql("select user_id from match_participants where match_id = $1 order by 1", [id])).map((f) => f.user_id);
  expect(await inscritos(deAna)).toEqual([ANA, SOL]);
  expect(await inscritos(jugado)).toEqual([ANA, LEO]); // el historial de los demás queda
  expect((await base.sql("select status from bookings where id = $1", [suReserva]))[0].status).toBe("rejected");
  expect((await textos(DUENO)).join()).toContain("Jugador eliminado canceló su reserva");
  expect((await base.sql("select texto from avisos")).map((a) => a.texto).join()).not.toContain("Leo Paz");
});

it("el correo queda libre para crear otra cuenta", async () => {
  await base.sql("insert into auth.users (id, email) values (gen_random_uuid(), $1)", [`${LEO}@prueba.cl`]);
});

it("al irse un recinto se cierran sus canchas y se avisa a quien había reservado", async () => {
  const c = await cancha();
  await reserva(SOL, c, "15:00");
  await base.como(DUENO, "select eliminar_mi_cuenta()");
  expect((await textos(SOL)).join()).toContain("No aprobaron tu reserva en Cancha 1");
  expect(await base.sql("select distinct name, phone, address, status from venues where owner_id = $1", [DUENO]))
    .toEqual([{ name: "Recinto cerrado", phone: "", address: "", status: "inactive" }]);
  expect(await base.sql("select 1 from courts where is_active")).toEqual([]);
});

it("sin sesión no se puede eliminar nada", async () => {
  await expect(base.como("", "select eliminar_mi_cuenta()")).rejects.toThrow("Inicia sesión");
});
