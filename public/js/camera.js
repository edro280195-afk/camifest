// Cámara: abrir (pidiendo cámara y micrófono juntos), girar, zoom, y "cámara demo" para probar sin lente.

export async function permissionState(name) {
  try { return (await navigator.permissions.query({ name })).state; } catch { return 'unknown'; }
}

const ULTRA_WIDE = /ultra[\s-]?wide|ultrawide|ultra[\s-]?angular|gran[\s-]?angular|\b0[.,][56]x?\b/i;
const FRONT = /front|user|frontal|delantera|selfie/i;

export class Camera {
  constructor(videoEl) {
    this.video = videoEl;
    this.stream = null;
    this.audioStream = null;
    this.facing = 'user';
    this.mirror = true;
    this.demo = false;
    this.canFlip = false;
    this.micState = 'unknown'; // 'granted' | 'denied' | 'none' | 'unknown'
    // zoom
    this.zoom = 1;        // lo que eligió la persona (0.5, 1, 2, 5)
    this.digital = 1;     // cuánto hay que recortar por software (el resto lo hace la cámara)
    this.hw = null;       // { min, max } si la cámara tiene zoom propio
    this.ultraId = null;  // lente gran angular, si el celular la expone
    this.usingUltra = false;
    this._demoStop = null;
  }

  static get supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  async start(facing = this.facing) {
    this.zoom = 1; this.digital = 1; this.usingUltra = false;
    await this._open(facing, null);
  }

  async flip() {
    await this.start(this.facing === 'user' ? 'environment' : 'user');
  }

  stop() {
    this._closeStream();
    this._demoStop?.(); this._demoStop = null;
    if (this.video) this.video.srcObject = null;
  }

  _closeStream() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  async _open(facing, deviceId) {
    this._closeStream();
    this._demoStop?.(); this._demoStop = null;
    let stream;
    if (this.demo) {
      const demo = createDemoStream();
      stream = demo.stream; this._demoStop = demo.stop;
      this.mirror = false; this.canFlip = false; this.facing = 'user'; this.hw = null; this.ultraId = null;
    } else {
      // Se pide 4:3, que es el formato real del sensor de casi todos los celulares (y casi el de nuestro marco, 3:4).
      // Pedir 16:9 hacía que la cámara recortara la imagen: se veía "con zoom" y cabía menos gente en la foto.
      const video = { width: { ideal: 1920 }, height: { ideal: 1440 }, frameRate: { ideal: 30 } };
      if (deviceId) video.deviceId = { exact: deviceId }; else video.facingMode = { ideal: facing };
      stream = await this._acquire(video);
      if (isLowRes(stream)) {
        // Algunos equipos solo ofrecen el 4:3 en baja resolución (640×480): ahí es mejor HD en 16:9.
        try {
          const hd = await this._acquire({ ...video, height: { ideal: 1080 } });
          stream.getTracks().forEach((t) => t.stop());
          stream = hd;
        } catch { /* nos quedamos con lo que abrió la primera vez */ }
      }
      const settings = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
      // Webcams de compu no reportan facingMode: se tratan como selfie (espejo).
      this.facing = settings.facingMode || (facing === 'environment' && /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'environment' : 'user');
      this.mirror = this.facing !== 'environment';
      await this._probe(stream);
    }
    this.stream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    await this.video.play();
    await waitForVideoSize(this.video);
  }

  /** Pide cámara y micrófono en un solo aviso. El micrófono se suelta enseguida y se vuelve a abrir al grabar. */
  async _acquire(video) {
    const gum = (c) => navigator.mediaDevices.getUserMedia(c);
    if (this.micState !== 'unknown') return gum({ video, audio: false });
    try {
      const s = await gum({ video, audio: true });
      this.micState = 'granted';
      s.getAudioTracks().forEach((t) => { t.stop(); s.removeTrack(t); });
      return s;
    } catch (e) {
      if (e?.name === 'OverconstrainedError') throw e;
      // ¿Falló la cámara o solo el micrófono?
      const cam = await permissionState('camera');
      if (cam === 'denied' || cam === 'prompt') throw e; // negó (o cerró) el aviso
      const s = await gum({ video, audio: false });      // si la cámara tampoco abre, el error sube tal cual
      this.micState = e?.name === 'NotFoundError' ? 'none' : 'denied';
      return s;
    }
  }

  async _probe(stream) {
    const track = stream.getVideoTracks()[0];
    const caps = track?.getCapabilities?.() ?? {};
    this.hw = caps.zoom && Number.isFinite(caps.zoom.max) ? { min: caps.zoom.min ?? 1, max: caps.zoom.max } : null;
    try {
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      this.canFlip = devs.length > 1;
      const found = this.facing === 'environment'
        ? devs.find((d) => ULTRA_WIDE.test(d.label) && !FRONT.test(d.label))?.deviceId ?? null
        : null;
      if (found) this.ultraId = found; else if (!this.usingUltra) this.ultraId = null;
    } catch { this.canFlip = false; if (!this.usingUltra) this.ultraId = null; }
  }

  _hwReaches(level) { return !!this.hw && this.hw.min <= Math.max(level, 0.75); }

  /** ¿Cambiar a este nivel obliga a reabrir otro lente físico? */
  needsLensSwitch(level) {
    const needUltra = level < 1 && !this._hwReaches(level) && !!this.ultraId;
    return needUltra !== this.usingUltra;
  }

  /** Todos los niveles quedan activos; si el celular no soporta .5×, simplemente no cambia el ángulo. */
  canZoom(level) {
    return true;
  }

  /** Cambia el zoom. En .5× intenta lente gran angular o zoom por hardware; si el celular no lo soporta, se queda igual sin error. */
  async setZoom(level) {
    const needUltra = level < 1 && !this._hwReaches(level) && !!this.ultraId;
    if (needUltra !== this.usingUltra) {
      this.usingUltra = needUltra;
      await this._open(this.facing, needUltra ? this.ultraId : null);
    }
    let dig = Math.max(1, level);
    if (this.usingUltra) {
      dig = 1;
    } else if (!this.demo) {
      if (level < 1) {
        const target = this._hwReaches(level) ? Math.max(level, this.hw.min) : level;
        await this._applyHardwareZoom(target);
        dig = 1;
      } else if (this.hw) {
        const hw = Math.min(Math.max(level, this.hw.min), this.hw.max);
        dig = Math.max(1, level / hw);
        if (!(await this._applyHardwareZoom(hw))) { this.hw = null; dig = Math.max(1, level); }
      } else {
        if (this.zoom < 1) await this._applyHardwareZoom(1);
        dig = Math.max(1, level);
      }
    }
    this.zoom = level;
    this.digital = dig;
  }

  async _applyHardwareZoom(z) {
    const track = this.stream?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return false;
    try {
      await track.applyConstraints({ advanced: [{ zoom: z }] });
      return true;
    } catch {
      try {
        await track.applyConstraints({ zoom: z });
        return true;
      } catch { return false; }
    }
  }

  /** Pide el micrófono para grabar video. Devuelve la pista de audio o null si no hay permiso. */
  async getAudioTrack() {
    if (this.demo || this.micState === 'denied' || this.micState === 'none') return null;
    try {
      if (!this.audioStream || !this.audioStream.getAudioTracks().some((t) => t.readyState === 'live')) {
        this.audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true }, video: false,
        });
        this.micState = 'granted';
      }
      return this.audioStream.getAudioTracks()[0] ?? null;
    } catch (e) {
      this.micState = e?.name === 'NotFoundError' ? 'none' : 'denied';
      return null;
    }
  }

  releaseAudio() {
    this.audioStream?.getTracks().forEach((t) => t.stop());
    this.audioStream = null;
  }
}

/** ¿La cámara abrió en una resolución muy baja? (el lado corto no llega a 720 px) */
function isLowRes(stream) {
  const s = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
  return !!(s.width && s.height) && Math.min(s.width, s.height) < 720;
}

function waitForVideoSize(video) {
  return new Promise((resolve) => {
    if (video.videoWidth) return resolve();
    const done = () => { video.removeEventListener('loadedmetadata', done); resolve(); };
    video.addEventListener('loadedmetadata', done);
    setTimeout(done, 2500);
  });
}

/** Cámara de mentiras: un lienzo animado 4:3, para probar el flujo en una compu sin webcam. */
function createDemoStream() {
  const c = document.createElement('canvas');
  c.width = 960; c.height = 720;
  const g = c.getContext('2d');
  let raf = 0, t0 = performance.now();
  const person = (cx, cy, r, skin, shirt, bob) => {
    g.fillStyle = shirt; g.beginPath(); g.ellipse(cx, cy + r * 2.1, r * 1.4, r * 1.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = skin; g.beginPath(); g.arc(cx, cy + bob, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3b2a25'; g.beginPath(); g.arc(cx - r * 0.32, cy - r * 0.14 + bob, r * 0.1, 0, 7); g.arc(cx + r * 0.32, cy - r * 0.14 + bob, r * 0.1, 0, 7); g.fill();
    g.strokeStyle = '#3b2a25'; g.lineWidth = Math.max(5, r * 0.07); g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy + r * 0.14 + bob, r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  };
  const loop = (now) => {
    const t = (now - t0) / 1000;
    const grad = g.createLinearGradient(0, 0, c.width, c.height);
    grad.addColorStop(0, '#7fb8e8'); grad.addColorStop(1, '#f3c58a');
    g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `hsla(${(i * 50 + t * 30) % 360},80%,70%,.45)`;
      g.beginPath(); g.arc(480 + Math.cos(t * 0.7 + i) * 340, 360 + Math.sin(t * 0.9 + i * 1.7) * 260, 56 + i * 10, 0, Math.PI * 2); g.fill();
    }
    // 3 "personas" de mentiras: en horizontal caben todas cómodamente
    person(220, 345, 76, '#e5b186', '#f26d7d', Math.sin(t * 2 + 1) * 6);
    person(740, 345, 76, '#c68658', '#52b788', Math.sin(t * 2 + 2) * 6);
    person(480, 320, 92, '#d99a6c', '#4f7fd1', Math.sin(t * 2) * 7);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.font = '700 30px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('CÁMARA DE PRUEBA', 480, 58);
    g.font = '500 22px system-ui, sans-serif'; g.fillText(new Date().toLocaleTimeString(), 480, 92);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { stream: c.captureStream(30), stop: () => cancelAnimationFrame(raf) };
}
