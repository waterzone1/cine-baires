// Permite instalar la app y abrirla sin conexión.
// Con conexión siempre pide lo último; si la red falla o tarda, responde con lo guardado.
const CACHE = 'cine-baires-v1';
const IMAGENES = 'cine-baires-tmdb';
const MAX_IMAGENES = 120;
const ESPERA_MS = 2500;

const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/estilos.css', 'data/catalogo.json',
  'js/app.js', 'js/config.js',
  'js/componentes/aviso.js', 'js/componentes/deslizador.js', 'js/componentes/html.js', 'js/componentes/tarjeta.js',
  'js/datos/catalogo.js', 'js/datos/fuente-local.js', 'js/datos/fuente-tmdb.js', 'js/datos/modelo.js',
  'js/dominio/fechas.js', 'js/dominio/filtros.js', 'js/dominio/funciones.js',
  'js/estado/almacen.js',
  'js/vistas/cartelera.js', 'js/vistas/detalle.js', 'js/vistas/entradas.js', 'js/vistas/favoritos.js', 'js/vistas/reserva.js',
  'icons/icono.svg', 'icons/icono-192.png', 'icons/icono-512.png', 'icons/icono-maskable-512.png', 'icons/apple-touch-icon.png',
  'assets/posters/argentina-1985.svg', 'assets/posters/ciudadano-ilustre.svg', 'assets/posters/cuando-acecha.svg',
  'assets/posters/esperando-carroza.svg', 'assets/posters/hijo-novia.svg', 'assets/posters/medianeras.svg',
  'assets/posters/metegol.svg', 'assets/posters/metropolis.svg', 'assets/posters/moebius.svg',
  'assets/posters/nosferatu.svg', 'assets/posters/nueve-reinas.svg', 'assets/posters/odisea-giles.svg',
  'assets/posters/relatos-salvajes.svg', 'assets/posters/secreto-ojos.svg', 'assets/posters/tiempos-modernos.svg',
  'assets/posters/viaje-chihiro.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((k) => k.startsWith('cine-baires') && ![CACHE, IMAGENES].includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function propio(pedido) {
  const cache = await caches.open(CACHE);
  const guardado = await cache.match(pedido, { ignoreSearch: true })
    || (pedido.mode === 'navigate' ? await cache.match('index.html') : undefined);
  const red = fetch(pedido).then((r) => {
    if (r.ok) cache.put(pedido, r.clone());
    return r;
  });
  if (!guardado) return red;
  const limite = new Promise((resolver) => { setTimeout(() => resolver(guardado), ESPERA_MS); });
  return Promise.race([red.then((r) => (r.ok ? r : guardado)).catch(() => guardado), limite]);
}

async function imagenTmdb(pedido) {
  const cache = await caches.open(IMAGENES);
  const guardada = await cache.match(pedido.url);
  if (guardada) return guardada;
  const r = await fetch(pedido);
  // Las imágenes de otro dominio llegan "opacas" (sin código de estado); igual se pueden guardar.
  if (r.ok || r.type === 'opaque') {
    await cache.put(pedido.url, r.clone());
    const claves = await cache.keys();
    if (claves.length > MAX_IMAGENES) await cache.delete(claves[0]);
  }
  return r;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin) e.respondWith(propio(e.request));
  else if (url.hostname === 'image.tmdb.org') e.respondWith(imagenTmdb(e.request));
});
