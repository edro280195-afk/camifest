// Puente con el API de Regi Bazar (/api/camifest). El API solo reparte URLs firmadas de Cloudflare R2:
// la foto/video viaja directo del celular al bucket y no pasa por el servidor.

import { resolveApiBase } from './config.js';

const base = resolveApiBase();
const isMock = base === 'mock';

/**
 * Deja el nombre como lo acepta el API: solo letras, números, espacios y . ' -, máximo 24 caracteres.
 * Devuelve '' si no queda nada útil.
 */
export function cleanName(raw) {
  const s = String(raw ?? '').normalize('NFC')
    .replace(/[^\p{L}\p{Nd}\s.'-]+/gu, '')
    .replace(/\s+/g, ' ').trim()
    .slice(0, 24).trim();
  return /[\p{L}\p{Nd}]/u.test(s) ? s : '';
}

export const api = {
  enabled: false,
  albumEnabled: false,

  /** Pregunta al API qué está encendido. Si no responde, la página sigue funcionando (sin álbum). */
  async init() {
    if (!base) return this;
    if (isMock) { this.enabled = true; this.albumEnabled = true; return this; }
    try {
      const res = await fetchWithTimeout(`${base}/config`, {}, 7000);
      if (!res.ok) throw new Error(String(res.status));
      const cfg = await res.json();
      this.enabled = !!cfg.enabled;
      this.albumEnabled = !!cfg.albumEnabled;
    } catch (e) {
      console.warn('[camifest] API no disponible, se desactiva subida y álbum:', e.message);
      this.enabled = false; this.albumEnabled = false;
    }
    return this;
  },

  /**
   * Sube el archivo (y su miniatura). `onProgress(0..1)`. `name` es opcional: quién tomó el recuerdo.
   * Devuelve { key }. Reintenta solo si hay mala señal.
   */
  async upload({ blob, thumbBlob, onProgress, signal, name }) {
    const contentType = (blob.type || 'application/octet-stream').split(';')[0];
    const who = cleanName(name);
    if (isMock) return mockUpload({ blob, thumbBlob, onProgress, name: who });

    const res = await fetchWithTimeout(`${base}/upload-url`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType, withThumb: !!thumbBlob, sizeBytes: blob.size, ...(who ? { name: who } : {}) }),
      signal,
    }, 12000);
    if (!res.ok) throw new Error((await safeError(res)) || `El API respondió ${res.status}`);
    const ticket = await res.json();

    await retry(() => putWithProgress(ticket.uploadUrl, blob, ticket.contentType || contentType, onProgress, signal), 3);
    if (thumbBlob && ticket.thumbUploadUrl) {
      try { await retry(() => putWithProgress(ticket.thumbUploadUrl, thumbBlob, 'image/jpeg', null, signal), 2); }
      catch (e) { console.warn('[camifest] la miniatura no se pudo subir', e); }
    }
    return { key: ticket.key };
  },

  async album(limit = 150) {
    if (isMock) return mockAlbum();
    const res = await fetchWithTimeout(`${base}/album?limit=${limit}`, { cache: 'no-store' }, 12000);
    if (!res.ok) throw new Error(`El API respondió ${res.status}`);
    return (await res.json()).items || [];
  },
};

// ───────── helpers ─────────

async function fetchWithTimeout(url, options = {}, ms = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const onAbort = () => ctrl.abort();
  options.signal?.addEventListener('abort', onAbort);
  try { return await fetch(url, { ...options, signal: ctrl.signal }); }
  finally { clearTimeout(timer); options.signal?.removeEventListener('abort', onAbort); }
}

async function safeError(res) {
  try { const j = await res.json(); return j.error || ''; } catch { return ''; }
}

async function retry(fn, times) {
  let lastError;
  for (let i = 0; i < times; i++) {
    try { return await fn(); } catch (e) {
      lastError = e;
      if (e && e.name === 'AbortError') throw e;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw lastError;
}

function putWithProgress(url, blob, contentType, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`La subida falló (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Sin conexión'));
    xhr.ontimeout = () => reject(new Error('Tardó demasiado'));
    xhr.timeout = 120000;
    signal?.addEventListener('abort', () => { xhr.abort(); reject(Object.assign(new Error('cancelado'), { name: 'AbortError' })); });
    xhr.send(blob);
  });
}

// ───────── simulacro local (?api=mock) para probar sin R2 ─────────
const mockItems = [];

async function mockUpload({ blob, thumbBlob, onProgress, name }) {
  for (let i = 1; i <= 10; i++) { onProgress?.(i / 10); await new Promise((r) => setTimeout(r, 90)); }
  const url = URL.createObjectURL(blob);
  const thumbUrl = thumbBlob ? URL.createObjectURL(thumbBlob) : url;
  mockItems.unshift({
    key: `mock/${Date.now()}`, kind: blob.type.startsWith('video') ? 'video' : 'photo',
    url, thumbUrl, takenAtUtc: new Date().toISOString(), sizeBytes: blob.size, name: name || null,
  });
  return { key: mockItems[0].key };
}

async function mockAlbum() {
  await new Promise((r) => setTimeout(r, 250));
  return [...mockItems];
}
