import { useState } from "react";
import BarraInferior from "./BarraInferior";
import CampoUbicacion from "./CampoUbicacion";
import SelectorFechaHora from "./SelectorFechaHora";
import { IconoCalendario, IconoChevron, IconoMas, IconoPin } from "./iconos";
import { ESTILO_DEPORTE, etiquetaDia, tipoDeporte } from "../lib/deportes";
import { hoy, minutos, sumarDias, textoHora, yaEmpezo } from "../lib/horas";
import { FondoFoto } from "./piezas";
import { fotoRed } from "../lib/fotos";
import { formatoCLP, miles } from "../lib/formato";
import { puntoDe } from "../lib/geo";
import { chileRegions } from "../data/chileCities";
import { CANCHAS } from "../data/canchas";
import { useCerrarConAtras } from "../lib/ruta";

const OPCIONES_DEPORTE = ["Fútbol", "Fútbol 7", "Básquet", "Vóley", "Pádel", "Tenis"];
const MIN_JUGADORES = 2;
const MAX_JUGADORES = 30;

const IconoMenos = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M5 12h14" />
  </svg>
);

const IconoJugador = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden="true">
    <circle cx="10" cy="8" r="3.5" />
    <path d="M3.5 20a6.5 6.5 0 0 1 13 0M17 11l1.5 1.5L21 10" />
  </svg>
);

/* ---------- Indicador de 3 pasos que avanza al completar los campos ---------- */
function Pasos({ completos }) {
  // La línea dorada llega al punto 2 con 1 grupo listo y al 3 con 2 o más.
  const relleno = (Math.min(completos, 2) / 2) * 100;
  const terminado = completos === 3;

  return (
    <div className="mt-5 flex justify-center">
      <div className="relative w-40 h-3" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={completos} aria-label={`Pasos completados: ${completos} de 3`}>
        {/* Línea gris de fondo */}
        <div className="absolute top-1/2 left-1.5 right-1.5 h-px -translate-y-1/2 bg-zinc-700" />
        {/* Línea dorada que avanza */}
        <div className="absolute top-1/2 left-1.5 right-1.5 h-0.5 -translate-y-1/2">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#f6cf86] to-[#d99a3e] shadow-[0_0_8px_rgba(232,182,90,0.7)] transition-[width] duration-700 ease-out"
            style={{ width: `${relleno}%` }}
          />
        </div>
        {/* Los tres puntos */}
        {[0, 1, 2].map((i) => {
          const encendido = i <= completos;
          const esFinal = i === 2 && terminado;
          return (
            <span
              key={i}
              className={`absolute top-1/2 w-3 h-3 -translate-y-1/2 -translate-x-1/2 rounded-full transition-all duration-500 ease-out ${
                encendido
                  ? "bg-[#e8b65a] scale-100 shadow-[0_0_10px_rgba(232,182,90,0.8)]"
                  : "bg-zinc-600 scale-75"
              } ${esFinal ? "punto-listo" : ""}`}
              style={{ left: `calc(6px + ${i * 50}% - ${i * 6}px)`, transitionDelay: encendido ? "350ms" : "0ms" }}
            />
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Fila tipo "botón" que abre un panel (fecha, lugar) ---------- */
function FilaDesplegable({ id, icono: Icono, texto, vacio, accion, abierto, onToggle, children }) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        aria-controls={id}
        className="w-full flex items-center gap-3 rounded-2xl border border-white/10 bg-[#1f1c17] px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
      >
        <Icono className="w-5 h-5 shrink-0 text-zinc-300" />
        <span className={`flex-1 truncate text-[15px] ${vacio ? "text-zinc-400" : "text-zinc-100"}`}>
          {texto}
        </span>
        {accion ? (
          <span className="text-[15px] text-[#e8b65a]">{accion}</span>
        ) : (
          <IconoChevron dir={abierto ? "down" : "right"} className="w-5 h-5 text-zinc-400" />
        )}
      </button>

      {/* Panel con animación de altura (truco de grid 0fr -> 1fr) */}
      <div
        id={id}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          abierto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        {/* "inert": cerrado, sus campos no se pueden alcanzar con el teclado */}
        <div className="overflow-hidden" inert={!abierto}>
          <div className="pt-3 space-y-3">{children}</div>
        </div>
      </div>
    </div>
  );
}

const claseCampo =
  "w-full rounded-xl border border-white/10 bg-[#15130f] px-3 py-2.5 text-[15px] text-white outline-none focus:border-[#e8b65a]/60 [color-scheme:dark]";

// Valores con que parte el formulario al editar un partido.
const datosDe = (partido) => {
  const inicio = partido.start_time?.slice(0, 5) ?? "";
  const largo = inicio && partido.end_time ? (minutos(partido.end_time) - minutos(inicio) + 1440) % 1440 : 0;
  return {
    deporte: partido.sport,
    fecha: partido.match_date,
    inicio,
    duracion: largo || 60,
    ciudad: partido.city || "",
    lugar: partido.location_text || "",
    punto: puntoDe(partido),
    jugadores: partido.max_players,
    precio: partido.court_price == null ? "" : String(partido.court_price),
    descripcion: partido.description || "",
  };
};

/* ---------------------------- Pantalla ---------------------------- */
// Mismo día de la semana y hora que un partido anterior, en la próxima fecha que se pueda.
const proximaFecha = ({ fecha, inicio }) => {
  let nueva = sumarDias(fecha, 7);
  while (nueva < hoy() || (inicio && yaEmpezo(nueva, inicio))) nueva = sumarDias(nueva, 7);
  return nueva;
};

// Con "partido" edita ese partido; con "repetir" crea uno nuevo con sus datos.
export default function CrearPartido({
  partido = null,
  repetir = null,
  inscritos = 0, // al editar: no se puede bajar de los que ya entraron
  ciudadInicial,
  lugarInicial, // { nombre, ciudad, punto } al venir desde el mapa, o null
  onVolver,
  onPublicar,
  navegacion,
}) {
  const [iniciales] = useState(() => {
    if (partido) return datosDe(partido);
    if (!repetir) return null;
    const datos = datosDe(repetir);
    return { ...datos, fecha: proximaFecha(datos) };
  });
  const [invitar, setInvitar] = useState(true); // al repetir: avisar a quienes jugaron
  const [deporte, setDeporte] = useState(iniciales?.deporte ?? "");
  const [fecha, setFecha] = useState(iniciales?.fecha ?? "");
  const [inicio, setInicio] = useState(iniciales?.inicio ?? "");
  const [duracion, setDuracion] = useState(iniciales?.duracion ?? 60); // minutos
  const [ciudad, setCiudad] = useState(iniciales?.ciudad ?? (lugarInicial?.ciudad || ciudadInicial || ""));
  const [lugar, setLugar] = useState(iniciales?.lugar ?? (lugarInicial?.nombre || ""));
  const [punto, setPunto] = useState(iniciales?.punto ?? (lugarInicial?.punto || null)); // [lng, lat], opcional
  // Nombre de la cancha conocida que puso el punto ("" si lo marcó la persona).
  const [cancha, setCancha] = useState(iniciales?.lugar ?? (lugarInicial?.nombre || ""));
  const [jugadores, setJugadores] = useState(iniciales?.jugadores ?? 10);
  const [juego, setJuego] = useState(!partido); // quien crea también ocupa un cupo
  const [precio, setPrecio] = useState(iniciales?.precio ?? ""); // solo dígitos, en pesos
  const [descripcion, setDescripcion] = useState(iniciales?.descripcion ?? "");
  const [abierto, setAbierto] = useState(null); // "fecha" | "lugar" | null
  useCerrarConAtras(abierto !== null, () => setAbierto(null));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const minimo = Math.max(MIN_JUGADORES, inscritos);

  // Grupos de campos: cada uno completo enciende un punto más.
  const fin = inicio ? textoHora(minutos(inicio) + duracion) : "";
  const horarioValido = fecha && inicio && !yaEmpezo(fecha, inicio);
  const grupoCuando = Boolean(deporte && horarioValido);
  const grupoDonde = Boolean(ciudad && lugar.trim());
  const grupoQuienes = jugadores >= minimo && (precio !== "" || (partido && iniciales.precio === ""));
  const completos = [grupoCuando, grupoDonde, grupoQuienes].filter(Boolean).length;
  const listo = completos === 3;

  const conocidas = CANCHAS.filter((c) => c.ciudad === ciudad);

  const elegirCancha = (c) => {
    setLugar(c.nombre);
    setPunto(c.punto);
    setCancha(c.nombre);
  };

  // Otra comuna: el punto anterior ya no sirve.
  const cambiarCiudad = (valor) => {
    setCiudad(valor);
    setPunto(null);
    if (cancha) setLugar("");
    setCancha("");
  };

  // Si se cambia el nombre de una cancha conocida por otro, su punto deja de valer.
  // Agregarle algo ("Estadio El Alto, cancha 2") lo conserva.
  const escribirLugar = (valor) => {
    setLugar(valor);
    if (cancha && !valor.startsWith(cancha)) {
      setPunto(null);
      setCancha("");
    }
  };

  const marcarPunto = (nuevo) => {
    setPunto(nuevo);
    setCancha("");
  };

  const cuposLibres = jugadores - (partido ? inscritos : juego ? 1 : 0);

  const alternar = (panel) => setAbierto((a) => (a === panel ? null : panel));

  const textoFecha = fecha && inicio
    ? `${etiquetaDia(fecha)}, ${inicio} – ${fin}`
    : "Elige fecha y hora";

  const porJugador = precio && jugadores ? Math.ceil(Number(precio) / jugadores) : 0;

  const publicar = async () => {
    if (!listo || enviando) return;
    setEnviando(true);
    setError("");
    const mensajeError = await onPublicar({
      sport: deporte,
      city: ciudad,
      location_text: lugar.trim(),
      match_date: fecha,
      start_time: inicio,
      end_time: fin,
      max_players: jugadores,
      description: descripcion.trim(),
      precio: precio === "" ? null : Number(precio),
      juego,
      invitar: Boolean(repetir) && invitar,
      punto,
    });
    setEnviando(false);
    if (mensajeError) setError(mensajeError);
  };

  const estilo = deporte ? ESTILO_DEPORTE[tipoDeporte(deporte)] : null;

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display">
      <FondoFoto foto={estilo?.foto ?? fotoRed} />
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(232,182,90,0.08),transparent_60%)]"
        aria-hidden="true"
      />

      <main className="relative max-w-md mx-auto px-5 pt-6 pb-32">
        {/* Encabezado */}
        <button
          onClick={onVolver}
          aria-label="Volver"
          className="-ml-2 p-2 rounded-full text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          <IconoChevron dir="left" className="w-6 h-6" />
        </button>

        <h1 className="mt-1 text-center text-[28px] font-semibold">{partido ? "Editar partido" : repetir ? "Repetir partido" : "Crear partido"}</h1>
        <p className="mt-1 text-center text-sm text-zinc-400">
          {partido
            ? "Si cambias el día, la hora, el lugar o el precio, avisaremos a los inscritos."
            : repetir
            ? "Copiamos los datos del anterior. Revisa la fecha y publícalo."
            : "Organiza un encuentro deportivo con tu comunidad."}
        </p>

        {!partido && <Pasos completos={completos} />}

        {/* Tarjeta con los campos */}
        <section className="mt-6 rounded-3xl border border-white/10 bg-[#17150f]/90 p-5 space-y-5">
          {/* Deporte */}
          <div>
            <label htmlFor="cp-deporte" className="block text-[15px] text-zinc-200 mb-2">
              Deporte
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg" aria-hidden="true">
                {estilo?.emoji || "🏅"}
              </span>
              <select
                id="cp-deporte"
                value={deporte}
                disabled={Boolean(partido)}
                onChange={(e) => setDeporte(e.target.value)}
                className={`w-full appearance-none rounded-2xl border border-white/10 bg-[#1f1c17] pl-12 pr-10 py-3.5 text-[15px] outline-none focus-visible:outline-2 focus-visible:outline-[#e8b65a] [color-scheme:dark] ${
                  deporte ? "text-zinc-100" : "text-zinc-400"
                }`}
              >
                <option value="">Elige un deporte</option>
                {deporte && !OPCIONES_DEPORTE.includes(deporte) && <option value={deporte}>{deporte}</option>}
                {OPCIONES_DEPORTE.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <IconoChevron className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
            </div>
          </div>

          {/* Fecha y hora */}
          <div>
            <p className="text-[15px] text-zinc-200 mb-2">Fecha y hora</p>
            <FilaDesplegable
              id="cp-panel-fecha"
              icono={IconoCalendario}
              texto={textoFecha}
              vacio={!(fecha && inicio)}
              abierto={abierto === "fecha"}
              onToggle={() => alternar("fecha")}
            >
              <SelectorFechaHora
                fecha={fecha}
                inicio={inicio}
                duracion={duracion}
                onFecha={setFecha}
                onInicio={setInicio}
                onDuracion={setDuracion}
                onListo={() => setAbierto(null)}
              />
            </FilaDesplegable>
          </div>

          {/* Lugar */}
          <div>
            <p className="text-[15px] text-zinc-200 mb-2">Lugar</p>
            <FilaDesplegable
              id="cp-panel-lugar"
              icono={IconoPin}
              texto={lugar.trim() ? `${lugar.trim()}${ciudad ? ` · ${ciudad}` : ""}` : "Elige el lugar"}
              vacio={!lugar.trim()}
              accion={lugar.trim() ? "Cambiar" : "Elegir"}
              abierto={abierto === "lugar"}
              onToggle={() => alternar("lugar")}
            >
              <label className="block text-sm text-zinc-400">
                Comuna
                <select value={ciudad} onChange={(e) => cambiarCiudad(e.target.value)} className={`${claseCampo} mt-1`}>
                  <option value="">Elige una comuna</option>
                  {chileRegions.map((r) => (
                    <optgroup key={r.region} label={r.region}>
                      {r.cities.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {conocidas.length > 0 && (
                <div>
                  <p className="text-sm text-zinc-400">Canchas conocidas</p>
                  <div className="mt-2 flex gap-2 overflow-x-auto sin-scroll pb-1">
                    {conocidas.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => elegirCancha(c)}
                        aria-pressed={cancha === c.nombre}
                        className={`shrink-0 rounded-full border px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e8b65a] ${
                          cancha === c.nombre
                            ? "border-[#e8b65a] bg-[#e8b65a] text-black font-medium"
                            : "border-white/10 text-zinc-200 hover:border-[#e8b65a]/50"
                        }`}
                      >
                        {c.nombre}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <label className="block text-sm text-zinc-400">
                Cancha o recinto
                <input
                  value={lugar}
                  onChange={(e) => escribirLugar(e.target.value)}
                  placeholder="Ej: Parque Central"
                  className={`${claseCampo} mt-1 placeholder:text-zinc-400`}
                />
              </label>
              <CampoUbicacion ciudad={ciudad} punto={punto} onCambiar={marcarPunto} />
            </FilaDesplegable>
          </div>

          {/* Jugadores */}
          <div>
            <p className="text-[15px] text-zinc-200 mb-2" id="cp-jugadores">Jugadores</p>
            <div className="flex items-center gap-4">
              <div className="flex items-center rounded-2xl border border-white/10 bg-[#1f1c17] overflow-hidden" role="group" aria-labelledby="cp-jugadores">
                <button
                  type="button"
                  onClick={() => setJugadores((n) => Math.max(minimo, n - 1))}
                  disabled={jugadores <= minimo}
                  aria-label="Un jugador menos"
                  className="w-12 h-12 flex items-center justify-center text-[#e8b65a] disabled:text-zinc-600 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
                >
                  <IconoMenos className="w-5 h-5" />
                </button>
                <span className="w-11 text-center text-lg tabular-nums" aria-live="polite">{jugadores}</span>
                <button
                  type="button"
                  onClick={() => setJugadores((n) => Math.min(MAX_JUGADORES, n + 1))}
                  disabled={jugadores >= MAX_JUGADORES}
                  aria-label="Un jugador más"
                  className="w-12 h-12 flex items-center justify-center bg-[#e8b65a]/15 border-l border-[#e8b65a]/30 text-[#e8b65a] disabled:text-zinc-600 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
                >
                  <IconoMas className="w-5 h-5" />
                </button>
              </div>
              <p className="flex items-center gap-1.5 text-sm text-zinc-400">
                <IconoJugador className="w-4 h-4" />
                {cuposLibres === 1 ? "Queda 1 cupo" : `Quedan ${cuposLibres} cupos`}
              </p>
            </div>
          </div>

          {/* ¿Quien organiza también juega? */}
          {!partido && (
          <button
            type="button"
            role="switch"
            aria-checked={juego}
            onClick={() => setJuego((v) => !v)}
            className="w-full flex items-center gap-4 rounded-2xl border border-white/10 bg-[#1f1c17] px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
          >
            <span className="flex-1">
              <span className="block text-[15px] text-zinc-100">Yo también juego</span>
              <span className="block text-sm text-zinc-400">
                {juego ? "Quedarás inscrito al publicar" : "Solo organizas, no ocupas cupo"}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={`relative w-12 h-7 shrink-0 rounded-full transition-colors duration-200 ${
                juego ? "bg-[#e8b65a]" : "bg-zinc-700"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full transition-transform duration-200 ${
                  juego ? "translate-x-5 bg-black" : "bg-zinc-300"
                }`}
              />
            </span>
          </button>
          )}

          {repetir && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-zinc-200">
              <input
                type="checkbox"
                checked={invitar}
                onChange={(e) => setInvitar(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#e8b65a]"
              />
              Avisar a quienes estaban en el partido anterior
            </label>
          )}

          {/* Precio de la cancha (campo nuevo) */}
          <div>
            <label htmlFor="cp-precio" className="block text-[15px] text-zinc-200 mb-2">
              Precio de la cancha
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1f1c17] px-4 py-3.5 focus-within:border-[#e8b65a]/60">
              <span className="text-[15px] text-[#e8b65a]">$</span>
              <input
                id="cp-precio"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={miles(precio)}
                onChange={(e) => setPrecio(e.target.value.replace(/\D/g, "").slice(0, 7))}
                className="flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-zinc-400"
              />
              <span className="text-sm text-zinc-400">CLP</span>
            </div>
            {precio !== "" && (
              <p className="mt-2 text-sm text-zinc-400">
                {Number(precio) === 0
                  ? "Cancha gratis 🙌"
                  : `≈ ${formatoCLP(porJugador)} por jugador`}
              </p>
            )}
          </div>

          {/* Descripción (opcional, venía de la pantalla original) */}
          <div>
            <label htmlFor="cp-descripcion" className="block text-[15px] text-zinc-200 mb-2">
              Descripción <span className="text-zinc-400 text-sm">(opcional)</span>
            </label>
            <textarea
              id="cp-descripcion"
              rows={2}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej: Traer polera oscura"
              className="w-full resize-none rounded-2xl border border-white/10 bg-[#1f1c17] px-4 py-3 text-[15px] text-white outline-none placeholder:text-zinc-400 focus:border-[#e8b65a]/60"
            />
          </div>
        </section>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </p>
        )}

        {/* Publicar */}
        <button
          onClick={publicar}
          disabled={!listo || enviando}
          className={`mt-6 w-full py-4 rounded-2xl text-lg font-semibold transition-all duration-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b65a] ${
            listo
              ? "bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] text-black shadow-[0_0_30px_-6px_rgba(232,182,90,0.7)]"
              : "bg-[#2a2620] text-zinc-400"
          }`}
        >
          {partido
            ? enviando ? "Guardando…" : "Guardar cambios"
            : enviando ? "Publicando…" : "Publicar partido"}
        </button>
        {!listo && (
          <p className="mt-2 text-center text-xs text-zinc-400">
            {partido
              ? "Revisa que la fecha no haya pasado y que estén el lugar y el precio."
              : "Completa deporte, fecha, lugar y precio para publicar."}
          </p>
        )}
      </main>

      <BarraInferior activo={null} navegacion={navegacion} />
    </div>
  );
}
