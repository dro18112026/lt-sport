import { useCallback, useState } from "react";
import Cancha from "./Cancha";
import { EncabezadoPantalla, Pestanas } from "./piezas";
import { COLORES, NOMBRE_EQUIPO, ajustesDe, colorDe, emparejar, formacionesDe, intercambiar, mezclar, porLado, repartir } from "../lib/equipos";
import { claseOpcion, clasePrincipal, claseSecundario } from "../lib/estilos";
import { nombreCorto } from "../lib/formato";
import { useAntesDeSalir, useCerrarConAtras } from "../lib/ruta";

const LADOS = ["local", "visit"];

function SelectorColor({ lado, valor, onCambiar }) {
  return (
    <div role="group" aria-label={`Color del ${NOMBRE_EQUIPO[lado]}`} className="mt-4">
      <p className="text-[15px] text-zinc-200">
        {NOMBRE_EQUIPO[lado]}: <span className="text-zinc-400">{colorDe(valor).nombre}</span>
      </p>
      <div className="mt-2 flex justify-between">
        {COLORES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onCambiar(c.id)}
            aria-label={c.nombre}
            aria-pressed={valor === c.id}
            className={`h-11 w-11 rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e8b65a] ${
              valor === c.id ? "border-[#0b0a08] ring-3 ring-[#e8b65a]" : "border-white/30"
            }`}
            style={{ background: c.fondo }}
          />
        ))}
      </div>
    </div>
  );
}

// onGuardar(ajustes, equipos) devuelve un mensaje de error, o null si salió bien.
export default function GestionEquipos({ partido, participantes, onGuardar, onVolver }) {
  const cantidad = porLado(partido);
  const [equipos, setEquipos] = useState(() => repartir(participantes, cantidad));
  const [ajustes, setAjustes] = useState(() => ajustesDe(partido));
  const [pestana, setPestana] = useState("equipos"); // "equipos" | "formacion"
  const [lado, setLado] = useState("local"); // equipo que se ve en "Formación"
  const [elegido, setElegido] = useState(null); // { equipo, puesto }
  useCerrarConAtras(elegido !== null, () => setElegido(null));
  const [hayCambios, setHayCambios] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  // También con el botón "atrás" del teléfono.
  useAntesDeSalir(hayCambios, useCallback(() => setSaliendo(true), []));

  const cambiarEquipos = (nuevos) => {
    setEquipos(nuevos);
    setElegido(null);
    setHayCambios(true);
  };

  const ajustar = (equipo, campo, valor) => {
    setAjustes((a) => {
      const nuevos = { ...a, [equipo]: { ...a[equipo], [campo]: valor } };
      // Los equipos no pueden ir del mismo color: si lo usa el otro, se intercambian.
      const otro = equipo === "local" ? "visit" : "local";
      if (campo === "color" && a[otro].color === valor) nuevos[otro] = { ...a[otro], color: a[equipo].color };
      return nuevos;
    });
    setHayCambios(true);
  };

  // Primer toque: elige a un jugador. Segundo: lo lleva a ese puesto.
  const tocar = (lugar) => {
    if (!elegido) {
      if (equipos[lugar.equipo][lugar.puesto]) setElegido(lugar);
      return;
    }
    if (elegido.equipo === lugar.equipo && elegido.puesto === lugar.puesto) setElegido(null);
    else cambiarEquipos(intercambiar(equipos, elegido, lugar));
  };

  const guardar = async () => {
    setEnviando(true);
    setError("");
    const mensaje = await onGuardar(ajustes, equipos);
    if (mensaje) {
      setError(mensaje);
      setEnviando(false);
      setSaliendo(false);
    }
  };

  const jugador = elegido && equipos[elegido.equipo][elegido.puesto];
  const desnivel = Math.abs(equipos.local.filter(Boolean).length - equipos.visit.filter(Boolean).length) > 1;

  return (
    <div className="min-h-screen bg-[#0b0a08] text-white font-display">
      <main className="max-w-md mx-auto px-5 pt-6 pb-44">
        <EncabezadoPantalla
          titulo="Gestión de equipos"
          etiquetaVolver="Volver al partido"
          onVolver={() => (hayCambios ? setSaliendo(true) : onVolver())}
        />

        <Pestanas
          etiqueta="Qué gestionar"
          activa={pestana}
          onCambiar={(p) => {
            setPestana(p);
            setElegido(null);
          }}
          opciones={[
            { id: "equipos", titulo: "Equipos" },
            { id: "formacion", titulo: "Formación" },
          ]}
        />

        {pestana === "equipos" ? (
          <>
            <p aria-live="polite" className="my-3 min-h-10 text-center text-sm text-zinc-300">
              {jugador
                ? `Toca dónde va ${nombreCorto(jugador.profiles?.full_name)}: un puesto libre u otro jugador para cambiarlos.`
                : "Toca a un jugador y luego el puesto al que quieres moverlo."}
            </p>
            <Cancha deporte={partido.sport} equipos={equipos} ajustes={ajustes} elegido={elegido} onTocar={tocar} />

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => cambiarEquipos(mezclar(equipos))} disabled={participantes.length < 2} className={`${claseSecundario} min-h-11 disabled:opacity-40`}>
                Mezclar equipos
              </button>
              <button type="button" onClick={() => cambiarEquipos(emparejar(equipos))} disabled={!desnivel} className={`${claseSecundario} min-h-11 disabled:opacity-40`}>
                Emparejar
              </button>
            </div>

            <section className="mt-7">
              <h2 className="text-lg font-medium">Color de cada equipo</h2>
              {LADOS.map((l) => (
                <SelectorColor key={l} lado={l} valor={ajustes[l].color} onCambiar={(c) => ajustar(l, "color", c)} />
              ))}
            </section>
          </>
        ) : (
          <>
            <div role="group" aria-label="Elegir equipo" className="my-4 grid grid-cols-2 gap-2">
              {LADOS.map((l) => (
                <button key={l} type="button" onClick={() => setLado(l)} aria-pressed={lado === l} className={`${claseOpcion(lado === l)} min-h-11`}>
                  {NOMBRE_EQUIPO[l]}
                </button>
              ))}
            </div>
            <h2 className="text-lg font-medium">Formación del {NOMBRE_EQUIPO[lado]}</h2>
            <p className="text-sm text-zinc-400">Se cuenta desde el arco propio hacia adelante.</p>
            <div className="mt-3 mb-4 grid grid-flow-col auto-cols-fr gap-2">
              {formacionesDe(cantidad).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => ajustar(lado, "formacion", f)}
                  aria-pressed={ajustes[lado].formacion === f}
                  className={`${claseOpcion(ajustes[lado].formacion === f)} min-h-11`}
                >
                  {f}
                </button>
              ))}
            </div>
            <Cancha deporte={partido.sport} equipos={equipos} ajustes={ajustes} solo={lado} camisetas />
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-white/5 bg-[#100f0c]">
        <div className="max-w-md mx-auto px-5 pt-3 pb-6">
          {error && <p role="alert" className="mb-2 text-center text-sm text-red-300">{error}</p>}
          {saliendo && <p role="alert" className="mb-2 text-center text-[15px]">Tienes cambios sin guardar.</p>}
          <div className="flex gap-2">
            {saliendo && (
              <button type="button" onClick={onVolver} disabled={enviando} className={`${claseSecundario} flex-1`}>
                Salir sin guardar
              </button>
            )}
            <button type="button" onClick={guardar} disabled={!hayCambios || enviando} className={`${clasePrincipal} flex-1`}>
              {enviando ? "Guardando…" : saliendo ? "Guardar" : "Guardar equipos"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
