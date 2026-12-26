import { useEffect, useState } from "react";
import EstadoCarga from "../components/EstadoCarga";
import { EncabezadoPantalla } from "../components/piezas";
import { marcarLeidos, ultimosAvisos } from "../datos/avisos";
import { useCarga } from "../lib/carga";
import { haceCuanto } from "../lib/formato";
import { ir, volver } from "../lib/ruta";

const EMOJI = {
  cambio: "🗓️",
  cancelado: "❌",
  cupo: "🎉",
  falta: "🙋",
  recordatorio: "⏰",
  repetir: "🔁",
  reserva_si: "✅",
  reserva_no: "🚫",
  salio: "👋",
  solicitud: "📥",
  reserva_cancelada: "❌",
};

const atras = () => volver("/");

// Historial de la campana. Abrirlo deja todo como leído; lo nuevo queda destacado
// mientras se está en la pantalla.
export default function PaginaAvisos({ usuario, acciones }) {
  const carga = useCarga(`avisos-${usuario.id}`, ultimosAvisos);
  const { datos: avisos, recargar } = carga;
  const [nuevos, setNuevos] = useState([]);

  useEffect(() => {
    const ids = (avisos ?? []).filter((a) => !a.read_at).map((a) => a.id);
    if (ids.length === 0) return;
    marcarLeidos(ids).then((error) => {
      if (error) return; // seguirán sin leer: se intentará al volver a entrar
      setNuevos((n) => [...n, ...ids]);
      recargar();
    });
  }, [avisos, recargar]);

  if (!avisos) return <EstadoCarga titulo="Avisos" carga={carga} onVolver={atras} />;

  const abrir = (a) => {
    if (a.match_id) acciones.abrirPartido({ id: a.match_id });
    else if (a.tipo === "solicitud") ir("/solicitudes");
    else if (a.tipo === "reserva_cancelada") ir("/agenda");
    else acciones.abrirReserva(a.tipo === "reserva_no" ? null : a.booking_id);
  };

  return (
    <div className="min-h-screen bg-[#0b0a08] text-white font-display">
      <main className="max-w-md mx-auto px-5 pt-6 pb-8">
        <EncabezadoPantalla titulo="Avisos" onVolver={atras} />
        {avisos.length === 0 && (
          <p className="mt-16 text-center text-zinc-400">
            Aquí quedarán los cambios de tus partidos, las respuestas a tus reservas y los recordatorios.
          </p>
        )}
        <ul className="mt-5 space-y-2">
          {avisos.map((a) => {
            const nuevo = !a.read_at || nuevos.includes(a.id);
            return (
              <li key={a.id}>
                <button
                  onClick={() => abrir(a)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left hover:border-[#e8b65a]/60 focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
                    nuevo ? "border-[#e8b65a]/50 bg-[#1f1a10]" : "border-white/10 bg-[#141210]"
                  }`}
                >
                  <span className="text-xl leading-6" aria-hidden="true">{EMOJI[a.tipo] ?? "🔔"}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] break-words ${nuevo ? "text-white" : "text-zinc-300"}`}>{a.texto}</span>
                    <span className="mt-1 block text-sm text-zinc-400">
                      {nuevo && <span className="text-[#f6cf86]">Nuevo · </span>}
                      {haceCuanto(a.created_at)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
