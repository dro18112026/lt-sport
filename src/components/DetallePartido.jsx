import { useState } from "react";
import { IconoCalendario, IconoChevron, IconoGrupo, IconoReloj, IconoRuta } from "./iconos";
import Cancha from "./Cancha";
import Notificaciones from "./Notificaciones";
import PartidoFinalizado from "./PartidoFinalizado";
import { AccionConfirmada, FondoFoto } from "./piezas";
import { NOMBRE_EQUIPO, ajustesDe, porLado, repartir } from "../lib/equipos";
import { ESTILO_DEPORTE, etiquetaDia, horario, tipoDeporte } from "../lib/deportes";
import { estadoPartido } from "../lib/horas";
import { formatoCLP, iniciales, nombreCorto } from "../lib/formato";
import { claseSecundario } from "../lib/estilos";
import { enlaceComoLlegar, puntoDe } from "../lib/geo";
import { nivelEn } from "../lib/niveles";
import { useCerrarConAtras } from "../lib/ruta";

const IconoNota = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M5 4h14v12l-4 4H5V4Z" />
    <path d="M8.5 9h7M8.5 13h4" />
  </svg>
);

const IconoPrecio = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.1 0-2-.4-2.5-1.2M12 6.5V8M12 16v1.5" />
  </svg>
);

const mayuscula = (texto = "") => texto.charAt(0).toUpperCase() + texto.slice(1);

// "2026-12-17" -> "Hoy, 17 de diciembre" o "Viernes, 18 de diciembre"
const fechaLarga = (fecha) => {
  if (!fecha) return "Fecha por definir";
  const [a, m, d] = fecha.split("-").map(Number);
  const dia = new Date(a, m - 1, d);
  const corta = etiquetaDia(fecha);
  const nombre =
    corta === "Hoy" || corta === "Mañana"
      ? corta
      : mayuscula(dia.toLocaleDateString("es-CL", { weekday: "long" }));
  return `${nombre}, ${dia.toLocaleDateString("es-CL", { day: "numeric", month: "long" })}`;
};


function Fila({ icono: Icono, children }) {
  return (
    <li className="flex items-start gap-3 py-3 text-[15px] text-zinc-200">
      <Icono className="w-5 h-5 mt-0.5 shrink-0 text-zinc-400" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

export default function DetallePartido({
  partido,
  participantes,
  espera, // ids de quienes esperan un cupo, en orden
  control, // pagos y asistencia que esta persona puede ver
  asistencia,
  usuarioId,
  onVolver,
  onEsperar,
  onNoEsperar,
  onControl,
  onRepetir,
  onUnirme,
  onSalir,
  onGestionar,
  onEditar,
  onCancelar,
  onRegistrar,
}) {
  const [uniendo, setUniendo] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [verDetalle, setVerDetalle] = useState(false); // al terminar, primero va el resumen
  useCerrarConAtras(verDetalle, () => setVerDetalle(false));

  const equipos = repartir(participantes, porLado(partido));
  const ajustes = ajustesDe(partido);
  const equipoDe = (p) => ["local", "visit"].find((lado) => equipos[lado].includes(p));
  const cupos = Math.max(0, partido.max_players - participantes.length);
  const miInscripcion = participantes.find((p) => p.user_id === usuarioId);
  const yaEstoy = Boolean(miInscripcion);
  const miTurno = espera.indexOf(usuarioId) + 1; // 0 = no está esperando
  const miParte = partido.court_price > 0 ? Math.ceil(partido.court_price / partido.max_players) : 0;
  const punto = puntoDe(partido);
  const estado = estadoPartido(partido);
  const abierto = estado === "proximo"; // después de empezar nadie entra ni sale
  const cancelado = estado === "cancelado";
  const soyOrganizador = partido.creator_id === usuarioId;
  // App.jsx lee "?partido=" al abrir la app y muestra este partido.
  const enlace = `${window.location.origin}/?partido=${partido.invite_code}`;
  const mensaje = [
    `¡Juguemos ${partido.sport}!`,
    `${fechaLarga(partido.match_date)}, ${horario(partido.start_time, partido.end_time)}`,
    [partido.location_text, partido.city].filter(Boolean).join(", "),
    enlace,
  ].join("\n");

  const mensajeCancelado = `Se canceló el partido de ${partido.sport} (${fechaLarga(partido.match_date)}, ${horario(partido.start_time, partido.end_time)}).`;

  // Quien organiza va primero en la lista.
  const jugadores = [...participantes].sort(
    (a, b) => (b.user_id === partido.creator_id) - (a.user_id === partido.creator_id)
  );

  // Nivel y asistencia de una persona, si se conocen.
  const datosDe = (p) => {
    const { partidos, asistidos } = asistencia[p.user_id] ?? {};
    return [nivelEn(p.profiles, partido.sport), partidos && `vino a ${asistidos} de ${partidos}`].filter(Boolean).join(" · ");
  };

  const unirme = async () => {
    setUniendo(true);
    await (cupos === 0 ? onEsperar() : onUnirme());
    setUniendo(false);
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  let textoBoton = "Unirme al partido";
  if (cancelado) textoBoton = "Partido cancelado";
  else if (estado === "finalizado") textoBoton = "Partido finalizado";
  else if (estado === "en curso") textoBoton = "El partido ya comenzó";
  else if (uniendo) textoBoton = "Un momento…";
  else if (cupos === 0) textoBoton = "Entrar a la lista de espera";
  else if (soyOrganizador) textoBoton = "Voy a jugar también";
  const puedeUnirse = abierto && !yaEstoy && !uniendo;

  if (estado === "finalizado" && !verDetalle) {
    return (
      <PartidoFinalizado
        partido={partido}
        cantidad={participantes.length}
        soyOrganizador={soyOrganizador}
        onRegistrar={onRegistrar}
        onControl={onControl}
        onRepetir={onRepetir}
        onVerDetalle={() => {
          setVerDetalle(true);
          window.scrollTo(0, 0);
        }}
        onVolver={onVolver}
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={ESTILO_DEPORTE[tipoDeporte(partido.sport)].foto} />
      {/* El espacio de abajo deja lugar al botón fijo */}
      <main className="relative max-w-md mx-auto px-5 pt-6 pb-36">
        <header className="grid grid-cols-[40px_1fr_40px] items-center">
          <button
            onClick={estado === "finalizado" ? () => setVerDetalle(false) : onVolver}
            aria-label="Volver"
            className="-ml-2 p-2 rounded-full text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
          >
            <IconoChevron dir="left" className="w-6 h-6" />
          </button>
          <h1 className="text-center text-xl font-medium">Detalle del partido</h1>
        </header>

        {cancelado && (
          <div role="status" className="mt-4 rounded-2xl border border-red-400/50 bg-red-500/10 p-4">
            <p className="text-[15px] text-red-200">
              {soyOrganizador ? "Cancelaste este partido." : "Quien organiza canceló este partido."}
            </p>
            {soyOrganizador && participantes.length > 0 && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(mensajeCancelado)}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-white/20 px-4 py-2 text-[15px] text-zinc-100 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
              >
                Avisar también por WhatsApp
              </a>
            )}
          </div>
        )}

        {cancelado && soyOrganizador && (
          <button onClick={onRepetir} className={`${claseSecundario} mt-3 min-h-11 w-full`}>
            Organizarlo de nuevo
          </button>
        )}

        {/* Los equipos en la cancha */}
        <div className="mt-4">
          <Cancha deporte={partido.sport} equipos={equipos} ajustes={ajustes} />
        </div>

        <h2 className="mt-5 text-2xl font-semibold break-words">{mayuscula(partido.sport)}</h2>
        <p className="mt-1 text-[15px] text-zinc-400 break-words">
          {[partido.location_text, partido.city].filter(Boolean).join(" - ")}
        </p>
        {punto && (
          <a
            href={enlaceComoLlegar(punto)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#e8b65a]/50 px-4 py-2 text-[15px] text-[#f6cf86] hover:border-[#e8b65a] focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
          >
            <IconoRuta className="w-5 h-5" />
            Cómo llegar
          </a>
        )}
        {(soyOrganizador || yaEstoy) && (
          <p className="mt-2 text-sm text-[#e8b65a]">
            {soyOrganizador && yaEstoy
              ? "Tú organizas este partido y estás inscrito"
              : soyOrganizador
              ? "Tú organizas este partido"
              : "Estás inscrito en este partido"}
          </p>
        )}

        {/* Datos del partido */}
        <ul className="mt-4 border-y border-white/10 divide-y divide-white/10">
          <Fila icono={IconoCalendario}>{fechaLarga(partido.match_date)}</Fila>
          <Fila icono={IconoReloj}>{horario(partido.start_time, partido.end_time)}</Fila>
          <Fila icono={IconoGrupo}>
            {participantes.length} / {partido.max_players} jugadores
            <span className="text-zinc-400">
              {cupos === 0 ? ` · completo${espera.length > 0 ? `, ${espera.length} en espera` : ""}` : ` · ${cupos === 1 ? "queda 1 cupo" : `quedan ${cupos} cupos`}`}
            </span>
          </Fila>
          {partido.court_price != null && (
            <Fila icono={IconoPrecio}>
              {partido.court_price === 0 ? (
                "Cancha gratis"
              ) : (
                <>
                  {formatoCLP(partido.court_price)} la cancha
                  <span className="text-zinc-400">
                    {" "}· ≈ {formatoCLP(Math.ceil(partido.court_price / partido.max_players))} por jugador
                  </span>
                </>
              )}
            </Fila>
          )}
          {yaEstoy && !soyOrganizador && miParte > 0 && !cancelado && (
            <Fila icono={IconoPrecio}>
              {control[miInscripcion.id]?.pagado_at ? (
                <span className="text-emerald-300">Pagaste tu parte</span>
              ) : (
                <>Tu parte: {formatoCLP(miParte)} <span className="text-zinc-400">· pendiente, la marca quien organiza</span></>
              )}
            </Fila>
          )}
          {partido.description && <Fila icono={IconoNota}>{partido.description}</Fila>}
        </ul>

        {/* Jugadores */}
        <section className="mt-6" aria-labelledby="dp-jugadores">
          <div className="flex items-center justify-between">
            <h3 id="dp-jugadores" className="text-lg font-medium">
              Jugadores ({participantes.length})
            </h3>
            {soyOrganizador && (abierto || estado === "en curso") && (
              <button
                onClick={onGestionar}
                className="-my-2 min-h-11 rounded px-1 text-[15px] text-[#e8b65a] hover:text-[#f6cf86] focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
              >
                Gestión de equipos
              </button>
            )}
          </div>

          {jugadores.length === 0 ? (
            <p className="mt-3 text-[15px] text-zinc-400">
              {soyOrganizador
                ? "Aún no hay jugadores. Comparte el link para invitarlos."
                : "Aún no hay jugadores. ¡Súmate primero!"}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-white/10">
              {jugadores.map((p) => {
                const nombre = p.profiles?.full_name;
                return (
                  <li key={p.id} className="flex items-center gap-3 py-3">
                    <span
                      className="w-10 h-10 shrink-0 rounded-full bg-[#2a2316] text-[#f6cf86] text-sm font-medium flex items-center justify-center"
                      aria-hidden="true"
                    >
                      {iniciales(nombre)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-[15px] text-zinc-100">
                        {nombreCorto(nombre)}
                        {p.user_id === usuarioId && <span className="text-zinc-400"> (tú)</span>}
                      </p>
                      {equipoDe(p) && (
                        <p className="text-sm text-zinc-400">{NOMBRE_EQUIPO[equipoDe(p)]}</p>
                      )}
                      {datosDe(p) && <p className="text-sm text-zinc-400 break-words">{datosDe(p)}</p>}
                    </div>
                    {p.user_id === partido.creator_id && (
                      <span className="shrink-0 rounded-full bg-[#e8b65a]/15 px-3 py-1 text-xs text-[#f6cf86]">
                        Organizador
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {soyOrganizador && !cancelado && participantes.length > 0 && (
          <button onClick={onControl} className={`${claseSecundario} mt-3 min-h-11 w-full`}>
            Pagos y asistencia
          </button>
        )}

        {abierto && (yaEstoy || miTurno > 0) && <Notificaciones breve />}

        {/* Invitación: solo sirve mientras se pueda entrar */}
        {abierto && (
        <section className="mt-6" aria-labelledby="dp-invitar">
          <h3 id="dp-invitar" className="text-lg font-medium">Link de invitación</h3>
          <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#1a1815] py-2 pl-4 pr-2">
            <span className="flex-1 min-w-0 truncate text-sm text-zinc-400">{enlace}</span>
            <button
              onClick={copiar}
              aria-live="polite"
              className="shrink-0 min-h-11 rounded-xl bg-[#e8b65a]/15 px-4 py-2 text-sm text-[#f6cf86] hover:bg-[#e8b65a]/25 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
            >
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex min-h-11 items-center justify-center rounded-2xl border border-[#e8b65a]/50 px-4 py-3 text-[15px] text-[#f6cf86] hover:border-[#e8b65a] focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
          >
            Compartir por WhatsApp
          </a>
        </section>
        )}

        {soyOrganizador && abierto && (
          <section className="mt-8" aria-labelledby="dp-organizar">
            <h3 id="dp-organizar" className="text-lg font-medium">Cambiar el partido</h3>
            <p className="mt-1 text-sm text-zinc-400">Los inscritos verán un aviso al abrir la app.</p>
            <button onClick={onEditar} className={`${claseSecundario} mt-3 mb-2 min-h-11 w-full`}>
              Editar partido
            </button>
            <AccionConfirmada
              texto="Cancelar partido"
              pregunta="¿Cancelas el partido para todos? No se puede deshacer."
              textoSi="Sí, cancelar"
              onConfirmar={onCancelar}
            />
          </section>
        )}
      </main>

      {/* Botón fijo, justo encima de la barra de navegación */}
      <div className="fixed inset-x-0 bottom-[84px] z-10 bg-gradient-to-t from-[#0b0a08] via-[#0b0a08]/90 to-transparent pt-6 pb-4">
        <div className="max-w-md mx-auto px-5">
          {yaEstoy && abierto ? (
            <AccionConfirmada
              texto="Salir del partido"
              pregunta={
                espera.length > 0
                  ? "¿Sales del partido? Tu cupo pasará a quien espera."
                  : "¿Sales del partido? Tu cupo quedará libre."
              }
              textoSi="Sí, salir"
              onConfirmar={onSalir}
            />
          ) : miTurno > 0 && abierto ? (
            <>
              <p role="status" className="mb-2 text-center text-[15px] text-[#f6cf86]">
                Eres {miTurno}.º en la lista de espera
              </p>
              <AccionConfirmada
                texto="Salir de la lista de espera"
                pregunta="¿Dejas la lista? Perderás tu lugar."
                textoSi="Sí, salir"
                onConfirmar={onNoEsperar}
              />
            </>
          ) : (
            <button
              onClick={unirme}
              disabled={!puedeUnirse}
              className={`w-full py-4 rounded-2xl text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b65a] ${
                puedeUnirse && soyOrganizador
                  ? "border border-[#e8b65a]/60 bg-[#1f1a12] text-[#f6cf86]"
                  : puedeUnirse
                  ? "bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] text-black"
                  : "bg-[#2a2620] text-zinc-400"
              }`}
            >
              {textoBoton}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
