// Avisos de partidos y reservas (migraciones 006 a 008).
import { supabase } from "../lib/supabaseClient";

// Los últimos, leídos o no: es lo que guarda la campana.
export const ultimosAvisos = async () => {
  const { data, error } = await supabase
    .from("avisos")
    .select("id, match_id, booking_id, tipo, texto, created_at, read_at")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw new Error("No pudimos cargar tus avisos.");
  return data;
};

export const marcarLeidos = async (ids) => {
  const { error } = await supabase.from("avisos").update({ read_at: new Date().toISOString() }).in("id", ids);
  return error ? "No pudimos marcar los avisos como leídos." : null;
};
