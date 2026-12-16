import { html, iconos } from '../componentes/html.js';
import { afiche, mensaje } from '../componentes/tarjeta.js';
import { avisar, confirmar } from '../componentes/aviso.js';
import { aFecha, fechaLarga } from '../dominio/fechas.js';

export function vistaEntradas(raiz, ctx) {
  const { almacen } = ctx;

  const boleto = (e, pasada) => html`
    <li class="boleto ${pasada ? 'boleto-pasado' : ''}">
      ${afiche(e.pelicula)}
      <div class="boleto-datos">
        <h2>${e.pelicula.titulo}</h2>
        <p>${fechaLarga(e.funcion.dia)}, ${e.funcion.hora}</p>
        <p>Sala ${e.funcion.sala} · ${e.butacas.length === 1 ? 'Butaca' : 'Butacas'} ${e.butacas.join(', ')}</p>
      </div>
      <div class="boleto-talon">
        <span class="nota">Código</span><strong class="boleto-codigo">${e.id}</strong>
        ${pasada ? html`<span class="nota">Función terminada</span>` : html`<button type="button" class="enlace" data-cancelar="${e.id}">Cancelar reserva</button>`}
      </div>
    </li>`;

  function pintar() {
    const ahora = ctx.ahora();
    const cuando = (e) => aFecha(e.funcion.dia, e.funcion.hora);
    const termino = (e) => new Date(cuando(e).getTime() + (e.pelicula.duracion || 120) * 60000) < ahora;
    const todas = [...almacen.entradas()].sort((a, b) => cuando(a) - cuando(b));
    const proximas = todas.filter((e) => !termino(e));
    const pasadas = todas.filter(termino).reverse();

    raiz.innerHTML = String(html`
      <section>
        <h1 tabindex="-1">Mis entradas</h1>
        ${todas.length ? html`
          <p class="bajada">Mostrá el código en la boletería para pagar y retirar.</p>
          <ul class="boletos">${proximas.map((e) => boleto(e, false))}${pasadas.map((e) => boleto(e, true))}</ul>
          <p class="nota">Reservas de demostración, guardadas solo en este dispositivo.</p>` : mensaje({
            icono: iconos.entrada,
            titulo: 'Todavía no tenés entradas',
            texto: 'Elegí una película, un horario y tus butacas.',
            accion: html`<a class="boton boton-principal" href="#/">Ver la cartelera</a>`,
          })}
      </section>`);
  }

  const alTocar = (ev) => {
    const id = ev.target.closest('[data-cancelar]')?.dataset.cancelar;
    if (!id) return;
    confirmar({ titulo: `¿Cancelar la reserva ${id}?`, texto: 'Las butacas vuelven a quedar libres.', boton: 'Cancelar reserva' }, () => {
      almacen.cancelarEntrada(id);
      avisar('Cancelamos la reserva');
    });
  };
  raiz.addEventListener('click', alTocar);
  pintar();
  return { titulo: 'Mis entradas', alCambiar: pintar, cerrar() { raiz.removeEventListener('click', alTocar); } };
}
