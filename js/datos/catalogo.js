// Única puerta de entrada a los datos. Las pantallas no saben si vienen de TMDB
// o del catálogo local: si TMDB falla, se sigue con el local sin cortar la app.
export function crearCatalogo({ remota = null, local }) {
  let activa = remota || local;
  let aviso = '';

  async function conRespaldo(operacion) {
    if (activa === remota && remota) {
      try {
        return await operacion(remota);
      } catch {
        activa = local;
        aviso = 'No pudimos conectar con TMDB. Te mostramos el catálogo propio del cine.';
      }
    }
    return operacion(local);
  }

  return {
    listar: () => conRespaldo((f) => f.listar()),
    async detalle(id, conocida = null) {
      // Si falla solo un detalle, alcanza con lo que ya teníamos en la lista.
      try {
        const p = await activa.detalle(id);
        if (!p) return conocida;
        return conocida ? { ...p, estado: conocida.estado } : p;
      } catch {
        return conocida || local.detalle(id).catch(() => null);
      }
    },
    get origen() { return activa.nombre; },
    get aviso() { return aviso; },
    reintentar() { activa = remota || local; aviso = ''; },
  };
}
