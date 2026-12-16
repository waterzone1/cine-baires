import { aPelicula } from './modelo.js';

// Catálogo propio en JSON, con la misma forma que devuelve TMDB.
export function crearFuenteLocal({ pedir = (...a) => fetch(...a), url = 'data/catalogo.json' } = {}) {
  let memoria = null;

  async function leer() {
    if (!memoria) {
      const r = await pedir(url);
      if (!r.ok) throw new Error(`No se pudo leer el catálogo (${r.status})`);
      memoria = (await r.json()).results.map((d) => aPelicula(d));
    }
    return memoria;
  }

  return {
    nombre: 'local',
    listar: leer,
    async detalle(id) {
      return (await leer()).find((p) => p.id === Number(id)) || null;
    },
  };
}
