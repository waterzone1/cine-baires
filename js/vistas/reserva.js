import { html, iconos } from '../componentes/html.js';
import { afiche, mensaje } from '../componentes/tarjeta.js';
import { avisar } from '../componentes/aviso.js';
import { buscarFuncion } from '../dominio/funciones.js';
import { fechaLarga } from '../dominio/fechas.js';
import { MAX_BUTACAS } from '../estado/almacen.js';

const FILAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const COLUMNAS = [1, 2, 3, 4, 5, 6, 7, 8];

export function vistaReserva(raiz, ctx, pelicula, funcionId) {
  const { almacen } = ctx;
  const funcion = pelicula && buscarFuncion(ctx.peliculas, pelicula.id, funcionId, ctx.ahora());
  if (!funcion) {
    raiz.innerHTML = String(mensaje({
      icono: iconos.entrada,
      titulo: 'Esa función ya no está disponible',
      texto: 'Puede que ya haya empezado. Elegí otro horario.',
      accion: html`<a class="boton boton-principal" href="${pelicula ? `#/pelicula/${pelicula.id}` : '#/'}">Ver otros horarios</a>`,
    }));
    return { titulo: 'Función no disponible' };
  }

  const ocupadas = almacen.butacasOcupadas(funcion.id);
  const elegidas = new Set();

  const butaca = (b, n) => {
    const ocupada = ocupadas.includes(b);
    return html`<button type="button" class="butaca" data-butaca="${b}" aria-pressed="false" aria-label="Butaca ${b}${ocupada ? ', ya reservada' : ''}" ${ocupada ? html`disabled` : ''}>${n}</button>`;
  };

  raiz.innerHTML = String(html`
    <section class="reserva">
      <a class="volver" href="#/pelicula/${pelicula.id}" data-volver>${iconos.volver}<span>Volver</span></a>
      <div class="reserva-sala">
        <h1 tabindex="-1">Elegí tus butacas</h1>
        <p class="bajada">Hasta ${MAX_BUTACAS} por reserva.</p>
        <div class="pantalla" aria-hidden="true">Pantalla</div>
        <div class="butacas" role="group" aria-label="Butacas de la sala ${funcion.sala}">
          ${FILAS.map((fila) => html`<div class="fila"><span class="fila-letra" aria-hidden="true">${fila}</span>${COLUMNAS.map((n) => butaca(fila + n, n))}</div>`)}
        </div>
        <ul class="referencias"><li><span class="muestra"></span>Libre</li><li><span class="muestra elegida"></span>Elegida</li><li><span class="muestra ocupada"></span>Reservada</li></ul>
        <p class="nota aclaracion">Pagás en la boletería. Es una demostración: la reserva queda solo en este dispositivo.</p>
      </div>
      <aside class="reserva-resumen" aria-label="Resumen de la reserva">
        <div class="resumen-pelicula">${afiche(pelicula)}
          <div><h2>${pelicula.titulo}</h2><p>${fechaLarga(funcion.dia)}<br>${funcion.hora} · Sala ${funcion.sala}</p></div></div>
        <p class="resumen-butacas" role="status" aria-live="polite"></p>
        <button type="button" class="boton boton-principal" data-confirmar disabled>Reservar</button>
      </aside>
    </section>`);

  const boton = raiz.querySelector('[data-confirmar]');

  function pintar() {
    const n = elegidas.size;
    raiz.querySelector('.resumen-butacas').textContent = n ? `Butacas: ${[...elegidas].sort().join(', ')}` : 'Todavía no elegiste butacas.';
    boton.disabled = !n;
    boton.textContent = n ? `Reservar ${n} ${n === 1 ? 'butaca' : 'butacas'}` : 'Reservar';
  }

  const alTocar = (e) => {
    const b = e.target.closest('[data-butaca]');
    if (b) {
      const id = b.dataset.butaca;
      if (elegidas.has(id)) elegidas.delete(id);
      else if (elegidas.size >= MAX_BUTACAS) {
        avisar(`Podés reservar hasta ${MAX_BUTACAS} butacas`, { error: true });
        return;
      } else elegidas.add(id);
      b.setAttribute('aria-pressed', String(elegidas.has(id)));
      pintar();
    } else if (e.target.closest('[data-confirmar]')) {
      try {
        almacen.reservar({ pelicula, funcion, butacas: [...elegidas] });
        avisar('Listo, guardamos tu reserva');
        ctx.reemplazar('#/entradas');
      } catch (error) {
        avisar(error.message, { error: true });
      }
    }
  };
  raiz.addEventListener('click', alTocar);
  pintar();
  return { titulo: `Reservar ${pelicula.titulo}`, cerrar() { raiz.removeEventListener('click', alTocar); } };
}
