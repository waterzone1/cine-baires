import { html, iconos } from '../componentes/html.js';
import { afiche, marcaEstado, mensaje } from '../componentes/tarjeta.js';
import { activarDeslizador, deslizador, pintarDeslizador } from '../componentes/deslizador.js';
import { abrirDialogo, avisar, confirmar } from '../componentes/aviso.js';
import { agenda } from '../dominio/funciones.js';
import { claveDia, duracionTexto, fechaCorta, nombreDia } from '../dominio/fechas.js';

const ESCALA = [1, 2, 3, 4, 5];
const cuantas = (n) => (n === 1 ? '1 reseña' : `${n} reseñas`);

const estrellas = (n) => html`<span class="estrellas" role="img" aria-label="${n} de 5 estrellas">${ESCALA.map((i) => html`<span class="${i <= Math.round(n) ? 'llena' : ''}">${iconos.estrella}</span>`)}</span>`;

const formulario = (pelicula, r) => html`
  <form class="hoja" aria-labelledby="t-resena" novalidate>
    <div class="panel-titulo"><h2 id="t-resena">${r ? 'Editar reseña' : 'Escribir reseña'}</h2></div>
    <div class="hoja-cuerpo">
      <div class="resena-pelicula">${afiche(pelicula)}<p>${pelicula.titulo}</p></div>
      <fieldset class="elegir-estrellas" data-valor="${r?.puntaje || 0}">
        <legend>Tu puntaje</legend>
        ${ESCALA.map((i) => html`<label><input type="radio" name="puntaje" value="${i}" aria-label="${i} de 5" ${r?.puntaje === i ? html`checked` : ''}>${iconos.estrella}</label>`)}
      </fieldset>
      <label class="campo">Tu opinión<textarea name="texto" rows="4" maxlength="600" placeholder="¿La recomendarías? ¿Por qué?">${r?.texto || ''}</textarea></label>
      <label class="campo">Tu nombre (opcional)<input name="nombre" maxlength="40" autocomplete="given-name" value="${r?.nombre || ''}"></label>
      <p class="nota">Queda guardada solo en este dispositivo.</p>
      <p class="error-campo" role="alert"></p>
    </div>
    <div class="hoja-pie">
      <button type="button" class="boton" data-cerrar>Volver</button>
      <button type="submit" class="boton boton-principal">${r ? 'Guardar cambios' : 'Guardar reseña'}</button>
    </div>
  </form>`;

export function vistaDetalle(raiz, ctx, p) {
  const { almacen, peliculas } = ctx;
  if (!p) {
    raiz.innerHTML = String(mensaje({
      icono: iconos.cartelera,
      titulo: 'No encontramos esa película',
      texto: 'Puede que ya no esté en cartelera.',
      accion: html`<a class="boton boton-principal" href="#/">Ver la cartelera</a>`,
    }));
    return { titulo: 'Película no encontrada' };
  }

  const dias = agenda(peliculas, p.id, ctx.ahora());
  let elegido = dias.find((d) => d.funciones.length)?.dia || '';

  const ficha = [
    ['Dirección', p.direccion.join(', ')],
    ['Elenco', p.elenco.join(', ')],
    ['País', p.paises.join(', ')],
    ['Título original', p.tituloOriginal !== p.titulo ? p.tituloOriginal : ''],
  ].filter(([, v]) => v);

  raiz.innerHTML = String(html`
    <article class="detalle">
      <a class="volver" href="#/" data-volver>${iconos.volver}<span>Volver</span></a>
      <div class="detalle-afiche">
        <div class="marco marco-${p.estado}">${afiche(p, { prioridad: true })}</div>
        ${deslizador(almacen.esFavorito(p.id))}
      </div>
      <div class="detalle-info">
        ${marcaEstado(p.estado)}
        <h1 tabindex="-1">${p.titulo}</h1>
        <p class="bajada">${[p.anio, duracionTexto(p.duracion), p.generos.join(', ')].filter(Boolean).join(' · ')}</p>
        <div class="puntajes" data-puntajes></div>
        <p class="sinopsis">${p.sinopsis || 'Todavía no tenemos la sinopsis de esta película.'}</p>
        ${p.trailer ? html`<a class="boton" href="${p.trailer}" target="_blank" rel="noopener">Ver tráiler</a>` : ''}
        ${ficha.length ? html`<dl class="ficha">${ficha.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ''}
      </div>
      <section class="detalle-funciones" aria-labelledby="t-funciones">
        <h2 id="t-funciones">Funciones</h2>
        <div data-funciones></div>
      </section>
      <section class="detalle-resenas" aria-labelledby="t-resenas">
        <div class="panel-titulo"><h2 id="t-resenas">Reseñas</h2><button type="button" class="boton" data-resena>Escribir reseña</button></div>
        <div data-resenas></div>
      </section>
    </article>`);

  const $ = (s) => raiz.querySelector(s);

  function pintarFunciones() {
    if (!elegido) {
      $('[data-funciones]').innerHTML = String(html`<p class="vacio">${p.estado === 'proximamente'
        ? 'Todavía no hay funciones. Guardala en favoritos para encontrarla rápido cuando se estrene.'
        : 'No quedan funciones esta semana.'}</p>`);
      return;
    }
    $('[data-funciones]').innerHTML = String(html`
      <div class="dias" role="group" aria-label="Elegí el día">${dias.map((d) => html`
        <button type="button" class="dia" data-dia="${d.dia}" aria-pressed="${String(d.dia === elegido)}" ${d.funciones.length ? '' : html`disabled`}>
          <strong>${nombreDia(d.dia, ctx.ahora())}</strong><span>${fechaCorta(d.dia)}</span></button>`)}</div>
      <ul class="horarios">${dias.find((d) => d.dia === elegido).funciones.map((f) => html`
        <li><a class="horario" href="#/reserva/${p.id}/${f.id}"><strong>${f.hora}</strong><span>Sala ${f.sala}</span></a></li>`)}</ul>
      <p class="nota">Tocá un horario para elegir butacas. Los horarios son de demostración.</p>`);
  }

  function pintarResenas() {
    const propias = almacen.resenasDe(p.id);
    const prom = almacen.promedio(p.id);
    $('[data-puntajes]').innerHTML = String(html`
      ${prom ? html`${estrellas(prom)}<span>${prom} de 5 · ${cuantas(propias.length)}</span>` : html`<span class="nota">Sin puntaje todavía</span>`}
      ${p.puntajeTmdb ? html`<span class="etiqueta">TMDB ${p.puntajeTmdb}/10 · ${p.votosTmdb} votos</span>` : ''}`);
    $('[data-resenas]').innerHTML = String(html`
      ${propias.length ? html`<ul class="resenas">${propias.map((r) => html`
        <li class="resena">
          <div class="resena-cabeza"><strong>${r.nombre || 'Anónimo'}</strong>${estrellas(r.puntaje)}</div>
          <p>${r.texto}</p>
          <div class="resena-pie"><span class="nota">${fechaCorta(claveDia(new Date(r.fecha)))}</span>
            <button type="button" class="enlace" data-editar="${r.id}">Editar</button>
            <button type="button" class="enlace" data-borrar="${r.id}">Borrar</button></div>
        </li>`)}</ul>` : html`<p class="vacio">Todavía no hay reseñas. Si ya la viste, contá qué te pareció.</p>`}
      ${p.resenasTmdb.length ? html`<h3>Reseñas en TMDB</h3><ul class="resenas">${p.resenasTmdb.map((r) => html`
        <li class="resena"><strong>${r.autor}</strong><p class="recortada">${r.texto}</p><a class="enlace" href="${r.url}" target="_blank" rel="noopener">Leer completa en TMDB</a></li>`)}</ul>` : ''}`);
  }

  function abrirResena(id) {
    const d = abrirDialogo(formulario(p, id ? almacen.resena(id) : null));
    const form = d.querySelector('form');
    form.addEventListener('change', (e) => {
      if (e.target.name === 'puntaje') d.querySelector('.elegir-estrellas').dataset.valor = e.target.value;
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        almacen.guardarResena({ ...Object.fromEntries(new FormData(form)), id, peliculaId: p.id });
        d.close();
        avisar(id ? 'Guardamos los cambios' : 'Guardamos tu reseña');
      } catch (error) {
        d.querySelector('.error-campo').textContent = error.message;
      }
    });
  }

  activarDeslizador($('[data-deslizador]'), () => {
    avisar(almacen.alternarFavorito(p) ? 'La agregamos a favoritos' : 'La quitamos de favoritos');
  });

  const alTocar = (e) => {
    const datos = e.target.closest('button')?.dataset;
    if (!datos) return;
    if (datos.dia) {
      elegido = datos.dia;
      const corrimiento = $('.dias').scrollLeft;
      pintarFunciones();
      $('.dias').scrollLeft = corrimiento;
      $(`[data-dia="${elegido}"]`).focus({ preventScroll: true });
    } else if ('resena' in datos) abrirResena();
    else if (datos.editar) abrirResena(datos.editar);
    else if (datos.borrar) {
      confirmar({ titulo: '¿Borrar esta reseña?', texto: 'No se puede deshacer.', boton: 'Borrar' }, () => {
        almacen.borrarResena(datos.borrar);
        avisar('Borramos la reseña');
      });
    }
  };
  raiz.addEventListener('click', alTocar);

  pintarFunciones();
  pintarResenas();
  return {
    titulo: p.titulo,
    alCambiar() { pintarDeslizador($('[data-deslizador]'), almacen.esFavorito(p.id)); pintarResenas(); },
    cerrar() { raiz.removeEventListener('click', alTocar); },
  };
}
