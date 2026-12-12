// Cámara: abrir, voltear, micrófono (solo al grabar video) y "cámara demo" para probar sin lente.

export class Camera {
  constructor(videoEl) {
    this.video = videoEl;
    this.stream = null;
    this.audioStream = null;
    this.facing = 'user';
    this.mirror = true;
    this.demo = false;
    this.canFlip = false;
    this._demoStop = null;
  }

  static get supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  async start(facing = this.facing) {
    this.stop();
    let stream;
    if (this.demo) {
      const demo = createDemoStream();
      stream = demo.stream; this._demoStop = demo.stop;
      this.mirror = false; this.canFlip = false; this.facing = 'user';
    } else {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      const settings = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
      // Webcams de compu no reportan facingMode: se tratan como selfie (espejo).
      this.facing = settings.facingMode || (facing === 'environment' && /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'environment' : 'user');
      this.mirror = this.facing !== 'environment';
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        this.canFlip = devices.filter((d) => d.kind === 'videoinput').length > 1;
      } catch { this.canFlip = false; }
    }
    this.stream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    await this.video.play();
    await waitForVideoSize(this.video);
  }

  async flip() {
    this.facing = this.facing === 'user' ? 'environment' : 'user';
    await this.start(this.facing);
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this._demoStop?.(); this._demoStop = null;
    if (this.video) this.video.srcObject = null;
  }

  /** Pide el micrófono (una sola vez). Devuelve la pista de audio o null si no hay permiso. */
  async getAudioTrack() {
    if (this.demo) return null;
    try {
      if (!this.audioStream || !this.audioStream.getAudioTracks().some((t) => t.readyState === 'live')) {
        this.audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true }, video: false,
        });
      }
      return this.audioStream.getAudioTracks()[0] ?? null;
    } catch { return null; }
  }

  releaseAudio() {
    this.audioStream?.getTracks().forEach((t) => t.stop());
    this.audioStream = null;
  }
}

function waitForVideoSize(video) {
  return new Promise((resolve) => {
    if (video.videoWidth) return resolve();
    const done = () => { video.removeEventListener('loadedmetadata', done); resolve(); };
    video.addEventListener('loadedmetadata', done);
    setTimeout(done, 2500);
  });
}

/** Cámara de mentiras: un lienzo animado, para probar el flujo en una compu sin webcam. */
function createDemoStream() {
  const c = document.createElement('canvas');
  c.width = 720; c.height = 960;
  const g = c.getContext('2d');
  let raf = 0, t0 = performance.now();
  const loop = (now) => {
    const t = (now - t0) / 1000;
    const grad = g.createLinearGradient(0, 0, c.width, c.height);
    grad.addColorStop(0, '#7fb8e8'); grad.addColorStop(1, '#f3c58a');
    g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `hsla(${(i * 50 + t * 30) % 360},80%,70%,.45)`;
      g.beginPath(); g.arc(360 + Math.cos(t * 0.7 + i) * 260, 480 + Math.sin(t * 0.9 + i * 1.7) * 360, 70 + i * 12, 0, Math.PI * 2); g.fill();
    }
    // "persona" de mentiras
    g.fillStyle = '#d99a6c'; g.beginPath(); g.arc(360, 420 + Math.sin(t * 2) * 8, 120, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3b2a25'; g.beginPath(); g.arc(320, 400, 12, 0, 7); g.arc(400, 400, 12, 0, 7); g.fill();
    g.strokeStyle = '#3b2a25'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(360, 440, 50, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = '#4f7fd1'; g.beginPath(); g.ellipse(360, 760, 190, 150, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,.55)'; g.font = '700 34px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('CÁMARA DE PRUEBA', 360, 70);
    g.font = '500 26px system-ui, sans-serif'; g.fillText(new Date().toLocaleTimeString(), 360, 112);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { stream: c.captureStream(30), stop: () => cancelAnimationFrame(raf) };
}
