// @vitest-environment node
// Migraciones 007 y 008: avisos, lista de espera, pagos, asistencia y repetir partido.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ANA, DUENO, LEO, SOL, crearBase } from "./base";

let base;
beforeAll(async () => {
  base = await crearBase();
}, 60000);
afterAll(() => base.cerrar());
beforeEach(async () => {
  await base.sql("delete from avisos");
  await base.sql("delete from bookings");
  await base.sql("update matches set cancelled_at = now() where cancelled_at is null"); // los de otras pruebas no estorban
  await base.sql("delete from avisos");
  await base.sql("update profiles set avisar_faltan = false, city = 'Temuco'");
});

const CHILE = "now() at time zone 'America/Santiago'";
const partido = async ({ cupos = 2, en = "3 days" } = {}) =>
  (
    await base.sql(
      `insert into matches (creator_id, sport, city, location_text, match_date, start_time, end_time, max_players)
       select $1, 'Fútbol', 'Temuco', 'Estadio', t::date, t::time, (t + interval '1 hour')::time, $2
         from (select ${CHILE} + $3::interval as t) x returning id`,
      [ANA, cupos, en]
    )
  )[0].id;
const unirse = (quien, id) =>
  base.como(quien, "insert into match_participants (match_id, user_id, status) values ($1, $2, 'joined')", [id, quien]);
const salir = (quien, id) =>
  base.como(quien, "delete from match_participants where match_id = $1 and user_id = $2 returning id", [id, quien]);
const esperar = (quien, id) => base.como(quien, "select entrar_lista_espera($1)", [id]);
const inscritos = async (id) =>
  (await base.sql("select user_id from match_participants where match_id = $1 order by user_id", [id])).map((f) => f.user_id);
const tipos = async (quien) =>
  (await base.como(quien, "select tipo from avisos order by created_at, tipo")).map((a) => a.tipo);
const empezar = (id) =>
  base.sql(`update matches set match_date = (${CHILE} - interval '1 day')::date where id = $1`, [id]);
const programados = () => base.sql("select generar_avisos_programados()");

describe("lista de espera", () => {
  it("solo se entra si está lleno, y al liberarse un cupo entra la primera persona", async () => {
    const id = await partido();
    await unirse(ANA, id);
    await expect(esperar(SOL, id)).rejects.toThrow("Se acaba de liberar un cupo");
    await unirse(LEO, id);
    await expect(esperar(LEO, id)).rejects.toThrow("Ya estás en este partido.");
    await esperar(SOL, id);
    await esperar(DUENO, id);
    await salir(LEO, id);
    expect(await inscritos(id)).toEqual([ANA, SOL]);
    expect(await tipos(SOL)).toEqual(["cupo"]);
    expect(await base.sql("select user_id from lista_espera where match_id = $1", [id])).toEqual([{ user_id: DUENO }]);
  });

  it("al aumentar los cupos entran los que alcancen, y al cancelar se avisa a quienes esperaban", async () => {
    const id = await partido();
    for (const p of [ANA, LEO]) await unirse(p, id);
    await esperar(SOL, id);
    await esperar(DUENO, id);
    await base.sql("update matches set max_players = 3 where id = $1", [id]);
    expect(await inscritos(id)).toEqual([ANA, LEO, SOL]);
    await base.como(ANA, "select cancelar_partido($1)", [id]);
    expect(await tipos(DUENO)).toEqual(["cancelado"]);
    expect(await tipos(SOL)).toEqual(["cancelado"]);
  });

  it("nadie puede inscribir a otra persona ni sacarla de la lista", async () => {
    const id = await partido();
    await expect(
      base.como(LEO, "insert into match_participants (match_id, user_id) values ($1, $2)", [id, SOL])
    ).rejects.toThrow("Solo puedes inscribirte a ti.");
    for (const p of [ANA, LEO]) await unirse(p, id);
    await esperar(SOL, id);
    await base.como(LEO, "delete from lista_espera");
    expect(await base.sql("select user_id from lista_espera where match_id = $1", [id])).toHaveLength(1);
    await expect(
      base.como(LEO, "insert into lista_espera (match_id, user_id) values ($1, $2)", [id, LEO])
    ).rejects.toThrow(/permission denied/);
  });
});

describe("falta un jugador", () => {
  const deAna = () => base.como(ANA, "select tipo, texto from avisos order by created_at");

  it("quien organiza se entera siempre que alguien sale, aunque falte mucho o no esté lleno", async () => {
    const id = await partido({ cupos: 10, en: "5 days" });
    for (const p of [ANA, LEO, SOL]) await unirse(p, id);
    await salir(LEO, id);
    const [aviso, ...otros] = await deAna();
    expect(otros).toEqual([]);
    expect(aviso.tipo).toBe("salio");
    expect(aviso.texto).toMatch(/ salió de tu partido de Fútbol del .* Faltan 8 jugadores\.$/);
    // Entrar y salir seguido no repite el aviso, y salir del partido propio no avisa.
    await unirse(LEO, id);
    await salir(LEO, id);
    await salir(ANA, id);
    expect(await deAna()).toHaveLength(1);
  });

  it("el aviso dice quién entró desde la lista de espera", async () => {
    const id = await partido();
    for (const p of [ANA, LEO]) await unirse(p, id);
    await esperar(SOL, id);
    await salir(LEO, id);
    expect((await deAna())[0].texto).toMatch(/Entró .+ desde la lista de espera\.$/);
  });

  it("invita una sola vez, y solo a quienes lo pidieron en esa ciudad", async () => {
    const id = await partido({ en: "5 hours" });
    await unirse(ANA, id);
    await base.sql("update profiles set avisar_faltan = true where id = any($1)", [[ANA, LEO, SOL]]);
    await base.sql("update profiles set city = 'Valdivia' where id = $1", [SOL]);
    await programados();
    await programados();
    const [{ hora }] = await base.sql(`select extract(hour from ${CHILE})::int as hora`);
    // De noche (y cerca del límite de las 22) no se molesta a nadie.
    if (hora >= 9 && hora < 22) expect(await tipos(LEO)).toEqual(["falta"]);
    expect(await tipos(SOL)).toEqual([]);
    expect(await tipos(DUENO)).toEqual([]);
  });
});

describe("recordatorios", () => {
  it("uno por persona, solo si falta poco, y otra vez si cambia la hora", async () => {
    const pronto = await partido({ en: "2 hours" });
    const despues = await partido({ en: "30 hours" });
    for (const id of [pronto, despues]) await unirse(LEO, id);
    await programados();
    await programados();
    expect(await base.como(LEO, "select match_id, tipo from avisos")).toEqual([{ match_id: pronto, tipo: "recordatorio" }]);
    await base.sql(
      `update matches set match_date = t::date, start_time = t::time from (select ${CHILE} + interval '150 minutes' as t) x where id = $1`,
      [pronto]
    );
    expect(await tipos(LEO)).toEqual([]);
    await programados();
    expect(await tipos(LEO)).toEqual(["recordatorio"]);
  });
});

describe("reservas", () => {
  const reservar = async (en = "2 days") => {
    const [{ id: recinto }] = await base.sql("insert into venues (owner_id, name) values ($1, 'Complejo') returning id", [DUENO]);
    const [{ id: cancha }] = await base.sql("insert into courts (venue_id, name) values ($1, 'Cancha 1') returning id", [recinto]);
    return (
      await base.sql(
        `insert into bookings (court_id, user_id, booking_date, start_time, end_time, status)
         select $1, $2, t::date, '20:00', '21:00', 'pending' from (select ${CHILE} + $3::interval as t) x returning id`,
        [cancha, LEO, en]
      )
    )[0].id;
  };
  const responder = (id, estado) => base.como(DUENO, "update bookings set status = $2 where id = $1", [id, estado]);

  it("avisa si la aprueban o la rechazan, y no si la cancela la propia persona", async () => {
    const [a, b, c] = [await reservar(), await reservar("3 days"), await reservar("4 days")];
    await responder(a, "confirmed");
    await responder(b, "rejected");
    await base.como(LEO, "select cancelar_reserva($1)", [c]);
    const avisos = await base.como(LEO, "select tipo, texto, booking_id from avisos order by tipo desc");
    expect(avisos.map((x) => [x.tipo, x.booking_id])).toEqual([["reserva_si", a], ["reserva_no", b]]);
    expect(avisos[0].texto).toMatch(/^Aprobaron tu reserva en Cancha 1, Complejo para el \d\d\/\d\d a las 20:00\.$/);
  });
});

describe("avisos al recinto", () => {
  it("se entera de la solicitud y de una cancelación, y la solicitud respondida queda leída", async () => {
    const [{ id: recinto }] = await base.sql("insert into venues (owner_id, name) values ($1, 'Complejo') returning id", [DUENO]);
    const [{ id: cancha }] = await base.sql("insert into courts (venue_id, name) values ($1, 'Cancha 9') returning id", [recinto]);
    const [{ id }] = await base.como(
      LEO,
      `insert into bookings (court_id, user_id, booking_date, start_time, end_time, status)
       values ($1, $2, (${CHILE} + interval '2 days')::date, '20:00', '21:00', 'pending') returning id`,
      [cancha, LEO]
    );
    const deDueno = () => base.como(DUENO, "select tipo, read_at is not null as leido, texto from avisos order by created_at");
    expect(await deDueno()).toMatchObject([{ tipo: "solicitud", leido: false }]);
    expect((await deDueno())[0].texto).toMatch(/quiere reservar Cancha 9 el/);
    await base.como(DUENO, "update bookings set status = 'confirmed' where id = $1", [id]);
    expect(await deDueno()).toMatchObject([{ tipo: "solicitud", leido: true }]);
    await base.como(LEO, "select cancelar_reserva($1)", [id]);
    expect((await deDueno()).map((a) => a.tipo)).toEqual(["solicitud", "reserva_cancelada"]);
  });
});

describe("pagos y asistencia", () => {
  const inscrito = async (id, quien) =>
    (await base.sql("select id from match_participants where match_id = $1 and user_id = $2", [id, quien]))[0].id;

  it("solo quien organiza marca, y cada pago lo ven esa persona y quien organiza", async () => {
    const id = await partido({ cupos: 3 });
    for (const p of [ANA, LEO, SOL]) await unirse(p, id);
    const deLeo = await inscrito(id, LEO);
    await expect(base.como(LEO, "select marcar_pago($1, true)", [deLeo])).rejects.toThrow("Solo quien organiza");
    await base.como(ANA, "select marcar_pago($1, true)", [deLeo]);
    const ver = (quien) => base.como(quien, "select pagado_at from control_inscritos where match_id = $1", [id]);
    expect((await ver(ANA))[0].pagado_at).not.toBeNull();
    expect(await ver(LEO)).toHaveLength(1);
    expect(await ver(SOL)).toHaveLength(0);
    await base.como(ANA, "select marcar_pago($1, false)", [deLeo]);
    expect((await ver(LEO))[0].pagado_at).toBeNull();
  });

  it("la asistencia se marca al empezar, no se puede borrar saliendo y otros la ven desde 3 partidos", async () => {
    for (let i = 1; i <= 3; i++) {
      const id = await partido({ cupos: 3 });
      await unirse(LEO, id);
      const deLeo = await inscrito(id, LEO);
      const marcar = (vino) => base.como(ANA, "select marcar_asistencia($1, $2)", [deLeo, vino]);
      await expect(marcar(true)).rejects.toThrow("cuando el partido empiece");
      await empezar(id);
      await marcar(i > 1);
      expect(await salir(LEO, id)).toHaveLength(0);
      const visto = await base.como(SOL, "select * from asistencia_de($1)", [[LEO]]);
      expect(visto).toEqual(i < 3 ? [] : [{ user_id: LEO, partidos: 3, asistidos: 2 }]);
      expect((await base.como(LEO, "select * from asistencia_de($1)", [[LEO]]))[0].partidos).toBe(i);
    }
  });
});

describe("repetir un partido", () => {
  it("invita a quienes jugaron, solo si lo pide quien organizó", async () => {
    const viejo = await partido({ cupos: 3 });
    for (const p of [ANA, LEO, SOL]) await unirse(p, viejo);
    await empezar(viejo);
    const nuevo = await partido();
    await expect(base.como(LEO, "select avisar_repeticion($1, $2)", [nuevo, viejo])).rejects.toThrow("Solo quien organizó");
    expect(await base.como(ANA, "select avisar_repeticion($1, $2) as n", [nuevo, viejo])).toEqual([{ n: 2 }]);
    expect(await base.como(ANA, "select avisar_repeticion($1, $2) as n", [nuevo, viejo])).toEqual([{ n: 0 }]);
    expect(await tipos(LEO)).toEqual(["repetir"]);
    expect(await tipos(ANA)).toEqual([]);
  });
});

describe("envío al teléfono", () => {
  const CLAVES = ["p".repeat(87), "a".repeat(22)];
  const registrar = (quien, endpoint) => base.como(quien, "select registrar_dispositivo($1, $2, $3)", [endpoint, ...CLAVES]);

  it("entrega cada aviso una vez, a los teléfonos de esa persona, y solo al servicio", async () => {
    await registrar(LEO, "https://fcm.googleapis.com/fcm/send/1");
    await registrar(SOL, "https://web.push.apple.com/2");
    const id = await partido({ cupos: 3 });
    await unirse(LEO, id);
    const antes = (await base.sql("select count(*)::int as n from net.llamadas"))[0].n;
    await base.como(ANA, "select cancelar_partido($1)", [id]);
    expect((await base.sql("select count(*)::int as n from net.llamadas"))[0].n).toBe(antes + 1);
    await expect(base.como(LEO, "select * from tomar_avisos_por_enviar()")).rejects.toThrow(/permission denied/);
    const tomados = await base.sql("select endpoint, ruta from tomar_avisos_por_enviar()");
    expect(tomados).toEqual([{ endpoint: "https://fcm.googleapis.com/fcm/send/1", ruta: `/partido/${id}` }]);
    expect(await base.sql("select * from tomar_avisos_por_enviar()")).toEqual([]);
  });

  it("un teléfono que cambia de cuenta deja de recibir los avisos de la anterior", async () => {
    const mismo = "https://fcm.googleapis.com/fcm/send/3";
    await registrar(LEO, mismo);
    await registrar(SOL, mismo);
    await base.como(LEO, "select quitar_dispositivo($1)", [mismo]);
    expect(await base.sql("select user_id from dispositivos where endpoint = $1", [mismo])).toEqual([{ user_id: SOL }]);
  });

  it("rechaza direcciones que no son de un servicio de notificaciones y protege la clave", async () => {
    for (const mala of ["https://malo.cl/x", "http://fcm.googleapis.com/x", "https://malo.cl/fcm.googleapis.com/", "https://fcm.googleapis.com.malo.cl/"]) {
      await expect(registrar(LEO, mala)).rejects.toThrow(/dispositivos_endpoint_check/);
    }
    await expect(base.como(LEO, "select * from clave_notificaciones")).rejects.toThrow(/permission denied/);
    await expect(base.como(LEO, "select * from dispositivos")).rejects.toThrow(/permission denied/);
  });
});
