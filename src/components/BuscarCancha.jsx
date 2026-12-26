import { useMemo, useState } from "react";
import { IconoChevron, IconoLupa, IconoRuta } from "./iconos";
import { EncabezadoPantalla, FiltroDeportes, FondoFoto, FotoDeporte, SinResultados } from "./piezas";
import { fotoCanchaNoche } from "../lib/fotos";
import { listarLugares } from "../data/lugares";
import { cumpleFiltro, normalizar } from "../lib/deportes";
import { claseSecundario } from "../lib/estilos";
import { formatoCLP } from "../lib/formato";
import { distanciaMetros, enlaceComoLlegar, textoDistancia } from "../lib/geo";

function TarjetaLugar({ lugar, onVerCanchas, onCrearPartido }) {
  const precios = (lugar.recinto?.courts ?? []).filter((c) => c.is_active).map((c) => c.price_per_hour);

  return (
    <article className="rounded-2xl border border-white/10 bg-[#1a1815] p-4">
      <div className="flex gap-4">
        <FotoDeporte deporte={lugar.deportes[0]} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-medium leading-snug break-words">{lugar.nombre}</h2>
          <p className="mt-0.5 text-sm text-zinc-400 break-words">
            {[lugar.direccion, lugar.ciudad].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            {[lugar.deportes.join(", "), lugar.metros != null && `a ${textoDistancia(lugar.metros)}`].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      {lugar.recinto && (
        <button
          onClick={() => onVerCanchas(lugar.recinto)}
          className="mt-4 flex w-full items-center justify-between rounded-xl bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] px-4 py-2.5 text-[15px] font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b65a]"
        >
          Ver canchas
          <span className="flex items-center gap-1 font-medium">
            {precios.length > 0 && `desde ${formatoCLP(Math.min(...precios))}`}
            <IconoChevron dir="right" className="w-4 h-4" />
          </span>
        </button>
      )}
      <div className={`flex gap-2 ${lugar.recinto ? "mt-2" : "mt-4"}`}>
        {lugar.punto && (
          <a
            href={enlaceComoLlegar(lugar.punto)}
            target="_blank"
            rel="noreferrer"
            className={`${claseSecundario} flex flex-1 items-center justify-center gap-2`}
          >
            <IconoRuta className="w-5 h-5 text-[#e8b65a]" />
            Cómo llegar
          </a>
        )}
        <button
          onClick={() => onCrearPartido({ nombre: lugar.nombre, ciudad: lugar.ciudad, punto: lugar.punto })}
          className={`${claseSecundario} flex-1`}
        >
          Crear partido
        </button>
      </div>
    </article>
  );
}

// zona = { ciudad, punto }: la ciudad elegida en el inicio y, si la compartió, la ubicación.
export default function BuscarCancha({ recintos, zona, onVolver, onVerCanchas, onCrearPartido }) {
  const todos = useMemo(() => listarLugares(recintos), [recintos]);
  const ciudades = useMemo(
    () => [...new Set(todos.map((l) => l.ciudad).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [todos]
  );
  const [ciudad, setCiudad] = useState(ciudades.includes(zona.ciudad) ? zona.ciudad : "");
  const [filtro, setFiltro] = useState("todos");
  const [busqueda, setBusqueda] = useState("");

  const visibles = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    return todos
      .filter((l) => !ciudad || l.ciudad === ciudad)
      .filter((l) => filtro === "todos" || l.deportes.some((d) => cumpleFiltro(filtro, d)))
      .filter((l) => !texto || normalizar([l.nombre, l.direccion, l.ciudad, ...l.deportes].join(" ")).includes(texto))
      .map((l) => ({ ...l, metros: zona.punto && l.punto ? distanciaMetros(zona.punto, l.punto) : null }))
      .sort((a, b) => (a.metros ?? Infinity) - (b.metros ?? Infinity) || a.nombre.localeCompare(b.nombre, "es"));
  }, [todos, ciudad, filtro, busqueda, zona.punto]);

  // Primero lo que se puede reservar aquí mismo.
  const grupos = [
    { titulo: "Reserva desde la app", lugares: visibles.filter((l) => l.recinto) },
    { titulo: "Otras canchas conocidas", lugares: visibles.filter((l) => !l.recinto) },
  ].filter((g) => g.lugares.length > 0);

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={fotoCanchaNoche} />
      <main className="relative max-w-md mx-auto px-5 pt-6 pb-8">
        <EncabezadoPantalla titulo="Buscar cancha" onVolver={onVolver} />

        <label className="mt-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1a1815] px-4 py-3 focus-within:border-[#e8b65a]/60">
          <IconoLupa className="w-5 h-5 shrink-0 text-zinc-400" />
          <span className="sr-only">Buscar canchas</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o dirección..."
            className="min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-zinc-400 outline-none"
          />
        </label>

        <FiltroDeportes filtro={filtro} onCambiar={setFiltro} className="mt-4 -mx-5 px-5" />

        <div className="mt-5 flex items-center justify-between gap-3 text-sm text-zinc-400">
          <p aria-live="polite">{visibles.length === 1 ? "1 lugar" : `${visibles.length} lugares`}</p>
          <select
            value={ciudad}
            onChange={(e) => setCiudad(e.target.value)}
            aria-label="Ciudad"
            className="rounded-full border border-white/10 bg-[#1a1815] px-3 py-1.5 text-zinc-200 outline-none focus-visible:outline-2 focus-visible:outline-[#e8b65a] [color-scheme:dark]"
          >
            <option value="">Todas las ciudades</option>
            {ciudades.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {grupos.map((g) => (
          <section key={g.titulo} className="mt-5">
            <h2 className="text-lg font-medium">{g.titulo}</h2>
            <ul className="mt-3 space-y-4">
              {g.lugares.map((l) => (
                <li key={l.id}>
                  <TarjetaLugar lugar={l} onVerCanchas={onVerCanchas} onCrearPartido={onCrearPartido} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        {visibles.length === 0 && (
          <SinResultados
            texto="No encontramos canchas con esa búsqueda."
            boton="Ver todas"
            onClick={() => {
              setCiudad("");
              setFiltro("todos");
              setBusqueda("");
            }}
          />
        )}
      </main>
    </div>
  );
}
