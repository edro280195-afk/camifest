// Álbum de la fiesta: cuadrícula con miniaturas + visor. Se actualiza solo mientras está abierto.

import { api } from './api.js';
import { $, toast, icon } from './util.js';
import { saveToDevice, shareFile, downloadBlob } from './share.js';

const POLL_MS = 25000;

const A = {
  items: [],
  tiles: new Map(), // key → elemento (para no recargar las miniaturas ya mostradas)
  timer: null,
  loading: false,
  index: -1,
};

export function initAlbum({ nick, onOpenCamera }) {
  $('#album-title').textContent = `Álbum de ${nick}`;
  $('#btn-album-refresh').addEventListener('click', () => loadAlbum());
  $('#btn-album-retry').addEventListener('click', () => loadAlbum());
  $('#btn-album-camera').addEventListener('click', onOpenCamera);

  $('#lb-close').addEventListener('click', closeLightbox);
  $('#lb-prev').addEventListener('click', () => step(-1));
  $('#lb-next').addEventListener('click', () => step(1));
  $('#lb-save').addEventListener('click', () => saveCurrent(false));
  $('#lb-share').addEventListener('click', () => saveCurrent(true));
  $('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox' || e.target.id === 'lb-media') closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if ($('#lightbox').hidden) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
}

export function startAlbum() {
  loadAlbum();
  stopAlbum();
  A.timer = setInterval(() => { if (!document.hidden && $('#lightbox').hidden) loadAlbum(true); }, POLL_MS);
}

export function stopAlbum() {
  clearInterval(A.timer); A.timer = null;
  closeLightbox();
}

export async function loadAlbum(silent = false) {
  if (A.loading) return;
  A.loading = true;
  try {
    const items = await api.album();
    A.items = items;
    render();
    $('#album-error').hidden = true;
  } catch (e) {
    console.warn('[camifest] álbum:', e);
    if (!silent) { $('#album-error').hidden = false; $('#album-empty').hidden = true; }
  } finally { A.loading = false; }
}

function render() {
  const grid = $('#album-grid');
  const keys = new Set(A.items.map((i) => i.key));

  // quitar los que ya no están
  for (const [key, el] of A.tiles) if (!keys.has(key)) { el.remove(); A.tiles.delete(key); }

  // agregar los nuevos (la lista viene del más nuevo al más viejo)
  const fresh = A.items.filter((i) => !A.tiles.has(i.key));
  for (const item of fresh.reverse()) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'tile'; el.dataset.key = item.key;
    const img = document.createElement('img');
    img.loading = 'lazy'; img.decoding = 'async'; img.alt = item.kind === 'video' ? 'Video de la fiesta' : 'Foto de la fiesta';
    img.src = item.thumbUrl || item.url;
    el.appendChild(img);
    if (item.kind === 'video') { const p = document.createElement('span'); p.className = 'play'; p.innerHTML = icon('play'); el.appendChild(p); }
    el.addEventListener('click', () => openLightbox(A.items.findIndex((i) => i.key === item.key)));
    grid.prepend(el);
    A.tiles.set(item.key, el);
  }

  const n = A.items.length;
  $('#album-count').textContent = n ? `${n} ${n === 1 ? 'recuerdo' : 'recuerdos'}` : '';
  $('#album-empty').hidden = n > 0;
}

// ───────── visor ─────────

function openLightbox(i) {
  if (i < 0) return;
  A.index = i;
  const item = A.items[i];
  const box = $('#lb-media');
  box.replaceChildren();
  let el;
  if (item.kind === 'video') {
    el = document.createElement('video');
    el.src = item.url; el.controls = true; el.autoplay = true; el.loop = true; el.muted = true; el.playsInline = true;
  } else {
    el = document.createElement('img'); el.src = item.url; el.alt = 'Foto de la fiesta';
  }
  box.appendChild(el);
  $('#lightbox').hidden = false;
  $('#lb-prev').hidden = A.items.length < 2; $('#lb-next').hidden = A.items.length < 2;
}

function closeLightbox() {
  $('#lightbox').hidden = true;
  $('#lb-media').replaceChildren();
  A.index = -1;
}

function step(dir) {
  if (A.index < 0 || !A.items.length) return;
  openLightbox((A.index + dir + A.items.length) % A.items.length);
}

async function saveCurrent(share) {
  const item = A.items[A.index];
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
