import { html, iconos } from './html.js';
import { ESTADOS } from '../dominio/filtros.js';
import { duracionTexto, nombreDia } from '../dominio/fechas.js';

export function afiche(p, { prioridad = false } = {}) {
  if (!p.poster) return html`<span class="afiche afiche-vacio" aria-hidden="true">${p.titulo}</span>`;
  return html`<img class="afiche" src="${p.poster}" alt="" width="400" height="600" decoding="async" ${prioridad ? '' : html`loading="lazy"`}>`;
}

export const marcaEstado = (estado) =>
  html`<span class="marca"><span class="circulo circulo-${estado}" aria-hidden="true"></span>${ESTADOS[estado]}</span>`;

export function tarjeta(p, { favorita, funcion, promedio, ahora, prioridad }) {
  let pie = 'Sin funciones';
  if (p.estado === 'proximamente') pie = 'Próximamente';
  else if (funcion) pie = `${nombreDia(funcion.dia, ahora)} ${funcion.hora}`;

  return html`
    <li class="tarjeta">
      <a class="tarjeta-enlace" href="#/pelicula/${p.id}" aria-label="${p.titulo}. ${ESTADOS[p.estado]}. ${pie}">
        <span class="tarjeta-imagen">
          ${afiche(p, { prioridad })}
          ${promedio ? html`<span class="puntaje">${iconos.estrella}${promedio}</span>` : ''}
          <span class="tarjeta-titulo">
            <span class="circulo circulo-${p.estado}" title="${ESTADOS[p.estado]}"></span>
            <span>${p.titulo}</span>
          </span>
        </span>
        <span class="tarjeta-datos">
          <span class="tarjeta-generos">${p.generos.slice(0, 2).join(', ')}</span>
          <span class="tarjeta-pie"><strong>${pie}</strong><span>${duracionTexto(p.duracion)}</span></span>
        </span>
      </a>
      <button class="boton-corazon" type="button" data-accion="favorito" data-id="${p.id}" aria-pressed="${String(favorita)}"
        aria-label="${p.titulo} en favoritos">${iconos.favorito}</button>
    </li>`;
}

export const esqueletos = (n = 8) => html`
  <ul class="grilla grilla-ancha" aria-hidden="true">${Array.from({ length: n }, () => html`<li class="tarjeta esqueleto"><span class="tarjeta-imagen"></span><span class="linea"></span><span class="linea corta"></span></li>`)}</ul>`;

export const mensaje = ({ icono, titulo, texto, accion }) => html`
  <div class="mensaje">
    <span class="mensaje-icono">${icono}</span>
    <h2>${titulo}</h2>
    <p>${texto}</p>
    ${accion || ''}
  </div>`;
