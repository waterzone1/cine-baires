const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dos = (n) => String(n).padStart(2, '0');

// Fecha local (no UTC) en formato AAAA-MM-DD.
export const claveDia = (f) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;

export function sumarDias(fecha, dias) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

export function aFecha(dia, hora = '00:00') {
  const [a, m, d] = dia.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  return new Date(a, m - 1, d, h, min);
}

export function nombreDia(dia, ahora = new Date()) {
  if (dia === claveDia(ahora)) return 'Hoy';
  if (dia === claveDia(sumarDias(ahora, 1))) return 'Mañana';
  return capital(aFecha(dia).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', ''));
}

export const fechaCorta = (dia) =>
  aFecha(dia).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');

export const fechaLarga = (dia) =>
  capital(aFecha(dia).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }));

export function duracionTexto(min) {
  if (!min) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}
