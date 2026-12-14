import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNickname, isOffensive } from './profile.js';
import { defaultSettings, sanitizeSettings, sliderToGain, busGain, gainToDb, AUDIO_BUSES, REMINDER_OPTIONS } from './settings.js';
import { isConfiguredUrl, CONFIG } from './config.js';
import { localDateKey, localWeekKey } from './clock.js';
import { makePlatform } from './testkit.js';
import { TEAMS, AVATARS } from './universe.js';

test('apodo: longitud, caracteres permitidos y al menos una letra', () => {
  assert.equal(validateNickname('PanaJonronero').ok, true);
  assert.equal(validateNickname('  Ñañita_7  ').value, 'Ñañita_7');
  assert.equal(validateNickname('ab').ok, false);
  assert.equal(validateNickname('x'.repeat(17)).ok, false);
  assert.equal(validateNickname('con espacio').ok, false);
  assert.equal(validateNickname('<script>').ok, false);
  assert.equal(validateNickname('12345').ok, false);
});

test('apodo: filtro de palabras ofensivas (con leet, CamelCase y repeticiones) sin falsos positivos comunes', () => {
  for (const bad of ['ElCuloLoco', 'p3nd3j0', 'PUUUTA', 'Coño_88', 'mamaguevo1', 'Parley_Oficial', 'admin']) {
    assert.equal(isOffensive(bad), true, bad);
  }
  for (const ok of ['Esperanza', 'Penelope', 'Calculo', 'Vinculo', 'Perrito', 'Cocuyito_7', 'LaTíaDeLaTribuna']) {
    assert.equal(isOffensive(ok), false, ok);
  }
});

test('ajustes: por defecto a media altura, recordatorio de 30 min y saneado de valores', () => {
  const s = defaultSettings();
  assert.equal(s.reminderMinutes, 30);
  for (const b of AUDIO_BUSES) assert.equal(s.volumes[b.id], 50);
  assert.deepEqual(REMINDER_OPTIONS, [0, 15, 30, 60]);
  const bad = sanitizeSettings({ reminderMinutes: 5, volumes: { music: -10, ui: '70' }, muteAll: 1 }, s);
  assert.equal(bad.reminderMinutes, 30);
  assert.equal(bad.volumes.music, 0);
  assert.equal(bad.volumes.ui, 70);
  assert.equal(bad.muteAll, false);
});

test('audio: control al cuadrado, 0 = silencio real y "silenciar todo"', () => {
  assert.equal(sliderToGain(0), 0);
  assert.equal(sliderToGain(50), 0.25);
  assert.equal(sliderToGain(100), 1);
  assert.equal(gainToDb(0), -Infinity);
  assert.ok(Math.abs(gainToDb(0.25) - -12.04) < 0.01);
  const s = defaultSettings();
  assert.equal(busGain(s, 'music'), 0.25);
  assert.equal(busGain({ ...s, muteAll: true }, 'music'), 0);
});

test('configuración: el enlace de juego responsable es un marcador configurable', () => {
  assert.equal(CONFIG.URL_JUEGO_RESPONSABLE, '{URL_JUEGO_RESPONSABLE}');
  assert.equal(isConfiguredUrl(CONFIG.URL_JUEGO_RESPONSABLE), false);
  assert.equal(isConfiguredUrl('https://ejemplo.org/ayuda'), true);
  assert.equal(isConfiguredUrl('javascript:alert(1)'), false);
});

test('reloj local: clave de fecha y semana ISO', () => {
  assert.equal(localDateKey(Date.parse('2026-11-23T23:59:00')), '2026-11-23');
  assert.equal(localDateKey(Date.parse('2026-11-24T00:00:30')), '2026-11-24');
  assert.equal(localWeekKey(Date.parse('2026-11-29T12:00:00')), '2026-W48');
  assert.equal(localWeekKey(Date.parse('2026-11-30T12:00:00')), '2026-W49');
});

test('universo: 8 equipos y galería de avatares', () => {
  assert.equal(TEAMS.length, 8);
  assert.ok(AVATARS.length >= 6);
});

test('plataforma: flujo +18 → perfil; el perfil exige +18 y un apodo válido', () => {
  const { platform } = makePlatform({ adult: false });
  assert.equal(platform.saveProfile({ nickname: 'PanaJonronero', avatar: 'fanatica-gorra' }).ok, false);
  platform.confirmAge(true);
  assert.equal(platform.saveProfile({ nickname: 'pendejo', avatar: 'fanatica-gorra' }).ok, false);
  assert.equal(platform.saveProfile({ nickname: 'PanaJonronero', avatar: 'no-existe' }).ok, false);
  assert.equal(platform.saveProfile({ nickname: 'PanaJonronero', avatar: 'fanatica-gorra', team: 'leones' }).ok, false);
  const r = platform.saveProfile({ nickname: 'PanaJonronero', avatar: 'fanatica-gorra', team: 'guacamayas' });
  assert.equal(r.ok, true);
  assert.equal(r.first, true);
  assert.equal(platform.view().profile.team, 'guacamayas');
  // Cambio de apodo y avatar desde el perfil
  assert.equal(platform.saveProfile({ nickname: 'ChamoBatazo', avatar: 'pelotera-casco', team: null }).first, false);
  assert.equal(platform.view().profile.nickname, 'ChamoBatazo');
});

test('plataforma: "No" en el aviso +18 se recuerda', () => {
  const { platform } = makePlatform({ adult: false });
  platform.confirmAge(false);
  assert.equal(platform.view().age, 'minor');
});

test('plataforma: ajustes parciales y evento settings:changed', () => {
  const { platform, typesOf } = makePlatform();
  platform.updateSettings({ reduceMotion: true, volumes: { music: 0 } });
  const s = platform.view().settings;
  assert.equal(s.reduceMotion, true);
  assert.equal(s.volumes.music, 0);
  assert.equal(s.volumes.sfx, 50);
  assert.equal(typesOf('settings:changed').length, 1);
});
