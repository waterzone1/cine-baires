// Servidor local sin dependencias. Uso: npm start (o: node herramientas/servir.mjs 8080)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const puerto = Number(process.argv[2]) || 8080;
const tipos = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

createServer(async (pedido, respuesta) => {
  try {
    const ruta = decodeURIComponent(new URL(pedido.url, 'http://x').pathname);
    const archivo = normalize(join(raiz, ruta.endsWith('/') ? `${ruta}index.html` : ruta));
    if (!archivo.startsWith(raiz + sep) || archivo.slice(raiz.length).split(sep).some((p) => p.startsWith('.'))) throw new Error('fuera');
    let datos = await readFile(archivo);
    // Con SIN_TMDB=1 se prueba la app con su catálogo propio, aunque haya una clave cargada.
    if (process.env.SIN_TMDB && archivo.endsWith(`js${sep}config.js`)) datos = "export const TMDB_KEY = '';";
    respuesta.writeHead(200, { 'Content-Type': tipos[extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    respuesta.end(datos);
  } catch {
    respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    respuesta.end('No encontrado');
  }
}).listen(puerto, () => {
  console.log(`En esta computadora: http://localhost:${puerto}`);
  console.log('Desde el celular o el iPad, usá la dirección de la red que compartan:');
  for (const [nombre, direcciones] of Object.entries(networkInterfaces())) {
    for (const red of direcciones) {
      if (red.family === 'IPv4' && !red.internal) console.log(`  http://${red.address}:${puerto}  (${nombre})`);
    }
  }
});
