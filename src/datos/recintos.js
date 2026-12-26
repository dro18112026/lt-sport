// Recintos y canchas en Supabase. Mismas reglas de retorno que datos/partidos.js.
import { supabase } from "../lib/supabaseClient";
import { mensajeDe } from "../lib/errores";
import { telefonosVisibles } from "./perfiles";
import { hoy, sumarDias } from "../lib/horas";

// Hasta cuántos días atrás se cargan reservas para la agenda.
export const DIAS_AGENDA = 35;

export const recintosActivos = async () => {
  const { data, error } = await supabase
    .from("venues")
    .select("*, courts ( sport, is_active, price_per_hour )")
    .eq("status", "active");
  if (error) throw new Error("No pudimos cargar los recintos. Revisa tu conexión.");
  return data;
};

// { recinto, canchas } con las canchas que reciben reservas; "recinto" es null si no existe.
export const verRecinto = async (id) => {
  const [recinto, canchas] = await Promise.all([
    supabase.from("venues").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("courts")
      .select("*, venues ( name, city, address )")
      .eq("venue_id", id)
      .eq("is_active", true)
      .order("name"),
  ]);
  if (recinto.error?.code === "22P02") return { recinto: null, canchas: [] };
  if (recinto.error || canchas.error) throw new Error("No pudimos cargar las canchas. Revisa tu conexión.");
  return { recinto: recinto.data, canchas: canchas.data };
};

// Todo lo del administrador de una vez: recinto, canchas y reservas vigentes.
export const panelAdmin = async (usuarioId) => {
  const { data: recintos, error } = await supabase
    .from("venues")
    .select("*, courts ( * )")
    .eq("owner_id", usuarioId)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw new Error("No pudimos cargar tu recinto. Revisa tu conexión.");

  const recinto = recintos[0] ?? null;
  const canchas = (recinto?.courts ?? []).sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
  if (canchas.length === 0) return { recinto, canchas, reservas: [] };

  // Sin los teléfonos el panel sirve igual.
  const [{ data: reservas, error: errorReservas }, telefonos] = await Promise.all([
    supabase
      .from("bookings")
      .select("*, courts ( name, sport ), profiles!bookings_user_id_fkey ( full_name, city )")
      .in("court_id", canchas.map((c) => c.id))
      .in("status", ["pending", "confirmed"])
      .gte("booking_date", sumarDias(hoy(), -DIAS_AGENDA))
      .order("booking_date", { ascending: true })
      .order("start_time", { ascending: true }),
    telefonosVisibles().catch(() => ({})),
  ]);
  if (errorReservas) throw new Error("No pudimos cargar tus reservas. Revisa tu conexión.");
  return {
    recinto,
    canchas,
    reservas: reservas.map((r) => ({ ...r, profiles: r.profiles && { ...r.profiles, phone: telefonos[r.user_id] } })),
  };
};

export const crearRecinto = async (usuarioId, { punto, ...datos }) => {
  const { error } = await supabase
    .from("venues")
    .insert([{ ...datos, ...(punto ? { lng: punto[0], lat: punto[1] } : {}), owner_id: usuarioId, status: "active" }]);
  return error ? "No pudimos guardar el recinto. Inténtalo más tarde." : null;
};

// Migración 003.
export const ubicarRecinto = async (id, punto) => {
  const { error } = await supabase.rpc("ubicar_recinto", {
    p_recinto: id,
    p_lat: punto?.[1] ?? null,
    p_lng: punto?.[0] ?? null,
  });
  return error ? mensajeDe(error, "No pudimos guardar la ubicación. Inténtalo más tarde.") : null;
};

// Crea una cancha, o edita la del id (migración 004).
export const guardarCancha = async (recintoId, datos, id) => {
  const { data, error } = id
    ? await supabase.from("courts").update(datos).eq("id", id).select("id")
    : await supabase.from("courts").insert([{ ...datos, venue_id: recintoId, is_active: true }]).select("id");
  // Sin permiso, Supabase no da error: simplemente no cambia ninguna fila.
  return error || data.length === 0 ? "No pudimos guardar la cancha. Inténtalo más tarde." : null;
};
