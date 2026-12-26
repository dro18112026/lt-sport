// Formatos chilenos.

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

// 15000 -> "$15.000"
export const formatoCLP = (monto) => clp.format(Math.round(Number(monto) || 0));

// 15000 -> "15.000" (sin el signo, para mostrar dentro de un campo)
export const miles = (monto) =>
  monto === "" || monto == null ? "" : Number(monto).toLocaleString("es-CL");

// Fecha -> "Hace 5 min", "Hace 3 h", "Ayer" o "Hace 4 días".
export const haceCuanto = (fecha) => {
  const minutos = Math.floor((Date.now() - new Date(fecha)) / 60000);
  if (!(minutos >= 1)) return "Recién";
  if (minutos < 60) return `Hace ${minutos} min`;
  if (minutos < 1440) return `Hace ${Math.floor(minutos / 60)} h`;
  const dias = Math.floor(minutos / 1440);
  return dias === 1 ? "Ayer" : `Hace ${dias} días`;
};

// 3 -> " Avisamos a 3 jugadores." (vacío si a nadie), para agregar a un mensaje.
export const avisamosA = (n) => (n > 0 ? ` Avisamos a ${n === 1 ? "1 jugador" : `${n} jugadores`}.` : "");

// "Matías Rojas" -> "MR"
export const iniciales = (nombre) =>
  (nombre || "J").trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

// "Matías Rojas" -> "Matías R."
export const nombreCorto = (nombre) => {
  const partes = (nombre || "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "Jugador";
  return partes.length === 1 ? partes[0] : `${partes[0]} ${partes[1][0].toUpperCase()}.`;
};
