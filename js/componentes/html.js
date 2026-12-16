// Plantillas que escapan todo lo que se interpola: ni una reseña ni un dato de la API pueden inyectar HTML.
const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = (v) => String(v).replace(/[&<>"']/g, (c) => MAPA[c]);

class Html {
  constructor(texto) { this.texto = texto; }
  toString() { return this.texto; }
}

function valor(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Html) return v.texto;
  if (Array.isArray(v)) return v.map(valor).join('');
  return escapar(v);
}

export function html(partes, ...valores) {
  return new Html(partes.reduce((s, p, i) => s + valor(valores[i - 1]) + p));
}

const svg = (contenido, clase = '') => new Html(
  `<svg class="icono ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${contenido}</svg>`,
);

export const iconos = {
  cartelera: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5"/>'),
  favorito: svg('<path d="M12 20s-7.5-4.6-9.3-9A5.3 5.3 0 0 1 12 6.6 5.3 5.3 0 0 1 21.3 11C19.5 15.4 12 20 12 20z"/>', 'icono-corazon'),
  entrada: svg('<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 3"/>'),
  buscar: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  filtros: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  volver: svg('<path d="m14 6-6 6 6 6"/>'),
  estrella: svg('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>', 'icono-estrella'),
};
