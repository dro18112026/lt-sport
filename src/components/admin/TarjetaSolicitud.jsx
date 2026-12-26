import { useState } from "react";
import { fechaCorta, horario } from "../../lib/deportes";
import { claseSecundario } from "../../lib/estilos";
import { formatoCLP, iniciales } from "../../lib/formato";
import { useCerrarConAtras } from "../../lib/ruta";

// onResponder(reserva, "confirmed" | "rejected") devuelve un mensaje de error, o null.
// Si sale bien, la solicitud desaparece sola de la lista.
export default function TarjetaSolicitud({ reserva, onResponder }) {
  const [paso, setPaso] = useState("inicio"); // "inicio" | "rechazar" | "enviando"
  useCerrarConAtras(paso === "rechazar", () => setPaso("inicio"));
  const [error, setError] = useState("");
  const jugador = reserva.profiles;

  const responder = async (estado) => {
    setPaso("enviando");
    setError("");
    const mensaje = await onResponder(reserva, estado);
    if (mensaje) {
      setError(mensaje);
      setPaso("inicio");
    }
  };

  return (
    <article className="rounded-2xl border border-white/10 bg-[#1a1815] p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e8b65a]/15 font-medium text-[#f6cf86]">
          {iniciales(jugador?.full_name)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-medium break-words">{jugador?.full_name || "Jugador"}</h3>
          <p className="text-sm text-zinc-400 break-words">
            {[reserva.courts?.name, reserva.courts?.sport].filter(Boolean).join(" · ")}
          </p>
        </div>
        {jugador?.phone && (
          <a href={`tel:${jugador.phone}`} className={`${claseSecundario} shrink-0`}>
            Llamar
          </a>
        )}
      </div>

      <p className="mt-3 text-[15px] text-zinc-200">
        {fechaCorta(reserva.booking_date)}
        <span className="block text-zinc-400">
          {horario(reserva.start_time, reserva.end_time)} · {formatoCLP(reserva.price_total)}
        </span>
      </p>

      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}

      {paso === "rechazar" ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button autoFocus onClick={() => setPaso("inicio")} className={claseSecundario}>No, volver</button>
          <button
            onClick={() => responder("rejected")}
            className="rounded-xl bg-red-500/20 py-2.5 text-[15px] font-medium text-red-200 focus-visible:outline-2 focus-visible:outline-red-300"
          >
            Sí, rechazar
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => setPaso("rechazar")}
            disabled={paso === "enviando"}
            className={claseSecundario}
          >
            Rechazar
          </button>
          <button
            onClick={() => responder("confirmed")}
            disabled={paso === "enviando"}
            className="rounded-xl bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] py-2.5 text-[15px] font-semibold text-black disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b65a]"
          >
            {paso === "enviando" ? "Un momento…" : "Aprobar"}
          </button>
        </div>
      )}
    </article>
  );
}
