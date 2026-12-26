// Utilidades de deportes y fechas compartidas por el Home y el Mapa.
import fotoFutbol from "../assets/deportes/futbol.jpeg";
import fotoBasquet from "../assets/deportes/basquet.jpeg";
import fotoVoley from "../assets/fotos/voley.webp";
import fotoPadel from "../assets/fotos/padel.webp";
import fotoTenis from "../assets/fotos/tenis.webp";
import { fotoCanchaNoche } from "./fotos";

// Filtros de deporte. "match" revisa el texto libre que guarda cada partido
// (ej: "Fútbol 7", "Basketball"), sin importar mayúsculas ni tildes.
export const DEPORTES = [
  { id: "todos", label: "Todos", match: () => true },
  { id: "futbol", label: "Fútbol", match: (s) => s.includes("futbol") },
  { id: "basquet", label: "Básquet", match: (s) => s.includes("basquet") || s.includes("basket") },
  { id: "voley", label: "Vóley", match: (s) => s.includes("voley") || s.includes("volley") },
  { id: "padel", label: "Pádel", match: (s) => s.includes("padel") },
  { id: "tenis", label: "Tenis", match: (s) => s.includes("tenis") },
];

// Imagen y emoji de cada deporte.
export const ESTILO_DEPORTE = {
  futbol: { nombre: "Fútbol", emoji: "⚽", foto: fotoFutbol },
  basquet: { nombre: "Básquet", emoji: "🏀", foto: fotoBasquet },
  voley: { nombre: "Vóley", emoji: "🏐", foto: fotoVoley },
  padel: { nombre: "Pádel", emoji: "🎾", foto: fotoPadel },
  tenis: { nombre: "Tenis", emoji: "🎾", foto: fotoTenis },
  otro: { nombre: "Deporte", emoji: "🏅", foto: fotoCanchaNoche },
};

export const normalizar = (texto = "") =>
  texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export const tipoDeporte = (sport) => {
  const s = normalizar(sport);
  const encontrado = DEPORTES.find((d) => d.id !== "todos" && d.match(s));
  return encontrado?.id || "otro";
};

export const cumpleFiltro = (filtroId, sport) =>
  DEPORTES.find((d) => d.id === filtroId).match(normalizar(sport));

// Fecha local en formato YYYY-MM-DD (sin pasar por UTC, para que en Chile
// no se corra al día siguiente en la noche).
export const fechaLocal = (d) => {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

export const etiquetaDia = (fecha) => {
  if (!fecha) return "";
  const hoy = new Date();
  const manana = new Date();
  manana.setDate(hoy.getDate() + 1);
  if (fecha === fechaLocal(hoy)) return "Hoy";
  if (fecha === fechaLocal(manana)) return "Mañana";
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-CL", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

// "2026-12-17" -> "Jue, 17 de dic de 2026"
export const fechaCorta = (fecha) => {
  if (!fecha) return "Fecha por definir";
  const [a, m, d] = fecha.split("-").map(Number);
  const dia = new Date(a, m - 1, d);
  const parte = (opcion) => dia.toLocaleDateString("es-CL", opcion).replace(".", "");
  const semana = parte({ weekday: "short" });
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${d} de ${parte({ month: "short" })} de ${a}`;
};

// "20:00:00", "21:30:00" -> "20:00 – 21:30 (1 h 30 min)"
export const horario = (inicio, fin) => {
  if (!inicio) return "Hora por definir";
  const desde = inicio.slice(0, 5);
  if (!fin) return desde;
  const minutos = (hora) => {
    const [h, m] = hora.split(":").map(Number);
    return h * 60 + m;
  };
  // Si termina pasada la medianoche, se suma un día.
  const total = (minutos(fin) - minutos(inicio) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  const duracion = m
    ? `${h ? `${h} h ` : ""}${m} min`
    : `${h} ${h === 1 ? "hora" : "horas"}`;
  return `${desde} – ${fin.slice(0, 5)}${total ? ` (${duracion})` : ""}`;
};

export const yaPaso = (fecha) => Boolean(fecha) && fecha < fechaLocal(new Date());

// Primero lo próximo (lo más cercano arriba) y al final lo que ya pasó.
export const ordenarPorFecha = (lista, campo) => {
  const clave = (x) => `${x[campo]} ${x.start_time}`;
  return [...lista].sort((a, b) => {
    const pasoA = yaPaso(a[campo]);
    if (pasoA !== yaPaso(b[campo])) return pasoA ? 1 : -1;
    return pasoA ? clave(b).localeCompare(clave(a)) : clave(a).localeCompare(clave(b));
  });
};
