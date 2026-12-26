import { useEffect, useRef, useState } from "react";
import { IconoCheck, IconoChevron, IconoMira, IconoPin } from "./iconos";
import { useCerrarConAtras } from "../lib/ruta";

// Botón con la ciudad actual que despliega una lista corta de ciudades.
// Arriba ofrece usar la ubicación real; "ubicado" indica que ya se está usando.
// onUbicarme devuelve un mensaje de error, o null si salió bien.
export default function SelectorCiudad({ ciudades, ciudad, ubicado, onCambiar, onUbicarme }) {
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef(null);
  useCerrarConAtras(abierto, () => setAbierto(false));

  // Cerrar al hacer clic fuera o al apretar Escape.
  useEffect(() => {
    if (!abierto) return;
    const alClickFuera = (e) => {
      if (!contenedor.current?.contains(e.target)) setAbierto(false);
    };
    const alTecla = (e) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", alClickFuera);
    document.addEventListener("keydown", alTecla);
    return () => {
      document.removeEventListener("mousedown", alClickFuera);
      document.removeEventListener("keydown", alTecla);
    };
  }, [abierto]);

  const elegir = (c) => {
    onCambiar(c);
    setAbierto(false);
  };

  const ubicarme = async () => {
    setBuscando(true);
    setError("");
    const mensaje = await onUbicarme();
    setBuscando(false);
    if (mensaje) setError(mensaje);
    else setAbierto(false);
  };

  return (
    <div ref={contenedor} className="relative">
      <button
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-label={`Ciudad: ${ciudad}. Cambiar ciudad`}
        className="flex items-center gap-2 rounded-full py-1 pr-2 text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
      >
        {ubicado ? (
          <IconoMira className="w-5 h-5 text-[#e8b65a]" />
        ) : (
          <IconoPin className="w-5 h-5 text-[#e8b65a]" />
        )}
        <span className="text-[15px]">{ciudad}</span>
        <IconoChevron
          dir={abierto ? "up" : "down"}
          className="w-4 h-4 text-zinc-400"
        />
      </button>

      {abierto && (
        <ul
          aria-label="Elige tu ciudad"
          className="absolute left-0 top-full mt-2 z-30 w-60 rounded-2xl border border-white/10 bg-[#1a1815] p-1.5 shadow-2xl shadow-black/60"
        >
          <li>
            <button
              onClick={ubicarme}
              disabled={buscando}
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#f6cf86] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
            >
              <IconoMira className="w-4 h-4" />
              <span className="flex-1">{buscando ? "Buscando…" : "Usar mi ubicación"}</span>
              {ubicado && <IconoCheck className="w-4 h-4" />}
            </button>
            {error && <p role="alert" className="px-3 pb-2 text-xs text-red-300">{error}</p>}
          </li>
          <li className="px-3 pt-1.5 pb-2 text-xs text-zinc-400">
            Tus ciudades
          </li>
          {ciudades.map((c) => {
            const activa = !ubicado && c === ciudad;
            return (
              <li key={c}>
                <button
                  onClick={() => elegir(c)}
                  aria-pressed={activa}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
                    activa
                      ? "bg-[#e8b65a]/10 text-[#f6cf86]"
                      : "text-zinc-200 hover:bg-white/5"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <IconoPin className="w-4 h-4 text-[#e8b65a]" />
                    {c}
                  </span>
                  {activa && <IconoCheck className="w-4 h-4" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
