/* Service worker do Guajará.
   REGRA DE SEGURANÇA: nunca cachear respostas autenticadas, APIs ou
   qualquer dado de perfil. Só assets públicos e a casca offline. */
const CACHE = "guajara-shell-v1";
const SHELL = ["/", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const isApi = url.pathname.startsWith("/api/");
  const isAuthArea = ["/perfil", "/codigo", "/configurar-codigo", "/sucesso"].some(
    (p) => url.pathname.startsWith(p),
  );
  // Rede sempre para qualquer coisa sensível. Sem exceções.
  if (event.request.method !== "GET" || isApi || isAuthArea) return;
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/")),
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ??
        fetch(event.request).then((response) => {
          if (response.ok && url.pathname.startsWith("/_next/static/")) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        }),
    ),
  );
});
