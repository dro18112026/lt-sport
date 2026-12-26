// Recibe las notificaciones aunque la app esté cerrada. No guarda páginas ni datos.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let aviso = {};
  try {
    aviso = e.data.json();
  } catch {
    // Sin datos legibles se muestra un aviso general: el navegador exige mostrar algo.
  }
  const mostrar = self.registration.showNotification(aviso.titulo || "LT Sport", {
    body: aviso.texto || "Tienes novedades en la app.",
    icon: "/icono-192.png",
    lang: "es-CL",
    vibrate: [200, 100, 200],
    requireInteraction: true, // se queda a la vista hasta que la persona la toque o la quite
    data: { ruta: aviso.ruta || "/" },
  });
  // Si la app está abierta, la campana se actualiza al momento.
  const avisar = self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((ventanas) => ventanas.forEach((v) => v.postMessage({ nuevo: true })));
  e.waitUntil(Promise.all([mostrar, avisar]));
});

// Al tocarla, abre esa pantalla en la app si ya está abierta, o la abre.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const { ruta } = e.notification.data;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (ventanas) => {
      const abierta = ventanas[0];
      if (!abierta) return self.clients.openWindow(ruta);
      abierta.postMessage({ ruta });
      return abierta.focus();
    })
  );
});
