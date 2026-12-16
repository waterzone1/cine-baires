import { html, iconos } from '../componentes/html.js';
import { mensaje, tarjeta } from '../componentes/tarjeta.js';
import { proximaFuncion } from '../dominio/funciones.js';

export function vistaFavoritos(raiz, ctx) {
  const { almacen, peliculas } = ctx;

  function pintar() {
    const ahora = ctx.ahora();
    // Si la película sigue en el catálogo se usan sus datos actuales.
    const lista = almacen.favoritos().map((f) => peliculas.find((p) => p.id === f.id) || f);
    raiz.innerHTML = String(html`
      <section>
        <h1 tabindex="-1">Favoritos</h1>
        ${lista.length ? html`
          <p class="bajada">Las películas que guardaste en este dispositivo.</p>
          <ul class="grilla grilla-ancha">${lista.map((p) => tarjeta(p, {
            favorita: true, funcion: proximaFuncion(peliculas, p.id, ahora), promedio: almacen.promedio(p.id), ahora,
          }))}</ul>` : mensaje({
            icono: iconos.favorito,
            titulo: 'Todavía no guardaste películas',
            texto: 'Entrá a una película y deslizá el corazón para agregarla acá.',
            accion: html`<a class="boton boton-principal" href="#/">Ver la cartelera</a>`,
          })}
      </section>`);
  }

  pintar();
  return { titulo: 'Favoritos', alCambiar: pintar };
}
