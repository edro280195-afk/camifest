export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Espera hasta el instante `t` (de performance.now()): así los conteos no acumulan retraso. */
export const sleepUntil = (t) => sleep(Math.max(0, t - performance.now()));

/** Íconos SVG (Lucide) del archivo icons.svg. */
export const icon = (name, cls = 'icon') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="icons.svg#i-${name}"/></svg>`;
export function setIcon(el, name) { el?.querySelector('use')?.setAttribute('href', `icons.svg#i-${name}`); }

export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ───────── avisos ─────────
let toastTimer;
export function toast(message, ms = 2800) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function haptic(ms = 18) { try { navigator.vibrate?.(ms); } catch { /* no soportado */ } }

// ───────── sonidos (sintetizados, sin archivos) ─────────
let audioCtx = null;
export const sound = {
  enabled: localStorage.getItem('camifest.sound') !== 'off',
  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem('camifest.sound', this.enabled ? 'on' : 'off');
    return this.enabled;
  },
};

function ctx() {
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

export function beep(freq = 880, dur = 0.1, vol = 0.12, type = 'sine') {
  if (!sound.enabled) return;
  const ac = ctx(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(vol, ac.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur + 0.02);
}

export function shutterSound() {
  if (!sound.enabled) return;
  const ac = ctx(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * 0.12), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = 1400; g.gain.value = 0.35;
  src.buffer = buf; src.connect(f).connect(g).connect(ac.destination); src.start();
  beep(1320, 0.07, 0.08, 'triangle');
}

export function tadaSound() {
  [660, 880, 1100].forEach((f, i) => setTimeout(() => beep(f, 0.16, 0.1, 'triangle'), i * 90));
}

export function pad2(n) { return String(n).padStart(2, '0'); }

export function stamp(d = new Date()) {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}

export function formatClock(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
}
