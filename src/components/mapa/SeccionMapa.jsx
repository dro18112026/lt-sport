import { useMemo, useState } from "react";
import MapaLibre from "./MapaLibre";
import Creditos from "./Creditos";
import { CIUDADES_MAPA, RADIO_CIUDAD_M, ZOOM_CIUDAD, centroDe, ciudadDelMapa } from "../../data/mapaCiudades";
import { armarLugares } from "../../data/lugares";
import { DEPORTES, cumpleFiltro, etiquetaDia, normalizar } from "../../lib/deportes";
import { distanciaMetros, enlaceComoLlegar, pedirUbicacion, textoDistancia } from "../../lib/geo";
import { IconoCasa, IconoCerrar, IconoChevron, IconoLupa, IconoMas, IconoMira, IconoPersona, IconoRuta } from "../iconos";
import { useCerrarConAtras } from "../../lib/ruta";

const IconoFiltros = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </svg>
);

const vistaDe = (ciudad) => ({ centro: centroDe(ciudad), zoom: ZOOM_CIUDAD });

// Ciudad del mapa en la que cae un punto, si alguna.
const ciudadQueCubre = (punto) =>
  CIUDADES_MAPA.find((c) => distanciaMetros(centroDe(c), punto) <= RADIO_CIUDAD_M);

export default function SeccionMapa({
  zona,
  partidos,
  recintos,
  error, // si no se pudieron cargar los partidos o los recintos
  onVolver,
  onInicio,
  onPerfil,
  onCrearPartido,
  onAbrirPartido,
  onVerRecinto,
}) {
  const [ciudad, setCiudad] = useState(
    () => (zona.punto && ciudadQueCubre(zona.punto)) || ciudadDelMapa(zona.ciudad) || CIUDADES_MAPA[0]
  );
  const [vista, setVista] = useState(() =>
    zona.punto && ciudadQueCubre(zona.punto) ? { centro: zona.punto, zoom: 14 } : vistaDe(ciudad)
  );
  const [filtro, setFiltro] = useState("todos");
  const [verFiltros, setVerFiltros] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const [yo, setYo] = useState(zona.punto); // ubicación real, solo si la persona la comparte
  const [ubicando, setUbicando] = useState(false);
  const [aviso, setAviso] = useState("");

  const todos = useMemo(() => armarLugares(recintos, partidos), [recintos, partidos]);

  // Lugares de la ciudad elegida. Con ubicación: del más cercano al más lejano.
  // Sin ella: primero los que tienen partidos.
  const lugares = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    const centro = centroDe(ciudad);
    return todos
      .filter((l) => distanciaMetros(centro, l.punto) <= RADIO_CIUDAD_M)
      .filter(
        (l) =>
          filtro === "todos" ||
          [...l.deportes, ...l.partidos.map((p) => p.sport)].some((d) => cumpleFiltro(filtro, d))
      )
      .filter(
        (l) =>
          !texto ||
          normalizar([l.nombre, l.direccion, ...l.deportes, ...l.partidos.map((p) => p.sport)].join(" ")).includes(texto)
      )
      .map((l) => ({ ...l, metros: distanciaMetros(yo ?? centro, l.punto) }))
      .sort((a, b) => (yo ? 0 : b.partidos.length - a.partidos.length) || a.metros - b.metros);
  }, [todos, ciudad, filtro, busqueda, yo]);

  // La tarjeta aparece solo al tocar una cancha.
  const seleccionado = lugares.find((l) => l.id === seleccionadoId);
  useCerrarConAtras(Boolean(seleccionado), () => setSeleccionadoId(null));
  useCerrarConAtras(verFiltros, () => setVerFiltros(false));
  // Al buscar, el mapa se mueve hasta el primer resultado.
  const enfocado = seleccionado ?? (busqueda.trim() ? lugares[0] : undefined);

  const cambiarCiudad = (c) => {
    setCiudad(c);
    setVista(vistaDe(c));
    setSeleccionadoId(null);
    setAviso("");
  };

  const ubicarme = async () => {
    setUbicando(true);
    setAviso("");
    try {
      const punto = await pedirUbicacion();
      setYo(punto);
      setSeleccionadoId(null);
      const cerca = ciudadQueCubre(punto);
      if (cerca) {
        setCiudad(cerca);
        setVista({ centro: punto, zoom: 14 });
      } else {
        setAviso("Estás fuera de Temuco y Quellón, por ahora las únicas ciudades del mapa.");
      }
    } catch (e) {
      setAviso(e.message);
    }
    setUbicando(false);
  };

  return (
    <div className="fixed inset-0 bg-[#0d0c0a] text-white font-display overflow-hidden">
      {/* Mapa de fondo */}
      <MapaLibre
        vista={vista}
        lugares={lugares}
        yo={yo}
        seleccionadoId={seleccionado?.id}
        enfocado={enfocado}
        onSeleccionar={setSeleccionadoId}
      />

      {/* Parte de arriba: título, buscador, ciudades y filtros */}
      <div className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-[#0d0c0a] via-[#0d0c0a]/85 to-transparent pb-8">
        <div className="max-w-md mx-auto px-5 pt-6">
          <header className="flex items-center justify-between">
            <button
              onClick={onVolver}
              aria-label="Volver al inicio"
              className="-ml-2 p-2 rounded-full text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
            >
              <IconoChevron dir="left" className="w-6 h-6" />
            </button>
            <h1 className="text-xl font-medium">Mapa</h1>
            <button
              onClick={() => setVerFiltros((v) => !v)}
              aria-label="Filtrar por deporte"
              aria-expanded={verFiltros}
              className={`-mr-2 p-2 rounded-full focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
                verFiltros || filtro !== "todos" ? "text-[#e8b65a]" : "text-zinc-200 hover:text-white"
              }`}
            >
              <IconoFiltros className="w-6 h-6" />
            </button>
          </header>

          <label className="mt-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1a1815]/90 backdrop-blur px-4 py-3 focus-within:border-[#e8b65a]/60">
            <IconoLupa className="w-5 h-5 text-zinc-400" />
            <span className="sr-only">Buscar en el mapa</span>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setSeleccionadoId(null);
              }}
              placeholder="Buscar en el mapa..."
              className="flex-1 bg-transparent text-[15px] text-white placeholder:text-zinc-400 outline-none"
            />
          </label>

          {/* Ciudades del mapa y ubicación */}
          <div className="mt-3 flex gap-2" role="group" aria-label="Ciudad del mapa">
            {CIUDADES_MAPA.map((c) => (
              <button
                key={c}
                onClick={() => cambiarCiudad(c)}
                aria-pressed={c === ciudad}
                className={`px-4 py-1.5 rounded-full text-sm backdrop-blur focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
                  c === ciudad
                    ? "bg-[#e8b65a] text-black font-semibold"
                    : "bg-[#1a1815]/80 border border-white/10 text-zinc-300"
                }`}
              >
                {c}
              </button>
            ))}
            <button
              onClick={ubicarme}
              disabled={ubicando}
              className="ml-auto flex items-center gap-1.5 rounded-full border border-white/10 bg-[#1a1815]/80 px-3 py-1.5 text-sm text-[#e8b65a] backdrop-blur focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
            >
              <IconoMira className="w-4 h-4" />
              {ubicando ? "Buscando…" : "Mi ubicación"}
            </button>
          </div>
          {(aviso || error) && (
            <p role="alert" className="mt-3 rounded-xl bg-[#1a1815]/95 px-3 py-2 text-sm text-[#f6cf86]">
              {aviso || error}
            </p>
          )}

          {/* Filtros por deporte (se abren con el botón de arriba) */}
          {verFiltros && (
            <div className="mt-3 flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#1a1815]/95 p-3">
              {DEPORTES.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    setFiltro(d.id);
                    setSeleccionadoId(null);
                  }}
                  aria-pressed={filtro === d.id}
                  className={`px-3 py-1.5 rounded-full text-sm focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
                    filtro === d.id
                      ? "bg-[#e8b65a] text-black font-semibold"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Parte de abajo: tarjeta del lugar + barra */}
      <div className="absolute inset-x-0 bottom-0 z-10 pointer-events-none">
        <div className="max-w-md mx-auto px-4 pb-8 pointer-events-auto">
          <Creditos className="mb-1 text-right" />
          {seleccionado && (
            <TarjetaLugar
              onCerrar={() => setSeleccionadoId(null)}
              lugar={seleccionado}
              conDistancia={Boolean(yo)}
              onAbrirPartido={onAbrirPartido}
              onCrear={() =>
                onCrearPartido({ nombre: seleccionado.nombre, ciudad: seleccionado.ciudad, punto: seleccionado.punto })
              }
              onVerCanchas={seleccionado.recinto ? () => onVerRecinto(seleccionado.recinto) : null}
            />
          )}
          {lugares.length === 0 && (
            <p className="rounded-2xl border border-white/10 bg-[#1a1815]/95 p-4 text-center text-zinc-300">
              No encontramos canchas con ese filtro en {ciudad}.
            </p>
          )}
        </div>

        <BarraMapa onInicio={onInicio} onCrear={() => onCrearPartido()} onPerfil={onPerfil} />
      </div>
    </div>
  );
}

const claseSecundario =
  "flex-1 rounded-xl border border-white/10 py-2.5 text-[15px] text-zinc-200 hover:border-[#e8b65a]/50 focus-visible:outline-2 focus-visible:outline-[#e8b65a]";

function TarjetaLugar({ lugar, conDistancia, onCerrar, onAbrirPartido, onCrear, onVerCanchas }) {
  const detalle = [lugar.direccion || lugar.ciudad, lugar.deportes.join(", ")].filter(Boolean).join(" · ");

  return (
    <article className="rounded-3xl border border-white/10 bg-[#1a1815]/95 backdrop-blur p-4 shadow-2xl shadow-black/60">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-medium leading-snug break-words">{lugar.nombre}</h2>
          <p className="mt-0.5 text-sm text-zinc-400 break-words">{detalle}</p>
        </div>
        <div className="flex shrink-0 items-start gap-2">
          {conDistancia && (
            <p className="text-right text-sm text-[#e8b65a]">
              {textoDistancia(lugar.metros)}
              <span className="block text-xs text-zinc-400">en línea recta</span>
            </p>
          )}
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="-mr-1 -mt-1 rounded-full p-1.5 text-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
          >
            <IconoCerrar className="w-5 h-5" />
          </button>
        </div>
      </div>

      {lugar.partidos.length > 0 && (
        <ul className="mt-3 max-h-28 overflow-y-auto divide-y divide-white/10 border-y border-white/10">
          {lugar.partidos.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => onAbrirPartido(p)}
                className="flex w-full items-center gap-2 py-2.5 text-left text-[15px] text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e8b65a]"
              >
                <span className="min-w-0 flex-1 truncate">
                  {p.sport} · {etiquetaDia(p.match_date)}
                  {p.start_time ? ` · ${p.start_time.slice(0, 5)}` : ""}
                </span>
                <span className="shrink-0 text-sm text-zinc-400">
                  {p.match_participants?.length ?? 0}/{p.max_players}
                </span>
                <IconoChevron dir="right" className="w-4 h-4 shrink-0 text-zinc-400" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <a
        href={enlaceComoLlegar(lugar.punto)}
        target="_blank"
        rel="noreferrer"
        className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] py-2.5 text-[15px] font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b65a]"
      >
        <IconoRuta className="w-5 h-5" />
        Cómo llegar
      </a>
      <div className="mt-2 flex gap-2">
        <button onClick={onCrear} className={claseSecundario}>Crear partido aquí</button>
        {onVerCanchas && <button onClick={onVerCanchas} className={claseSecundario}>Ver canchas</button>}
      </div>
    </article>
  );
}

// Barra inferior propia del mapa: "Explorar" se reemplaza por el botón "+".
function BarraMapa({ onInicio, onCrear, onPerfil }) {
  return (
    <nav
      aria-label="Navegación del mapa"
      className="pointer-events-auto bg-[#100f0c]/95 backdrop-blur border-t border-white/5"
    >
      <div className="max-w-md mx-auto grid grid-cols-3 items-end pt-2 pb-6">
        <button onClick={onInicio} className="flex flex-col items-center gap-1 text-zinc-400 hover:text-white">
          <IconoCasa className="w-6 h-6" />
          <span className="text-sm">Inicio</span>
        </button>

        <div className="flex justify-center">
          <button
            onClick={onCrear}
            aria-label="Crear nuevo partido"
            className="-mt-9 w-16 h-16 rounded-full bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] text-black flex items-center justify-center ring-[6px] ring-[#100f0c] shadow-[0_0_30px_-4px_rgba(232,182,90,0.6)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e8b65a]"
          >
            <IconoMas className="w-8 h-8" />
          </button>
        </div>

        <button onClick={onPerfil} className="flex flex-col items-center gap-1 text-zinc-400 hover:text-white">
          <IconoPersona className="w-6 h-6" />
          <span className="text-sm">Perfil</span>
        </button>
      </div>
    </nav>
  );
}
