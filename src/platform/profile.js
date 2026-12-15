// profile.js — Perfil local: apodo con filtro de palabras ofensivas, avatar y equipo favorito.
// No se piden nombre real, correo, teléfono ni cédula (metajuego, regla 3).

import { avatarById, teamById, DEFAULT_AVATAR } from './universe.js';

export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 16;

// Palabras que no se aceptan dentro de un apodo (minúsculas, sin acentos).
// - BLOCKED_LONG (5 letras o más): se buscan como subcadena ("ElPendejo99").
// - BLOCKED_WORDS (cortas): solo como palabra completa, para no bloquear apodos inocentes
//   ("Cálculo", "Penélope", "Esperanza").
const BLOCKED_LONG = [
  'mierda', 'marico', 'maricon', 'mamaguevo', 'mamahuevo', 'guevon', 'huevon', 'webon', 'pendejo',
  'malparido', 'hijueputa', 'hijodeputa', 'cabron', 'carajo', 'verga', 'vergacion', 'mamaverga',
  'zorra', 'perra', 'conchetumadre', 'gonorrea', 'imbecil', 'estupido', 'idiota', 'retrasado',
  'hitler', 'porno', 'violar', 'violador', 'narco',
];
const BLOCKED_WORDS = [
  'puta', 'puto', 'putas', 'coño', 'cono', 'culo', 'pene', 'teta', 'tetas', 'pito', 'joder', 'sexo',
  'nazi', 'hdp', 'ctm', 'ptm', 'mmg', 'ano',
];
// Apodos que suplantarían a la marca o a un moderador.
const RESERVED = ['parley', 'admin', 'administrador', 'moderador', 'soporte', 'oficial', 'sunahip'];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };

/** Forma normalizada para el filtro: minúsculas, sin acentos (salvo ñ) y sin "leet" (p3nd3j0 → pendejo). */
export function normalizeForFilter(text) {
  return String(text)
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0001/g, 'ñ')
    .replace(/[01345780@$!]/g, (c) => LEET[c] ?? c);
}

const collapse = (t) => t.replace(/(.)\1+/g, '$1'); // "puuuta" → "puta"
const hasDouble = (t) => /(.)\1/.test(t);

/** ¿Contiene una palabra ofensiva o reservada? */
export function isOffensive(nickname) {
  const norm = normalizeForFilter(nickname);
  const letters = norm.replace(/[^a-zñ]/g, '');
  const forms = [letters, letters.replace(/ñ/g, 'n')];
  const collapsed = forms.map(collapse);
  const contains = (w) => forms.some((f) => f.includes(w)) || (!hasDouble(w) && collapsed.some((f) => f.includes(w)));
  // Palabras: por separadores y por CamelCase ("ElCuloLoco" → el, culo, loco).
  const words = new Set([
    ...norm.split(/[^a-zñ]+/),
    ...String(nickname).split(/(?=[A-ZÁÉÍÓÚÑ])|[^\p{L}]+/u).map(normalizeForFilter),
  ].filter(Boolean));
  for (const w of [...words]) { words.add(collapse(w)); words.add(w.replace(/ñ/g, 'n')); }
  const isWord = (w) => words.has(w) || forms.includes(w) || collapsed.includes(w);
  if (BLOCKED_LONG.some(contains)) return true;
  if (BLOCKED_WORDS.some(isWord)) return true;
  if (RESERVED.some(contains)) return true;
  return false;
}

/**
 * Valida un apodo. Devuelve { ok: true, value } o { ok: false, error } con el texto para la UI.
 * Se permiten letras (con acentos y ñ), números y guion bajo; de 3 a 16 caracteres.
 */
export function validateNickname(raw) {
  const value = String(raw ?? '').normalize('NFC').trim();
  if (value.length < NICKNAME_MIN) return { ok: false, error: `Tu apodo necesita al menos ${NICKNAME_MIN} caracteres.` };
  if (value.length > NICKNAME_MAX) return { ok: false, error: `Tu apodo puede tener hasta ${NICKNAME_MAX} caracteres.` };
  if (!/^[\p{L}\p{N}_]+$/u.test(value)) return { ok: false, error: 'Usa solo letras, números y guion bajo (_), sin espacios.' };
  if (!/\p{L}/u.test(value)) return { ok: false, error: 'Tu apodo necesita al menos una letra.' };
  if (isOffensive(value)) return { ok: false, error: 'Ese apodo no está permitido. Prueba con otro, pana.' };
  return { ok: true, value };
}

/** Normaliza un perfil guardado; null si no es válido (se vuelve a pedir la primera vez). */
export function sanitizeProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const nick = validateNickname(raw.nickname);
  if (!nick.ok) return null;
  return {
    nickname: nick.value,
    avatar: avatarById(raw.avatar) ? raw.avatar : DEFAULT_AVATAR,
    team: teamById(raw.team) ? raw.team : null,
  };
}

/** Datos seguros de presentación cuando `profile` es null (primer acceso antes de crearlo). */
export function profileDisplay(profile) {
  const hasProfile = Boolean(profile);
  return {
    hasProfile,
    nickname: profile?.nickname ?? 'Sin perfil aún',
    avatar: profile?.avatar ?? DEFAULT_AVATAR,
    team: profile?.team ?? null,
    editTitle: hasProfile ? 'Cambiar apodo, avatar y equipo' : 'Crea tu perfil',
    submitLabel: hasProfile ? 'Guardar cambios' : 'Crear perfil',
  };
}
