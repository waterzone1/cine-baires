// Guarda favoritos, reseñas y entradas en este dispositivo y avisa cuando algo cambia.
const CLAVE = 'cine-baires:v1';
const inicial = () => ({ favoritos: [], resenas: [], entradas: [] });

export const MAX_BUTACAS = 6;

export function crearAlmacen(deposito, { ahora = () => new Date(), azar = Math.random } = {}) {
  let datos = leer();
  const oyentes = new Set();

  function leer() {
    try {
      const guardado = JSON.parse(deposito.getItem(CLAVE));
      const base = inicial();
      for (const k of Object.keys(base)) if (Array.isArray(guardado?.[k])) base[k] = guardado[k];
      return base;
    } catch {
      return inicial();
    }
  }

  // Devuelve false si el navegador no deja guardar (por ejemplo, sin espacio).
  function cambiar(parcial) {
    datos = { ...datos, ...parcial };
    let guardado = true;
    try { deposito.setItem(CLAVE, JSON.stringify(datos)); } catch { guardado = false; }
    oyentes.forEach((f) => f(datos));
    return guardado;
  }

  const codigo = (largo) => {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I
    return Array.from({ length: largo }, () => letras[Math.floor(azar() * letras.length)]).join('');
  };

  return {
    suscribir(f) { oyentes.add(f); return () => oyentes.delete(f); },
    recargar() { datos = leer(); oyentes.forEach((f) => f(datos)); },

    favoritos: () => datos.favoritos,
    esFavorito: (id) => datos.favoritos.some((p) => p.id === id),
    alternarFavorito(pelicula) {
      const estaba = datos.favoritos.some((p) => p.id === pelicula.id);
      const { resenasTmdb, ...resumen } = pelicula; // solo lo que muestra la tarjeta
      cambiar({ favoritos: estaba ? datos.favoritos.filter((p) => p.id !== pelicula.id) : [resumen, ...datos.favoritos] });
      return !estaba;
    },

    resenasDe: (peliculaId) => datos.resenas.filter((r) => r.peliculaId === peliculaId),
    resena: (id) => datos.resenas.find((r) => r.id === id) || null,
    promedio(peliculaId) {
      const r = datos.resenas.filter((x) => x.peliculaId === peliculaId);
      return r.length ? Math.round((r.reduce((s, x) => s + x.puntaje, 0) / r.length) * 10) / 10 : null;
    },
    guardarResena({ id, peliculaId, puntaje, texto, nombre }) {
      const p = Number(puntaje);
      if (!(p >= 1 && p <= 5)) throw new Error('Elegí un puntaje de 1 a 5 estrellas.');
      const limpio = String(texto || '').trim();
      if (limpio.length < 3) throw new Error('Contanos en pocas palabras qué te pareció.');
      const campos = { puntaje: p, texto: limpio.slice(0, 600), nombre: String(nombre || '').trim().slice(0, 40) };
      if (id) {
        cambiar({ resenas: datos.resenas.map((r) => (r.id === id ? { ...r, ...campos } : r)) });
      } else {
        const nueva = { id: codigo(10), peliculaId, fecha: ahora().toISOString(), ...campos };
        cambiar({ resenas: [nueva, ...datos.resenas] });
      }
    },
    borrarResena: (id) => cambiar({ resenas: datos.resenas.filter((r) => r.id !== id) }),

    entradas: () => datos.entradas,
    butacasOcupadas: (funcionId) => datos.entradas.filter((e) => e.funcion.id === funcionId).flatMap((e) => e.butacas),
    reservar({ pelicula, funcion, butacas }) {
      if (!butacas.length) throw new Error('Elegí al menos una butaca.');
      if (butacas.length > MAX_BUTACAS) throw new Error(`Podés reservar hasta ${MAX_BUTACAS} butacas.`);
      const ocupadas = this.butacasOcupadas(funcion.id);
      if (butacas.some((b) => ocupadas.includes(b))) throw new Error('Alguna de esas butacas ya está reservada.');
      const entrada = {
        id: `CB-${codigo(5)}`,
        pelicula: { id: pelicula.id, titulo: pelicula.titulo, poster: pelicula.poster, duracion: pelicula.duracion },
        funcion: { ...funcion },
        butacas: [...butacas].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })),
      };
      cambiar({ entradas: [entrada, ...datos.entradas] });
      return entrada;
    },
    cancelarEntrada: (id) => cambiar({ entradas: datos.entradas.filter((e) => e.id !== id) }),
  };
}

// En modo privado estricto localStorage puede fallar: se usa memoria y la app sigue andando.
export function depositoSeguro() {
  try {
    const prueba = '__cine__';
    window.localStorage.setItem(prueba, '1');
    window.localStorage.removeItem(prueba);
    return window.localStorage;
  } catch {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  }
}
