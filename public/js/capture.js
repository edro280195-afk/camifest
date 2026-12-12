// Captura: foto, collage y video con el marco ya "horneado" en el resultado.

export const PHOTO_W = 1080, PHOTO_H = 1440;
export const VIDEO_W = 720, VIDEO_H = 960;

/** Dibuja `source` cubriendo todo el destino (como object-fit: cover), con espejo y zoom digital opcionales. */
export function drawCover(ctx, source, dw, dh, mirror = false, zoom = 1) {
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh = source.videoHeight || source.naturalHeight || source.height;
  if (!sw || !sh) return;
  const scale = Math.max(dw / sw, dh / sh) * Math.max(1, zoom), rw = sw * scale, rh = sh * scale;
  ctx.save();
  if (mirror) { ctx.translate(dw, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, (dw - rw) / 2, (dh - rh) / 2, rw, rh);
  ctx.restore();
}

const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export const toBlob = (canvas, type = 'image/jpeg', quality = 0.92) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen'))), type, quality));

async function makeThumb(canvas) {
  const landscape = canvas.width > canvas.height;
  const tw = landscape ? 480 : 360, th = landscape ? 360 : 480;
  const t = newCanvas(tw, th);
  t.getContext('2d').drawImage(canvas, 0, 0, tw, th);
  return toBlob(t, 'image/jpeg', 0.78);
}

/** Una foto: cámara + marco. */
export async function capturePhoto({ source, mirror, overlay, zoom = 1 }) {
  const landscape = overlay.width > overlay.height;
  const w = landscape ? PHOTO_H : PHOTO_W, h = landscape ? PHOTO_W : PHOTO_H;
  const canvas = newCanvas(w, h);
  const ctx = canvas.getContext('2d', { alpha: false });
  drawCover(ctx, source, w, h, mirror, zoom);
  ctx.drawImage(overlay, 0, 0, w, h);
  return { blob: await toBlob(canvas), thumbBlob: await makeThumb(canvas), mime: 'image/jpeg', ext: 'jpg', canvas, landscape };
}

/** Toma una imagen fija (sin marco) para armar el collage. */
export function grabStill({ source, mirror, zoom = 1, landscape = false, w, h }) {
  const sw = w ?? (landscape ? PHOTO_H : PHOTO_W) / 2;
  const sh = h ?? (landscape ? PHOTO_W : PHOTO_H) / 2;
  const canvas = newCanvas(sw, sh);
  drawCover(canvas.getContext('2d', { alpha: false }), source, sw, sh, mirror, zoom);
  return canvas;
}

/** Junta 4 fotos en una cuadrícula 2×2 y les pone el marco encima. */
export async function composeCollage({ stills, overlay, bare = false }) {
  const landscape = overlay.width > overlay.height;
  const w = landscape ? PHOTO_H : PHOTO_W, h = landscape ? PHOTO_W : PHOTO_H;
  const canvas = newCanvas(w, h);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  const gap = bare ? 12 : 14, margin = bare ? 24 : (landscape ? 56 : 70);
  const cw = (w - margin * 2 - gap) / 2, ch = (h - margin * 2 - gap) / 2;
  stills.slice(0, 4).forEach((still, i) => {
    const x = margin + (i % 2) * (cw + gap), y = margin + Math.floor(i / 2) * (ch + gap);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
    ctx.drawImage(still, x, y, cw, ch);
    ctx.restore();
  });
  ctx.drawImage(overlay, 0, 0, w, h);
  return { blob: await toBlob(canvas), thumbBlob: await makeThumb(canvas), mime: 'image/jpeg', ext: 'jpg', canvas, landscape };
}

// ───────────────────────── video ─────────────────────────

export function pickVideoMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

/**
 * Graba cámara + marco en un lienzo y lo convierte en video.
 * Devuelve { stop(): Promise<resultado>, cancel() }.
 */
export function startVideoRecording({ source, mirror, overlay, audioTrack, maxMs, onTick, getZoom = () => 1 }) {
  const landscape = overlay.width > overlay.height;
  const vw = landscape ? VIDEO_H : VIDEO_W, vh = landscape ? VIDEO_W : VIDEO_H;
  const canvas = newCanvas(vw, vh);
  const ctx = canvas.getContext('2d', { alpha: false });
  const small = newCanvas(vw, vh);
  small.getContext('2d').drawImage(overlay, 0, 0, vw, vh);

  let running = true, raf = 0, thumbBlob = null, thumbTaken = false;
  const t0 = performance.now();

  const draw = () => {
    if (!running) return;
    drawCover(ctx, source, vw, vh, mirror, getZoom());
    ctx.drawImage(small, 0, 0);
    const elapsed = performance.now() - t0;
    if (!thumbTaken && elapsed > 700) { thumbTaken = true; makeThumb(canvas).then((b) => { thumbBlob = b; }); }
    onTick?.(elapsed);
    if (elapsed >= maxMs) { finish(); return; }
    raf = requestAnimationFrame(draw);
  };

  const stream = canvas.captureStream(30);
  if (audioTrack) stream.addTrack(audioTrack);
  const mimeType = pickVideoMime();
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 3_500_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };

  let resolveDone, rejectDone, cancelled = false;
  const done = new Promise((res, rej) => { resolveDone = res; rejectDone = rej; });

  recorder.onstop = async () => {
    running = false; cancelAnimationFrame(raf);
    if (cancelled) return rejectDone(new Error('cancelado'));
    const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
    const blob = new Blob(chunks, { type });
    if (!thumbBlob) { try { thumbBlob = await makeThumb(canvas); } catch { /* sin miniatura */ } }
    resolveDone({ blob, thumbBlob, mime: type, ext: type.includes('mp4') ? 'mp4' : 'webm', durationMs: performance.now() - t0, landscape });
  };
  recorder.onerror = (e) => rejectDone(e.error || new Error('Error al grabar'));

  const finish = () => { if (recorder.state !== 'inactive') recorder.stop(); };

  recorder.start();
  raf = requestAnimationFrame(draw);

  return {
    stop: () => { finish(); return done; },
    cancel: () => { cancelled = true; running = false; if (recorder.state !== 'inactive') recorder.stop(); },
    done,
  };
}
