// router.js — Router por hash: #/lobby, #/perfil, #/ajustes (#/ajustes/<sección>), #/juego/<id>,
// #/ranking, #/premios y #/equidad.
// Por hash porque el micrositio se publica en una ruta desconocida (D-10): no necesita servidor.

const ROUTES = ['lobby', 'perfil', 'ajustes', 'juego', 'ranking', 'premios', 'equidad'];

/** Convierte un hash en { name, param, sub }. Lo desconocido va al lobby. */
export function parseHash(hash) {
  const clean = String(hash ?? '').replace(/^#\/?/, '').split('?')[0];
  const [name = '', param = null, sub = null] = clean.split('/').map((s) => decodeURIComponent(s));
  if (!ROUTES.includes(name)) return { name: 'lobby', param: null, sub: null };
  if (name === 'juego') return { name, param: param || null, sub: sub || null };
  return { name, param: param || null, sub: null };
}

export function hrefFor(name, param = null, sub = null) {
  return `#/${name}${param ? `/${encodeURIComponent(param)}` : ''}${param && sub ? `/${encodeURIComponent(sub)}` : ''}`;
}

export function navigate(name, param = null, sub = null) {
  const next = hrefFor(name, param, sub);
  if (location.hash === next) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = next;
}

export function onRouteChange(fn) {
  window.addEventListener('hashchange', () => fn(parseHash(location.hash)));
}

export function currentRoute() {
  return parseHash(location.hash);
}
