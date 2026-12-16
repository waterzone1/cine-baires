// Convierte una película con la forma de TMDB al modelo que usan las pantallas.
// TMDB y el catálogo local comparten esa forma, así que hay un solo conversor.

const DIAS_ESTRENO = 30;

export function aPelicula(dato, { imagenes = '', generos = [], hoy = new Date() } = {}) {
  const nombres = dato.genres
    ? dato.genres.map((g) => g.name)
    : (dato.genre_ids || []).map((id) => generos.find((g) => g.id === id)?.name).filter(Boolean);
  const equipo = dato.credits?.crew || [];
  const elenco = dato.credits?.cast || [];

  return {
    id: dato.id,
    titulo: dato.title || dato.original_title || 'Sin título',
    tituloOriginal: dato.original_title || '',
    sinopsis: dato.overview || '',
    anio: (dato.release_date || '').slice(0, 4),
    estreno: dato.release_date || '',
    duracion: dato.runtime || 0,
    generos: nombres,
    poster: dato.poster_path ? imagenes + dato.poster_path : '',
    direccion: equipo.filter((p) => p.job === 'Director').map((p) => p.name),
    elenco: elenco.slice(0, 5).map((p) => p.name),
    paises: (dato.production_countries || []).map(nombrePais),
    puntajeTmdb: dato.vote_count ? Math.round(dato.vote_average * 10) / 10 : null,
    votosTmdb: dato.vote_count || 0,
    estado: dato.estado_cine || estadoSegunEstreno(dato.release_date, hoy),
    trailer: buscarTrailer(dato.videos?.results),
    resenasTmdb: (dato.reviews?.results || []).slice(0, 3).map((r) => ({
      autor: r.author,
      texto: r.content,
      url: r.url,
    })),
  };
}

// TMDB da los países en inglés: con el código se obtiene el nombre en español.
const PAISES = new Intl.DisplayNames(['es'], { type: 'region' });
function nombrePais({ iso_3166_1: codigo, name }) {
  try { return PAISES.of(codigo) || name; } catch { return name; }
}

// verde = en cartelera, rojo = últimos días, naranja = próximamente
export function estadoSegunEstreno(fecha, hoy = new Date()) {
  if (!fecha) return 'cartelera';
  const dias = (hoy - new Date(`${fecha}T00:00:00`)) / 86400000;
  if (dias < 0) return 'proximamente';
  return dias > DIAS_ESTRENO ? 'ultimos' : 'cartelera';
}

function buscarTrailer(videos = []) {
  const v = videos.find((x) => x.site === 'YouTube' && x.type === 'Trailer');
  return v ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.key)}` : '';
}
