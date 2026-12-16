import { html, iconos } from './html.js';

// El gesto propio de la app original: deslizar para agregar a favoritos.
// Se mide el ancho real del control (antes era un valor fijo en píxeles)
// y también responde a un toque, al teclado y a lectores de pantalla.
const texto = (activo) => (activo ? 'Deslizá para quitar de favoritos' : 'Deslizá para agregar a favoritos');

export const deslizador = (activo) => html`
  <button type="button" class="deslizador" role="switch" aria-checked="${String(activo)}" aria-label="En favoritos" data-deslizador>
    <span class="deslizador-texto">${texto(activo)}</span>
    <span class="deslizador-perilla">${iconos.favorito}</span>
  </button>`;

export function pintarDeslizador(boton, activo) {
  boton.setAttribute('aria-checked', String(activo));
  boton.querySelector('.deslizador-texto').textContent = texto(activo);
}

export function activarDeslizador(boton, alCambiar) {
  const perilla = boton.querySelector('.deslizador-perilla');
  const activo = () => boton.getAttribute('aria-checked') === 'true';
  const recorrido = () => boton.clientWidth - perilla.offsetWidth - 8;
  let inicio = null;
  let corrido = 0;
  let huboGesto = false;

  const soltar = () => {
    inicio = null;
    boton.classList.remove('arrastrando');
    perilla.style.transform = '';
  };

  boton.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    inicio = e.clientX;
    corrido = 0;
    huboGesto = false;
    boton.setPointerCapture(e.pointerId);
  });
  boton.addEventListener('pointermove', (e) => {
    if (inicio === null) return;
    corrido = e.clientX - inicio;
    if (!huboGesto && Math.abs(corrido) < 6) return;
    huboGesto = true;
    boton.classList.add('arrastrando');
    const max = recorrido();
    const x = Math.min(max, Math.max(0, (activo() ? max : 0) + corrido));
    perilla.style.transform = `translateX(${x}px)`;
  });
  boton.addEventListener('pointerup', () => {
    if (inicio === null) return;
    const mitad = recorrido() * 0.5;
    const completo = huboGesto && (activo() ? corrido < -mitad : corrido > mitad);
    soltar();
    if (completo) alCambiar();
  });
  boton.addEventListener('pointercancel', soltar);
  // Toque simple, Enter o barra espaciadora. Si fue un arrastre, ya se resolvió arriba.
  boton.addEventListener('click', () => {
    if (huboGesto) { huboGesto = false; return; }
    alCambiar();
  });
}
