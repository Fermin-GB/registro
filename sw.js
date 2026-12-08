/* Registro Ganadero — service worker: guarda la app en el celular para usarla sin conexión.
   Se genera con build/assemble.py a partir de src/pwa/sw.js. El nombre del caché (CACHE) cambia cada vez que cambia cualquiera
   de los archivos de la app: así, la próxima vez que se abre con internet, el celular baja la versión nueva y borra la vieja. */
'use strict';
const CACHE = 'rg-07c2cf7c1e64';
const ARCHIVOS = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const existia = await caches.has(CACHE);
    try {
      const c = await caches.open(CACHE);
      for (const ruta of ARCHIVOS) {                                 // si algo falla, no se instala y sigue la versión anterior
        const res = await fetch(new Request(ruta, { cache: 'reload' }));   // 'reload': no usar copias viejas del caché del navegador
        if (!res.ok) throw new Error(ruta + ': ' + res.status);
        // Si el servidor redirigió el archivo (por ejemplo index.html → ./), esa respuesta no se puede entregar como página: se guarda limpia.
        const limpia = res.redirected
          ? new Response(await res.blob(), { status: 200, headers: { 'content-type': res.headers.get('content-type') || 'text/html;charset=utf-8' } })
          : res;
        await c.put(new Request(ruta), limpia);
      }
    } catch (err) {
      if (!existia) await caches.delete(CACHE);                      // no dejar una copia a medias
      throw err;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    await self.clients.claim();                                      // desde ahora las páginas abiertas usan esta versión…
    for (const k of await caches.keys()) if (k.startsWith('rg-') && k !== CACHE) await caches.delete(k);     // …y se borra la anterior
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;     // la app no pide nada a otros sitios
  e.respondWith((async () => {
    // Con cacheName solo se mira en el caché de esta versión (y nunca se crea uno vacío si ya no existe).
    const guardado = await caches.match(req, { cacheName: CACHE, ignoreSearch: true });
    if (guardado) return guardado;
    if (req.mode === 'navigate') {                                   // cualquier dirección de la app abre la app
      const inicio = await caches.match('index.html', { cacheName: CACHE });
      if (inicio) return inicio;
    }
    return fetch(req);
  })());
});
