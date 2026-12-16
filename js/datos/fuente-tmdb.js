import { aPelicula } from './modelo.js';

const API = 'https://api.themoviedb.org/3';
const IMAGENES = 'https://image.tmdb.org/t/p/w500';
const ESPERA_MS = 5000;

export function crearFuenteTmdb({ key, pedir = (...a) => fetch(...a), hoy = () => new Date() }) {
  let generos = null;

  async function consultar(ruta, parametros = {}) {
    const url = new URL(API + ruta);
    url.search = new URLSearchParams({ language: 'es-AR', region: 'AR', ...parametros });
    const opciones = {};
    // Las keys v4 son tokens largos que van en el encabezado; las v3 van en la URL.
    if (key.startsWith('ey')) opciones.headers = { Authorization: `Bearer ${key}` };
    else url.searchParams.set('api_key', key);

    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), ESPERA_MS);
    try {
      const r = await pedir(url.toString(), { ...opciones, signal: corte.signal });
      if (!r.ok) throw new Error(`TMDB respondió ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(reloj);
    }
  }

  async function cargarGeneros() {
    if (!generos) generos = (await consultar('/genre/movie/list')).genres;
    return generos;
  }

  const fichas = new Map(); // detalles ya pedidos, para abrir una película sin esperar

  async function ficha(id) {
    if (!fichas.has(id)) {
      fichas.set(id, await consultar(`/movie/${id}`, {
        append_to_response: 'credits,videos,reviews',
        include_video_language: 'es,en',
      }));
    }
    return fichas.get(id);
  }

  return {
    nombre: 'tmdb',
    // Una página alcanza: son unas 20 películas, lo que entra en las salas de un cine chico.
    async listar() {
      const [lista, actuales, proximas] = await Promise.all([
        cargarGeneros(),
        consultar('/movie/now_playing', { page: 1 }),
        consultar('/movie/upcoming', { page: 1 }),
      ]);
      const unicas = new Map();
      for (const d of [...actuales.results, ...proximas.results]) {
        if (!unicas.has(d.id)) unicas.set(d.id, d);
      }
      const opciones = { imagenes: IMAGENES, generos: lista, hoy: hoy() };
      // La lista no trae elenco, dirección ni duración, que hacen falta para buscar y filtrar.
      const peliculas = await Promise.all([...unicas.values()].map(async (d) => {
        const base = aPelicula(d, opciones);
        try {
          // El estreno y el estado salen de la lista, que tiene la fecha de Argentina (sirve para reestrenos).
          const { resenasTmdb, ...completa } = aPelicula(await ficha(d.id), opciones);
          return { ...base, ...completa, id: base.id, estreno: base.estreno, estado: base.estado };
        } catch {
          return base;
        }
      }));
      if (!peliculas.length) throw new Error('TMDB no devolvió películas');
      return peliculas;
    },
    async detalle(id) {
      return aPelicula(await ficha(Number(id)), { imagenes: IMAGENES, hoy: hoy() });
    },
  };
}
