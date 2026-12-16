export const ESTADOS = {
  cartelera: 'En cartelera',
  ultimos: 'Últimos días',
  proximamente: 'Próximamente',
};

export const DURACIONES = {
  corta: 'Hasta 100 min',
  larga: 'Más de 100 min',
};

export const ORDENES = {
  cartelera: 'Como en cartelera',
  titulo: 'Título (A a Z)',
  recientes: 'Más nuevas primero',
};

export const filtrosVacios = () => ({ texto: '', genero: '', estado: '', duracion: '', orden: 'cartelera' });

// "Metrópolis" y "metropolis" tienen que encontrar lo mismo.
export const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const PRIORIDAD = { ultimos: 0, cartelera: 1, proximamente: 2 };

export function aplicarFiltros(peliculas, f) {
  const texto = normalizar(f.texto);
  const lista = peliculas.filter((p) => {
    if (texto && !normalizar([p.titulo, p.tituloOriginal, ...p.direccion, ...p.elenco].join(' ')).includes(texto)) return false;
    if (f.genero && !p.generos.includes(f.genero)) return false;
    if (f.estado && p.estado !== f.estado) return false;
    if (f.duracion === 'corta' && !(p.duracion && p.duracion <= 100)) return false;
    if (f.duracion === 'larga' && !(p.duracion > 100)) return false;
    return true;
  });
  if (f.orden === 'titulo') return lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
  if (f.orden === 'recientes') return lista.sort((a, b) => b.estreno.localeCompare(a.estreno));
  return lista.sort((a, b) => PRIORIDAD[a.estado] - PRIORIDAD[b.estado]);
}

export const cantidadActivos = (f) => ['genero', 'estado', 'duracion'].filter((k) => f[k]).length + (f.orden !== 'cartelera' ? 1 : 0);

export const generosDe = (peliculas) =>
  [...new Set(peliculas.flatMap((p) => p.generos))].sort((a, b) => a.localeCompare(b, 'es'));
