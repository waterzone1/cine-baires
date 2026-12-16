import { TMDB_KEY } from './config.js';
import { crearCatalogo } from './datos/catalogo.js';
import { crearFuenteLocal } from './datos/fuente-local.js';
import { crearFuenteTmdb } from './datos/fuente-tmdb.js';
import { crearAlmacen, depositoSeguro } from './estado/almacen.js';
import { filtrosVacios } from './dominio/filtros.js';
import { html, iconos } from './componentes/html.js';
import { esqueletos, mensaje } from './componentes/tarjeta.js';
import { avisar } from './componentes/aviso.js';
import { TANDA, vistaCartelera } from './vistas/cartelera.js';
import { vistaDetalle } from './vistas/detalle.js';
import { vistaFavoritos } from './vistas/favoritos.js';
import { vistaReserva } from './vistas/reserva.js';
import { vistaEntradas } from './vistas/entradas.js';

const raiz = document.getElementById('contenido');
const almacen = crearAlmacen(depositoSeguro());
const catalogo = crearCatalogo({
  remota: TMDB_KEY ? crearFuenteTmdb({ key: TMDB_KEY }) : null,
  local: crearFuenteLocal(),
});

const hashActual = () => window.location.hash || '#/';
const recorrido = [hashActual()]; // pantallas abiertas, para saber si "Volver" queda dentro de la app
const posiciones = new Map();
let vista = null;
let turno = 0; // descarta respuestas que llegan después de cambiar de pantalla

const ctx = {
  almacen,
  peliculas: [],
  filtros: filtrosVacios(),
  visibles: TANDA,
  aviso: '',
  ahora: () => new Date(),
  reemplazar(hash) {
    recorrido.pop();
    window.location.replace(hash);
  },
};

if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

async function buscarPelicula(id) {
  const base = ctx.peliculas.find((p) => p.id === id) || almacen.favoritos().find((p) => p.id === id) || null;
  const p = await catalogo.detalle(id, base);
  return p ? { resenasTmdb: [], ...p } : null;
}

const cargandoDetalle = () => html`
  <div class="cargando-detalle esqueleto" role="status"><span class="solo-lector">Cargando</span>
    <span class="tarjeta-imagen"></span><span><span class="linea"></span><span class="linea corta"></span><span class="linea"></span></span></div>`;

async function mostrar({ volviendo = false, primera = false } = {}) {
  turno += 1;
  const mio = turno;
  const hash = hashActual();
  const [seccion = '', id, funcion] = hash.replace(/^#\/?/, '').split('/');
  if (vista?.cerrar) vista.cerrar();
  vista = null;
  document.querySelectorAll('dialog').forEach((d) => d.close());

  const pestania = ['favoritos', 'entradas'].includes(seccion) ? seccion : 'cartelera';
  document.querySelectorAll('[data-pestania]').forEach((e) => {
    if (e.dataset.pestania === pestania) e.setAttribute('aria-current', 'page');
    else e.removeAttribute('aria-current');
  });

  if (seccion === 'pelicula' || seccion === 'reserva') {
    raiz.innerHTML = String(cargandoDetalle());
    const p = await buscarPelicula(Number(id));
    if (mio !== turno) return;
    vista = seccion === 'pelicula' ? vistaDetalle(raiz, ctx, p) : vistaReserva(raiz, ctx, p, funcion);
  } else if (seccion === 'favoritos') vista = vistaFavoritos(raiz, ctx);
  else if (seccion === 'entradas') vista = vistaEntradas(raiz, ctx);
  else vista = vistaCartelera(raiz, ctx);

  document.title = `${vista.titulo} · Cine Baires`;
  // Los lectores de pantalla anuncian la pantalla nueva; al abrir la app no se roba el foco.
  if (!primera) raiz.querySelector('h1')?.focus({ preventScroll: true });
  window.scrollTo(0, volviendo ? posiciones.get(hash) || 0 : 0);
}

function pintarContadores() {
  const n = { favoritos: almacen.favoritos().length, entradas: almacen.entradas().length };
  document.querySelectorAll('[data-contador]').forEach((e) => {
    e.textContent = n[e.dataset.contador];
    e.hidden = !n[e.dataset.contador];
  });
}

async function iniciar() {
  raiz.innerHTML = String(html`<p class="solo-lector" role="status">Cargando la cartelera</p>${esqueletos()}`);
  try {
    ctx.peliculas = await catalogo.listar();
    ctx.aviso = catalogo.aviso;
    document.getElementById('origen').textContent = catalogo.origen === 'tmdb'
      ? 'Horarios de demostración. Datos e imágenes de TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.'
      : 'Programación de demostración. Los afiches son ilustraciones hechas para esta app.';
    await mostrar({ primera: true });
  } catch {
    raiz.innerHTML = String(mensaje({
      icono: iconos.cartelera,
      titulo: 'No pudimos cargar la cartelera',
      texto: 'Revisá tu conexión y volvé a intentar.',
      accion: html`<button type="button" class="boton boton-principal" data-accion="reintentar">Reintentar</button>`,
    }));
  }
}

window.addEventListener('hashchange', () => {
  const hash = hashActual();
  posiciones.set(recorrido[recorrido.length - 1], window.scrollY);
  const volviendo = recorrido[recorrido.length - 2] === hash;
  if (volviendo) recorrido.pop();
  else recorrido.push(hash);
  if (ctx.peliculas.length) mostrar({ volviendo });
});

document.addEventListener('click', (e) => {
  const boton = e.target.closest('[data-accion]');
  if (boton?.dataset.accion === 'reintentar') {
    catalogo.reintentar();
    iniciar();
  } else if (boton?.dataset.accion === 'favorito') {
    const id = Number(boton.dataset.id);
    const p = ctx.peliculas.find((x) => x.id === id) || almacen.favoritos().find((x) => x.id === id);
    if (!p) return;
    avisar(almacen.alternarFavorito(p) ? 'La agregamos a favoritos' : 'La quitamos de favoritos');
    raiz.querySelector(`[data-accion="favorito"][data-id="${id}"]`)?.focus({ preventScroll: true });
  } else if (e.target.closest('[data-volver]') && recorrido.length > 1) {
    e.preventDefault();
    window.history.back();
  }
});

almacen.suscribir(() => { pintarContadores(); if (vista?.alCambiar) vista.alCambiar(); });
window.addEventListener('storage', () => almacen.recargar()); // cambios hechos en otra pestaña

pintarContadores();
iniciar();

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
