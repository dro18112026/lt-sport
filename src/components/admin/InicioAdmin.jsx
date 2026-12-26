import TarjetaSolicitud from "./TarjetaSolicitud";
import { IconoBalon, IconoBrujula, IconoCalendario, IconoChevron, IconoPin } from "../iconos";
import { FondoFoto } from "../piezas";
import { fotoCanchaNoche } from "../../lib/fotos";
import { clasePrincipal } from "../../lib/estilos";
import { hoy } from "../../lib/horas";
import { puntoDe } from "../../lib/geo";

const EN_INICIO = 3; // solicitudes que se muestran aquí; el resto va en su pantalla

function Enlace({ Icono, texto, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e8b65a]"
    >
      <Icono className="w-5 h-5 text-[#e8b65a]" />
      <span className="flex-1">{texto}</span>
      <IconoChevron dir="right" className="w-4 h-4 text-zinc-400" />
    </button>
  );
}

// panel = { recinto, canchas, reservas }, o null mientras carga.
export default function InicioAdmin({ perfil, panel, solicitudes, campana, onResponder, onMiRecinto, navegacion, onCerrarSesion }) {
  const deHoy = (panel?.reservas ?? [])
    .filter((r) => r.status === "confirmed" && r.booking_date === hoy())
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const recinto = panel?.recinto;

  // Lo próximo que falta para que el recinto pueda recibir reservas.
  let pendiente = null;
  if (panel && !recinto) {
    pendiente = { titulo: "Registra tu recinto", texto: "Es el primer paso para recibir reservas.", boton: "Registrar recinto", accion: onMiRecinto };
  } else if (panel && panel.canchas.length === 0) {
    pendiente = { titulo: "Agrega tu primera cancha", texto: "Con una cancha y su precio ya te pueden reservar.", boton: "Agregar cancha", accion: navegacion.onCanchas };
  } else if (panel && !puntoDe(recinto)) {
    pendiente = { titulo: "Aparece en el mapa", texto: "Marca dónde está tu recinto para que sepan llegar.", boton: "Marcar ubicación", accion: onMiRecinto };
  }

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={fotoCanchaNoche} />
      <main className="relative max-w-md mx-auto px-5 pt-8 pb-8">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[15px] text-zinc-200">Hola, {perfil.full_name?.split(" ")[0] || "administrador"}</p>
          {campana}
        </div>
        <h1 className="mt-10 text-[28px] font-semibold leading-tight break-words">{recinto?.name || "Tu recinto"}</h1>

        {!panel && <p className="mt-10 text-center text-zinc-400">Cargando tu recinto…</p>}

        {pendiente && (
          <section className="mt-6 rounded-3xl border border-[#e8b65a]/40 bg-[#1f1a10] p-5">
            <h2 className="text-lg font-medium">{pendiente.titulo}</h2>
            <p className="mt-1 text-[15px] text-zinc-300">{pendiente.texto}</p>
            <button onClick={pendiente.accion} className={`${clasePrincipal} mt-4`}>{pendiente.boton}</button>
          </section>
        )}

        {recinto && panel.canchas.length > 0 && (
          <>
            <section className="mt-7">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium">Por responder{solicitudes.length > 0 && ` (${solicitudes.length})`}</h2>
                {solicitudes.length > EN_INICIO && (
                  <button onClick={navegacion.onSolicitudes} className="-my-2 min-h-11 px-1 text-[15px] text-[#e8b65a] rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]">
                    Ver todas
                  </button>
                )}
              </div>
              {solicitudes.length === 0 ? (
                <p className="mt-2 text-[15px] text-zinc-400">Estás al día, no hay solicitudes.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {solicitudes.slice(0, EN_INICIO).map((r) => (
                    <li key={r.id}>
                      <TarjetaSolicitud reserva={r} onResponder={onResponder} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-7">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium">Hoy{deHoy.length > 0 && ` (${deHoy.length})`}</h2>
                <button onClick={navegacion.onAgenda} className="-my-2 min-h-11 px-1 text-[15px] text-[#e8b65a] rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]">
                  Ver agenda
                </button>
              </div>
              {deHoy.length === 0 ? (
                <p className="mt-2 text-[15px] text-zinc-400">No tienes reservas para hoy.</p>
              ) : (
                <ul className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#1a1815] px-4">
                  {deHoy.map((r) => (
                    <li key={r.id} className="flex items-center gap-4 py-3 text-[15px]">
                      <span className="font-medium tabular-nums text-[#f6cf86]">{r.start_time.slice(0, 5)}</span>
                      <span className="min-w-0 flex-1 truncate">{r.profiles?.full_name || "Jugador"}</span>
                      <span className="shrink-0 text-sm text-zinc-400">{r.courts?.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {panel && (
          <section className="mt-7">
            <h2 className="text-lg font-medium">Más opciones</h2>
            <div className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#1a1815]">
              <Enlace Icono={IconoPin} texto="Mi recinto y ubicación" onClick={onMiRecinto} />
              <Enlace Icono={IconoBrujula} texto="Explorar partidos" onClick={navegacion.onExplorar} />
              <Enlace Icono={IconoBalon} texto="Mis partidos" onClick={navegacion.onPartidos} />
              <Enlace Icono={IconoCalendario} texto="Mis reservas como jugador" onClick={navegacion.onReservas} />
            </div>
          </section>
        )}

        <button onClick={onCerrarSesion} className="mt-4 min-h-11 w-full text-sm text-zinc-400 hover:text-zinc-300">
          Cerrar sesión
        </button>
      </main>
    </div>
  );
}
