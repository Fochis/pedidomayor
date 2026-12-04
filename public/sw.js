// PedidoMayor · service worker mínimo.
// No guarda pedidos ni datos del panel: solo muestra una página amable si no hay internet.
const CACHE = "pedidomayor-v1";
const SIN_CONEXION = "/sin-conexion";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([SIN_CONEXION, "/iconos/icono-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.mode !== "navigate") return; // todo lo demás va directo a la red
  e.respondWith(fetch(req).catch(() => caches.match(SIN_CONEXION).then((r) => r || Response.error())));
});
