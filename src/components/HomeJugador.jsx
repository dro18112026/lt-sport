import { useEffect, useMemo, useState } from "react";
import SelectorCiudad from "./SelectorCiudad";
import BarraInferior from "./BarraInferior";
import { FiltroDeportes, FondoFoto } from "./piezas";
import { IconoChevron, IconoMas, IconoPin } from "./iconos";
import {
  ESTILO_DEPORTE,
  cumpleFiltro,
  etiquetaDia,
  tipoDeporte,
} from "../lib/deportes";
import { fotoEquipo } from "../lib/fotos";
import { ciudadCercana } from "../data/mapaCiudades";
import { distanciaMetros, pedirUbicacion, puntoDe, textoDistancia } from "../lib/geo";

// Ciudades del selector. A futuro: las más usadas por el jugador.
const CIUDADES = ["Temuco", "Quellón", "Valdivia"];

/* ----------------------- Piezas compartidas ----------------------- */

function Encabezado({ zona, campana, onCambiarCiudad, onUbicarme }) {
  return (
    <header className="flex items-center justify-between">
      <SelectorCiudad
        ciudades={CIUDADES}
        ciudad={zona.ciudad}
        ubicado={Boolean(zona.punto)}
        onCambiar={onCambiarCiudad}
        onUbicarme={onUbicarme}
      />
      {campana}
    </header>
  );
}

function TarjetaPartido({ partido, metros, onAbrir }) {
  const estilo = ESTILO_DEPORTE[tipoDeporte(partido.sport)];
  const jugadores = partido.match_participants?.length ?? 0;

  return (
    <button
      onClick={() => onAbrir(partido)}
      className="snap-start shrink-0 w-[150px] text-left rounded-2xl overflow-hidden bg-[#1a1815] border border-white/5 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
    >
      <div className="relative h-[100px]">
        <img
          src={estilo.foto}
          alt=""
          className="w-full h-full object-cover scale-110"
          loading="lazy"
        />
        {/* Sombra inferior para que la foto se funda con la tarjeta */}
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#1a1815] to-transparent" />
        <span
          className="absolute -bottom-3 left-3 w-7 h-7 rounded-full bg-[#1a1815] ring-1 ring-white/15 flex items-center justify-center text-sm"
          aria-hidden="true"
        >
          {estilo.emoji}
        </span>
      </div>

      <div className="px-3 pt-5 pb-3">
        <p className="text-[13px] text-zinc-100 truncate">
          {partido.sport} · {etiquetaDia(partido.match_date)}
          {partido.start_time ? ` · ${partido.start_time.slice(0, 5)}` : ""}
        </p>
        <p className="mt-1.5 flex items-center gap-1 text-[13px] text-zinc-400 truncate">
          <IconoPin className="w-3.5 h-3.5 shrink-0 text-[#e8b65a]" />
          <span className="truncate">{partido.location_text || partido.city}</span>
        </p>
        <p className="mt-1 text-[12px] text-zinc-400">
          {jugadores}/{partido.max_players} jugadores
          {metros != null && ` · a ${textoDistancia(metros)}`}
        </p>
      </div>
    </button>
  );
}

/* ---------------------------- Componente ---------------------------- */
export default function HomeJugador({
  partidos, // ya vienen filtrados por la zona
  carga, // { cargando, error, recargar }
  campana,
  zona, // { ciudad, punto }: punto solo si la persona compartió su ubicación
  onZona,
  onCrearPartido,
  navegacion,
  onAbrirPartido,
  onBuscarCancha,
  onVerMapa,
  onCerrarSesion,
}) {
  const [filtro, setFiltro] = useState("todos");

  // Devuelve un mensaje de error, o null si salió bien.
  const ubicarme = async () => {
    try {
      const punto = await pedirUbicacion();
      const ciudad = ciudadCercana(punto);
      if (!ciudad) return "Todavía no tenemos ciudades cerca de donde estás.";
      onZona({ ciudad, punto });
      return null;
    } catch (e) {
      return e.message;
    }
  };

  // Si ya dio permiso antes, se ubica solo. Si no, espera a que lo pida:
  // un aviso de permisos apenas se abre la app suele rechazarse.
  useEffect(() => {
    if (zona.elegida) return;
    let vigente = true;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => (p.state === "granted" ? pedirUbicacion() : null))
      .then((punto) => {
        const ciudad = punto && ciudadCercana(punto);
        if (vigente && ciudad) onZona({ ciudad, punto });
      })
      .catch(() => {}); // sin ubicación se queda la ciudad del perfil
    return () => {
      vigente = false;
    };
  }, [zona.elegida, onZona]);

  // Partidos del deporte elegido: los más cercanos primero si se conoce la
  // ubicación, y si no, en orden de fecha.
  const visibles = useMemo(() => {
    return partidos
      .filter((p) => cumpleFiltro(filtro, p.sport))
      .map((p) => {
        const punto = puntoDe(p);
        return { partido: p, metros: zona.punto && punto ? distanciaMetros(zona.punto, punto) : null };
      })
      // Con dos sin distancia la resta no es un número: quedan como venían.
      .sort((a, b) => (a.metros ?? Infinity) - (b.metros ?? Infinity) || 0);
  }, [partidos, filtro, zona.punto]);

  const encabezado = (
    <Encabezado
      campana={campana}
      zona={zona}
      onCambiarCiudad={(ciudad) => onZona({ ciudad, punto: null })}
      onUbicarme={ubicarme}
    />
  );

  /* ----------------------------- Inicio ----------------------------- */
  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={fotoEquipo} alto="h-72" posicion="center 30%" />
      {/* Brillo cálido de fondo */}
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(232,182,90,0.10),transparent_60%)]"
        aria-hidden="true"
      />

      <main className="relative max-w-md mx-auto px-6 pt-8 pb-32">
        {encabezado}

        <h1 className="mt-20 text-[32px] leading-tight font-medium">
          <span className="text-zinc-100">¡Encuentra tu</span>
          <br />
          <span className="font-bold bg-gradient-to-r from-[#f6cf86] to-[#d99a3e] bg-clip-text text-transparent">
            próximo equipo!
          </span>
        </h1>

        {/* Filtros por deporte */}
        <FiltroDeportes filtro={filtro} onCambiar={setFiltro} className="mt-6 -mx-6 px-6" />

        {/* Partidos cercanos */}
        <section className="mt-8" aria-labelledby="titulo-cercanos">
          <div className="flex items-center justify-between">
            <h2 id="titulo-cercanos" className="flex items-center gap-2 text-lg font-medium">
              <IconoPin className="w-5 h-5 text-[#e8b65a]" />
              {zona.punto ? "Partidos cerca de ti" : `Partidos en ${zona.ciudad}`}
            </h2>
            <button
              onClick={onVerMapa}
              className="-my-2 min-h-11 flex items-center gap-1 text-[15px] text-[#e8b65a] hover:text-[#f6cf86] focus-visible:outline-2 focus-visible:outline-[#e8b65a] rounded"
            >
              Ver mapa
              <IconoChevron dir="right" className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 -mx-6 px-6 flex gap-3 overflow-x-auto snap-x scroll-pl-6 sin-scroll pb-2">
            {carga.cargando && (
              <p className="text-zinc-400 text-sm py-10">Buscando partidos…</p>
            )}

            {!carga.cargando && visibles.length === 0 && (
              <div className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-center">
                <p role={carga.error ? "alert" : undefined} className="text-zinc-300">
                  {carga.error ||
                    (filtro === "todos"
                      ? `No hay partidos de otros jugadores en ${zona.ciudad} por ahora.`
                      : `No hay partidos de ese deporte en ${zona.ciudad} por ahora.`)}
                </p>
                <button
                  onClick={carga.error ? carga.recargar : navegacion.onExplorar}
                  className="mt-2 min-h-11 px-2 text-[15px] text-[#e8b65a] hover:text-[#f6cf86] focus-visible:outline-2 focus-visible:outline-[#e8b65a] rounded"
                >
                  {carga.error ? "Reintentar" : "Ver en otras ciudades"}
                </button>
              </div>
            )}

            {!carga.cargando &&
              visibles.map(({ partido, metros }) => (
                <TarjetaPartido key={partido.id} partido={partido} metros={metros} onAbrir={onAbrirPartido} />
              ))}
          </div>
        </section>

        {/* Acción principal */}
        <button
          onClick={() => onCrearPartido()}
          className="mt-8 w-full flex items-center justify-center gap-3 py-4 rounded-2xl border border-[#e8b65a]/50 bg-gradient-to-b from-[#2a2316] to-[#17140f] text-[#f6cf86] text-lg shadow-[0_0_30px_-10px_rgba(232,182,90,0.5)] hover:border-[#e8b65a] focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          <IconoMas className="w-6 h-6" />
          Crear nuevo partido
        </button>

        <button
          onClick={onBuscarCancha}
          className="mt-3 w-full py-3.5 rounded-2xl bg-[#1a1815] border border-white/5 text-[15px] text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          Buscar cancha
        </button>

        <button
          onClick={onCerrarSesion}
          className="mt-4 min-h-11 w-full text-sm text-zinc-400 hover:text-zinc-300"
        >
          Cerrar sesión
        </button>
      </main>

      <BarraInferior activo="inicio" navegacion={navegacion} />
    </div>
  );
}
