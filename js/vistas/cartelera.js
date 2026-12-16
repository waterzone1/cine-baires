import { html, iconos } from '../componentes/html.js';
import { tarjeta, mensaje } from '../componentes/tarjeta.js';
import { abrirDialogo } from '../componentes/aviso.js';
import { proximaFuncion, funcionesDelDia } from '../dominio/funciones.js';
import { claveDia, fechaLarga } from '../dominio/fechas.js';
import {
  ESTADOS, DURACIONES, ORDENES, aplicarFiltros, cantidadActivos, filtrosVacios, generosDe,
} from '../dominio/filtros.js';

export const TANDA = 20; // completa filas de 2, 4 y 5 columnas

const opciones = (grupo, lista, elegido) => html`
  <div class="chips">${lista.map(([v, t]) => html`
    <label class="chip"><input type="radio" name="${grupo}" value="${v}" ${v === elegido ? html`checked` : ''}><span>${t}</span></label>`)}</div>`;

function campos(peliculas, f) {
  const hayDuracion = peliculas.some((p) => p.duracion); // la lista de TMDB no la trae
  return html`
    <fieldset><legend>Género</legend>${opciones('genero', [['', 'Todos'], ...generosDe(peliculas).map((g) => [g, g])], f.genero)}</fieldset>
    <fieldset><legend>Estado</legend>${opciones('estado', [['', 'Todos'], ...Object.entries(ESTADOS)], f.estado)}</fieldset>
    ${hayDuracion ? html`<fieldset><legend>Duración</legend>${opciones('duracion', [['', 'Cualquiera'], ...Object.entries(DURACIONES)], f.duracion)}</fieldset>` : ''}
    <fieldset><legend>Orden</legend>${opciones('orden', Object.entries(ORDENES), f.orden)}</fieldset>`;
}

const leerForm = (form) => Object.fromEntries(new FormData(form));

export function vistaCartelera(raiz, ctx) {
  const { almacen, peliculas } = ctx;
  let observador = null;
  const hoy = claveDia(ctx.ahora());
  const hoyHay = new Set(funcionesDelDia(peliculas, hoy, ctx.ahora()).map((f) => f.peliculaId)).size;

  raiz.innerHTML = String(html`
    <section class="cartelera">
      <div class="cartelera-encabezado">
        <div>
          <h1 tabindex="-1">Cartelera</h1>
          <p class="bajada">${fechaLarga(hoy)} · ${hoyHay} películas hoy</p>
        </div>
        <div class="busqueda" role="search">
          <label class="campo-buscar">
            ${iconos.buscar}<span class="solo-lector">Buscar por título, dirección o elenco</span>
            <input type="search" id="buscar" placeholder="Buscar película" autocomplete="off" enterkeyhint="search" value="${ctx.filtros.texto}">
          </label>
          <button type="button" class="boton boton-filtros" data-abrir-filtros>${iconos.filtros}<span>Filtros</span><span class="contador" data-activos hidden></span></button>
        </div>
      </div>
      ${ctx.aviso ? html`<p class="franja">${ctx.aviso} <button type="button" class="enlace" data-accion="reintentar">Reintentar</button></p>` : ''}
      <div class="cartelera-cuerpo">
        <form class="panel-filtros" aria-label="Filtros">
          <div class="panel-titulo"><h2>Filtros</h2><button type="button" class="enlace" data-limpiar>Limpiar</button></div>
          <div data-campos></div>
        </form>
        <div class="resultados">
          <p class="cantidad" role="status" aria-live="polite"></p>
          <div data-lista></div>
        </div>
      </div>
    </section>`);

  const $ = (s) => raiz.querySelector(s);
  const panel = $('.panel-filtros');

  function pintarCampos() { panel.querySelector('[data-campos]').innerHTML = String(campos(peliculas, ctx.filtros)); }

  function pintarLista() {
    const lista = aplicarFiltros(peliculas, ctx.filtros);
    const ahora = ctx.ahora();
    const activos = cantidadActivos(ctx.filtros);
    $('[data-activos]').hidden = !activos;
    $('[data-activos]').textContent = activos;
    $('.cantidad').textContent = lista.length === 1 ? '1 película' : `${lista.length} películas`;
    if (observador) observador.disconnect();

    if (!lista.length) {
      $('[data-lista]').innerHTML = String(mensaje({
        icono: iconos.buscar,
        titulo: 'No encontramos películas',
        texto: 'Probá con otra palabra o sacá algún filtro.',
        accion: html`<button type="button" class="boton" data-limpiar>Limpiar filtros</button>`,
      }));
      return;
    }
    const parte = lista.slice(0, ctx.visibles);
    $('[data-lista]').innerHTML = String(html`
      <ul class="grilla">${parte.map((p, i) => tarjeta(p, {
        favorita: almacen.esFavorito(p.id),
        funcion: proximaFuncion(peliculas, p.id, ahora),
        promedio: almacen.promedio(p.id),
        prioridad: i < 4,
        ahora,
      }))}</ul>
      ${lista.length > parte.length ? html`<button type="button" class="boton ver-mas" data-mas>Ver más películas</button>` : ''}`);

    const mas = $('[data-mas]');
    if (mas && 'IntersectionObserver' in window) {
      observador = new IntersectionObserver((e) => { if (e[0].isIntersecting) verMas(); }, { rootMargin: '400px' });
      observador.observe(mas);
    }
  }

  function verMas() { ctx.visibles += TANDA; pintarLista(); }

  function filtrar(cambios) {
    Object.assign(ctx.filtros, cambios);
    ctx.visibles = TANDA;
    pintarLista();
  }

  function limpiar() {
    $('#buscar').value = '';
    filtrar(filtrosVacios());
    pintarCampos();
  }

  function abrirFiltros() {
    const d = abrirDialogo(html`
      <form method="dialog" class="hoja" aria-labelledby="t-filtros">
        <div class="panel-titulo"><h2 id="t-filtros">Filtros</h2><button type="button" class="enlace" data-vaciar>Limpiar</button></div>
        <div data-campos class="hoja-cuerpo">${campos(peliculas, ctx.filtros)}</div>
        <div class="hoja-pie">
          <button type="button" class="boton" data-cerrar>Volver</button>
          <button type="submit" class="boton boton-principal">Buscar</button>
        </div>
      </form>`);
    const form = d.querySelector('form');
    d.querySelector('[data-vaciar]').addEventListener('click', () => {
      d.querySelector('[data-campos]').innerHTML = String(campos(peliculas, filtrosVacios()));
    });
    form.addEventListener('submit', () => { filtrar(leerForm(form)); pintarCampos(); });
  }

  $('#buscar').addEventListener('input', (e) => filtrar({ texto: e.target.value }));
  $('#buscar').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  panel.addEventListener('change', () => filtrar(leerForm(panel)));
  panel.addEventListener('submit', (e) => e.preventDefault());
  const alTocar = (e) => {
    if (e.target.closest('[data-abrir-filtros]')) abrirFiltros();
    else if (e.target.closest('[data-limpiar]')) limpiar();
    else if (e.target.closest('[data-mas]')) verMas();
  };
  raiz.addEventListener('click', alTocar);

  pintarCampos();
  pintarLista();
  return {
    titulo: 'Cartelera',
    alCambiar: pintarLista,
    cerrar() { if (observador) observador.disconnect(); raiz.removeEventListener('click', alTocar); },
  };
}
