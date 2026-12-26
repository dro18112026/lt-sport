import { Suspense, lazy, useCallback, useState } from "react";
import { IconoCheck, IconoMapa } from "./iconos";
import { centroDe } from "../data/mapaCiudades";
import { useCerrarConAtras } from "../lib/ruta";

// El mapa pesa bastante: se descarga solo al abrir el selector.
const SelectorPunto = lazy(() => import("./mapa/SelectorPunto"));

// Botón que abre el mapa para marcar el punto exacto. punto = [lng, lat] o null.
export default function CampoUbicacion({ ciudad, punto, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarConAtras(abierto, cerrar);

  return (
    <>
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#15130f] px-3 text-[15px]">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex flex-1 items-center gap-2 py-2.5 text-left rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          {punto ? (
            <IconoCheck className="w-5 h-5 shrink-0 text-emerald-300" />
          ) : (
            <IconoMapa className="w-5 h-5 shrink-0 text-[#e8b65a]" />
          )}
          <span className={punto ? "text-zinc-100" : "text-[#e8b65a]"}>
            {punto ? "Punto marcado · Ajustar" : "Elegir punto en el mapa"}
          </span>
        </button>
        {punto && (
          <button
            type="button"
            onClick={() => onCambiar(null)}
            className="py-2.5 text-sm text-zinc-400 hover:text-white rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
          >
            Quitar
          </button>
        )}
      </div>

      {abierto && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#0d0c0a] text-zinc-400 flex items-center justify-center">
              Cargando mapa…
            </div>
          }
        >
          <SelectorPunto
            centro={centroDe(ciudad)}
            punto={punto}
            onCerrar={cerrar}
            onElegir={(nuevo) => {
              onCambiar(nuevo);
              cerrar();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
