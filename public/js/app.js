// Camifest · Fotomatón de la fiesta. Controlador principal.

import confetti from '../vendor/confetti.module.js';
import { CONFIG, fillPhrase, ageText } from './config.js';
import { $, $$, sleep, sleepUntil, toast, haptic, beep, shutterSound, tadaSound, sound, stamp, formatClock, isIOS, setIcon } from './util.js';
import { loadMascots, loadCustomStickers, renderWordmark, WORD_FAMILY } from './art.js';
import { FRAMES, buildTheme, renderFrame, frameSize } from './frames.js';
import { Camera, permissionState } from './camera.js';
import { capturePhoto, grabStill, composeCollage, startVideoRecording, pickVideoMime } from './capture.js';
import { saveToDevice, shareFile, downloadBlob } from './share.js';
import { api, cleanName } from './api.js';
import { initAlbum, startAlbum, stopAlbum, rememberMine } from './album.js';

const party = CONFIG.party;
const params = new URLSearchParams(location.search);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PARTY_COLORS = ['#FF7A59', '#FFC93C', '#5BC0EB', '#7BD8A4', '#FF8FB1', '#B79CED', '#ffffff'];

function loadTimer() {
  const saved = localStorage.getItem('camifest.timer');
  if (saved !== null && CONFIG.timerOptions.includes(Number(saved))) return Number(saved);
  if (localStorage.getItem('camifest.countdown') === 'off') return 0; // ajuste de la versión anterior
  return CONFIG.defaultTimer;
}

const S = {
  screen: 'welcome',
  frameIndex: Number(localStorage.getItem('camifest.frame')) || 0,
  phraseIndex: 0,
  customPhrase: null,
  mode: 'photo',
  timer: loadTimer(),   // 0 = desactivado, 3 o 5 segundos
  zoom: 1,
  zooming: false,
  still: null,          // imagen de la galería (en vez de la cámara)
  stillPicked: false,   // con una foto de galería, ¿ya eligieron marco?
  busy: false,
  cancelled: false,
  recording: null,
  result: null,
  demo: params.has('demo'),
};
if (S.frameIndex >= FRAMES.length) S.frameIndex = 0;

const video = $('#video');
const overlay = $('#overlay');
const stage = $('#stage');
const cam = new Camera(video);
cam.demo = S.demo;

// ───────────────────────── arranque ─────────────────────────

const ready = (async () => {
  try {
    await document.fonts.load(`700 48px "${WORD_FAMILY}"`);
  } catch { /* usa la fuente de respaldo */ }
  await loadMascots();
  buildPhraseSheet();
  refreshOverlay();
})();

// Los personajes (characters/personaje-N.png) pesan más: se cargan después y se redibujan los marcos.
ready.then(() => loadCustomStickers()).then((found) => {
  if (!found) return;
  if (stripBuilt) buildFrameStrip();
  refreshOverlay();
});

// ───────────────────────── bienvenida ─────────────────────────

function buildBunting() {
  const colors = ['#FF7A59', '#FFC93C', '#5BC0EB', '#7BD8A4', '#FF8FB1', '#B79CED'];
  const n = 11, p0 = [-10, 4], p1 = [200, 70], p2 = [410, 4];
  const pt = (t) => [0, 1].map((k) => (1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * p1[k] + t * t * p2[k]);
  let flags = '';
  for (let i = 0; i < n; i++) {
    const a = pt((i + 0.12) / n), b = pt((i + 0.88) / n), m = pt((i + 0.5) / n);
    flags += `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)} L${m[0].toFixed(1)} ${(m[1] + 30).toFixed(1)}Z" fill="${colors[i % colors.length]}"/>`;
  }
  return `<svg viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true"><path d="M${p0} Q${p1} ${p2}" fill="none" stroke="#7a6350" stroke-width="2"/>${flags}</svg>`;
}

function buildFloaters() {
  const box = $('#floaters');
  const balloons = [
    { x: 5, w: 44, c: '#FF7A59', t: 19, d: -3 }, { x: 21, w: 34, c: '#5BC0EB', t: 24, d: -10 }, { x: 40, w: 28, c: '#FFC93C', t: 28, d: -16 },
    { x: 61, w: 32, c: '#FF8FB1', t: 22, d: -7 }, { x: 78, w: 46, c: '#7BD8A4', t: 26, d: -13 }, { x: 91, w: 30, c: '#B79CED', t: 21, d: -19 },
  ];
  const stars = [[14, 12], [30, 8], [52, 14], [70, 9], [90, 14], [18, 44], [80, 40], [50, 4]];
  const parts = [];
  balloons.forEach((b) => parts.push(`<i class="balloon" style="--x:${b.x}%;--w:${b.w}px;--c:${b.c};--t:${b.t}s;--d:${b.d}s"></i>`));
  stars.forEach(([x, y], i) => parts.push(`<i class="twinkle" style="--x:${x}%;--y:${y}%;--s:${12 + (i % 3) * 5}px;--c:${i % 2 ? '#fff' : '#FFE08A'};--t:${2.6 + (i % 4) * 0.5}s;--d:${-i * 0.6}s"></i>`));
  box.innerHTML = parts.join('');
}

/** Rótulo "Fiesta de Cami" con las letras al estilo de los títulos de Bluey (dibujado en canvas). */
async function buildWordmark() {
  const title = $('#name-title');
  try { await Promise.race([document.fonts.load(`900 100px ${WORD_FAMILY}`), sleep(2500)]); } catch { /* usa la fuente de respaldo */ }
  const canvas = renderWordmark({ text: party.nick, eyebrow: 'Fiesta de' });
  canvas.className = 'wordmark';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Fiesta de ${party.nick}`);
  title.replaceChildren(canvas);
}

function fillWelcome() {
  // título: cada letra entra rebotando
  const text = `¡${party.name} cumple ${ageText(party.age)}!`;
  const title = $('#hero-title');
  title.setAttribute('aria-label', text);
  title.replaceChildren();
  let i = 0;
  const words = text.split(' ');
  words.forEach((word, wi) => {
    const w = document.createElement('span');
    w.className = `w${wi === 0 ? ' hl' : wi >= words.length - 2 ? ' hl2' : ''}`;
    w.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const c = document.createElement('span');
      c.className = 'ch'; c.style.setProperty('--i', String(i++)); c.textContent = ch;
      w.appendChild(c);
    }
    title.append(w, ' ');
  });

  buildWordmark();

  $('#hero-age').textContent = party.age;
  $('#hero-age-label').textContent = party.age === 1 ? 'añito' : 'años';
  document.title = `Fotomatón · Fiesta de ${party.name}`;
  $('#bunting').innerHTML = buildBunting();
  buildFloaters();

  const img = $('#hero-img');
  img.addEventListener('error', () => { $('.hero-bounce').hidden = true; $('.hero-badge').style.right = '-6%'; });
  setTimeout(() => $('.hero-bounce').classList.add('settled'), 1300);
}

function partyCannons() {
  if (reduceMotion) return;
  const base = { colors: PARTY_COLORS, ticks: 260, gravity: 0.9, scalar: 1.05 };
  confetti({ ...base, particleCount: 70, angle: 60, spread: 65, startVelocity: 55, origin: { x: 0, y: 0.78 } });
  confetti({ ...base, particleCount: 70, angle: 120, spread: 65, startVelocity: 55, origin: { x: 1, y: 0.78 } });
}

function celebrate() {
  const hero = $('#hero'), bounce = $('.hero-bounce');
  bounce.classList.add('settled');
  bounce.classList.remove('jump'); void bounce.offsetWidth; bounce.classList.add('jump');
  setTimeout(() => bounce.classList.remove('jump'), 800);
  const r = hero.getBoundingClientRect();
  if (!reduceMotion) {
    confetti({ colors: PARTY_COLORS, particleCount: 80, spread: 85, startVelocity: 40, ticks: 200,
      origin: { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height * 0.3) / innerHeight } });
  }
  beep(660, 0.08, 0.1, 'triangle'); setTimeout(() => beep(990, 0.12, 0.1, 'triangle'), 90);
  haptic(15);
}

function applyApiState() {
  $('#btn-album').hidden = !api.albumEnabled;
  $('#btn-to-album').hidden = !api.albumEnabled;
  $('#switch-album').hidden = !api.enabled;
  $('#name-field').hidden = !api.enabled;
  $('#privacy-note').textContent = api.enabled
    ? 'Tus fotos y videos se guardan en el álbum privado de la fiesta. Antes de guardar cada uno puedes decidir si lo compartes o no.'
    : 'Tus fotos y videos se quedan solo en tu celular: nosotros no los guardamos.';
}

// Nombre opcional de quien toma las fotos: se recuerda en este celular y aparece junto a sus recuerdos en el álbum.
const NAME_KEY = 'camifest.name';
const guestName = () => cleanName($('#guest-name').value);

function initGuestName() {
  const input = $('#guest-name');
  input.value = cleanName(localStorage.getItem(NAME_KEY));
  input.addEventListener('input', () => localStorage.setItem(NAME_KEY, guestName()));
  input.addEventListener('change', () => { input.value = guestName(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
}

fillWelcome();
initGuestName();
applyApiState();
api.init().then(applyApiState);
initAlbum({ nick: party.nick, onOpenCamera: () => openCameraFlow() });
history.replaceState({ screen: 'welcome' }, '');
setTimeout(partyCannons, 1000);

// ───────────────────────── navegación ─────────────────────────

async function goto(name, { push = true } = {}) {
  if (name === 'result' && !S.result) name = 'welcome';
  const prev = S.screen;
  if (prev === name) return;
  if (prev === 'camera') leaveCamera();
  if (prev === 'album') stopAlbum();
  S.screen = name;
  $$('.screen').forEach((s) => s.classList.toggle('is-active', s.id === `screen-${name}`));
  if (push) history.pushState({ screen: name }, '');
  if (name === 'camera') await enterCamera();
  if (name === 'album') startAlbum();
}

window.addEventListener('popstate', (e) => goto(e.state?.screen || 'welcome', { push: false }));

function back() {
  if (history.length > 1 && history.state?.screen && history.state.screen !== 'welcome') history.back();
  else goto('welcome', { push: false });
}

// ───────────────────────── permisos ─────────────────────────

/**
 * Antes de abrir la cámara por primera vez se explica (con humor) qué permisos vienen.
 * Si ya están dados, o ya se explicó en esta visita, se entra directo.
 */
async function openCameraFlow() {
  if (S.demo || !Camera.supported) return goto('camera');
  const [camState, micState] = await Promise.all([permissionState('camera'), permissionState('microphone')]);
  const seen = sessionStorage.getItem('camifest.perm') === '1';
  const alreadyOk = camState === 'granted' && micState !== 'prompt';
  if (alreadyOk || camState === 'denied' || seen) return goto('camera');
  return goto('permissions');
}

function acceptPermissionsIntro() {
  sessionStorage.setItem('camifest.perm', '1');
  history.replaceState({ screen: 'camera' }, '');
  goto('camera', { push: false });
}

// ───────────────────────── cámara ─────────────────────────

let wake = null;
async function lockScreen() { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* no pasa nada */ } }
function unlockScreen() { try { wake?.release(); } catch { /* */ } wake = null; }

const landscapePhone = matchMedia('(orientation: landscape) and (max-height: 600px)');
const isLandscape = () => landscapePhone.matches;
let lastLandscape = isLandscape();

function syncOrientation() {
  const land = isLandscape();
  layoutStage();
  if (land !== lastLandscape) {
    refreshOverlay();
    if (stripBuilt) buildFrameStrip();
  }
}

function layoutStage() {
  const wrap = $('#stage-wrap');
  const cs = getComputedStyle(wrap);
  const w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (w <= 0 || h <= 0) return;
  const land = isLandscape();
  const ratio = land ? 4 / 3 : 3 / 4;
  let sw = w, sh = w / ratio;
  if (sh > h) { sh = h; sw = h * ratio; }
  stage.style.width = `${Math.floor(sw)}px`;
  stage.style.height = `${Math.floor(sh)}px`;
  stage.classList.toggle('is-landscape', land);
  stage.classList.toggle('full', !land && sw >= w - 1 && w < 900);
  if (land !== lastLandscape && !S.recording) {
    refreshOverlay();
    if (stripBuilt) buildFrameStrip();
  }
}
new ResizeObserver(layoutStage).observe($('#stage-wrap'));
landscapePhone.addEventListener('change', () => setTimeout(syncOrientation, 60));
window.addEventListener('orientationchange', () => setTimeout(syncOrientation, 250));

let camToken = 0;

async function enterCamera() {
  const token = ++camToken;
  await ready;
  layoutStage();
  hideCamError();
  closePanels();
  updateModeUI();
  updateTimerUI();
  if (S.still) { showStill(); return; }
  video.hidden = false; $('#still').hidden = true;
  if (!Camera.supported && !cam.demo) { showCamError('unsupported'); return; }
  showCamWait(!cam.demo);
  try {
    await cam.start();
    if (token !== camToken || S.screen !== 'camera') { cam.stop(); return; } // se salió mientras se pedía el permiso
    S.zoom = 1;
    applyCamUI();
    lockScreen();
  } catch (e) {
    if (token !== camToken) return;
    console.warn('[camifest] cámara:', e);
    await showCamError(e);
  } finally {
    if (token === camToken) showCamWait(false);
  }
}

function leaveCamera() {
  camToken++;
  $('#still-hint').hidden = true;
  cancelSequence();
  closePanels();
  if (S.recording) { S.recording.cancel(); S.recording = null; setRecordingUI(false); }
  cam.stop(); cam.releaseAudio();
  showCamWait(false);
  unlockScreen();
}

function applyCamUI() {
  video.classList.toggle('mirror', cam.mirror);
  $('#btn-flip').classList.toggle('is-ghost', !cam.canFlip || !!S.still);
  applyZoomUI();
}

function showCamWait(on) {
  let el = $('#cam-wait');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cam-wait'; el.className = 'cam-wait';
    el.innerHTML = '<span class="spinner"></span><p>Toca <b>Permitir</b> cuando tu celular pregunte, así Bingo puede verte.</p>';
    stage.appendChild(el);
  }
  el.hidden = !on;
}

const platformSteps = () => {
  if (isIOS) return [
    'Toca el botón «aA» que está junto a la dirección, arriba en Safari.',
    'Elige «Ajustes del sitio web».',
    'En Cámara y Micrófono elige «Permitir».',
    'Regresa aquí y toca «Intentar de nuevo».',
  ];
  if (/Android/i.test(navigator.userAgent)) return [
    'Toca el candado (o el ícono de ajustes) junto a la dirección.',
    'Entra a «Permisos».',
    'Activa la Cámara y el Micrófono.',
    'Regresa aquí y toca «Intentar de nuevo».',
  ];
  return [
    'Haz clic en el candado que está junto a la dirección.',
    'Activa la Cámara y el Micrófono para este sitio.',
    'Toca «Intentar de nuevo» (si hace falta, recarga la página).',
  ];
};

async function showCamError(err) {
  const name = typeof err === 'string' ? err : err?.name;
  const box = $('#cam-error');
  let title = 'No pudimos abrir la cámara', text = 'Puedes intentarlo otra vez o usar una foto de tu galería.';
  let steps = null;
  if (name === 'unsupported') {
    title = 'Este navegador no abre la cámara';
    text = 'Abre este enlace directamente en Safari (iPhone) o Chrome (Android). Si llegaste desde WhatsApp o una app, toca «Abrir en el navegador».';
  } else if (name === 'NotAllowedError' || name === 'SecurityError') {
    const state = await permissionState('camera');
    title = 'Necesitamos tu permiso';
    if (state === 'prompt') {
      text = 'Bingo no puede tomarte la foto sin la cámara. Toca «Intentar de nuevo» y elige «Permitir».';
    } else {
      text = 'La cámara está bloqueada para esta página. Actívala así y volvemos a la fiesta:';
      steps = platformSteps();
    }
  } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    title = 'No encontramos una cámara';
    text = 'Este dispositivo no tiene cámara disponible. Puedes usar una foto de tu galería.';
  } else if (name === 'NotReadableError') {
    title = 'La cámara está ocupada';
    text = 'Otra app la está usando. Ciérrala e inténtalo de nuevo.';
  }
  $('#cam-error-title').textContent = title;
  $('#cam-error-text').textContent = text;
  const list = $('#cam-error-steps');
  list.hidden = !steps;
  list.replaceChildren(...(steps ?? []).map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
  $('#btn-demo').hidden = !(S.demo || matchMedia('(pointer: fine)').matches);
  box.hidden = false;
}
function hideCamError() { $('#cam-error').hidden = true; }

// ───────────────────────── zoom ─────────────────────────

function applyZoomUI() {
  $('#zoom-pill').hidden = !!S.still;
  $$('#zoom-pill button').forEach((b) => {
    const z = Number(b.dataset.zoom);
    b.classList.toggle('is-active', z === S.zoom);
    b.classList.toggle('is-unavailable', !cam.canZoom(z));
  });
  video.style.setProperty('--zoom', String(cam.digital));
}

async function onZoom(level) {
  if (S.still || S.zooming || level === S.zoom) return;
  if (S.recording && (level < 1 || cam.usingUltra)) { toast('Para cambiar a gran angular, termina de grabar.'); return; }
  S.zooming = true;
  try {
    await cam.setZoom(level);
    S.zoom = level;
    applyCamUI();
    haptic(8);
  } catch (e) {
    if (e?.message === 'sin-gran-angular') toast('Este celular no tiene lente gran angular (.5×).');
    else { console.warn('[camifest] zoom:', e); toast('No se pudo cambiar el zoom.'); try { await cam.start(); S.zoom = 1; applyCamUI(); } catch { /* */ } }
    applyZoomUI();
  } finally { S.zooming = false; }
}

// ───────────────────────── marcos y frases ─────────────────────────

const currentPhrase = () => S.customPhrase ?? fillPhrase(CONFIG.phrases[S.phraseIndex], party);

function refreshOverlay() {
  const land = isLandscape();
  lastLandscape = land;
  const { w, h } = frameSize(land);
  if (overlay.width !== w || overlay.height !== h) {
    overlay.width = w;
    overlay.height = h;
  }
  const frame = FRAMES[S.frameIndex];
  const rendered = renderFrame(frame, buildTheme(party, currentPhrase()), w, { landscape: land });
  const ctx = overlay.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(rendered, 0, 0);
}

function drawPlaceholder(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#bfe3ff'); g.addColorStop(1, '#ffd9b3');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const s = Math.min(w, h);
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.beginPath(); ctx.arc(w / 2, h * 0.42, s * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.8, s * 0.3, s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
}

/** Miniatura de "Sin marco": recuadro punteado con un círculo tachado. */
function drawNoFrameMark(ctx, w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(39, 49, 95, .55)'; ctx.lineWidth = 4; ctx.setLineDash([9, 8]); ctx.lineCap = 'round';
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.setLineDash([]);
  const cx = w / 2, cy = h / 2, r = 24;
  ctx.fillStyle = 'rgba(255, 255, 255, .9)'; ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#27315F'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r * 0.7, cy + r * 0.7); ctx.lineTo(cx + r * 0.7, cy - r * 0.7); ctx.stroke();
  ctx.restore();
}

let stripBuilt = false;

function buildFrameStrip() {
  stripBuilt = true;
  const land = isLandscape();
  const tw = land ? 164 : 124, th = land ? 124 : 164;
  const strip = $('#frame-strip');
  strip.replaceChildren();
  FRAMES.forEach((frame, i) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'frame-btn'; btn.setAttribute('role', 'option'); btn.setAttribute('aria-label', `Marco ${frame.name}`);
    const c = document.createElement('canvas'); c.width = tw; c.height = th;
    const ctx = c.getContext('2d');
    drawPlaceholder(ctx, tw, th);
    if (frame.bare) drawNoFrameMark(ctx, tw, th);
    else ctx.drawImage(renderFrame(frame, buildTheme(party, party.nick), tw * 3, { landscape: land }), 0, 0, tw, th);
    const label = document.createElement('span'); label.textContent = frame.name;
    btn.append(c, label);
    btn.addEventListener('click', () => { selectFrame(i); scheduleDrawerClose(); });
    strip.appendChild(btn);
  });
  markFrame();
}

function markFrame() {
  $$('.frame-btn').forEach((b, i) => b.classList.toggle('is-active', i === S.frameIndex));
}

function selectFrame(i, { announce = false } = {}) {
  S.frameIndex = i;
  localStorage.setItem('camifest.frame', String(i));
  markFrame(); refreshOverlay(); syncPhraseButton(); haptic(10);
  if (S.still) { S.stillPicked = true; $('#still-hint').hidden = true; }
  $$('.frame-btn')[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  if (announce) showFrameName(FRAMES[i].name);
}

let frameNameTimer;
function showFrameName(name) {
  const el = $('#frame-name');
  el.textContent = name; el.classList.add('show');
  clearTimeout(frameNameTimer);
  frameNameTimer = setTimeout(() => el.classList.remove('show'), 1100);
}

function nextFrame(dir) {
  selectFrame((S.frameIndex + dir + FRAMES.length) % FRAMES.length, { announce: true });
  if (drawerOpen()) scheduleDrawerClose();
}

/** "Sin marco" no dibuja la frase, así que el botón Frase se apaga. */
function syncPhraseButton() { $('#btn-phrase').disabled = !!FRAMES[S.frameIndex]?.bare; }

// cajón de marcos (se esconde para que la cámara se vea más grande)
let drawerTimer;
const drawerOpen = () => $('#frame-drawer').classList.contains('open');

function toggleFrames(force) {
  const open = force ?? !drawerOpen();
  if (open) { closeTimerPop(); if (!stripBuilt) buildFrameStrip(); }
  $('#frame-drawer').classList.toggle('open', open);
  $('#btn-frames').classList.toggle('is-on', open);
  $('#btn-frames').setAttribute('aria-expanded', String(open));
  clearTimeout(drawerTimer);
  if (open) {
    scheduleDrawerClose(6000);
    requestAnimationFrame(() => $$('.frame-btn')[S.frameIndex]?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  }
}
function scheduleDrawerClose(ms = 3500) {
  clearTimeout(drawerTimer);
  if (S.still && !S.stillPicked) return; // con una foto de galería, el cajón espera a que elijan marco
  drawerTimer = setTimeout(() => toggleFrames(false), ms);
}

function buildPhraseSheet() {
  const list = $('#phrase-list');
  list.replaceChildren();
  CONFIG.phrases.forEach((tpl, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = fillPhrase(tpl, party);
    b.addEventListener('click', () => { S.phraseIndex = i; S.customPhrase = null; closePhraseSheet(); refreshOverlay(); markPhrase(); haptic(10); });
    list.appendChild(b);
  });
  markPhrase();
}

function markPhrase() {
  $$('#phrase-list .chip').forEach((c, i) => c.classList.toggle('is-active', S.customPhrase === null && i === S.phraseIndex));
}

const openPhraseSheet = () => { closePanels(); $('#sheet-phrases').hidden = false; };
const closePhraseSheet = () => { $('#sheet-phrases').hidden = true; };

// ───────────────────────── temporizador ─────────────────────────

let timerPopTimer;
const timerPopOpen = () => !$('#timer-pop').hidden;

function closeTimerPop() {
  clearTimeout(timerPopTimer);
  $('#timer-pop').hidden = true;
  $('#btn-timer').setAttribute('aria-expanded', 'false');
}

function toggleTimerPop() {
  if (timerPopOpen()) { closeTimerPop(); return; }
  toggleFrames(false);
  $('#timer-pop').hidden = false;
  $('#btn-timer').setAttribute('aria-expanded', 'true');
  timerPopTimer = setTimeout(closeTimerPop, 5000);
}

function setTimer(seconds) {
  S.timer = seconds;
  localStorage.setItem('camifest.timer', String(seconds));
  updateTimerUI();
  closeTimerPop();
  haptic(10);
}

function updateTimerUI() {
  $('#timer-label').textContent = S.timer ? `${S.timer} s` : 'Apagado';
  setIcon($('#btn-timer'), S.timer ? 'timer' : 'timer-off');
  $('#btn-timer').classList.toggle('is-on', S.timer > 0);
  $$('#timer-pop button').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.timer) === S.timer)));
}

function closePanels() {
  toggleFrames(false);
  closeTimerPop();
}

// ───────────────────────── modos ─────────────────────────

function setMode(mode) {
  if (S.busy) return;
  if (mode === 'video' && !pickVideoMime() && typeof MediaRecorder === 'undefined') {
    toast('Este navegador no puede grabar video. Prueba con Chrome o Safari actualizado.'); return;
  }
  S.mode = mode;
  updateModeUI();
  if (mode === 'video') {
    cam.getAudioTrack().then((t) => { if (!t && !cam.demo) toast('Sin micrófono: el video saldrá sin sonido.'); });
  }
}

function updateModeUI() {
  const inStill = !!S.still;
  if (inStill) S.mode = 'photo';
  $('#mode-tabs').hidden = inStill;
  $$('#mode-tabs button').forEach((b) => {
    const on = b.dataset.mode === S.mode;
    b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on));
  });
  const shutter = $('#btn-shutter');
  shutter.dataset.mode = S.mode;
  shutter.setAttribute('aria-label', inStill ? 'Aplicar marco' : { photo: 'Tomar foto', video: 'Grabar video', collage: 'Hacer collage' }[S.mode]);
  $('#btn-timer').classList.toggle('is-ghost', inStill);
  setIcon($('#btn-sound'), sound.enabled ? 'volume-2' : 'volume-x');
  setIcon($('#btn-gallery'), inStill ? 'camera' : 'image-plus');
  $('#btn-gallery').setAttribute('aria-label', inStill ? 'Volver a la cámara' : 'Usar una foto de mi galería');
  $('#zoom-pill').hidden = inStill;
  syncPhraseButton();
}

// ───────────────────────── disparo ─────────────────────────

function cancelSequence() { S.cancelled = true; setCountdown(''); setShots(null); }

function setCountdown(text) {
  const el = $('#countdown');
  el.classList.remove('pop');
  el.textContent = text;
  if (text) { void el.offsetWidth; el.classList.add('pop'); }
}

/** Cuenta regresiva exacta: cada número dura 1 s y la foto sale justo al terminar. */
async function runCountdown(seconds) {
  if (seconds <= 0) return !S.cancelled;
  const t0 = performance.now();
  for (let i = seconds; i >= 1; i--) {
    if (S.cancelled) { setCountdown(''); return false; }
    setCountdown(String(i));
    beep(i === 1 ? 1100 : 740, 0.12, 0.14);
    haptic(12);
    await sleepUntil(t0 + (seconds - i + 1) * 1000);
  }
  setCountdown('');
  return !S.cancelled;
}

function doFlash() {
  const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  shutterSound(); haptic(35);
}

function setShots(done, total = CONFIG.collageShots) {
  const box = $('#shots');
  if (done === null) { box.hidden = true; return; }
  box.hidden = false;
  box.replaceChildren(...Array.from({ length: total }, (_, i) => { const d = document.createElement('i'); d.className = i < done ? 'on' : i === done ? 'now' : ''; return d; }));
}

const currentSource = () => (S.still || video);
const mirror = () => (S.still ? false : cam.mirror);
const zoomNow = () => (S.still ? 1 : cam.digital);

async function onShutter() {
  if (S.recording) { stopVideo(); return; }
  if (S.busy) { cancelSequence(); return; }
  await ready;
  if (!S.still && !cam.stream) { toast('La cámara aún no está lista.'); return; }

  closePanels();
  S.busy = true; S.cancelled = false;
  try {
    if (S.still) {
      doFlash();
      showResult(await capturePhoto({ source: S.still, mirror: false, overlay }), 'photo');
    } else if (S.mode === 'photo') {
      if (!(await runCountdown(S.timer))) return;
      doFlash();
      showResult(await capturePhoto({ source: currentSource(), mirror: mirror(), overlay, zoom: zoomNow() }), 'photo');
    } else if (S.mode === 'collage') {
      // Con temporizador, cada foto espera el tiempo completo (3 o 5 s). Sin temporizador la primera sale al instante
      // y las demás con una pausa corta para que alcancen a cambiar de pose.
      const stills = [];
      for (let i = 0; i < CONFIG.collageShots; i++) {
        setShots(i);
        const wait = S.timer || (i === 0 ? 0 : CONFIG.collageGapSeconds);
        if (!(await runCountdown(wait))) return;
        stills.push(grabStill({ source: currentSource(), mirror: mirror(), zoom: zoomNow(), landscape: overlay.width > overlay.height }));
        doFlash();
        setShots(i + 1);
        if (i < CONFIG.collageShots - 1) await sleep(700);
      }
      showResult(await composeCollage({ stills, overlay, bare: !!FRAMES[S.frameIndex].bare }), 'photo');
    } else if (S.mode === 'video') {
      if (!(await runCountdown(S.timer))) return;
      await startVideo();
      return; // S.busy sigue activo mientras graba
    }
  } catch (e) {
    console.error('[camifest] captura:', e);
    toast('Uy, algo falló al tomar la foto. Inténtalo otra vez.');
  } finally {
    if (!S.recording) { S.busy = false; setShots(null); setCountdown(''); }
  }
}

async function startVideo() {
  const audioTrack = await cam.getAudioTrack();
  if (!audioTrack && !cam.demo) toast('Sin micrófono: el video saldrá sin sonido.');
  const maxMs = CONFIG.maxVideoSeconds * 1000;
  beep(1200, 0.1, 0.12);
  S.recording = startVideoRecording({
    source: video, mirror: cam.mirror, overlay, audioTrack, maxMs, getZoom: () => cam.digital,
    onTick: (ms) => {
      $('#rec-time').textContent = `${formatClock(ms)} / ${formatClock(maxMs)}`;
      $('#shutter-ring').style.strokeDashoffset = String(289 * (1 - Math.min(1, ms / maxMs)));
    },
  });
  setRecordingUI(true);
  const rec = S.recording;
  rec.done.then((res) => {
    if (S.recording !== rec) return;
    S.recording = null; S.busy = false; setRecordingUI(false);
    beep(700, 0.12, 0.12);
    showResult(res, 'video');
  }).catch((e) => {
    if (S.recording === rec) { S.recording = null; S.busy = false; setRecordingUI(false); }
    if (e?.message !== 'cancelado') { console.error(e); toast('No se pudo grabar el video.'); }
  });
}

function stopVideo() { S.recording?.stop().catch(() => {}); }

function setRecordingUI(on) {
  $('#btn-shutter').classList.toggle('recording', on);
  $('#rec-chip').hidden = !on;
  $('#mode-tabs').style.visibility = on ? 'hidden' : '';
  if (!on) $('#shutter-ring').style.strokeDashoffset = '289';
}

// ───────────────────────── resultado y subida ─────────────────────────

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function showResult(res, kind) {
  if (S.result?.url) URL.revokeObjectURL(S.result.url);
  const url = URL.createObjectURL(res.blob);
  S.result = { ...res, kind, url, filename: `${slug(party.name)}-fiesta-${stamp()}.${res.ext}`, uploaded: false, uploading: false, ctrl: null };

  const box = $('#result-media');
  box.classList.toggle('is-landscape', !!res.landscape);
  box.replaceChildren();
  let el;
  if (kind === 'video') {
    el = document.createElement('video');
    Object.assign(el, { src: url, controls: true, autoplay: true, loop: true, muted: true, playsInline: true });
  } else {
    el = document.createElement('img'); el.src = url; el.alt = 'Tu foto de la fiesta';
  }
  box.appendChild(el);

  $('#chk-album').checked = localStorage.getItem('camifest.share') !== 'off';
  const who = guestName();
  $('#share-label').textContent = who ? `Compartir en el álbum como ${who}` : 'Compartir en el álbum de la fiesta';
  setUploadUI('idle');
  $('#save-hint').textContent = saveHint(kind);

  goto('result').then(() => {
    tadaSound(); burst();
    startUpload();
  });
}

function saveHint(kind) {
  if (isIOS) return kind === 'video' ? 'En la hoja que se abre elige «Guardar video» y quedará en tu carpeta de Fotos.' : 'Toca Guardar y elige «Guardar imagen». También puedes mantener presionada la foto.';
  if (/Android/i.test(navigator.userAgent)) return 'Se guarda en tu carpeta de Descargas y aparece en tu galería.';
  return '';
}

function setUploadUI(state, progress = 0, message = '') {
  const chip = $('#upload-chip');
  chip.hidden = state === 'idle';
  chip.className = `upload-chip ${state}`;
  $('#upload-bar').style.width = `${Math.round(progress * 100)}%`;
  $('#btn-upload-retry').hidden = state !== 'error';
  const text = $('#upload-text');
  const ico = $('#upload-icon');
  if (state === 'uploading') { setIcon(ico, 'cloud-upload'); text.textContent = `Subiendo al álbum… ${Math.round(progress * 100)}%`; }
  else if (state === 'done') { setIcon(ico, 'circle-check'); text.textContent = `¡Listo! Ya está en el álbum de ${party.nick}`; }
  else if (state === 'error') { setIcon(ico, 'triangle-alert'); text.textContent = `No se pudo subir${message ? ` (${message})` : ''}. Tu recuerdo sigue a salvo en tu celular.`; }
}

async function startUpload() {
  const r = S.result;
  if (!r || !api.enabled || !$('#chk-album').checked || r.uploaded || r.uploading) return;
  r.uploading = true;
  const ctrl = (r.ctrl = new AbortController());
  const live = () => S.result === r;
  if (live()) setUploadUI('uploading', 0);
  try {
    const { key } = await api.upload({ blob: r.blob, thumbBlob: r.thumbBlob, name: guestName(), signal: ctrl.signal, onProgress: (p) => live() && setUploadUI('uploading', p) });
    rememberMine(key);
    r.uploaded = true;
    if (live()) setUploadUI('done');
  } catch (e) {
    if (e?.name === 'AbortError') { if (live()) setUploadUI('idle'); }
    else { console.warn('[camifest] subida:', e); if (live()) setUploadUI('error', 0, e?.message === 'Failed to fetch' ? 'sin conexión' : ''); }
  } finally { r.uploading = false; }
}

// ───────────────────────── confeti ─────────────────────────

function burst() {
  if (reduceMotion) return;
  partyCannons();
  confetti({ colors: PARTY_COLORS, particleCount: 90, spread: 100, startVelocity: 38, ticks: 220, origin: { x: 0.5, y: 0.35 } });
}

// ───────────────────────── foto de galería ─────────────────────────

async function useStillFile(file) {
  if (!file) return;
  clearStillUrl();
  const img = $('#still');
  const url = URL.createObjectURL(file);
  img.src = url; img.dataset.url = url;
  try { await img.decode(); } catch { /* se mostrará igual */ }
  S.still = img;
  if (S.screen === 'camera') { cam.stop(); hideCamError(); showCamWait(false); showStill(); updateModeUI(); } else goto('camera');
}

function clearStillUrl() { const img = $('#still'); if (img.dataset.url) URL.revokeObjectURL(img.dataset.url); img.dataset.url = ''; }

function showStill() {
  hideCamError();
  video.hidden = true; $('#still').hidden = false;
  $('#btn-flip').classList.add('is-ghost');
  updateModeUI();
  // Con una foto de la galería se abre el cajón de marcos para que elijan uno a propósito (y no se queden con el de antes).
  S.stillPicked = false;
  $('#still-hint').hidden = false;
  toggleFrames(true);
}

async function leaveStill() {
  S.still = null; S.stillPicked = false; $('#still-hint').hidden = true; clearStillUrl();
  $('#still').hidden = true; video.hidden = false;
  updateModeUI();
  await enterCamera();
}

// ───────────────────────── eventos ─────────────────────────

$('#btn-start').addEventListener('click', openCameraFlow);
$('#btn-perm-go').addEventListener('click', acceptPermissionsIntro);
$('#btn-perm-back').addEventListener('click', back);
$('#btn-album').addEventListener('click', () => goto('album'));
$('#btn-to-album').addEventListener('click', () => goto('album'));
$('#btn-album-back').addEventListener('click', back);
$('#btn-close').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); back(); });

$('#hero').addEventListener('click', celebrate);
$('#hero').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); celebrate(); } });

$('#btn-retry').addEventListener('click', () => enterCamera());
$('#btn-demo').addEventListener('click', () => { cam.demo = true; S.demo = true; enterCamera(); });

$('#file-pick').addEventListener('change', (e) => { useStillFile(e.target.files[0]); e.target.value = ''; });
$('#file-pick-2').addEventListener('change', (e) => { useStillFile(e.target.files[0]); e.target.value = ''; });
$('#btn-gallery').addEventListener('click', () => { if (S.busy) return; if (S.still) leaveStill(); else $('#file-pick-2').click(); });

$('#btn-flip').addEventListener('click', async () => {
  if (S.busy || S.zooming) return;
  try { await cam.flip(); S.zoom = 1; applyCamUI(); } catch (e) { console.warn(e); toast('No se pudo cambiar de cámara.'); try { await cam.start(); S.zoom = 1; applyCamUI(); } catch { /* */ } }
});
$('#btn-sound').addEventListener('click', () => { sound.toggle(); updateModeUI(); beep(900, 0.08); });

// Pantalla completa (útil en horizontal: se esconden las barras del navegador y el marco crece).
const fsBtn = $('#btn-fullscreen');
const canFullscreen = !!document.documentElement.requestFullscreen && !isIOS;
if (canFullscreen) fsBtn.hidden = false;
function syncFullscreenUI() {
  const on = !!document.fullscreenElement;
  setIcon(fsBtn, on ? 'minimize' : 'maximize');
  fsBtn.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
  setTimeout(layoutStage, 200);
}
fsBtn.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch (e) { console.warn(e); toast('Tu navegador no dejó pasar a pantalla completa.'); }
});
document.addEventListener('fullscreenchange', syncFullscreenUI);

$('#btn-timer').addEventListener('click', toggleTimerPop);
$$('#timer-pop button').forEach((b) => b.addEventListener('click', () => setTimer(Number(b.dataset.timer))));
$('#btn-frames').addEventListener('click', () => toggleFrames());
$('#frame-strip').addEventListener('scroll', () => { if (drawerOpen()) scheduleDrawerClose(4500); }, { passive: true });
$$('#zoom-pill button').forEach((b) => b.addEventListener('click', () => onZoom(Number(b.dataset.zoom))));
$$('#mode-tabs button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#btn-shutter').addEventListener('click', onShutter);

// deslizar sobre la cámara cambia de marco; tocarla cierra los paneles
let swipe = null;
stage.addEventListener('pointerdown', (e) => {
  if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.frame-drawer, .timer-pop, .cam-error')) { swipe = null; return; }
  swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
});
stage.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, dt = performance.now() - swipe.t;
  swipe = null;
  if (S.busy) return;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 700) nextFrame(dx < 0 ? 1 : -1);
  else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) closePanels();
});
stage.addEventListener('pointercancel', () => { swipe = null; });

$('#btn-phrase').addEventListener('click', openPhraseSheet);
$('#sheet-phrases').addEventListener('click', (e) => { if (e.target.hasAttribute('data-close')) closePhraseSheet(); });
$('#phrase-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#phrase-input').value.trim();
  if (!v) return;
  S.customPhrase = v; $('#phrase-input').value = '';
  closePhraseSheet(); refreshOverlay(); markPhrase();
});

$('#btn-save').addEventListener('click', async () => {
  const r = S.result; if (!r) return;
  const out = await saveToDevice(r.blob, r.filename, `Fiesta de ${party.name}`);
  if (out === 'downloaded') toast('¡Guardado! Búscalo en tus descargas o galería.');
  else if (out === 'shared') toast('¡Listo!');
});
$('#btn-share').addEventListener('click', async () => {
  const r = S.result; if (!r) return;
  const out = await shareFile(r.blob, r.filename, `Fiesta de ${party.name}`);
  if (out === 'unsupported') { downloadBlob(r.blob, r.filename); toast('Tu navegador no puede compartir desde aquí; lo descargamos.'); }
});
$('#btn-again').addEventListener('click', () => { if (history.state?.screen === 'result') history.back(); else goto('camera'); });

$('#chk-album').addEventListener('change', (e) => {
  localStorage.setItem('camifest.share', e.target.checked ? 'on' : 'off');
  const r = S.result; if (!r) return;
  if (e.target.checked) startUpload(); else if (r.uploading) r.ctrl?.abort();
});
$('#btn-upload-retry').addEventListener('click', startUpload);

document.addEventListener('visibilitychange', () => {
  if (document.hidden || S.screen !== 'camera' || S.still || S.recording) return;
  const live = cam.stream?.getVideoTracks().some((t) => t.readyState === 'live');
  if (!live) enterCamera(); else lockScreen();
});

updateTimerUI();
