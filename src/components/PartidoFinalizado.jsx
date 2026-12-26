import { useState } from "react";
import { IconoCalendario, IconoChevron, IconoGrupo, IconoPin, IconoReloj } from "./iconos";
import { EncabezadoPantalla, FondoFoto } from "./piezas";
import { fotoEstadio, fotoTrofeo } from "../lib/fotos";
import { fechaCorta, horario } from "../lib/deportes";
import { NOMBRE_EQUIPO, ajustesDe, colorDe } from "../lib/equipos";
import { clasePrincipal, claseSecundario } from "../lib/estilos";
import { useCerrarConAtras } from "../lib/ruta";

const LADOS = ["local", "visit"];
const claseMas = "h-11 w-11 rounded-full border border-white/15 text-xl text-[#e8b65a] disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-[#e8b65a]";

function Equipo({ lado, color }) {
  return (
    <div className="rounded-xl border-2 bg-[#15130f] px-2 py-3 text-center" style={{ borderColor: color.fondo === "#18181b" ? "#71717b" : color.fondo }}>
      <p className="text-[15px] font-medium">{NOMBRE_EQUIPO[lado]}</p>
      <p className="text-xs text-zinc-400">{color.nombre}</p>
    </div>
  );
}

// onRegistrar(golesA, golesB) devuelve un mensaje de error, o null si salió bien.
export default function PartidoFinalizado({ partido, cantidad, soyOrganizador, onRegistrar, onControl, onRepetir, onVerDetalle, onVolver }) {
  const hayResultado = partido.score_local != null;
  const [editando, setEditando] = useState(false);
  useCerrarConAtras(editando, () => setEditando(false));
  const [puntos, setPuntos] = useState({ local: "0", visit: "0" }); // texto, para poder borrar y escribir
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const ajustes = ajustesDe(partido);

  const editar = () => {
    setPuntos({ local: String(partido.score_local ?? 0), visit: String(partido.score_visit ?? 0) });
    setError("");
    setEditando(true);
  };
  const cambiar = (lado, valor) => setPuntos((p) => ({ ...p, [lado]: valor }));

  const guardar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const mensaje = await onRegistrar(Number(puntos.local), Number(puntos.visit));
    setEnviando(false);
    if (mensaje) setError(mensaje);
    else setEditando(false);
  };

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={fotoEstadio} />
      <main className="relative max-w-md mx-auto px-5 pt-6 pb-8">
        <EncabezadoPantalla titulo="Partido finalizado" etiquetaVolver="Volver" onVolver={onVolver} />

        <div className="mt-4 rounded-2xl py-6 text-center">
          <img src={fotoTrofeo} alt="" className="mx-auto h-28 w-28 rounded-full border-2 border-[#e8b65a] object-cover shadow-[0_0_40px_-5px_rgba(232,182,90,0.6)]" />
          <h2 className="mt-3 text-2xl font-semibold">¡Partido finalizado!</h2>
        </div>

        {editando ? (
          <form onSubmit={guardar} className="mt-4 rounded-2xl border border-white/10 bg-[#1a1815] p-4">
            {LADOS.map((l) => (
              <div key={l} className="flex items-center gap-3 py-2">
                <label htmlFor={`puntos-${l}`} className="flex-1 text-[15px]">
                  {NOMBRE_EQUIPO[l]} <span className="text-sm text-zinc-400">({colorDe(ajustes[l].color).nombre})</span>
                </label>
                <button type="button" aria-label={`Restar a ${NOMBRE_EQUIPO[l]}`} disabled={Number(puntos[l]) <= 0} onClick={() => cambiar(l, String(Number(puntos[l]) - 1))} className={claseMas}>
                  −
                </button>
                <input
                  id={`puntos-${l}`}
                  inputMode="numeric"
                  autoComplete="off"
                  value={puntos[l]}
                  onChange={(e) => cambiar(l, e.target.value.replace(/\D/g, "").slice(0, 3))}
                  className="h-12 w-16 rounded-xl border border-white/10 bg-[#0b0a08] text-center text-2xl font-semibold outline-none focus:border-[#e8b65a]"
                />
                <button type="button" aria-label={`Sumar a ${NOMBRE_EQUIPO[l]}`} disabled={Number(puntos[l]) >= 999} onClick={() => cambiar(l, String(Number(puntos[l]) + 1))} className={claseMas}>
                  +
                </button>
              </div>
            ))}
            {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEditando(false)} disabled={enviando} className={claseSecundario}>Cancelar</button>
              <button type="submit" disabled={enviando || puntos.local === "" || puntos.visit === ""} className={clasePrincipal}>
                {enviando ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <Equipo lado="local" color={colorDe(ajustes.local.color)} />
            <p className="min-w-24 text-center text-4xl font-bold tabular-nums">
              {hayResultado ? `${partido.score_local} - ${partido.score_visit}` : <span className="text-2xl text-zinc-400">VS</span>}
            </p>
            <Equipo lado="visit" color={colorDe(ajustes.visit.color)} />
          </div>
        )}

        <ul className="mt-6 space-y-3 text-[15px] text-zinc-200">
          {[
            [IconoCalendario, fechaCorta(partido.match_date)],
            [IconoReloj, horario(partido.start_time, partido.end_time)],
            [IconoPin, [partido.location_text, partido.city].filter(Boolean).join(" - ")],
            [IconoGrupo, cantidad === 1 ? "1 jugador" : `${cantidad} jugadores`],
          ].map(([Icono, texto], i) => (
            <li key={i} className="flex items-start gap-3">
              <Icono className="mt-0.5 h-5 w-5 shrink-0 text-zinc-400" />
              <span className="min-w-0 break-words">{texto}</span>
            </li>
          ))}
        </ul>

        <button
          onClick={onVerDetalle}
          className="mt-6 flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#1a1815] px-4 py-3.5 text-left text-[15px] hover:border-[#e8b65a]/50 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          <span className="flex-1">Ver detalles y jugadores</span>
          <IconoChevron dir="right" className="h-5 w-5 text-zinc-400" />
        </button>

        {!editando &&
          (soyOrganizador ? (
            <button onClick={editar} className={`${clasePrincipal} mt-4`}>
              {hayResultado ? "Corregir resultado" : "Registrar resultado"}
            </button>
          ) : (
            !hayResultado && <p className="mt-4 text-center text-sm text-zinc-400">Quien organiza todavía no registra el resultado.</p>
          ))}

        {!editando && soyOrganizador && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={onControl} className={`${claseSecundario} min-h-11`}>Pagos y asistencia</button>
            <button onClick={onRepetir} className={`${claseSecundario} min-h-11`}>Repetir partido</button>
          </div>
        )}
      </main>
    </div>
  );
}
