import { aFecha, claveDia, sumarDias } from './fechas.js';

// Grilla de DEMOSTRACIÓN: se calcula, no viene del cine. Reparte las películas
// en las salas sin superponer funciones, y da siempre el mismo resultado para un mismo día.
export const SALAS = 4;
const TURNOS = [13, 16, 19, 22]; // una función cada 3 horas por sala
const DIAS = 7;
const DIAS_ULTIMOS = 3;

export function funcionesDelDia(peliculas, dia, ahora = new Date()) {
  const distancia = Math.round((aFecha(dia) - aFecha(claveDia(ahora))) / 86400000);
  if (distancia < 0 || distancia >= DIAS) return [];

  const activas = peliculas
    .filter((p) => p.estado === 'cartelera' || (p.estado === 'ultimos' && distancia < DIAS_ULTIMOS))
    .sort((a, b) => a.id - b.id);
  if (!activas.length) return [];

  const corrimiento = Math.round(Date.UTC(...dia.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) / 86400000) * 5;
  const funciones = [];
  TURNOS.forEach((turno, t) => {
    for (let s = 0; s < SALAS; s += 1) {
      const pelicula = activas[(corrimiento + t * SALAS + s) % activas.length];
      const hora = `${turno}:${String(s * 15).padStart(2, '0')}`;
      funciones.push({ id: `${dia}_${s + 1}_${t}`, peliculaId: pelicula.id, dia, hora, sala: s + 1 });
    }
  });
  return funciones;
}

// Próximas funciones de una película, agrupadas por día. Saltea las que ya empezaron.
export function agenda(peliculas, peliculaId, ahora = new Date()) {
  const dias = [];
  for (let i = 0; i < DIAS; i += 1) {
    const dia = claveDia(sumarDias(ahora, i));
    const funciones = funcionesDelDia(peliculas, dia, ahora)
      .filter((f) => f.peliculaId === peliculaId && aFecha(f.dia, f.hora) > ahora);
    dias.push({ dia, funciones });
  }
  return dias;
}

export function proximaFuncion(peliculas, peliculaId, ahora = new Date()) {
  return agenda(peliculas, peliculaId, ahora).flatMap((d) => d.funciones)[0] || null;
}

export function buscarFuncion(peliculas, peliculaId, funcionId, ahora = new Date()) {
  return agenda(peliculas, peliculaId, ahora).flatMap((d) => d.funciones).find((f) => f.id === funcionId) || null;
}
