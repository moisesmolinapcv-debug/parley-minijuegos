// universe.js — Datos del universo ficticio "Liga Estelar Parley" que usa la plataforma (D-11, D-16).
// Fuente: docs/features/universo/design.md (equipos y mascotas) y design/ui-kit/equipos.json
// (colores HEX de Arte y Marca). Todo es inventado: ningún nombre ni color copia a un equipo real.

export const TEAMS = Object.freeze([
  { id: 'cocuyos', name: 'Cocuyos de Puerto Lucero', short: 'Cocuyos', mascot: 'Chispita', mascotDesc: 'un cocuyo con casco de bateo que se ilumina', color1: '#B6F03C', color2: '#141414', text: '#020100' },
  { id: 'cachicamos', name: 'Cachicamos de Valle Alto', short: 'Cachicamos', mascot: 'Bombo', mascotDesc: 'un cachicamo con megáfono', color1: '#7A4A24', color2: '#E0A526', text: '#FFFFFF' },
  { id: 'morrocoyes', name: 'Morrocoyes de Playa Serena', short: 'Morrocoyes', mascot: 'Don Pausa', mascotDesc: 'un morrocoy con lentes de sol y cholas', color1: '#5E6B26', color2: '#F3EBD0', text: '#FFFFFF' },
  { id: 'guacamayas', name: 'Guacamayas de Llano Dorado', short: 'Guacamayas', mascot: 'Lola', mascotDesc: 'una guacamaya que canta los strikes', color1: '#1FB5AD', color2: '#FF7A5C', text: '#020100' },
  { id: 'toninas', name: 'Toninas de Bahía Clara', short: 'Toninas', mascot: 'Burbuja', mascotDesc: 'una tonina con gorra al revés', color1: '#F28DB2', color2: '#B8BEC8', text: '#020100' },
  { id: 'baquiros', name: 'Báquiros de Cumbre Azul', short: 'Báquiros', mascot: 'Terco', mascotDesc: 'un báquiro con ruana', color1: '#4A5560', color2: '#8FE3C0', text: '#FFFFFF' },
  { id: 'paraulatas', name: 'Paraulatas de Mesa Verde', short: 'Paraulatas', mascot: 'Silbo', mascotDesc: 'una paraulata que silba el himno de la liga', color1: '#B497E0', color2: '#FFFFFF', text: '#020100' },
  { id: 'picures', name: 'Picures de Costa Mansa', short: 'Picures', mascot: 'Corre-Corre', mascotDesc: 'un picure velocista', color1: '#6A2C91', color2: '#FF9A1F', text: '#FFFFFF' },
].map((t) => Object.freeze(t)));

/**
 * Galería de avatares de la primera vez: fanáticos y peloteros inventados (metajuego, regla 3).
 * Cada avatar se dibuja en SVG a partir de estos rasgos (src/app/ui/avatar.js).
 * skin: tono de piel · head: gorra | casco | sombrero | pelo | moño · extra: bigote | lentes | barba | ninguno
 */
export const AVATARS = Object.freeze([
  { id: 'fanatica-gorra', name: 'La fanática de la gorra', skin: '#C98B5E', head: 'gorra', extra: 'ninguno' },
  { id: 'abuelo-tribuna', name: 'El abuelo de la tribuna', skin: '#E0B08A', head: 'sombrero', extra: 'bigote' },
  { id: 'pelotera-casco', name: 'La pelotera del casco', skin: '#8D5A3B', head: 'casco', extra: 'ninguno' },
  { id: 'chamo-lentes', name: 'El chamo de los lentes', skin: '#F1C9A5', head: 'pelo', extra: 'lentes' },
  { id: 'receptor-barba', name: 'El receptor barbudo', skin: '#B27A50', head: 'gorra', extra: 'barba' },
  { id: 'narradora-mono', name: 'La narradora del moño', skin: '#6E4630', head: 'moño', extra: 'ninguno' },
  { id: 'zurdo-bigote', name: 'El zurdo del bigote', skin: '#D49A6A', head: 'casco', extra: 'bigote' },
  { id: 'cotufera', name: 'La vendedora de cotufas', skin: '#A86F48', head: 'sombrero', extra: 'lentes' },
].map((a) => Object.freeze(a)));

export const DEFAULT_AVATAR = AVATARS[0].id;

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) ?? null;
}

export function avatarById(id) {
  return AVATARS.find((a) => a.id === id) ?? null;
}
