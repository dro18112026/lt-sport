import { useEffect, useRef } from "react";
import { IconoCampana } from "./iconos";
import { ultimosAvisos } from "../datos/avisos";
import { useCarga } from "../lib/carga";
import { AVISO_NUEVO } from "../lib/notificaciones";
import { ir } from "../lib/ruta";
import { sonarCampana } from "../lib/sonido";

// Avisos que ya hicieron sonar la campana desde que se abrió la app.
const sonados = new Set();

const MOVIMIENTO = [
  { transform: "scale(1) rotate(0)" },
  { transform: "scale(1.9) rotate(0)", offset: 0.15 },
  ...[-22, 20, -18, 15, -11, 7].map((g, i) => ({ transform: `scale(1.9) rotate(${g}deg)`, offset: 0.25 + i * 0.09 })),
  { transform: "scale(1.9) rotate(0)", offset: 0.82 },
  { transform: "scale(1) rotate(0)" },
];

// Campana del inicio. Si hay avisos nuevos se agranda, se mueve y suena una vez.
export default function Campana({ usuarioId }) {
  const { datos: avisos, recargar } = useCarga(`avisos-${usuarioId}`, ultimosAvisos);
  const icono = useRef(null);
  const sinLeer = (avisos ?? []).filter((a) => !a.read_at);

  // Con la app abierta, o al volver a ella, busca lo que haya llegado.
  useEffect(() => {
    const alVolver = () => document.visibilityState === "visible" && recargar();
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener(AVISO_NUEVO, recargar);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener(AVISO_NUEVO, recargar);
    };
  }, [recargar]);

  useEffect(() => {
    const nuevos = (avisos ?? []).filter((a) => !a.read_at && !sonados.has(a.id));
    if (nuevos.length === 0 || document.visibilityState !== "visible") return;
    nuevos.forEach((a) => sonados.add(a.id));
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      icono.current?.animate?.(MOVIMIENTO, { duration: 1700, easing: "ease-in-out" });
    }
    return sonarCampana();
  }, [avisos]);

  return (
    <button
      onClick={() => ir("/avisos")}
      aria-label={sinLeer.length > 0 ? `Avisos, ${sinLeer.length} sin leer` : "Avisos"}
      className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1a1815]/80 text-zinc-100 backdrop-blur hover:border-[#e8b65a]/50 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
    >
      <span ref={icono} className="relative">
        <IconoCampana className={`h-6 w-6 ${sinLeer.length > 0 ? "text-[#f6cf86]" : ""}`} />
        {sinLeer.length > 0 && (
          <span className="absolute -right-2 -top-2 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-semibold leading-[18px] text-white">
            {sinLeer.length > 9 ? "9+" : sinLeer.length}
          </span>
        )}
      </span>
    </button>
  );
}
