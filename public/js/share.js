// Guardar en el celular y compartir.
// - iPhone: la única vía para llegar a "Fotos" desde una página web es la hoja de compartir ("Guardar imagen / Guardar video").
// - Android y compu: descarga directa (queda en Descargas / Galería).

import { isIOS } from './util.js';

export function toFile(blob, filename) {
  return new File([blob], filename, { type: blob.type || 'application/octet-stream', lastModified: Date.now() });
}

export function canShareFile(file) {
  try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch { return false; }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Abre la hoja de compartir con el archivo. Devuelve 'shared' | 'cancelled' | 'unsupported'. */
export async function shareFile(blob, filename, text) {
  const file = toFile(blob, filename);
  if (!canShareFile(file)) return 'unsupported';
  try {
    await navigator.share({ files: [file], text });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

/** Botón "Guardar": la mejor vía según el dispositivo. Devuelve 'shared' | 'downloaded' | 'cancelled'. */
export async function saveToDevice(blob, filename, text) {
  if (isIOS) {
    const r = await shareFile(blob, filename, text);
    if (r !== 'unsupported') return r === 'shared' ? 'shared' : 'cancelled';
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}
