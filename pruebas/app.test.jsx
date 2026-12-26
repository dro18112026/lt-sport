import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLAVE, pedidos, respuestas } from "./supabaseFalso";
import { olvidarCargas } from "../src/lib/carga";
import { ir } from "../src/lib/ruta";
import { hoy, sumarDias } from "../src/lib/horas";
import App from "../src/App";

vi.mock("../src/lib/supabaseClient", () => import("./supabaseFalso"));
window.scrollTo = () => {};

const manana = sumarDias(hoy(), 1);
const partido = (cambios = {}) => ({
  id: "p1", creator_id: "ana", sport: "Fútbol", city: "Temuco", location_text: "Estadio El Alto",
  match_date: manana, start_time: "20:00:00", end_time: "21:00:00", max_players: 10, court_price: 20000,
  status: "active", cancelled_at: null, invite_code: "abc", match_participants: [], ...cambios,
});
const inscrito = (id, nombre) => ({ id: `i-${id}`, user_id: id, team: "Sin equipo", profiles: { full_name: nombre } });

const abrir = (ruta) => {
  ir(ruta, { reemplazar: true });
  return render(<App />);
};
const boton = (name) => screen.findByRole("button", { name });
const tocar = async (name) => fireEvent.click(await boton(name));
const hechos = (clave) => pedidos.filter((p) => p.clave === clave);

beforeEach(() => {
  olvidarCargas();
  pedidos.length = 0;
  for (const c of Object.keys(respuestas)) delete respuestas[c];
  respuestas.profiles = { data: [{ id: "yo", full_name: "Yo Prueba", city: "Temuco", role: "player" }] };
  respuestas.matches = { data: [partido()] };
});
afterEach(cleanup);

describe("unirse a un partido", () => {
  it("inscribe a la persona y la muestra en la lista", async () => {
    let dentro = [];
    respuestas.match_participants = () => ({ data: dentro });
    respuestas["match_participants.insert"] = () => {
      dentro = [inscrito("yo", "Yo Prueba")];
      return {};
    };
    abrir("/partido/p1");
    await tocar("Unirme al partido");
    await screen.findByText("Te uniste al partido.");
    await boton("Salir del partido");
    expect(hechos("match_participants.insert")[0].datos[0]).toMatchObject({ match_id: "p1", user_id: "yo" });
  });

  it("si se llenó recién, muestra lo que responde la base y actualiza los cupos", async () => {
    respuestas.matches = { data: [partido({ max_players: 2 })] };
    let dentro = [inscrito("ana", "Ana Soto")];
    respuestas.match_participants = () => ({ data: dentro });
    respuestas["match_participants.insert"] = () => {
      dentro = [...dentro, inscrito("leo", "Leo Paz")];
      return { error: { code: "P0001", message: "Este partido ya está completo." } };
    };
    abrir("/partido/p1");
    await tocar("Unirme al partido");
    expect((await screen.findByRole("alert")).textContent).toContain("Este partido ya está completo.");
    await boton("Entrar a la lista de espera");
  });

  it("con el partido lleno se puede esperar un cupo, y arrepentirse", async () => {
    let espera = [{ user_id: "sol" }];
    respuestas.matches = { data: [partido({ max_players: 2 })] };
    respuestas.match_participants = { data: [inscrito("ana", "Ana Soto"), inscrito("leo", "Leo Paz")] };
    respuestas.lista_espera = () => ({ data: espera });
    respuestas["lista_espera.delete"] = () => {
      espera = [{ user_id: "sol" }];
      return {};
    };
    abrir("/partido/p1");
    const entrar = await boton("Entrar a la lista de espera");
    espera = [{ user_id: "sol" }, { user_id: "yo" }];
    fireEvent.click(entrar);
    await screen.findByText("Eres 2.º en la lista de espera");
    expect(hechos("rpc.entrar_lista_espera")[0].datos).toEqual({ p_partido: "p1" });
    await tocar("Salir de la lista de espera");
    await tocar("Sí, salir");
    await boton("Entrar a la lista de espera");
  });

  it("muestra el nivel y la asistencia de cada jugador", async () => {
    const leo = inscrito("leo", "Leo Paz");
    leo.profiles.niveles = { futbol: "intermedio", tenis: "avanzado" };
    respuestas.match_participants = { data: [leo] };
    respuestas["rpc.asistencia_de"] = { data: [{ user_id: "leo", partidos: 5, asistidos: 4 }] };
    abrir("/partido/p1");
    await screen.findByText("Intermedio · vino a 4 de 5");
  });

  it("no ofrece unirse a un partido cancelado", async () => {
    respuestas.matches = { data: [partido({ cancelled_at: "2026-12-24T10:00:00Z" })] };
    abrir("/partido/p1");
    expect((await boton("Partido cancelado")).disabled).toBe(true);
    screen.getByText("Quien organiza canceló este partido.");
    expect(screen.queryByText("Link de invitación")).toBeNull();
  });
});

describe("editar y cancelar un partido", () => {
  beforeEach(() => {
    respuestas.matches = { data: [partido({ creator_id: "yo" })] };
    respuestas.match_participants = { data: [inscrito("leo", "Leo Paz")] };
  });

  it("cancela solo después de confirmar y dice a cuántos avisó", async () => {
    respuestas["rpc.cancelar_partido"] = { data: 1 };
    abrir("/partido/p1");
    await tocar("Cancelar partido");
    expect(hechos("rpc.cancelar_partido")).toHaveLength(0);
    await tocar("Sí, cancelar");
    await screen.findByText("Partido cancelado. Avisamos a 1 jugador.");
    expect(hechos("rpc.cancelar_partido")[0].datos).toEqual({ p_partido: "p1" });
  });

  it("edita conservando lo que no se tocó y vuelve al detalle", async () => {
    respuestas["rpc.editar_partido"] = { data: 1 };
    abrir("/partido/p1");
    await tocar("Editar partido");
    fireEvent.change(await screen.findByLabelText("Precio de la cancha"), { target: { value: "30000" } });
    await tocar("Guardar cambios");
    await screen.findByText("Cambios guardados. Avisamos a 1 jugador.");
    await waitFor(() => expect(window.location.pathname).toBe("/partido/p1"));
    expect(hechos("rpc.editar_partido")[0].datos).toMatchObject({
      p_fecha: manana, p_inicio: "20:00", p_fin: "21:00", p_lugar: "Estadio El Alto", p_cupos: 10, p_precio: 30000,
    });
  });

  it("otra persona no puede abrir la pantalla de editar", async () => {
    respuestas.matches = { data: [partido()] };
    abrir("/partido/p1/editar");
    await screen.findByText("No puedes modificar este partido.");
  });

  it("la campana cuenta lo nuevo, y al abrirla queda leído pero guardado", async () => {
    let avisos = [
      { id: "a1", match_id: "p1", tipo: "cancelado", texto: "Se canceló el partido de Fútbol.", created_at: new Date().toISOString(), read_at: null },
      { id: "a0", match_id: "p1", tipo: "cambio", texto: "Cambió la hora.", created_at: "2026-01-01", read_at: "2026-01-02" },
    ];
    respuestas.avisos = () => ({ data: avisos });
    respuestas["avisos.update"] = () => {
      avisos = avisos.map((a) => ({ ...a, read_at: "2026-12-24" }));
      return {};
    };
    abrir("/");
    await tocar("Avisos, 1 sin leer");
    await screen.findByText("Cambió la hora.");
    await waitFor(() => expect(hechos("avisos.update")).toHaveLength(1));
    expect(hechos("avisos.update")[0].filtros.id).toEqual(["a1"]);
    await screen.findByText(/^Nuevo/); // sigue destacado mientras se mira
    fireEvent.click(screen.getByText("Se canceló el partido de Fútbol."));
    await waitFor(() => expect(window.location.pathname).toBe("/partido/p1"));
    ir("/");
    await boton("Avisos");
  });
});

describe("después del partido", () => {
  const ayer = sumarDias(hoy(), -1);
  beforeEach(() => {
    respuestas.matches = { data: [partido({ creator_id: "yo", match_date: ayer })] };
    respuestas.match_participants = { data: [inscrito("leo", "Leo Paz")] };
  });

  it("quien organiza marca pagos y asistencia", async () => {
    let control = [];
    respuestas.control_inscritos = () => ({ data: control });
    abrir("/partido/p1");
    await tocar("Pagos y asistencia");
    await screen.findByText("Pagaron 0 de 1");
    control = [{ inscrito_id: "i-leo", pagado_at: "2026-12-24", asistio: null }];
    await tocar("Pagó");
    await screen.findByText("Pagaron 1 de 1");
    await tocar("Faltó");
    await waitFor(() => expect(hechos("rpc.marcar_asistencia")[0]?.datos).toEqual({ p_inscrito: "i-leo", p_asistio: false }));
    expect(hechos("rpc.marcar_pago")[0].datos).toEqual({ p_inscrito: "i-leo", p_pago: true });
  });

  it("repetir copia los datos a la semana siguiente e invita a los mismos", async () => {
    respuestas["matches.insert"] = { data: [{ id: "p2" }] };
    respuestas["rpc.avisar_repeticion"] = { data: 1 };
    abrir("/partido/p1");
    await tocar("Repetir partido");
    await tocar("Publicar partido");
    await screen.findByText("Partido publicado. Avisamos a 1 jugador.");
    expect(hechos("matches.insert")[0].datos[0]).toMatchObject({
      sport: "Fútbol", match_date: sumarDias(ayer, 7), start_time: "20:00", location_text: "Estadio El Alto", court_price: 20000,
    });
    expect(hechos("rpc.avisar_repeticion")[0].datos).toEqual({ p_nuevo: "p2", p_anterior: "p1" });
  });

  it("repetir sin avisar no invita a nadie", async () => {
    respuestas["matches.insert"] = { data: [{ id: "p2" }] };
    abrir("/partido/p1");
    await tocar("Repetir partido");
    fireEvent.click(await screen.findByLabelText(/Avisar a quienes estaban/));
    await tocar("Publicar partido");
    await screen.findByText("Partido publicado.");
    expect(hechos("rpc.avisar_repeticion")).toHaveLength(0);
  });

  it("otra persona no puede abrir el control", async () => {
    respuestas.matches = { data: [partido({ match_date: ayer })] };
    abrir("/partido/p1/control");
    await screen.findByText("No puedes modificar este partido.");
  });
});

describe("perfil", () => {
  it("guarda el nivel por deporte y la preferencia de avisos", async () => {
    respuestas["profiles.update"] = (p) => ({ data: [{ id: "yo", full_name: "Yo Prueba", role: "player", city: "Temuco", ...p.datos }] });
    respuestas["rpc.telefonos_visibles"] = { data: [{ id: "yo", phone: "912345678" }] };
    abrir("/perfil");
    fireEvent.change(await screen.findByLabelText("Pádel"), { target: { value: "avanzado" } });
    fireEvent.click(screen.getByLabelText("Avisarme cuando falte un jugador en Temuco"));
    await tocar("Guardar cambios");
    await screen.findByText("Cambios guardados.");
    expect(hechos("profiles.update")[0].datos).toMatchObject({ niveles: { padel: "avanzado" }, avisar_faltan: true });
  });

  it("elimina la cuenta solo con la contraseña correcta", async () => {
    abrir("/perfil");
    await tocar("Eliminar mi cuenta");
    const escribir = (value) => fireEvent.change(screen.getByLabelText("Escribe tu contraseña para confirmar"), { target: { value } });
    escribir("otra");
    await tocar("Sí, eliminar");
    await screen.findByText("La contraseña no es correcta.");
    expect(hechos("rpc.eliminar_mi_cuenta")).toHaveLength(0);
    escribir(CLAVE);
    await tocar("Sí, eliminar");
    await screen.findByText("Tu cuenta y tus datos fueron eliminados.");
    await boton("Entrar");
    expect(hechos("rpc.eliminar_mi_cuenta")).toHaveLength(1);
    // La política se puede leer sin sesión, y se vuelve al acceso.
    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "a@b.cl" } });
    await tocar("Política de privacidad");
    await screen.findByRole("heading", { name: "Quién los ve" });
    await tocar("Volver");
    await boton("Entrar");
    expect(screen.getByLabelText("Correo electrónico").value).toBe("a@b.cl");
  });
});

describe("reservar y cancelar una reserva", () => {
  const cancha = { id: "c1", name: "Cancha 1", sport: "Fútbol", price_per_hour: 15000 };
  beforeEach(() => {
    respuestas.venues = { data: [{ id: "r1", name: "Complejo", city: "Temuco" }] };
    respuestas.courts = { data: [cancha] };
  });
  const pedirHora = async () => {
    abrir("/recinto/r1/cancha/c1");
    const dias = await screen.findAllByRole("button", { pressed: false });
    fireEvent.click(dias[0]); // mañana: todas las horas libres
    fireEvent.click(await screen.findByRole("button", { name: /^20:00/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Solicitar 20:00/ }));
  };

  it("envía la solicitud y pasa a Mis reservas", async () => {
    await pedirHora();
    await screen.findByText("Solicitud enviada. El recinto debe aprobarla.");
    expect(window.location.pathname).toBe("/reservas");
    expect(hechos("bookings.insert")[0].datos[0]).toMatchObject({
      court_id: "c1", booking_date: manana, start_time: "20:00:00", end_time: "21:00:00", status: "pending",
    });
  });

  it("si otra persona ganó la hora, lo dice y no sale de la pantalla", async () => {
    respuestas["bookings.insert"] = { error: { code: "P0001", message: "Alguien acaba de pedir esa hora. Elige otra." } };
    await pedirHora();
    await screen.findByText("Alguien acaba de pedir esa hora. Elige otra.");
    expect(window.location.pathname).toBe("/recinto/r1/cancha/c1");
  });

  it("cancela una reserva propia después de confirmar", async () => {
    respuestas.bookings = {
      data: [{ id: "b1", user_id: "yo", status: "pending", booking_date: manana, start_time: "20:00:00", end_time: "21:00:00", courts: cancha }],
    };
    respuestas.booking_players = { data: [] };
    abrir("/reservas");
    await tocar("Cancelar reserva");
    await tocar("Sí, cancelar");
    await screen.findByText("Reserva cancelada.");
    expect(hechos("rpc.cancelar_reserva")[0].datos).toEqual({ p_reserva: "b1" });
  });
});

describe("inicio y navegación", () => {
  it("pide solo los partidos de la ciudad elegida", async () => {
    abrir("/");
    await screen.findByText("Partidos en Temuco");
    await screen.findByText("Estadio El Alto");
    expect(pedidos.find((p) => p.tabla === "matches").filtros).toMatchObject({ city: "Temuco", cancelled_at: null });
  });

  it("el botón atrás vuelve a la pantalla anterior", async () => {
    abrir("/");
    await tocar("Explorar");
    fireEvent.click(await screen.findByText("Fútbol", { selector: "h2" }));
    await waitFor(() => expect(window.location.pathname).toBe("/partido/p1"));
    window.history.back();
    await waitFor(() => expect(window.location.pathname).toBe("/explorar"));
    await screen.findByRole("heading", { name: "Explorar partidos" });
    window.history.back();
    await screen.findByText("Partidos en Temuco");
  });

  it("en Gestión de equipos, atrás pregunta antes de perder los cambios", async () => {
    respuestas.matches = { data: [partido({ creator_id: "yo" })] };
    respuestas.match_participants = { data: [inscrito("yo", "Yo Prueba"), inscrito("leo", "Leo Paz")] };
    abrir("/partido/p1");
    await tocar("Gestión de equipos");
    await tocar("Mezclar equipos");
    window.history.back();
    await screen.findByText("Tienes cambios sin guardar.");
    await waitFor(() => expect(window.location.pathname).toBe("/partido/p1/equipos"));
    await tocar("Salir sin guardar");
    await waitFor(() => expect(window.location.pathname).toBe("/partido/p1"));
  });

  it("si falla la conexión, lo dice y permite reintentar", async () => {
    respuestas.matches = { error: { message: "x" } };
    abrir("/explorar");
    await screen.findByText("No pudimos cargar los partidos. Revisa tu conexión.");
    respuestas.matches = { data: [partido()] };
    await tocar("Reintentar");
    await screen.findByText("1 partido");
  });
});
