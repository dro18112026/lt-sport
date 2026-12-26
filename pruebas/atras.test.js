// Botón atrás de Android con la app instalada en el teléfono.
import { beforeEach, expect, it, vi } from "vitest";

const historial = window.history;
const atras = () =>
  new Promise((listo) => {
    window.addEventListener("popstate", () => setTimeout(listo), { once: true });
    historial.back();
  });

// Abre la app en "ruta" como si recién se iniciara.
const abrir = async (ruta, instalada = true) => {
  vi.resetModules();
  window.matchMedia = () => ({ matches: instalada });
  historial.pushState(null, "", ruta);
  return import("../src/lib/ruta");
};
const donde = () => window.location.pathname + window.location.search;

// Cada apertura deja sus escuchas en la ventana: se quitan para que no se mezclen.
const agregar = window.addEventListener.bind(window);
let puestas = [];
beforeEach(() => {
  puestas.forEach((p) => window.removeEventListener(...p));
  puestas = [];
  window.addEventListener = (...p) => {
    puestas.push(p);
    agregar(...p);
  };
});

it("desde una notificación, atrás lleva a Inicio y no cierra la app", async () => {
  await abrir("/partido/p1?x=1");
  expect(donde()).toBe("/partido/p1?x=1");
  await atras();
  expect(donde()).toBe("/");
  expect(historial.state.salida).toBeUndefined();
});

it("en Inicio avisa antes de salir, y un toque vuelve a proteger", async () => {
  const { ir } = await abrir("/");
  await atras();
  expect(historial.state.salida).toBe(true);
  document.body.click();
  expect(historial.state).toEqual({ indice: 1 });
  ir("/explorar");
  await atras();
  expect(donde()).toBe("/");
  expect(historial.state.salida).toBeUndefined();
});

it("la flecha de la app nunca llega a la entrada de salida", async () => {
  const { volver } = await abrir("/");
  volver("/");
  await new Promise((r) => setTimeout(r, 50));
  expect(historial.state.salida).toBeUndefined();
});

it("en el navegador no agrega entradas al historial", async () => {
  const antes = historial.length;
  await abrir("/partido/p1", false);
  expect(historial.length).toBeLessThanOrEqual(antes + 1);
  expect(historial.state).toEqual({ indice: 0 });
});
