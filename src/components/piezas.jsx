// Piezas de interfaz que comparten varias pantallas.
import { useState } from "react";
import { IconoCalendario, IconoChevron, IconoGrupo, IconoReloj } from "./iconos";
import { DEPORTES, ESTILO_DEPORTE, fechaCorta, horario, tipoDeporte } from "../lib/deportes";
import { fotoAro } from "../lib/fotos";
import { estadoPartido } from "../lib/horas";
import { useCerrarConAtras } from "../lib/ruta";

// Foto que se funde con el fondo, detrás de lo alto de una pantalla. Es decorativa.
// El contenedor debe ser "relative" y el contenido que va encima también.
export function FondoFoto({ foto, alto = "h-64", posicion = "center" }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${alto}`} aria-hidden="true">
      <img key={foto} src={foto} alt="" className="foto-fondo h-full w-full scale-105 object-cover" style={{ objectPosition: posicion }} />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0b0a08]/60 via-[#0b0a08]/55 to-[#0b0a08]" />
    </div>
  );
}

export function EncabezadoPantalla({ titulo, onVolver, etiquetaVolver = "Volver al inicio" }) {
  return (
    <header className="grid grid-cols-[40px_1fr_40px] items-center">
      <button
        onClick={onVolver}
        aria-label={etiquetaVolver}
        className="-ml-2 p-2 rounded-full text-zinc-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
      >
        <IconoChevron dir="left" className="w-6 h-6" />
      </button>
      <h1 className="text-center text-xl font-medium">{titulo}</h1>
    </header>
  );
}

// opciones: [{ id, titulo, cantidad }]
export function Pestanas({ etiqueta, opciones, activa, onCambiar }) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className="mt-5 grid grid-flow-col auto-cols-fr gap-1 rounded-full bg-[#1a1815] p-1"
    >
      {opciones.map((o) => (
        <button
          key={o.id}
          onClick={() => onCambiar(o.id)}
          aria-pressed={o.id === activa}
          className={`rounded-full py-2.5 text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
            o.id === activa ? "bg-[#e8b65a] text-black font-semibold" : "text-zinc-300 hover:text-white"
          }`}
        >
          {o.titulo}
          {o.cantidad > 0 && ` (${o.cantidad})`}
        </button>
      ))}
    </div>
  );
}

export function FotoDeporte({ deporte }) {
  const estilo = ESTILO_DEPORTE[tipoDeporte(deporte)];
  return (
    <div className="w-24 h-16 shrink-0 rounded-xl overflow-hidden">
      <img src={estilo.foto} alt="" className="w-full h-full object-cover scale-110" />
    </div>
  );
}

export function FiltroDeportes({ filtro, onCambiar, className = "" }) {
  return (
    <div role="group" aria-label="Filtrar por deporte" className={`flex gap-2 overflow-x-auto sin-scroll ${className}`}>
      {DEPORTES.map((d) => (
        <button
          key={d.id}
          onClick={() => onCambiar(d.id)}
          aria-pressed={filtro === d.id}
          className={`shrink-0 px-4 py-2 rounded-full text-[15px] transition focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
            filtro === d.id ? "bg-[#e8b65a] text-black font-semibold" : "text-zinc-300 hover:text-white"
          }`}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}

export function TarjetaPartido({ partido, nota, onAbrir }) {
  const inscritos = partido.match_participants?.length ?? 0;
  const estado = estadoPartido(partido);
  const pasado = estado === "finalizado";
  const completo = inscritos >= partido.max_players;

  let chip = { texto: "Disponible", color: "bg-emerald-500/15 text-emerald-300" };
  if (estado === "cancelado") chip = { texto: "Cancelado", color: "bg-red-500/15 text-red-300" };
  else if (pasado) chip = { texto: "Finalizado", color: "bg-white/10 text-zinc-300" };
  else if (estado === "en curso") chip = { texto: "En curso", color: "bg-white/10 text-zinc-300" };
  else if (completo) chip = { texto: "Completo", color: "bg-[#e8b65a]/15 text-[#f6cf86]" };

  return (
    <button
      onClick={() => onAbrir(partido)}
      className={`block w-full rounded-2xl border border-white/10 bg-[#1a1815] p-4 text-left hover:border-[#e8b65a]/40 focus-visible:outline-2 focus-visible:outline-[#e8b65a] ${
        pasado || estado === "cancelado" ? "opacity-60" : ""
      }`}
    >
      <div className="flex gap-4">
        <FotoDeporte deporte={partido.sport} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-medium leading-snug break-words">{partido.sport}</h2>
          <p className="mt-0.5 text-sm text-zinc-400 break-words">
            {[partido.location_text, partido.city].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2 text-[15px] text-zinc-200">
        <p className="flex items-center gap-3">
          <IconoCalendario className="w-5 h-5 shrink-0 text-zinc-400" />
          {fechaCorta(partido.match_date)}
        </p>
        <p className="flex items-center gap-3">
          <IconoReloj className="w-5 h-5 shrink-0 text-zinc-400" />
          {horario(partido.start_time, partido.end_time)}
        </p>
        <p className="flex items-center gap-3">
          <IconoGrupo className="w-5 h-5 shrink-0 text-zinc-400" />
          {inscritos} / {partido.max_players} jugadores
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm ${chip.color}`}>{chip.texto}</span>
        {nota && <span className="text-sm text-zinc-400">{nota}</span>}
        <IconoChevron dir="right" className="ml-auto w-5 h-5 text-zinc-400" />
      </div>
    </button>
  );
}

export function SinResultados({ texto, boton, onClick }) {
  return (
    <div className="mt-8 text-center">
      <img src={fotoAro} alt="" loading="lazy" className="mx-auto mb-5 h-40 w-full rounded-3xl object-cover" />
      <p className="text-zinc-300">{texto}</p>
      <button
        onClick={onClick}
        className="mt-5 rounded-2xl bg-gradient-to-b from-[#f6cf86] to-[#d99a3e] px-6 py-3 font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b65a]"
      >
        {boton}
      </button>
    </div>
  );
}

// Acción delicada en dos pasos: primero se pide y luego se confirma.
// "onConfirmar" devuelve un mensaje de error, o null si salió bien.
export function AccionConfirmada({ texto, pregunta, textoSi, onConfirmar }) {
  const [paso, setPaso] = useState("inicio"); // "inicio" | "confirmar" | "enviando"
  useCerrarConAtras(paso === "confirmar", () => setPaso("inicio"));
  const [error, setError] = useState("");

  const confirmar = async () => {
    setPaso("enviando");
    const mensaje = await onConfirmar();
    setError(mensaje || "");
    setPaso("inicio");
  };

  if (paso === "inicio") {
    return (
      <div>
        <button
          onClick={() => {
            setError("");
            setPaso("confirmar");
          }}
          className="w-full rounded-xl border border-white/10 bg-[#1a1815] py-3 text-[15px] text-red-300 hover:border-red-400/40 focus-visible:outline-2 focus-visible:outline-red-300"
        >
          {texto}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#1a1815]">
      <p className="pt-3 mb-3 px-3 text-center text-[15px] text-zinc-200">{pregunta}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          autoFocus
          onClick={() => setPaso("inicio")}
          disabled={paso === "enviando"}
          className="rounded-xl border border-white/10 py-3 text-[15px] text-zinc-200 focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          No, volver
        </button>
        <button
          onClick={confirmar}
          disabled={paso === "enviando"}
          className="rounded-xl bg-red-500/20 py-3 text-[15px] font-medium text-red-200 focus-visible:outline-2 focus-visible:outline-red-300"
        >
          {paso === "enviando" ? "Un momento…" : textoSi}
        </button>
      </div>
    </div>
  );
}
