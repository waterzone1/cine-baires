let reloj;
export function avisar(texto, { error = false } = {}) {
  const caja = document.getElementById('aviso');
  caja.textContent = texto;
  caja.classList.toggle('aviso-error', error);
  caja.classList.add('visible');
  clearTimeout(reloj);
  reloj = setTimeout(() => caja.classList.remove('visible'), 3200);
}

// Diálogo modal nativo. Devuelve el elemento ya abierto; se elimina solo al cerrarse.
export function abrirDialogo(contenido) {
  const d = document.createElement('dialog');
  d.className = 'dialogo';
  d.innerHTML = String(contenido);
  document.body.append(d);
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-cerrar]')) d.close();
  });
  d.addEventListener('close', () => {
    document.documentElement.classList.remove('con-dialogo');
    d.remove();
  });
  document.documentElement.classList.add('con-dialogo');
  d.showModal();
  return d;
}

export function confirmar({ titulo, texto, boton }, alAceptar) {
  const d = abrirDialogo('<div class="hoja"><h2></h2><p></p><div class="hoja-pie"><button type="button" class="boton" data-cerrar>Volver</button><button type="button" class="boton boton-peligro" data-si></button></div></div>');
  d.querySelector('h2').textContent = titulo;
  d.querySelector('p').textContent = texto;
  const si = d.querySelector('[data-si]');
  si.textContent = boton;
  si.addEventListener('click', () => { d.close(); alAceptar(); });
}
