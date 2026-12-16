// Recorre todos los flujos en un navegador real, en los tres anchos, y saca capturas.
// Necesita Playwright (npm i playwright). Uso: node tests/recorrido-navegador.mjs <chromium|webkit> [carpeta-de-capturas]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const requerir = createRequire(join(process.cwd(), 'x.js'));
const playwright = requerir('playwright');
const [motor = 'chromium', carpeta] = process.argv.slice(2);
const PUERTO = motor === 'webkit' ? 8124 : 8123;
const URL_APP = `http://localhost:${PUERTO}/`;
const servidor = spawn(process.execPath, [fileURLToPath(new URL('../herramientas/servir.mjs', import.meta.url)), String(PUERTO)], { stdio: 'ignore', env: { ...process.env, SIN_TMDB: '1' } });
process.on('exit', () => servidor.kill());
await new Promise((r) => { setTimeout(r, 800); });

const navegador = await playwright[motor].launch();
const problemas = [];
const ANCHOS = [['celular', 390, 844], ['ipad', 820, 1180], ['mac', 1440, 900]];

async function abrir(ancho, alto, extra = {}) {
  const contexto = await navegador.newContext({
    viewport: { width: ancho, height: alto }, hasTouch: ancho < 1000, deviceScaleFactor: 2, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', ...extra,
  });
  const p = await contexto.newPage();
  p.on('console', (m) => {
    // Este aviso lo produce la prueba misma, al bloquear el service worker para simular respuestas de red.
    if (m.text().includes('Service Worker registration blocked by Playwright')) return;
    if (['error', 'warning'].includes(m.type())) problemas.push(`${ancho}: ${m.text()}`);
  });
  p.on('pageerror', (e) => problemas.push(`${ancho}: ${e.message}`));
  return { contexto, p };
}

for (const [nombre, ancho, alto] of ANCHOS) {
  const { contexto, p } = await abrir(ancho, alto);
  let n = 0;
  const foto = async (que) => {
    n += 1;
    const desborde = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(desborde <= 0, `${nombre}/${que}: se desborda ${desborde}px a lo ancho`);
    // La página recorta lo que sobra, así que además se mira cada elemento. Los días se desplazan de costado a propósito.
    const afuera = await p.evaluate(() => [...document.querySelectorAll('body *')]
      .filter((e) => e.offsetParent && !e.closest('.dias, .solo-lector, svg') && e.getBoundingClientRect().width && e.getBoundingClientRect().right > window.innerWidth + 1)
      .map((e) => e.className || e.tagName));
    assert.deepEqual(afuera, [], `${nombre}/${que}: elementos fuera de la pantalla`);
    await p.waitForTimeout(350);
    if (carpeta) await p.screenshot({ path: join(carpeta, `${nombre}-${String(n).padStart(2, '0')}-${que}.png`) });
  };
  const h1 = (t) => p.waitForFunction((x) => document.querySelector('h1')?.textContent === x, t);
  const cuantas = () => p.locator('.grilla .tarjeta').count();

  // Cartelera y columnas
  await p.goto(URL_APP);
  await h1('Cartelera');
  const columnas = await p.evaluate(() => getComputedStyle(document.querySelector('.grilla')).gridTemplateColumns.split(' ').length);
  assert.equal(columnas, { celular: 2, ipad: 4, mac: 5 }[nombre]);
  await foto('cartelera');
  assert.equal(await cuantas(), 16);

  // Búsqueda y vacío
  await p.fill('#buscar', 'DARIN');
  assert.ok(await cuantas() >= 6);
  await p.fill('#buscar', 'zzzz');
  await p.waitForSelector('.mensaje');
  await foto('sin-resultados');
  await p.click('.mensaje [data-limpiar]');
  assert.equal(await p.inputValue('#buscar'), '');

  // Filtros: hoja en celular y iPad, panel fijo en Mac
  if (nombre === 'mac') {
    await p.locator('.panel-filtros .chip', { hasText: 'Terror' }).click();
  } else {
    await p.click('[data-abrir-filtros]');
    await p.locator('.dialogo .chip', { hasText: 'Terror' }).click();
    await foto('filtros');
    await p.locator('.dialogo button[type=submit]').click();
    assert.equal(await p.textContent('[data-activos]'), '1');
    const borde = await p.locator('[data-abrir-filtros]').evaluate((e) => e.getBoundingClientRect().right);
    assert.ok(borde <= ancho - 12, `el botón Filtros se sale de la pantalla: ${borde}`);
  }
  assert.equal(await cuantas(), 2);
  if (nombre === 'mac') await foto('filtros');
  else await foto('filtrada');
  if (nombre === 'mac') await p.click('.panel-filtros [data-limpiar]');
  else {
    await p.click('[data-abrir-filtros]');
    await p.click('[data-vaciar]');
    await p.locator('.dialogo button[type=submit]').click();
  }
  assert.equal(await cuantas(), 16);

  // Detalle, y volver a la misma altura de la lista
  await p.evaluate(() => window.scrollTo(0, 300));
  await p.waitForTimeout(100);
  // Se toca por código porque Playwright mueve la página antes de hacer clic.
  const antesDeEntrar = await p.evaluate(() => { document.querySelector('a[href="#/pelicula/265195"]').click(); return window.scrollY; });
  assert.ok(antesDeEntrar > 0);
  await h1('Relatos salvajes');
  assert.equal(await p.evaluate(() => window.scrollY), 0);
  await foto('detalle');
  await p.click('[data-volver]');
  await h1('Cartelera');
  const altura = await p.evaluate(() => window.scrollY);
  assert.ok(Math.abs(altura - antesDeEntrar) < 5, `no conservó el scroll: ${antesDeEntrar} y ${altura}`);
  await p.locator('a[href="#/pelicula/265195"]').click();
  await h1('Relatos salvajes');

  // Deslizar: si no llega a la mitad vuelve; si llega, agrega; también con teclado
  const d = p.locator('[data-deslizador]');
  const deslizar = async (desde, hasta) => {
    await d.scrollIntoViewIfNeeded();
    const c = await d.boundingBox();
    await p.mouse.move(c.x + c.width * desde, c.y + 28);
    await p.mouse.down();
    await p.mouse.move(c.x + c.width * hasta, c.y + 28, { steps: 8 });
    await p.mouse.up();
  };
  await deslizar(0.1, 0.35);
  assert.equal(await d.getAttribute('aria-checked'), 'false');
  await deslizar(0.1, 0.9);
  assert.equal(await d.getAttribute('aria-checked'), 'true');
  await deslizar(0.9, 0.1);
  assert.equal(await d.getAttribute('aria-checked'), 'false');
  await d.focus();
  await p.keyboard.press('Enter');
  assert.equal(await d.getAttribute('aria-checked'), 'true');
  await p.waitForTimeout(250);
  await foto('favorita');

  // Reseña: valida, guarda, edita y no ejecuta HTML
  await p.click('[data-resena]');
  await p.locator('.dialogo button[type=submit]').click();
  assert.match(await p.textContent('.error-campo'), /puntaje/);
  await p.locator('.elegir-estrellas label').nth(3).click();
  await p.fill('.dialogo textarea', 'Reseña de prueba <img src=x onerror=alert(1)>');
  await foto('escribir-resena');
  await p.locator('.dialogo button[type=submit]').click();
  await p.waitForSelector('[data-editar]');
  assert.equal(await p.locator('.resena img').count(), 0);
  assert.match(await p.textContent('[data-puntajes]'), /4 de 5 · 1 reseña/);
  await p.click('[data-editar]');
  await p.fill('.dialogo textarea', 'Texto de prueba del recorrido automático.');
  await p.locator('.dialogo button[type=submit]').click();
  assert.match(await p.textContent('.resena'), /recorrido automático/);
  await p.locator('[data-editar]').scrollIntoViewIfNeeded();
  await foto('resena');

  // Reserva: máximo de 6, confirmación y butaca bloqueada después
  await p.locator('.dia:not([disabled])').nth(1).click();
  const horario = await p.locator('.horario').first().getAttribute('href');
  await p.locator('.horario').first().click();
  await h1('Elegí tus butacas');
  assert.ok(await p.locator('[data-confirmar]').isDisabled());
  for (const b of ['D3', 'D4', 'D5', 'D6', 'E4', 'E5', 'E6']) await p.click(`[data-butaca=${b}]`);
  assert.equal(await p.locator('.butaca[aria-pressed=true]').count(), 6);
  for (const b of ['D3', 'D6', 'E4', 'E5']) await p.click(`[data-butaca=${b}]`);
  await p.waitForTimeout(3400);
  await foto('butacas');
  await p.click('[data-confirmar]');
  await h1('Mis entradas');
  assert.match(await p.textContent('.boleto'), /Butacas D4, D5/);
  await p.waitForTimeout(3400);
  await foto('entradas');
  await p.evaluate((h) => { window.location.hash = h; }, horario);
  await h1('Elegí tus butacas');
  assert.ok(await p.locator('[data-butaca=D4]').isDisabled());

  // Favoritos: siguen después de recargar, y se pueden quitar
  await p.click('[data-pestania=favoritos]');
  await h1('Favoritos');
  await p.reload();
  await h1('Favoritos');
  assert.equal(await cuantas(), 1);
  await p.click('[data-pestania=cartelera]');
  await h1('Cartelera');
  for (const id of [76696, 18079, 19]) await p.click(`[data-accion=favorito][data-id="${id}"]`);
  await p.click('[data-pestania=favoritos]');
  await h1('Favoritos');
  await p.waitForTimeout(3400);
  await foto('favoritos');
  while (await cuantas()) await p.locator('.boton-corazon').first().click();
  await p.waitForSelector('.mensaje');
  await foto('favoritos-vacio');

  // Cancelar la reserva y borrar la reseña, con confirmación
  await p.click('[data-pestania=entradas]');
  await p.click('[data-cancelar]');
  await p.click('[data-si]');
  await p.waitForSelector('.mensaje');
  await p.goto(`${URL_APP}#/pelicula/265195`);
  await p.click('[data-borrar]');
  await p.click('[data-si]');
  await p.waitForSelector('.detalle-resenas .vacio');

  // Direcciones que no existen
  for (const [ruta, titulo] of [['#/pelicula/1', 'No encontramos esa película'], ['#/reserva/265195/viejo', 'Esa función ya no está disponible']]) {
    await p.goto(URL_APP + ruta);
    await p.waitForFunction((t) => document.querySelector('.mensaje h2')?.textContent === t, titulo);
  }

  // Todo lo que se toca mide al menos 40 px de alto (36 en los filtros de Mac, que se usan con mouse)
  for (const ruta of ['#/', '#/pelicula/265195']) {
    await p.goto(URL_APP + ruta);
    await p.waitForSelector('h1');
    const chicos = await p.evaluate(() => [...document.querySelectorAll('main button, main a, nav a, .chip')]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < (e.closest('.panel-filtros') ? 36 : 40)).map((e) => e.className || e.textContent));
    assert.deepEqual(chicos, []);
  }
  await contexto.close();
  console.log(`✔ ${motor} ${nombre} (${ancho} px): todos los flujos`);
}

// TMDB simulada (sin key real): lista, detalle con reseñas, y caída con respaldo local
const config = "export const TMDB_KEY = 'clave_de_prueba';";
const simular = (p, falla) => Promise.all([
  p.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: config })),
  p.route('https://image.tmdb.org/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: readFileSync(new URL('../assets/posters/metropolis.svg', import.meta.url)) })),
  p.route('https://api.themoviedb.org/**', (r) => {
    if (falla) return r.abort();
    const u = r.request().url();
    const peli = (id, fecha) => ({ id, title: `Película ${id}`, overview: 'Sinopsis.', release_date: fecha, genre_ids: [18], poster_path: '/x.jpg', vote_average: 7.4, vote_count: 120 });
    let cuerpo = { results: Array.from({ length: 25 }, (_, i) => peli(i + 1, i % 2 ? '2026-10-01' : '2026-12-10')) };
    if (u.includes('/genre/')) cuerpo = { genres: [{ id: 18, name: 'Drama' }] };
    else if (u.includes('/upcoming')) cuerpo = { results: [peli(99, '2099-01-01')] };
    else if (/\/movie\/\d+/.test(u)) cuerpo = { ...peli(Number(u.match(/\/movie\/(\d+)/)[1]), '2003-01-01'), runtime: 100, genres: [{ name: 'Drama' }], credits: { cast: [{ name: 'Actriz de prueba' }], crew: [] }, reviews: { results: [{ author: 'Autor', content: '<b>Texto</b>', url: 'https://www.themoviedb.org/review/1' }] } };
    return r.fulfill({ json: cuerpo, headers: { 'access-control-allow-origin': '*' } });
  }),
]);
{
  const { contexto, p } = await abrir(390, 844, { serviceWorkers: 'block' });
  await simular(p, false);
  await p.goto(URL_APP);
  await p.waitForSelector('.tarjeta-enlace');
  assert.equal(await p.locator('.tarjeta-enlace').count(), 20);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForFunction(() => document.querySelectorAll('.tarjeta-enlace').length === 26);
  assert.match(await p.textContent('#origen'), /TMDB/);
  await p.fill('#buscar', 'actriz de prueba');
  assert.ok(await p.locator('.tarjeta-enlace').count() >= 20, 'busca por elenco también con TMDB');
  await p.click('a[href="#/pelicula/1"]');
  await p.waitForSelector('.detalle');
  assert.match(await p.textContent('.detalle'), /TMDB 7\.4\/10/);
  assert.match(await p.textContent('.recortada'), /<b>Texto<\/b>/);
  await contexto.close();
  const antes = problemas.length;
  const otro = await abrir(390, 844, { serviceWorkers: 'block' });
  await simular(otro.p, true);
  await otro.p.goto(URL_APP);
  await otro.p.waitForSelector('.franja');
  assert.ok(await otro.p.locator('.tarjeta-enlace').count() >= 12);
  await otro.contexto.close();
  problemas.length = antes; // el navegador registra la caída provocada a propósito
  console.log(`✔ ${motor} TMDB simulada y caída con respaldo local`);
}

// Error total y reintento
{
  const antes = problemas.length;
  const { contexto, p } = await abrir(390, 844, { serviceWorkers: 'block' });
  await p.route('**/catalogo.json', (r) => r.abort());
  await p.goto(URL_APP);
  await p.waitForSelector('[data-accion=reintentar]');
  if (carpeta) await p.screenshot({ path: join(carpeta, 'celular-error.png') });
  await p.unroute('**/catalogo.json');
  await p.click('[data-accion=reintentar]');
  await p.waitForSelector('.tarjeta-enlace');
  await contexto.close();
  problemas.length = antes;
  console.log(`✔ ${motor} estado de error y reintento`);
}

// Sin conexión, con el service worker
if (motor === 'chromium') {
  const { contexto, p } = await abrir(390, 844);
  await p.goto(URL_APP);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const antes = problemas.length;
  servidor.kill();
  await p.waitForTimeout(400);
  await p.reload();
  await p.waitForSelector('.tarjeta-enlace');
  await p.evaluate(() => Promise.all([...document.images].slice(0, 4).map((i) => i.decode())));
  await p.goto(`${URL_APP}#/pelicula/19`);
  await p.waitForSelector('.detalle');
  problemas.length = antes;
  await contexto.close();
  console.log(`✔ ${motor} funciona sin conexión`);
}

await navegador.close();
servidor.kill();
if (problemas.length) { console.error(`Consola con problemas:\n${problemas.join('\n')}`); process.exit(1); }
console.log(`✔ ${motor} consola sin errores ni advertencias`);
