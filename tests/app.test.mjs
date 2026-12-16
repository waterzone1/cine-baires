import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { aFecha, claveDia, duracionTexto, nombreDia, sumarDias } from '../js/dominio/fechas.js';
import { agenda, buscarFuncion, funcionesDelDia, proximaFuncion } from '../js/dominio/funciones.js';
import { aplicarFiltros, cantidadActivos, filtrosVacios } from '../js/dominio/filtros.js';
import { crearAlmacen, MAX_BUTACAS } from '../js/estado/almacen.js';
import { aPelicula, estadoSegunEstreno } from '../js/datos/modelo.js';
import { crearCatalogo } from '../js/datos/catalogo.js';
import { crearFuenteLocal } from '../js/datos/fuente-local.js';
import { crearFuenteTmdb } from '../js/datos/fuente-tmdb.js';
import { html } from '../js/componentes/html.js';

const leer = (r) => readFileSync(new URL(r, import.meta.url), 'utf8');
const json = JSON.parse(leer('../data/catalogo.json'));
const peliculas = json.results.map((d) => aPelicula(d));
const MANIANA = new Date(2026, 11, 16, 9, 0);
const NOCHE = new Date(2026, 11, 16, 23, 50);
const responde = (cuerpo, status = 200) => async () => ({ ok: status < 400, status, json: async () => cuerpo });
const deposito = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('el catálogo local está completo y cada afiche existe', () => {
  assert.equal(new Set(json.results.map((p) => p.id)).size, json.results.length);
  for (const p of peliculas) {
    assert.ok(p.titulo && p.sinopsis && p.duracion && p.generos.length && p.direccion.length, p.titulo);
    assert.ok(leer(`../${p.poster}`).startsWith('<svg'), p.poster);
    assert.equal(p.puntajeTmdb, null, 'no se inventan puntajes');
  }
});

test('el service worker guarda todos los archivos de la app', () => {
  const sw = leer('../sw.js');
  const recorrer = (d) => readdirSync(new URL(`../${d}/`, import.meta.url), { withFileTypes: true })
    .flatMap((x) => (x.isDirectory() ? recorrer(`${d}/${x.name}`) : `${d}/${x.name}`));
  for (const f of ['js', 'css', 'data', 'assets', 'icons'].flatMap(recorrer)) assert.ok(sw.includes(`'${f}'`), `falta ${f}`);
});

test('no hay rutas absolutas que rompan GitHub Pages', () => {
  assert.doesNotMatch(leer('../index.html'), /(?:src|href)="\//);
  assert.equal(JSON.parse(leer('../manifest.webmanifest')).start_url, './');
});

test('ninguna sala tiene funciones superpuestas en la semana', () => {
  for (let i = 0; i < 7; i += 1) {
    const salas = {};
    for (const f of funcionesDelDia(peliculas, claveDia(sumarDias(MANIANA, i)), MANIANA)) {
      const inicio = aFecha(f.dia, f.hora).getTime();
      (salas[f.sala] ||= []).push([inicio, inicio + peliculas.find((p) => p.id === f.peliculaId).duracion * 60000]);
    }
    for (const lista of Object.values(salas)) {
      lista.sort((a, b) => a[0] - b[0]);
      lista.slice(1).forEach((f, k) => assert.ok(f[0] >= lista[k][1]));
    }
  }
});

test('toda película en cartelera tiene función próxima, también a la noche y en cualquier fecha', () => {
  for (const ahora of [MANIANA, NOCHE, new Date(2027, 1, 28, 20), new Date(2028, 1, 29, 12)]) {
    for (const p of peliculas) {
      const f = proximaFuncion(peliculas, p.id, ahora);
      if (p.estado === 'proximamente') assert.equal(f, null);
      else assert.ok(f && aFecha(f.dia, f.hora) > ahora, `${p.titulo} ${ahora}`);
    }
  }
});

test('no se puede reservar una función que ya empezó', () => {
  const f = proximaFuncion(peliculas, peliculas[0].id, MANIANA);
  assert.deepEqual(buscarFuncion(peliculas, f.peliculaId, f.id, MANIANA), f);
  assert.equal(buscarFuncion(peliculas, f.peliculaId, f.id, sumarDias(aFecha(f.dia), 1)), null);
  assert.equal(agenda(peliculas, peliculas[0].id, MANIANA).length, 7);
});

test('la búsqueda ignora tildes y mayúsculas, y mira título, dirección y elenco', () => {
  const buscar = (texto) => aplicarFiltros(peliculas, { ...filtrosVacios(), texto }).map((p) => p.titulo);
  assert.deepEqual(buscar('METROPOLIS'), ['Metrópolis']);
  assert.deepEqual(buscar('murnau'), ['Nosferatu']);
  assert.ok(buscar('darin').length > 3);
  assert.deepEqual(buscar('no existe esto'), []);
});

test('los filtros se combinan y el orden funciona', () => {
  const r = aplicarFiltros(peliculas, { ...filtrosVacios(), genero: 'Terror', duracion: 'corta', orden: 'titulo' });
  assert.deepEqual(r.map((p) => p.titulo), ['Cuando acecha la maldad', 'Nosferatu']);
  assert.equal(cantidadActivos(filtrosVacios()), 0);
  assert.equal(cantidadActivos({ ...filtrosVacios(), genero: 'Terror', orden: 'titulo' }), 2);
});

test('favoritos se guardan y sobreviven a una recarga', () => {
  const d = deposito();
  const a = crearAlmacen(d);
  let avisos = 0;
  a.suscribir(() => { avisos += 1; });
  assert.equal(a.alternarFavorito(peliculas[0]), true);
  assert.equal(avisos, 1);
  const otra = crearAlmacen(d);
  assert.ok(otra.esFavorito(peliculas[0].id));
  assert.equal(otra.alternarFavorito(peliculas[0]), false);
  assert.equal(otra.favoritos().length, 0);
});

test('un guardado dañado no rompe la app', () => {
  assert.deepEqual(crearAlmacen({ getItem: () => '{mal', setItem() {} }).favoritos(), []);
  assert.deepEqual(crearAlmacen({ getItem: () => '{"favoritos":5}', setItem() {} }).favoritos(), []);
});

test('reseñas: valida, permite varias por película, promedia, edita y borra', () => {
  const a = crearAlmacen(deposito());
  assert.throws(() => a.guardarResena({ peliculaId: 1, texto: 'Muy buena' }), /puntaje/);
  assert.throws(() => a.guardarResena({ peliculaId: 1, puntaje: 5, texto: '  ' }), /palabras/);
  a.guardarResena({ peliculaId: 1, puntaje: '5', texto: 'Muy buena' });
  a.guardarResena({ peliculaId: 1, puntaje: '2', texto: 'La volví a ver y no tanto' });
  a.guardarResena({ peliculaId: 2, puntaje: '1', texto: 'Otra película' });
  assert.equal(a.resenasDe(1).length, 2);
  assert.equal(a.promedio(1), 3.5);
  const { id } = a.resenasDe(1)[0];
  a.guardarResena({ id, peliculaId: 1, puntaje: '4', texto: 'Mejor que antes' });
  assert.equal(a.promedio(1), 4.5);
  a.borrarResena(id);
  assert.equal(a.promedio(1), 5);
  assert.equal(a.promedio(99), null);
});

test('reservas: bloquea butacas tomadas, respeta el máximo y libera al cancelar', () => {
  const a = crearAlmacen(deposito());
  const pelicula = peliculas[0];
  const funcion = proximaFuncion(peliculas, pelicula.id, MANIANA);
  const e = a.reservar({ pelicula, funcion, butacas: ['B2', 'A1'] });
  assert.match(e.id, /^CB-[A-Z2-9]{5}$/);
  assert.deepEqual(e.butacas, ['A1', 'B2']);
  assert.throws(() => a.reservar({ pelicula, funcion, butacas: ['A1'] }), /ya está reservada/);
  assert.throws(() => a.reservar({ pelicula, funcion, butacas: [] }), /al menos una/);
  assert.throws(() => a.reservar({ pelicula, funcion, butacas: Array.from({ length: MAX_BUTACAS + 1 }, (_, i) => `C${i}`) }), /hasta/);
  a.cancelarEntrada(e.id);
  assert.deepEqual(a.butacasOcupadas(funcion.id), []);
});

const listaTmdb = { results: [{ id: 7, title: 'Prueba', overview: 'x', release_date: '2026-12-10', genre_ids: [18], poster_path: '/a.jpg', vote_average: 7.46, vote_count: 10 }] };
const tmdb = async (url) => {
  // Detalle: es un reestreno, con fecha original vieja. El de la 8 falla a propósito.
  if (/\/movie\/7\?/.test(url)) return { ok: true, json: async () => ({ ...listaTmdb.results[0], release_date: '1999-05-01', runtime: 120, production_countries: [{ iso_3166_1: 'US', name: 'United States of America' }], genres: [{ name: 'Drama' }], credits: { cast: [{ name: 'Ana Prueba' }], crew: [] } }) };
  if (/\/movie\/8\?/.test(url)) return { ok: false, status: 500 };
  if (url.includes('/genre/')) return { ok: true, json: async () => ({ genres: [{ id: 18, name: 'Drama' }] }) };
  return { ok: true, json: async () => (url.includes('upcoming') ? { results: [{ id: 8, title: 'Futura', release_date: '2027-01-20', genre_ids: [] }] } : listaTmdb) };
};

test('TMDB se convierte al mismo modelo que el catálogo local', async () => {
  const lista = await crearFuenteTmdb({ key: 'k', pedir: tmdb, hoy: () => MANIANA }).listar();
  assert.equal(lista.length, 2, 'sin repetidas');
  assert.deepEqual(Object.keys(lista[0]).sort(), Object.keys(peliculas[0]).sort());
  assert.equal(lista[0].poster, 'https://image.tmdb.org/t/p/w500/a.jpg');
  assert.equal(lista[0].puntajeTmdb, 7.5);
  assert.deepEqual(lista[0].generos, ['Drama']);
  assert.deepEqual(lista.map((p) => p.estado), ['cartelera', 'proximamente']);
  assert.equal(estadoSegunEstreno('2026-10-01', MANIANA), 'ultimos');
  assert.equal(lista[0].duracion, 120);
  assert.deepEqual(lista[0].paises, ['Estados Unidos']);
  assert.deepEqual(lista[0].elenco, ['Ana Prueba'], 'se puede buscar por elenco');
  assert.equal(lista[0].anio, '1999', 'el año es el de la película; el estado, el de la cartelera');
  assert.equal(lista[1].titulo, 'Futura', 'si falla un detalle, la película igual aparece');
});

test('si TMDB falla se usa el catálogo local y se avisa', async () => {
  for (const pedir of [responde({}, 401), async () => { throw new TypeError('sin red'); }]) {
    const c = crearCatalogo({ remota: crearFuenteTmdb({ key: 'k', pedir }), local: crearFuenteLocal({ pedir: responde(json) }) });
    assert.equal((await c.listar()).length, 16);
    assert.equal(c.origen, 'local');
    assert.match(c.aviso, /TMDB/);
  }
});

test('si falla todo, el error llega a la pantalla; un detalle inexistente devuelve null', async () => {
  await assert.rejects(crearCatalogo({ local: crearFuenteLocal({ pedir: responde({}, 500) }) }).listar());
  const c = crearCatalogo({ local: crearFuenteLocal({ pedir: responde(json) }) });
  assert.equal(await c.detalle(123456789), null);
  assert.equal((await c.detalle(19)).titulo, 'Metrópolis');
});

test('las plantillas escapan el texto', () => {
  assert.equal(String(html`<p title="${'"a'}">${'<img onerror=1>'}</p>`), '<p title="&quot;a">&lt;img onerror=1&gt;</p>');
  assert.equal(String(html`${[html`<b>1</b>`, '<']}${null}${0}`), '<b>1</b>&lt;0');
});

test('fechas y duración en español', () => {
  assert.equal(nombreDia('2026-12-16', MANIANA), 'Hoy');
  assert.equal(nombreDia('2026-12-17', MANIANA), 'Mañana');
  assert.equal(nombreDia('2026-12-18', MANIANA), 'Vie');
  assert.equal(duracionTexto(129), '2 h 9 min');
  assert.equal(duracionTexto(120), '2 h');
});
