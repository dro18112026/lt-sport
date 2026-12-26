// Notificaciones al teléfono (Web Push). Las envía supabase/functions/enviar-avisos.
import { useEffect, useState } from "react";
import { supabase, URL_SERVICIOS } from "./supabaseClient";
import { ir } from "./ruta";

// Evento de la ventana cuando llega una notificación con la app abierta.
export const AVISO_NUEVO = "aviso-nuevo";

const hayPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// En iPhone y iPad solo funcionan con la app agregada a la pantalla de inicio.
const faltaInstalar = () =>
  !hayPush() && /iphone|ipad|macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

const suscripcion = async () => {
  const registro = await navigator.serviceWorker.getRegistration("/");
  return (await registro?.pushManager.getSubscription()) ?? null;
};

// "sin-soporte" | "instalar" | "bloqueadas" | "activas" | "inactivas"
const leerEstado = async () => {
  if (faltaInstalar()) return "instalar";
  if (!hayPush()) return "sin-soporte";
  if (Notification.permission === "denied") return "bloqueadas";
  return Notification.permission === "granted" && (await suscripcion()) ? "activas" : "inactivas";
};

const guardar = async (sub) => {
  const { endpoint, keys } = sub.toJSON();
  const { error } = await supabase.rpc("registrar_dispositivo", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
  });
  return !error;
};

// Devuelve un mensaje de error, o null si salió bien.
const activar = async () => {
  // Primero el permiso: algunos navegadores solo lo piden justo después del toque.
  if ((await Notification.requestPermission()) !== "granted") return "No diste permiso para las notificaciones.";
  try {
    const respuesta = await fetch(`${URL_SERVICIOS}/enviar-avisos`);
    if (!respuesta.ok) throw new Error("servicio");
    const { clave } = await respuesta.json();
    await navigator.serviceWorker.register("/sw.js");
    const registro = await navigator.serviceWorker.ready;
    const sub = await registro.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: Uint8Array.from(atob(clave.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
    });
    if (await guardar(sub)) return null;
    await sub.unsubscribe();
  } catch (e) {
    console.error(e);
  }
  return "No pudimos activar las notificaciones. Inténtalo más tarde.";
};

// También se usa al cerrar sesión, para que ese teléfono deje de recibir avisos de la cuenta.
export const desactivar = async () => {
  try {
    const sub = hayPush() && (await suscripcion());
    if (!sub) return null;
    await supabase.rpc("quitar_dispositivo", { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
    return null;
  } catch (e) {
    console.error(e);
    return "No pudimos desactivar las notificaciones. Inténtalo más tarde.";
  }
};

// "estado" es null mientras se averigua.
export const useNotificaciones = () => {
  const [estado, setEstado] = useState(null);
  useEffect(() => {
    leerEstado().then(setEstado);
  }, []);
  const cambiar = async (accion) => {
    const error = await accion();
    setEstado(await leerEstado());
    return error;
  };
  return { estado, activar: () => cambiar(activar), desactivar: () => cambiar(desactivar) };
};

// Con la sesión abierta: confirma a quién pertenece este teléfono y abre la pantalla
// de la notificación que se toque.
export const useRecibirNotificaciones = () => {
  useEffect(() => {
    if (!hayPush()) return;
    leerEstado().then(async (estado) => {
      if (estado === "activas") await guardar(await suscripcion());
    });
    const alRecibir = (e) => {
      if (e.data?.nuevo) window.dispatchEvent(new Event(AVISO_NUEVO));
      if (typeof e.data?.ruta === "string" && e.data.ruta.startsWith("/")) ir(e.data.ruta);
    };
    navigator.serviceWorker.addEventListener("message", alRecibir);
    return () => navigator.serviceWorker.removeEventListener("message", alRecibir);
  }, []);
};
