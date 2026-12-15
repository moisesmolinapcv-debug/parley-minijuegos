// config.js — Valores configurables del micrositio (D-10). Cambiar aquí, sin tocar el código.
//
// URL_JUEGO_RESPONSABLE: destino del enlace de ayuda de juego responsable (metajuego, regla 44).
//   Mientras Parley no entregue la URL se deja el marcador '{URL_JUEGO_RESPONSABLE}': la app lo
//   detecta y, en vez de un enlace roto, abre una ayuda interna con el aviso "enlace pendiente".
// URL_OFERTA_PARLEY: acceso a la oferta principal de Parley. Solo se muestra en el pie del lobby
//   (DG-06): nunca en Resultados, tras una derrota ni dentro de un juego.

export const CONFIG = Object.freeze({
  URL_JUEGO_RESPONSABLE: '{URL_JUEGO_RESPONSABLE}',
  URL_OFERTA_PARLEY: 'https://parley.com.ve/',
  // Clave de localStorage (el esquema lleva su propia versión dentro, ver state.js).
  STORAGE_KEY: 'parley-mini-juegos',
  // Claves de localStorage por juego (rondas, práctica y récords) que resetAll() debe limpiar.
  GAME_STORAGE_KEYS: Object.freeze([
    'parley-zds-ronda-v1',
    'parley-zds-practica-v1',
    'parley-sap-ronda-v1',
    'parley-sap-practica-v1',
    'parley-ddj-ronda-v1',
    'parley-ddj-practica-v1',
    'parley-ddj-records-v1',
  ]),
});

/** ¿La URL ya está configurada (http/https) o sigue siendo un marcador `{…}`? */
export function isConfiguredUrl(url) {
  return typeof url === 'string' && /^https?:\/\/[^\s{}]+$/i.test(url);
}
