import { EncabezadoPantalla, FondoFoto, Pestanas, SinResultados, TarjetaPartido } from "./piezas";
import { fotoEquipo } from "../lib/fotos";
import { ordenarPorFecha } from "../lib/deportes";

export default function MisPartidos({
  organizo,
  juego,
  usuarioId,
  pestana,
  onPestana,
  onVolver,
  onAbrir,
  onCrear,
  onExplorar,
}) {
  const visibles = ordenarPorFecha(pestana === "organizo" ? organizo : juego, "match_date");

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={fotoEquipo} />
      <main className="relative max-w-md mx-auto px-5 pt-6 pb-8">
        <EncabezadoPantalla titulo="Mis partidos" onVolver={onVolver} />

        <Pestanas
          etiqueta="Elegir partidos"
          activa={pestana}
          onCambiar={onPestana}
          opciones={[
            { id: "organizo", titulo: "Organizo", cantidad: organizo.length },
            { id: "juego", titulo: "Juego", cantidad: juego.length },
          ]}
        />

        {visibles.length > 0 ? (
          <ul className="mt-5 space-y-4">
            {visibles.map((p) => (
              <li key={p.id}>
                <TarjetaPartido
                  partido={p}
                  nota={pestana === "juego" && p.creator_id === usuarioId ? "Lo organizas tú" : ""}
                  onAbrir={onAbrir}
                />
              </li>
            ))}
          </ul>
        ) : pestana === "organizo" ? (
          <SinResultados texto="Todavía no organizas ningún partido." boton="Crear nuevo partido" onClick={onCrear} />
        ) : (
          <SinResultados texto="Todavía no te unes a ningún partido." boton="Explorar partidos" onClick={onExplorar} />
        )}
      </main>
    </div>
  );
}
