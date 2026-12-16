# Cine Baires

Cartelera de cine con búsqueda, filtros, reseñas, favoritos y reserva de butacas. Trabajo final de Ingeniería en Software 3 (UCA).

Es un sitio estático: HTML, CSS y JavaScript, sin dependencias ni paso de build. Se instala como app en la pantalla de inicio y, después de la primera visita, abre sin conexión.

## Probarla en la computadora

```
npm start
```

Abre un servidor local y muestra la dirección para entrar desde esta computadora y desde otro dispositivo en la misma red wifi. Requiere Node 18 o posterior.

## Datos

- Muestra los estrenos de Argentina según TMDB. Si la API falla, usa `data/catalogo.json`, con 16 películas reales y afiches ilustrados para esta app.
- Para cambiar la key de TMDB: guardarla en `tmdb-key.txt` y correr `npm run tmdb`. Sin key, se usa siempre el catálogo local.
- Favoritos, reseñas y reservas se guardan en el dispositivo (`localStorage`).

## Limitaciones conocidas

- Los horarios y las reservas son de demostración: no hay servidor ni conexión con un cine.
- No hay pago en línea ni registro de usuarios.
- La key de TMDB queda visible en el código del sitio, porque no hay backend que la oculte.
- Lo guardado en un dispositivo no aparece en otro.

## Estructura

| Carpeta | Contenido |
|---|---|
| `js/app.js` | Rutas y controlador |
| `js/vistas/` | Una vista por pantalla |
| `js/componentes/` | Piezas de interfaz compartidas |
| `js/dominio/` | Reglas: filtros, fechas y funciones |
| `js/datos/` | Capa única de datos: TMDB o JSON local |
| `js/estado/` | Favoritos, reseñas y reservas |
| `tests/` | Pruebas unitarias y recorrido en navegador |

## Pruebas

```
npm test
```

El recorrido en navegador (`tests/recorrido-navegador.mjs`) necesita Playwright instalado aparte.
