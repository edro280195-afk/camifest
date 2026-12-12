// Camifest · Fotomatón de la fiesta. Controlador principal.

import { CONFIG, fillPhrase, ageText } from './config.js';
import { $, $$, sleep, toast, haptic, beep, shutterSound, tadaSound, sound, stamp, formatClock, isIOS } from './util.js';
import { loadMascots, loadCustomStickers, PUPS, pupSvg } from './art.js';
import { FRAMES, buildTheme, renderFrame, W as FW, H as FH } from './frames.js';
import { Camera } from './camera.js';
import { capturePhoto, grabStill, composeCollage, startVideoRecording, pickVideoMime } from './capture.js';
import { saveToDevice, shareFile, downloadBlob } from './share.js';
import { api } from './api.js';
import { initAlbum, startAlbum, stopAlbum } from './album.js';

const party = CONFIG.party;
const params = new URLSearchParams(location.search);

const S = {
  screen: 'welcome',
  frameIndex: Number(localStorage.getItem('camifest.frame')) || 0,
  phraseIndex: 0,
  customPhrase: null,
  mode: 'photo',
  countdownOn: localStorage.getItem('camifest.countdown') !== 'off',
  still: null,          // imagen de la galería (en vez de la cámara)
  busy: false,
  cancelled: false,
  recording: null,
  result: null,
  demo: params.has('demo'),
};
if (S.frameIndex >= FRAMES.length) S.frameIndex = 0;

const video = $('#video');
const overlay = $('#overlay');
const cam = new Camera(video);
cam.demo = S.demo;

// ───────────────────────── arranque ─────────────────────────

const ready = (async () => {
  try { await document.fonts.load('700 48px Fredoka'); await document.fonts.load('500 24px Fredoka'); } catch { /* usa la fuente de respaldo */ }
  await loadMascots();
  buildFrameStrip();
  buildPhraseSheet();
  refreshOverlay();
})();

// Los personajes propios (characters/personaje-N.png) pesan más: se cargan después y se redibujan los marcos.
ready.then(() => loadCustomStickers()).then((found) => {
  if (!found) return;
  buildFrameStrip();
  refreshOverlay();
});

function fillWelcome() {
  $('#theme-name').textContent = party.theme;
  $('#hero-age').textContent = party.age;
  $('#hero-age-label').textContent = party.age === 1 ? 'añito' : 'años';
  $('#hero-title').textContent = `¡${party.name} cumple ${ageText(party.age)}!`;
  $('#hero-pup').innerHTML = pupSvg(PUPS.cami, 420);
  document.title = `Fotomatón · Fiesta de ${party.name} 🎉`;

  const deco = $('.bg-deco');
  const colors = ['#FF7A59', '#FFC93C', '#5BC0EB', '#7BD8A4', '#FF8FB1', '#B79CED'];
  for (let i = 0; i < 16; i++) {
    const el = document.createElement('i');
    const size = 18 + Math.random() * 46;
    el.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${size}px;height:${size}px;background:${colors[i % colors.length]};opacity:${0.18 + Math.random() * 0.22};--d:${7 + Math.random() * 6}s;--delay:${-Math.random() * 8}s`;
    deco.appendChild(el);
  }
}

function applyApiState() {
  $('#btn-album').hidden = !api.albumEnabled;
  $('#btn-to-album').hidden = !api.albumEnabled;
  $('#switch-album').hidden = !api.enabled;
  $('#privacy-note').textContent = api.enabled
    ? 'Tus fotos y videos se guardan en el álbum privado de la fiesta. Antes de guardar cada uno puedes decidir si lo compartes o no.'
    : 'Tus fotos y videos se quedan solo en tu celular: nosotros no los guardamos.';
}

fillWelcome();
applyApiState();
api.init().then(applyApiState);
initAlbum({ nick: party.nick, onOpenCamera: () => goto('camera') });
history.replaceState({ screen: 'welcome' }, '');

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

// ───────────────────────── cámara ─────────────────────────

let wake = null;
async function lockScreen() { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* no pasa nada */ } }
function unlockScreen() { try { wake?.release(); } catch { /* */ } wake = null; }

function layoutStage() {
  const wrap = $('#stage-wrap'), stage = $('#stage');
  const w = wrap.clientWidth - 16, h = wrap.clientHeight - 10;
  if (w <= 0 || h <= 0) return;
  let sw = w, sh = (w * 4) / 3;
  if (sh > h) { sh = h; sw = (h * 3) / 4; }
  stage.style.width = `${Math.floor(sw)}px`;
  stage.style.height = `${Math.floor(sh)}px`;
}
new ResizeObserver(layoutStage).observe($('#stage-wrap'));
window.addEventListener('orientationchange', () => setTimeout(layoutStage, 250));

async function enterCamera() {
  await ready;
  layoutStage();
  hideCamError();
  updateModeUI();
  if (S.still) { showStill(); return; }
  video.hidden = false; $('#still').hidden = true;
  if (!Camera.supported && !cam.demo) { showCamError('unsupported'); return; }
  try {
    await cam.start();
    applyCamUI();
    lockScreen();
  } catch (e) {
    console.warn('[camifest] cámara:', e);
    showCamError(e);
  }
}

function leaveCamera() {
  cancelSequence();
  if (S.recording) { S.recording.cancel(); S.recording = null; setRecordingUI(false); }
  cam.stop(); cam.releaseAudio();
  unlockScreen();
}

function applyCamUI() {
  video.classList.toggle('mirror', cam.mirror);
  $('#btn-flip').hidden = !cam.canFlip || !!S.still;
}

function showCamError(err) {
  const name = typeof err === 'string' ? err : err?.name;
  const box = $('#cam-error');
  let title = 'No pudimos abrir la cámara', text = 'Puedes intentarlo otra vez o usar una foto de tu galería.';
  if (name === 'unsupported') {
    title = 'Este navegador no abre la cámara';
    text = 'Abre este enlace directamente en Safari (iPhone) o Chrome (Android). Si llegaste desde WhatsApp o una app, toca "Abrir en el navegador".';
  } else if (name === 'NotAllowedError' || name === 'SecurityError') {
    title = 'Necesitamos tu permiso';
    text = 'Toca "Intentar de nuevo" y elige "Permitir" para usar la cámara. Si ya la bloqueaste, actívala en los permisos del sitio del navegador.';
  } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    title = 'No encontramos una cámara';
    text = 'Este dispositivo no tiene cámara disponible. Puedes usar una foto de tu galería.';
  } else if (name === 'NotReadableError') {
    title = 'La cámara está ocupada';
    text = 'Otra app la está usando. Ciérrala e inténtalo de nuevo.';
  }
  $('#cam-error-title').textContent = title;
  $('#cam-error-text').textContent = text;
  $('#btn-demo').hidden = !(S.demo || matchMedia('(pointer: fine)').matches);
  box.hidden = false;
}
function hideCamError() { $('#cam-error').hidden = true; }

// ───────────────────────── marcos y frases ─────────────────────────

const currentPhrase = () => S.customPhrase ?? fillPhrase(CONFIG.phrases[S.phraseIndex], party);

function refreshOverlay() {
  const frame = FRAMES[S.frameIndex];
  const rendered = renderFrame(frame, buildTheme(party, currentPhrase()), FW);
  const ctx = overlay.getContext('2d');
  ctx.clearRect(0, 0, FW, FH);
  ctx.drawImage(rendered, 0, 0);
}

function drawPlaceholder(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#bfe3ff'); g.addColorStop(1, '#ffd9b3');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.beginPath(); ctx.arc(w / 2, h * 0.42, w * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.8, w * 0.3, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
}

function buildFrameStrip() {
  const strip = $('#frame-strip');
  strip.replaceChildren();
  FRAMES.forEach((frame, i) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'frame-btn'; btn.setAttribute('role', 'option'); btn.setAttribute('aria-label', `Marco ${frame.name}`);
    const c = document.createElement('canvas'); c.width = 116; c.height = 154;
    const ctx = c.getContext('2d');
    drawPlaceholder(ctx, 116, 154);
    ctx.drawImage(renderFrame(frame, buildTheme(party, party.nick), 348), 0, 0, 116, 154);
    const label = document.createElement('span'); label.textContent = frame.name;
    btn.append(c, label);
    btn.addEventListener('click', () => selectFrame(i));
    strip.appendChild(btn);
  });
  markFrame();
}

function markFrame() {
  $$('.frame-btn').forEach((b, i) => b.classList.toggle('is-active', i === S.frameIndex));
}

function selectFrame(i) {
  S.frameIndex = i;
  localStorage.setItem('camifest.frame', String(i));
  markFrame(); refreshOverlay(); haptic(10);
  $$('.frame-btn')[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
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

const openPhraseSheet = () => { $('#sheet-phrases').hidden = false; };
const closePhraseSheet = () => { $('#sheet-phrases').hidden = true; };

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
  $$('#mode-tabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === S.mode));
  const shutter = $('#btn-shutter');
  shutter.dataset.mode = S.mode;
  shutter.setAttribute('aria-label', inStill ? 'Aplicar marco' : { photo: 'Tomar foto', video: 'Grabar video', collage: 'Hacer collage' }[S.mode]);
  const timerBtn = $('#btn-timer');
  timerBtn.hidden = inStill || S.mode === 'collage';
  $('#timer-icon').textContent = S.countdownOn ? '⏱️' : '⚡';
  $('#timer-label').textContent = S.countdownOn ? `${CONFIG.countdownSeconds} seg` : 'Ya';
  timerBtn.classList.toggle('is-off', !S.countdownOn);
  $('#btn-sound').textContent = sound.enabled ? '🔊' : '🔇';
  $('#btn-gallery').textContent = inStill ? '📷' : '📂';
  $('#btn-gallery').setAttribute('aria-label', inStill ? 'Volver a la cámara' : 'Usar una foto de mi galería');
}

// ───────────────────────── disparo ─────────────────────────

function cancelSequence() { S.cancelled = true; setCountdown(''); setShots(null); }

function setCountdown(text) {
  const el = $('#countdown');
  el.classList.remove('pop');
  el.textContent = text;
  if (text) { void el.offsetWidth; el.classList.add('pop'); }
}

async function runCountdown(seconds) {
  for (let i = seconds; i >= 1; i--) {
    if (S.cancelled) return false;
    setCountdown(String(i));
    beep(i === 1 ? 1100 : 740, 0.12, 0.14);
    haptic(12);
    await sleep(900);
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

async function onShutter() {
  if (S.recording) { stopVideo(); return; }
  if (S.busy) { cancelSequence(); return; }
  await ready;
  if (!S.still && !cam.stream) { toast('La cámara aún no está lista.'); return; }

  S.busy = true; S.cancelled = false;
  try {
    if (S.still) {
      doFlash();
      showResult(await capturePhoto({ source: S.still, mirror: false, overlay }), 'photo');
    } else if (S.mode === 'photo') {
      if (S.countdownOn && !(await runCountdown(CONFIG.countdownSeconds))) return;
      doFlash();
      showResult(await capturePhoto({ source: currentSource(), mirror: mirror(), overlay }), 'photo');
    } else if (S.mode === 'collage') {
      const stills = [];
      for (let i = 0; i < CONFIG.collageShots; i++) {
        setShots(i);
        if (!(await runCountdown(i === 0 ? 3 : 2))) return;
        stills.push(grabStill({ source: currentSource(), mirror: mirror() }));
        doFlash();
        setShots(i + 1);
        await sleep(650);
      }
      showResult(await composeCollage({ stills, overlay }), 'photo');
    } else if (S.mode === 'video') {
      if (S.countdownOn && !(await runCountdown(CONFIG.countdownSeconds))) return;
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
  const maxMs = CONFIG.maxVideoSeconds * 1000;
  beep(1200, 0.1, 0.12);
  S.recording = startVideoRecording({
    source: video, mirror: cam.mirror, overlay, audioTrack, maxMs,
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
  if (state === 'uploading') text.textContent = `☁️ Subiendo al álbum… ${Math.round(progress * 100)}%`;
  else if (state === 'done') text.textContent = `✅ ¡Listo! Ya está en el álbum de ${party.nick}`;
  else if (state === 'error') text.textContent = `⚠️ No se pudo subir${message ? ` (${message})` : ''}. Tu recuerdo sigue a salvo en tu celular.`;
}

async function startUpload() {
  const r = S.result;
  if (!r || !api.enabled || !$('#chk-album').checked || r.uploaded || r.uploading) return;
  r.uploading = true;
  const ctrl = (r.ctrl = new AbortController());
  const live = () => S.result === r;
  if (live()) setUploadUI('uploading', 0);
  try {
    await api.upload({ blob: r.blob, thumbBlob: r.thumbBlob, signal: ctrl.signal, onProgress: (p) => live() && setUploadUI('uploading', p) });
    r.uploaded = true;
    if (live()) setUploadUI('done');
  } catch (e) {
    if (e?.name === 'AbortError') { if (live()) setUploadUI('idle'); }
    else { console.warn('[camifest] subida:', e); if (live()) setUploadUI('error', 0, e?.message === 'Failed to fetch' ? 'sin conexión' : ''); }
  } finally { r.uploading = false; }
}

// ───────────────────────── confeti ─────────────────────────

function burst() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('#fx'), dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const colors = ['#FF7A59', '#FFC93C', '#5BC0EB', '#7BD8A4', '#FF8FB1', '#B79CED', '#fff'];
  const parts = Array.from({ length: 120 }, () => ({
    x: innerWidth / 2, y: innerHeight * 0.32, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4,
    w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  (function frame(now) {
    const t = now - t0;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.38; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.max(0, 1 - t / 2600);
      g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (t < 2600) requestAnimationFrame(frame); else g.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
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
  if (S.screen === 'camera') { cam.stop(); showStill(); updateModeUI(); } else goto('camera');
}

function clearStillUrl() { const img = $('#still'); if (img.dataset.url) URL.revokeObjectURL(img.dataset.url); img.dataset.url = ''; }

function showStill() {
  hideCamError();
  video.hidden = true; $('#still').hidden = false;
  $('#btn-flip').hidden = true;
  updateModeUI();
}

async function leaveStill() {
  S.still = null; clearStillUrl();
  $('#still').hidden = true; video.hidden = false;
  updateModeUI();
  await enterCamera();
}

// ───────────────────────── eventos ─────────────────────────

$('#btn-start').addEventListener('click', () => goto('camera'));
$('#btn-album').addEventListener('click', () => goto('album'));
$('#btn-to-album').addEventListener('click', () => goto('album'));
$('#btn-album-back').addEventListener('click', back);
$('#btn-close').addEventListener('click', back);

$('#btn-retry').addEventListener('click', () => enterCamera());
$('#btn-demo').addEventListener('click', () => { cam.demo = true; S.demo = true; enterCamera(); });

$('#file-pick').addEventListener('change', (e) => { useStillFile(e.target.files[0]); e.target.value = ''; });
$('#file-pick-2').addEventListener('change', (e) => { useStillFile(e.target.files[0]); e.target.value = ''; });
$('#btn-gallery').addEventListener('click', () => { if (S.busy) return; if (S.still) leaveStill(); else $('#file-pick-2').click(); });

$('#btn-flip').addEventListener('click', async () => {
  if (S.busy) return;
  try { await cam.flip(); applyCamUI(); } catch (e) { console.warn(e); toast('No se pudo cambiar de cámara.'); try { await cam.start(); applyCamUI(); } catch { /* */ } }
});
$('#btn-sound').addEventListener('click', () => { sound.toggle(); updateModeUI(); beep(900, 0.08); });
$('#btn-timer').addEventListener('click', () => {
  S.countdownOn = !S.countdownOn;
  localStorage.setItem('camifest.countdown', S.countdownOn ? 'on' : 'off');
  updateModeUI();
});
$$('#mode-tabs button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#btn-shutter').addEventListener('click', onShutter);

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
  const out = await saveToDevice(r.blob, r.filename, `Fiesta de ${party.name} 🎉`);
  if (out === 'downloaded') toast('¡Guardado! Búscalo en tus descargas o galería 🎉');
  else if (out === 'shared') toast('¡Listo! 🎉');
});
$('#btn-share').addEventListener('click', async () => {
  const r = S.result; if (!r) return;
  const out = await shareFile(r.blob, r.filename, `Fiesta de ${party.name} 🎉`);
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

// Al elegir un marco, mantenerlo a la vista
ready.then(() => $$('.frame-btn')[S.frameIndex]?.scrollIntoView({ inline: 'center', block: 'nearest' }));
