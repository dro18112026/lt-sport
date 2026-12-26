// Perfiles en Supabase. El teléfono se pide aparte: la tabla no lo entrega (migraciones 009 y 010).
import { supabase } from "../lib/supabaseClient";

const COLUMNAS = "id, full_name, city, role, niveles, avisar_faltan";

// { [id de la persona]: teléfono }: el propio y los de quienes reservaron en mi recinto.
export const telefonosVisibles = async () => {
  const { data, error } = await supabase.rpc("telefonos_visibles");
  if (error) throw new Error("No pudimos cargar los teléfonos. Revisa tu conexión.");
  return Object.fromEntries((data ?? []).map((t) => [t.id, t.phone]));
};

export const miPerfil = async (id) => {
  const [{ data, error }, telefonos] = await Promise.all([
    supabase.from("profiles").select(COLUMNAS).eq("id", id).single(),
    telefonosVisibles().catch(() => ({})), // sin el teléfono se puede usar todo lo demás
  ]);
  if (error) throw new Error("No pudimos cargar tu perfil. Revisa tu conexión.");
  return { ...data, phone: telefonos[id] ?? "" };
};

// Devuelve el perfil guardado, o null si no se pudo.
export const guardarMiPerfil = async (id, datos) => {
  const { data, error } = await supabase.from("profiles").update(datos).eq("id", id).select(COLUMNAS);
  // Sin permiso, Supabase no da error: simplemente no cambia ninguna fila.
  return error || data.length === 0 ? null : { ...data[0], phone: datos.phone };
};
