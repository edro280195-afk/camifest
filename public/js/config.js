// ─────────────────────────────────────────────────────────────
//  Configuración de la fiesta. Aquí se cambia TODO lo editable.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  party: {
    name: 'Camila',
    nick: 'Cami',
    age: 1,
    dateLabel: '12 · 12 · 2026',
    day: '12',
    month: '12',
    theme: 'Bingo',
  },

  // URL del API puente (termina en /api/camifest). Ejemplos:
  //   'https://TU-API.onrender.com/api/camifest'
  //   ''      → sin subida ni álbum (solo guardar en el celular)
  //   'mock'  → simulacro local para probar la pantalla del álbum sin R2
  // También se puede probar con  ?api=https://…  en la dirección de la página.
  apiBase: '',

  maxVideoSeconds: 20,
  countdownSeconds: 3,
  collageShots: 4,

  // {name} {nick} {age} {edad}  se reemplazan solos.
  phrases: [
    '{edad} de {name}',
    'Felicidades {nick}',
    '¡Feliz cumple, {nick}!',
    '{nick} cumple {age}',
    '¡{nick} ya cumplió {age}!',
    '¡Qué viva {nick}!',
    '¡A bailar con {nick}!',
    'Fiesta de {name}',
    'Team {nick}',
    'Te queremos, {nick}',
    'Con cariño para {nick}',
    '¡Pastel para todos!',
    'Estuve en la fiesta de {nick}',
  ],
};

export function ageText(age) {
  return age === 1 ? '1 añito' : `${age} años`;
}

export function fillPhrase(template, party) {
  return template
    .replaceAll('{name}', party.name)
    .replaceAll('{nick}', party.nick)
    .replaceAll('{age}', String(party.age))
    .replaceAll('{edad}', ageText(party.age));
}

/** Dirección del API: primero ?api= en la URL, luego config.js. */
export function resolveApiBase() {
  const fromUrl = new URLSearchParams(location.search).get('api');
  const base = (fromUrl ?? CONFIG.apiBase ?? '').trim();
  return base.replace(/\/+$/, '');
}
