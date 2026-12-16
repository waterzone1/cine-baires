// Lee tmdb-key.txt (en esta carpeta o en la de arriba) y la escribe en js/config.js.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url));
const origen = [ruta('../tmdb-key.txt'), ruta('../../tmdb-key.txt')].find(existsSync);
const destino = ruta('../js/config.js');
const key = origen ? readFileSync(origen, 'utf8').replace(/^\uFEFF/, '').trim() : '';

if (origen && !/^[\w.-]{20,}$/.test(key)) {
  console.error('tmdb-key.txt no parece contener una key válida. No se cambió nada.');
  process.exit(1);
}
const codigo = readFileSync(destino, 'utf8').replace(/TMDB_KEY = '.*'/, () => `TMDB_KEY = '${key}'`);
writeFileSync(destino, codigo);
console.log(key ? 'Listo: la app va a usar TMDB.' : 'No encontré tmdb-key.txt: la app va a usar el catálogo local.');
