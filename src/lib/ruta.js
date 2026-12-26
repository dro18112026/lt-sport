// Navegación con el historial del navegador: cada pantalla tiene su dirección
// y el botón "atrás" del teléfono vuelve a la anterior.
import { useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { mostrarMensaje } from "./mensajes";

// Instalada en el teléfono no hay página anterior: "atrás" en la primera pantalla cierra
// la app. Por eso debajo de todo va una entrada de "salida", y Inicio si se entró directo a
// otra pantalla (ej: desde una notificación). En el navegador no se toca el historial.
const instalada = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
if (instalada && window.history.state?.indice == null) {
  const { pathname, search, hash } = window.location;
  window.history.replaceState({ indice: 0, salida: true }, "", "/");
  if (pathname !== "/") window.history.pushState({ indice: 1 }, "", "/");
  window.history.pushState({ indice: pathname === "/" ? 1 : 2 }, "", pathname + search + hash);
}
const PRIMERA = instalada ? 1 : 0;

const oyentes = new Set();
// "indice" es la posición dentro de la app: en PRIMERA no hay pantalla anterior nuestra.
let indice = window.history.state?.indice ?? 0;
let guardia = null; // se llama en vez de retroceder, ver useAntesDeSalir
let devolviendo = false;
const leer = (retrocede = false) => ({
  ruta: window.location.pathname,
  datos: window.history.state?.datos ?? null,
  retrocede,
});
let actual = leer();

const actualizar = (retrocede) => {
  actual = leer(retrocede);
  oyentes.forEach((avisar) => avisar());
};

if (window.history.state?.indice == null) {
  window.history.replaceState({ ...window.history.state, indice }, "");
}

window.addEventListener("popstate", (e) => {
  if (devolviendo) {
    devolviendo = false;
    return;
  }
  const nuevo = e.state?.indice ?? indice;
  if (guardia && nuevo !== indice) {
    // El navegador ya se movió: se vuelve al lugar y se pregunta antes de salir.
    devolviendo = true;
    window.history.go(indice - nuevo);
    guardia();
    return;
  }
  indice = nuevo;
  actualizar(true);
  if (e.state?.salida) mostrarMensaje("Toca atrás otra vez para salir.");
});

// Quien sigue usando la app en vez de salir vuelve a quedar protegido con su próximo toque.
window.addEventListener(
  "click",
  () => {
    if (!window.history.state?.salida) return;
    indice = 1;
    window.history.pushState({ indice }, "", "/");
  },
  true
);

// "datos" acompaña a la pantalla (ej: el lugar elegido en el mapa) y sobrevive al recargar.
export const ir = (ruta, { reemplazar = false, datos = null } = {}) => {
  guardia = null;
  if (ruta === window.location.pathname && !reemplazar) {
    window.scrollTo(0, 0);
    return;
  }
  if (!reemplazar) indice += 1;
  window.history[reemplazar ? "replaceState" : "pushState"]({ indice, datos }, "", ruta);
  actualizar(false);
};

// Vuelve a la pantalla anterior. Si se entró directo por un enlace, va a "alternativa".
export const volver = (alternativa = "/") => {
  guardia = null;
  if (indice > PRIMERA) window.history.back();
  else ir(alternativa, { reemplazar: true });
};

const suscribir = (avisar) => {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
};

export const useRuta = () => useSyncExternalStore(suscribir, () => actual);

// Mientras "activo", el botón atrás llama a "preguntar" en vez de salir.
export const useAntesDeSalir = (activo, preguntar) => {
  useEffect(() => {
    if (!activo) return;
    const alCerrar = (e) => e.preventDefault();
    guardia = preguntar;
    window.addEventListener("beforeunload", alCerrar);
    return () => {
      guardia = null;
      window.removeEventListener("beforeunload", alCerrar);
    };
  }, [activo, preguntar]);
};

// Mientras "abierto", el botón atrás de Android (o Escape) cierra esa parte de la pantalla
// en vez de salir de ella. Los navegadores sin CloseWatcher siguen como siempre.
export const useCerrarConAtras = (abierto, cerrar) => {
  const alCerrar = useEffectEvent(() => cerrar());
  useEffect(() => {
    if (!abierto || !window.CloseWatcher) return;
    const vigia = new window.CloseWatcher();
    vigia.onclose = () => alCerrar();
    return () => vigia.destroy();
  }, [abierto]);
};

// comparar("/partido/:id", "/partido/7") -> { id: "7" }, o null si no calza.
export const comparar = (patron, ruta) => {
  const a = patron.split("/");
  const b = ruta.replace(/(.)\/$/, "$1").split("/");
  if (a.length !== b.length) return null;
  const valores = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) valores[a[i].slice(1)] = b[i];
    else if (a[i] !== b[i]) return null;
  }
  return valores;
};
