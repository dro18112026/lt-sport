import { useMemo, useState } from "react";
import { IconoLupa } from "./iconos";
import { EncabezadoPantalla, FiltroDeportes, FondoFoto, SinResultados, TarjetaPartido } from "./piezas";
import { fotoRed } from "../lib/fotos";
import { cumpleFiltro, normalizar, ordenarPorFecha } from "../lib/deportes";

export default function Explorar({ partidos, usuarioId, onVolver, onAbrir, onCrear }) {
  const [filtro, setFiltro] = useState("todos");
  const [ciudad, setCiudad] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const ciudades = useMemo(
    () => [...new Set(partidos.map((p) => p.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [partidos]
  );

  const visibles = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    const encontrados = partidos
      .filter((p) => cumpleFiltro(filtro, p.sport))
      .filter((p) => !ciudad || p.city === ciudad)
      .filter((p) => !texto || normalizar(`${p.sport} ${p.location_text} ${p.city}`).includes(texto));
    return ordenarPorFecha(encontrados, "match_date");
  }, [partidos, filtro, ciudad, busqueda]);

  const limpiar = () => {
    setFiltro("todos");
    setCiudad("");
    setBusqueda("");
  };

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={fotoRed} />
      <main className="relative max-w-md mx-auto px-5 pt-6 pb-8">
        <EncabezadoPantalla titulo="Explorar partidos" onVolver={onVolver} />

        <label className="mt-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1a1815] px-4 py-3 focus-within:border-[#e8b65a]/60">
          <IconoLupa className="w-5 h-5 shrink-0 text-zinc-400" />
          <span className="sr-only">Buscar partidos</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por lugar o deporte..."
            className="min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-zinc-400 outline-none"
          />
        </label>

        <FiltroDeportes filtro={filtro} onCambiar={setFiltro} className="mt-4 -mx-5 px-5" />

        <div className="mt-5 flex items-center justify-between gap-3 text-sm text-zinc-400">
          <p aria-live="polite">
            {visibles.length === 1 ? "1 partido" : `${visibles.length} partidos`}
          </p>
          {ciudades.length > 1 && (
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
          )}
        </div>

        {visibles.length > 0 ? (
          <ul className="mt-4 space-y-4">
            {visibles.map((p) => (
              <li key={p.id}>
                <TarjetaPartido
                  partido={p}
                  nota={p.creator_id === usuarioId ? "Lo organizas tú" : ""}
                  onAbrir={onAbrir}
                />
              </li>
            ))}
          </ul>
        ) : partidos.length > 0 ? (
          <SinResultados texto="Ningún partido coincide con tu búsqueda." boton="Ver todos" onClick={limpiar} />
        ) : (
          <SinResultados texto="No hay partidos próximos por ahora." boton="Crear nuevo partido" onClick={onCrear} />
        )}
      </main>
    </div>
  );
}
