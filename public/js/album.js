// Álbum de la fiesta: polaroids con filtros y un visor con gestos (deslizar para cambiar o cerrar).
// Se actualiza solo mientras está abierto y avisa cuando llegan fotos nuevas.

import { api } from './api.js';
import { $, $$, toast, icon } from './util.js';
import { saveToDevice, shareFile, downloadBlob } from './share.js';

const POLL_MS = 20000;
const MINE_KEY = 'camifest.mine';
const SEEN_KEY = 'camifest.album.seen';
const SKELETONS = 6;

const MATCH = {
  all: () => true,
  photo: (item) => item.kind !== 'video',
  video: (item) => item.kind === 'video',
  mine: (item) => A.mine.has(item.key),
};

const EMPTY_FILTER = {
  photo: 'Todavía no hay fotos.',
  video: 'Todavía no hay videos.',
  mine: 'Aún no has subido nada desde este celular. Toma una foto con el interruptor del álbum encendido.',
};

const A = {
  items: [],
  tiles: new Map(),     // key → { el, item } (para no recargar las miniaturas ya mostradas)
  view: [],             // lo que se ve con el filtro actual (el visor se mueve dentro de esto)
  mine: new Set(readMine()),
  filter: 'all',
  seenBefore: Number(localStorage.getItem(SEEN_KEY)) || 0,
  firstLoad: true,
  pending: 0,           // fotos nuevas que llegaron mientras la persona estaba más abajo
  timer: null,
  tick: null,
  loading: false,
  index: -1,
  mediaToken: 0,
};

// ───────── "mis recuerdos": se guardan las claves de lo que subió este celular ─────────

function readMine() {
  try { return JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch { return []; }
}

/** Lo llama la pantalla de resultado cuando una subida termina bien. */
export function rememberMine(key) {
  if (!key) return;
  A.mine.add(key);
  try { localStorage.setItem(MINE_KEY, JSON.stringify([...A.mine].slice(-300))); } catch { /* sin espacio: no pasa nada */ }
}

// ───────── arranque ─────────

export function initAlbum({ nick, onOpenCamera }) {
  $('#album-title').textContent = `Álbum de ${nick}`;
  $('#btn-album-refresh').addEventListener('click', () => loadAlbum(false, true));
  $('#btn-album-retry').addEventListener('click', () => loadAlbum());
  $('#btn-album-camera').addEventListener('click', onOpenCamera);
  $('#album-new').addEventListener('click', () => { scroller().scrollTo({ top: 0, behavior: 'smooth' }); hideNewPill(); });
  scroller().addEventListener('scroll', () => { if (scroller().scrollTop < 140) hideNewPill(); }, { passive: true });

  $$('.filter').forEach((btn) => btn.addEventListener('click', () => setFilter(btn.dataset.filter)));

  initLightbox();
}

const scroller = () => $('#screen-album');

export function startAlbum() {
  A.seenBefore = Number(localStorage.getItem(SEEN_KEY)) || 0;
  A.pending = 0; hideNewPill();
  refreshNewFlags();
  if (!A.items.length) showSkeletons();
  loadAlbum();
  clearInterval(A.timer); clearInterval(A.tick);
  A.timer = setInterval(() => { if (!document.hidden && $('#lightbox').hidden) loadAlbum(true); }, POLL_MS);
  A.tick = setInterval(refreshTimes, 30000);
}

export function stopAlbum() {
  clearInterval(A.timer); A.timer = null;
  clearInterval(A.tick); A.tick = null;
  closeLightbox();
  // lo que ya se vio deja de marcarse como "Nuevo" la próxima vez
  const latest = Math.max(0, ...A.items.map((i) => Date.parse(i.takenAtUtc) || 0));
  if (latest) { try { localStorage.setItem(SEEN_KEY, String(latest)); } catch { /* ignorar */ } }
}

export async function loadAlbum(silent = false, manual = false) {
  if (A.loading) return;
  A.loading = true;
  const btn = $('#btn-album-refresh');
  if (manual) btn.classList.add('spin');
  try {
    const items = await api.album();
    const fresh = A.firstLoad ? 0 : items.filter((i) => !A.tiles.has(i.key)).length;
    A.items = items;
    A.firstLoad = false;
    $('#album-error').hidden = true;
    render();
    if (fresh && scroller().scrollTop > 240) showNewPill(fresh);
    if (manual && !fresh) toast('Todo al día.', 1600);
  } catch (e) {
    console.warn('[camifest] álbum:', e);
    removeSkeletons();
    if (!silent && !A.items.length) { $('#album-error').hidden = false; $('#album-empty').hidden = true; }
    else if (manual) toast('No pudimos actualizar. Revisa tu conexión.');
  } finally {
    A.loading = false;
    setTimeout(() => btn.classList.remove('spin'), 450);
  }
}

// ───────── cuadrícula ─────────

function showSkeletons() {
  const grid = $('#album-grid');
  if (grid.querySelector('.skel')) return;
  $('#album-empty').hidden = true; $('#album-error').hidden = true;
  for (let i = 0; i < SKELETONS; i++) {
    const s = document.createElement('div');
    s.className = 'tile skel'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<span class="tile-photo"></span><span class="tile-meta"></span>';
    grid.appendChild(s);
  }
}

function removeSkeletons() { $$('#album-grid .skel').forEach((el) => el.remove()); }

function tiltOf(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return `${(((h >>> 0) % 7) - 3) * 0.45}deg`;
}

function buildTile(item, delay) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `tile${item.kind === 'video' ? ' is-video' : ''}`;
  el.dataset.key = item.key;
  el.style.setProperty('--tilt', tiltOf(item.key));
  el.style.animationDelay = `${delay}ms`;
  el.setAttribute('aria-label', `${item.kind === 'video' ? 'Video' : 'Foto'} ${item.name ? `de ${item.name}` : 'de la fiesta'}, ${timeAgo(item.takenAtUtc)}`);

  const photo = document.createElement('span'); photo.className = 'tile-photo';
  const img = document.createElement('img');
  img.loading = 'lazy'; img.decoding = 'async'; img.alt = '';
  img.addEventListener('load', () => {
    photo.classList.toggle('is-landscape', img.naturalWidth > img.naturalHeight);
    photo.classList.add('is-loaded');
  }, { once: true });
  img.src = item.thumbUrl || item.url;
  photo.appendChild(img);
  if (item.kind === 'video') { const p = document.createElement('span'); p.className = 'play'; p.innerHTML = icon('play'); photo.appendChild(p); }
  const fresh = document.createElement('span'); fresh.className = 'tile-new'; fresh.textContent = 'Nuevo';
  photo.appendChild(fresh);

  const meta = document.createElement('span'); meta.className = 'tile-meta';
  if (item.name) {
    const who = document.createElement('span'); who.className = 'tile-name'; who.textContent = item.name;
    meta.appendChild(who);
  }
  const when = document.createElement('span'); when.className = 'tile-time'; when.textContent = timeAgo(item.takenAtUtc);
  meta.appendChild(when);

  el.append(photo, meta);
  el.addEventListener('click', () => openLightbox(A.view.findIndex((i) => i.key === item.key)));
  return el;
}

function render() {
  removeSkeletons();
  const grid = $('#album-grid');
  const keys = new Set(A.items.map((i) => i.key));

  for (const [key, t] of A.tiles) if (!keys.has(key)) { t.el.remove(); A.tiles.delete(key); }

  // la lista llega del más nuevo al más viejo; los nuevos se agregan al principio
  const fresh = A.items.filter((i) => !A.tiles.has(i.key));
  const firstPaint = A.tiles.size === 0;
  const added = [];
  fresh.forEach((item, n) => {
    const el = buildTile(item, firstPaint ? Math.min(n, 9) * 45 : 0);
    A.tiles.set(item.key, { el, item });
    added.push(el);
  });
  if (firstPaint) added.forEach((el) => grid.appendChild(el));
  else grid.prepend(...added);

  applyFilter();
  refreshNewFlags();
}

function applyFilter() {
  const match = MATCH[A.filter] || MATCH.all;
  A.view = A.items.filter(match);
  for (const { el, item } of A.tiles.values()) el.hidden = !match(item);

  const count = (fn) => A.items.filter(fn).length;
  const n = A.items.length;
  const mine = count(MATCH.mine);
  $('#cnt-all').textContent = n;
  $('#cnt-photo').textContent = count(MATCH.photo);
  $('#cnt-video').textContent = count(MATCH.video);
  $('#cnt-mine').textContent = mine;
  $('#filter-mine').hidden = mine === 0;
  if (A.filter === 'mine' && mine === 0) A.filter = 'all';
  $$('.filter').forEach((b) => { const on = b.dataset.filter === A.filter; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });

  $('#album-count').textContent = n ? `${n} ${n === 1 ? 'recuerdo' : 'recuerdos'}` : '';
  $('#album-filters').hidden = n === 0;
  $('#album-empty').hidden = n > 0;
  const none = n > 0 && A.view.length === 0;
  $('#album-note').hidden = !none;
  if (none) $('#album-note').textContent = EMPTY_FILTER[A.filter] || '';
}

function setFilter(name) {
  if (!MATCH[name] || A.filter === name) return;
  A.filter = name;
  applyFilter();
  scroller().scrollTo({ top: 0 });
}

function refreshNewFlags() {
  for (const { el, item } of A.tiles.values()) {
    const t = Date.parse(item.takenAtUtc) || 0;
    el.classList.toggle('is-new', A.seenBefore > 0 && t > A.seenBefore && !A.mine.has(item.key));
  }
}

function refreshTimes() {
  for (const { el, item } of A.tiles.values()) {
    const label = el.querySelector('.tile-time');
    if (label) label.textContent = timeAgo(item.takenAtUtc);
  }
  if (A.index >= 0) updateCaption();
}

function showNewPill(n) {
  A.pending += n;
  const pill = $('#album-new');
  pill.querySelector('span').textContent = A.pending === 1 ? '1 nueva' : `${A.pending} nuevas`;
  pill.hidden = false;
}

function hideNewPill() { A.pending = 0; $('#album-new').hidden = true; }

function timeAgo(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 50) return 'ahora';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(s / 3600);
  if (h < 24) return `hace ${h} h`;
  return new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function clock(iso) {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : '';
}

// ───────── visor ─────────

const G = { id: null, x0: 0, y0: 0, dx: 0, dy: 0, axis: null, t0: 0 };

function initLightbox() {
  $('#lb-close').addEventListener('click', closeLightbox);
  $('#lb-prev').addEventListener('click', () => step(-1));
  $('#lb-next').addEventListener('click', () => step(1));
  $('#lb-save').addEventListener('click', () => saveCurrent(false));
  $('#lb-share').addEventListener('click', () => saveCurrent(true));
  document.addEventListener('keydown', (e) => {
    if ($('#lightbox').hidden) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  const stage = $('#lb-stage');
  stage.addEventListener('pointerdown', (e) => {
    if (G.id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // los controles del video (abajo) siguen funcionando con normalidad
    const video = e.target.closest('video');
    if (video) { const r = video.getBoundingClientRect(); if (e.clientY > r.bottom - 64) return; }
    Object.assign(G, { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, axis: null, t0: performance.now() });
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== G.id) return;
    G.dx = e.clientX - G.x0; G.dy = e.clientY - G.y0;
    if (!G.axis && Math.hypot(G.dx, G.dy) > 9) {
      G.axis = Math.abs(G.dx) > Math.abs(G.dy) ? 'x' : 'y';
      try { stage.setPointerCapture(e.pointerId); } catch { /* ignorar */ }
      $('#lb-media').classList.add('dragging');
    }
    if (G.axis === 'x') {
      $('#lb-media').style.transform = `translateX(${G.dx}px) rotate(${G.dx / 60}deg)`;
    } else if (G.axis === 'y' && G.dy > 0) {
      $('#lb-media').style.transform = `translateY(${G.dy}px) scale(${Math.max(0.7, 1 - G.dy / 900)})`;
      $('#lightbox').style.setProperty('--fade', String(Math.max(0.2, 1 - G.dy / 380)));
    }
  });
  const end = (e) => {
    if (e.pointerId !== G.id) return;
    const { axis, dx, dy } = G;
    const speed = Math.abs(dx) / Math.max(1, performance.now() - G.t0);
    G.id = null;
    const media = $('#lb-media');
    media.classList.remove('dragging');
    media.style.transform = '';
    $('#lightbox').style.removeProperty('--fade');
    if (e.type === 'pointercancel') return;
    if (axis === 'x' && (Math.abs(dx) > 70 || speed > 0.55)) step(dx < 0 ? 1 : -1);
    else if (axis === 'y' && dy > 90) closeLightbox();
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  // un toque en el fondo vacío cierra el visor
  stage.addEventListener('click', (e) => { if (e.target === stage || e.target.id === 'lb-media') closeLightbox(); });
}

function openLightbox(i, dir = 0) {
  if (i < 0 || i >= A.view.length) return;
  A.index = i;
  const item = A.view[i];
  const token = ++A.mediaToken;
  const box = $('#lb-media');
  box.replaceChildren();
  box.className = 'lb-media' + (dir ? (dir > 0 ? ' from-right' : ' from-left') : '');

  let el;
  if (item.kind === 'video') {
    el = document.createElement('video');
    el.src = item.url; el.poster = item.thumbUrl || ''; el.controls = true; el.autoplay = true; el.loop = true; el.muted = true; el.playsInline = true;
  } else {
    el = document.createElement('img'); el.alt = 'Foto de la fiesta'; el.decoding = 'async';
    if (item.thumbUrl && item.thumbUrl !== item.url) {
      // primero la miniatura (ya está en caché) y luego la foto completa
      el.src = item.thumbUrl; el.classList.add('is-thumb');
      const full = new Image();
      full.onload = () => { if (token === A.mediaToken) { el.src = item.url; el.classList.remove('is-thumb'); } };
      full.src = item.url;
    } else el.src = item.url;
  }
  box.appendChild(el);

  $('#lightbox').hidden = false;
  const several = A.view.length > 1;
  $('#lb-prev').hidden = !several; $('#lb-next').hidden = !several;
  $('#lb-count').textContent = `${i + 1} / ${A.view.length}`;
  updateCaption();
  preload(i + 1); preload(i - 1);
}

function updateCaption() {
  const item = A.view[A.index];
  if (!item) return;
  const kind = (item.kind === 'video' ? 'Video' : 'Foto') + (item.name ? ` de ${item.name}` : '');
  const when = clock(item.takenAtUtc);
  $('#lb-caption').textContent = when ? `${kind} · ${when} · ${timeAgo(item.takenAtUtc)}` : kind;
}

function preload(i) {
  const item = A.view[(i + A.view.length) % A.view.length];
  if (item && item.kind !== 'video') new Image().src = item.url;
}

function closeLightbox() {
  A.mediaToken++;
  $('#lightbox').hidden = true;
  $('#lb-media').replaceChildren();
  A.index = -1;
}

function step(dir) {
  if (A.index < 0 || A.view.length < 2) return;
  openLightbox((A.index + dir + A.view.length) % A.view.length, dir);
}

async function saveCurrent(share) {
  const item = A.view[A.index];
  if (!item) return;
  const name = 'fiesta-' + item.key.split('/').pop();
  try {
    const res = await fetch(item.url);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    if (share) {
      const r = await shareFile(blob, name);
      if (r === 'unsupported') { downloadBlob(blob, name); toast('Tu navegador no puede compartir desde aquí; lo descargamos.'); }
    } else {
      const r = await saveToDevice(blob, name);
      if (r === 'downloaded') toast('¡Listo! Búscalo en tus descargas o galería.');
    }
  } catch (e) {
    console.warn('[camifest] descarga del álbum falló:', e);
    window.open(item.url, '_blank', 'noopener');
    toast('Se abrió en otra pestaña: mantén presionado para guardarlo.');
  }
}
