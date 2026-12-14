// subida-al-palco.js — Navegación de la maqueta (#pantalla) y pequeñas interacciones. No es el juego.
(() => {
  'use strict';
  const captura = new URLSearchParams(location.search).has('captura');
  if (captura) document.documentElement.classList.add('captura');
  const IDS = [...document.querySelectorAll('.pantalla')].map((p) => p.id);
  const IMG = '../../src/assets/subida-al-palco/';
  let previa = 'r';

  // Puestos del piso activo: con foco o puntero se ve el arte "puesto activo"
  const poner = (b, f) => { const i = b.querySelector('img'); if (i && b.classList.contains('puesto--tapado')) i.src = IMG + f; };
  document.querySelectorAll('.piso--activo .puesto').forEach((b) => {
    const dentro = () => poner(b, 'puesto-activo.svg'), fuera = () => poner(b, 'puesto-tapado.svg');
    b.addEventListener('mouseenter', dentro); b.addEventListener('focus', dentro);
    b.addEventListener('mouseleave', () => { if (document.activeElement !== b) fuera(); }); b.addEventListener('blur', fuera);
    if (b.dataset.siguiente) b.addEventListener('click', () => { location.hash = b.dataset.siguiente; });
  });
  // Teclado: flechas izquierda y derecha mueven el foco entre los puestos del piso activo; Enter o Espacio eligen
  document.querySelectorAll('.piso--activo .piso__puestos').forEach((fila) => {
    fila.addEventListener('keydown', (ev) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (!d) return;
      const bs = [...fila.children];
      const j = bs.indexOf(document.activeElement);
      const k = Math.min(bs.length - 1, Math.max(0, j + d));
      if (j >= 0) { ev.preventDefault(); bs[j].tabIndex = -1; bs[k].tabIndex = 0; bs[k].focus(); }
    });
  });
  // Cobrar y Seguir subiendo
  document.querySelectorAll('[data-cobrar][data-siguiente]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.siguiente; }));
  document.querySelectorAll('[data-seguir]').forEach((b) => b.addEventListener('click', () => {
    const p = b.closest('.pantalla').querySelector('.piso--activo .puesto'); if (p) p.focus();
  }));

  // La torre se desliza: se centra el piso activo (o el del ujier) dentro de su propia vista; nunca mueve la página
  function centrar(pantalla) {
    pantalla.querySelectorAll('.torre-vista').forEach((v) => {
      const obj = v.querySelector('.piso--activo, .piso--golpe');
      v.scrollTop = obj ? Math.max(0, obj.offsetTop - (v.clientHeight - obj.offsetHeight) / 2) : 0;
    });
  }
  function mostrar() {
    let id = location.hash.slice(1);
    if (!IDS.includes(id)) id = 't1';
    const hoja = id === 'i';
    const fondo = hoja ? previa : id;
    document.querySelectorAll('.pantalla').forEach((p) => p.classList.toggle('is-activa', p.id === fondo));
    document.getElementById('i').classList.toggle('is-activa', hoja);
    if (hoja) document.querySelector('#i .hoja__cab a').setAttribute('href', '#' + fondo);
    else previa = id;
    document.querySelectorAll('.maqueta-barra a').forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + id)));
    const activa = document.getElementById(fondo);
    if (!hoja) window.scrollTo(0, 0);
    centrar(activa);
  }
  addEventListener('hashchange', mostrar);
  addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && location.hash === '#i') location.hash = '#' + previa;
    if (ev.key.toLowerCase() === 'i' && !ev.target.closest?.('input, textarea') && location.hash !== '#i' && document.querySelector('.pantalla--juego.is-activa')) location.hash = '#i';
  });
  mostrar();
  document.fonts?.ready.then(() => centrar(document.querySelector('.pantalla.is-activa')));
})();
