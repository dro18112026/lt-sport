import { Suspense, lazy } from "react";
import Campana from "../components/Campana";
import HomeJugador from "../components/HomeJugador";
import { partidosProximos } from "../datos/partidos";
import { recintosActivos } from "../datos/recintos";
import { useCarga } from "../lib/carga";
import { ir, volver } from "../lib/ruta";

// El mapa (MapLibre) pesa bastante: se descarga solo al abrir esa pantalla.
const SeccionMapa = lazy(() => import("../components/mapa/SeccionMapa"));

export function PaginaInicio({ usuario, zona, onZona, acciones, navegacion, onCerrarSesion }) {
  const lugar = [zona.ciudad, ...(zona.punto ?? []).map((n) => n.toFixed(3))].join("/");
  const carga = useCarga(`inicio-${usuario.id}-${lugar}`, () => partidosProximos(zona));

  return (
    <HomeJugador
      partidos={(carga.datos ?? []).filter((p) => p.creator_id !== usuario.id)} // los propios están en "Mis partidos"
      carga={carga}
      zona={zona}
      onZona={onZona}
      navegacion={navegacion}
      campana={<Campana usuarioId={usuario.id} />}
      onVerMapa={() => ir("/mapa")}
      onCrearPartido={acciones.crearPartido}
      onAbrirPartido={acciones.abrirPartido}
      onBuscarCancha={() => ir("/canchas")}
      onCerrarSesion={onCerrarSesion}
    />
  );
}

export function PaginaMapa({ usuario, zona, acciones, navegacion }) {
  const partidos = useCarga("proximos", () => partidosProximos());
  const recintos = useCarga("recintos", recintosActivos);

  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 bg-[#0d0c0a] text-zinc-400 font-display flex items-center justify-center">
          Cargando mapa…
        </div>
      }
    >
      <SeccionMapa
        zona={zona}
        partidos={(partidos.datos ?? []).filter((p) => p.creator_id !== usuario.id)}
        recintos={recintos.datos ?? []}
        error={partidos.error || recintos.error}
        onVolver={() => volver("/")}
        onInicio={navegacion.onInicio}
        onPerfil={navegacion.onPerfil}
        onCrearPartido={acciones.crearPartido}
        onAbrirPartido={acciones.abrirPartido}
        onVerRecinto={acciones.verRecinto}
      />
    </Suspense>
  );
}
