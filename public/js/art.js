// Motor de arte de Camifest: primitivas de dibujo en canvas + mascotas ORIGINALES (SVG).
// Todo se dibuja por código, así que los marcos se ven nítidos en cualquier resolución.

export const PALETTE = {
  cream: '#FFF4DC', paper: '#FFEFD0', coral: '#FF7A59', orange: '#FF9F43', sun: '#FFC93C',
  sky: '#5BC0EB', skyDeep: '#2B8FD6', mint: '#7BD8A4', leaf: '#3FB47A', pink: '#FF8FB1',
  lilac: '#B79CED', navy: '#27315F', brown: '#7A4A2B', ink: '#3B2A25', white: '#FFFFFF',
};

export const FONT_STACK = '"Fredoka", "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
export const font = (px, weight = 700) => `${weight} ${Math.round(px)}px ${FONT_STACK}`;

// ───────────────────────── utilidades ─────────────────────────

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

/** Rectángulo redondeado (sin depender de ctx.roundRect, que no existe en iOS viejo). */
export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ───────────────────────── primitivas ─────────────────────────

/** Rellena todo con `fill` y recorta una ventana (la foto se ve por ahí). */
export function windowFrame(ctx, W, H, win, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-out';
  rr(ctx, win.x, win.y, win.w, win.h, win.r || 0);
  ctx.fill();
  ctx.restore();
}

/** Festón (círculos sobre el borde de la ventana) que da aspecto de encaje/papel picado. */
export function scallop(ctx, win, r, color, step) {
  ctx.fillStyle = color;
  const dot = (x, y) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  const m = (win.r || 0) * 0.7 + r;
  for (let x = win.x + m; x <= win.x + win.w - m + 0.1; x += step) { dot(x, win.y); dot(x, win.y + win.h); }
  for (let y = win.y + m; y <= win.y + win.h - m + 0.1; y += step) { dot(win.x, y); dot(win.x + win.w, y); }
}

export function star(ctx, x, y, r, color, rot = 0, points = 5, inner = 0.48) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 ? r * inner : r, a = (Math.PI * i) / points - Math.PI / 2;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

export function sparkle(ctx, x, y, r, color, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0);
  ctx.quadraticCurveTo(r * 0.12, r * 0.12, 0, r); ctx.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0);
  ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r); ctx.fill(); ctx.restore();
}

export function heart(ctx, x, y, s, color, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 64, s / 64);
  ctx.beginPath(); ctx.moveTo(0, 30);
  ctx.bezierCurveTo(-40, 2, -30, -32, 0, -14);
  ctx.bezierCurveTo(30, -32, 40, 2, 0, 30);
  ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

export function paw(ctx, x, y, s, color, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, s * 0.2, s * 0.4, s * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  [[-0.5, -0.1, 0.17, 0.23, -0.35], [-0.18, -0.42, 0.17, 0.24, -0.1], [0.18, -0.42, 0.17, 0.24, 0.1], [0.5, -0.1, 0.17, 0.23, 0.35]]
    .forEach(([dx, dy, rx, ry, r]) => { ctx.beginPath(); ctx.ellipse(dx * s, dy * s, rx * s, ry * s, r, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
}

export function bone(ctx, x, y, len, thick, color, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color;
  const r = thick * 0.52;
  rr(ctx, -len / 2 + r * 0.5, -thick / 2, len - r, thick, thick / 2); ctx.fill();
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => {
    ctx.beginPath(); ctx.arc(sx * (len / 2 - r * 0.9), sy * thick * 0.42, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

export function flower(ctx, x, y, r, petal, center, n = 6, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = petal;
  for (let i = 0; i < n; i++) {
    ctx.rotate((Math.PI * 2) / n);
    ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.3, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = center; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function cloud(ctx, x, y, s, color = '#fff') {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, s * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.5, y - s * 0.22, s * 0.56, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 1.08, y - s * 0.02, s * 0.46, 0, Math.PI * 2); ctx.fill();
  rr(ctx, x - s * 0.1, y - s * 0.1, s * 1.5, s * 0.52, s * 0.26); ctx.fill();
}

export function ladybug(ctx, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.arc(0, -s * 0.5, s * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.55, s * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.moveTo(0, -s * 0.58); ctx.lineTo(0, s * 0.6); ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  [[-0.27, -0.12], [0.27, -0.12], [-0.28, 0.2], [0.28, 0.2]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.09, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
}

export function butterfly(ctx, x, y, s, c1, c2, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  [-1, 1].forEach((side) => {
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(side * s * 0.38, -s * 0.22, s * 0.38, s * 0.3, side * -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(side * s * 0.3, s * 0.26, s * 0.26, s * 0.22, side * 0.5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#3b2a25'; rr(ctx, -s * 0.05, -s * 0.34, s * 0.1, s * 0.7, s * 0.05); ctx.fill();
  ctx.restore();
}

export function balloon(ctx, x, y, r, color, opts = {}) {
  const { text, textColor = '#fff', string = true, tilt = 0, stringLen = r * 3, stringColor = 'rgba(80,60,50,.55)' } = opts;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  if (string) {
    ctx.strokeStyle = stringColor; ctx.lineWidth = Math.max(2.5, r * 0.035); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r * 1.18);
    ctx.bezierCurveTo(-r * 0.3, r * 1.18 + stringLen * 0.35, r * 0.3, r * 1.18 + stringLen * 0.65, 0, r * 1.18 + stringLen); ctx.stroke();
  }
  ctx.fillStyle = shade(color, -0.18);
  ctx.beginPath(); ctx.moveTo(0, r * 0.98); ctx.lineTo(-r * 0.12, r * 1.2); ctx.lineTo(r * 0.12, r * 1.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.86, r, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.05, -r * 0.1, -r * 0.1, r * 1.1);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.14)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.86, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.5, r * 0.1, r * 0.2, 0.6, 0, Math.PI * 2); ctx.fill();
  if (text) {
    ctx.fillStyle = textColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(r * 1.0); ctx.fillText(text, 0, r * 0.06);
  }
  ctx.restore();
}

export function bunting(ctx, x1, y1, x2, y2, n, colors, opts = {}) {
  const { sag = 60, size = 80, string = '#8c7461', lw = 5 } = opts;
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + sag * 2;
  ctx.save(); ctx.strokeStyle = string; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, mt = 1 - t;
    const px = mt * mt * x1 + 2 * mt * t * cx + t * t * x2, py = mt * mt * y1 + 2 * mt * t * cy + t * t * y2;
    const tx = 2 * mt * (cx - x1) + 2 * t * (x2 - cx), ty = 2 * mt * (cy - y1) + 2 * t * (y2 - cy);
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(ty, tx));
    const c = colors[i % colors.length];
    ctx.beginPath(); ctx.moveTo(-size * 0.52, -2); ctx.lineTo(size * 0.52, -2); ctx.lineTo(0, size * 1.02); ctx.closePath();
    ctx.fillStyle = c; ctx.fill();
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = shade(c, -0.2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Ajusta el texto a un ancho máximo reduciendo el tamaño de letra. */
export function fitFont(ctx, text, maxW, startPx, minPx = 18, weight = 700) {
  let px = startPx;
  ctx.font = font(px, weight);
  while (px > minPx && ctx.measureText(text).width > maxW) { px -= 2; ctx.font = font(px, weight); }
  return px;
}

/** Listón con la frase. */
export function ribbon(ctx, cx, cy, w, h, color, text, opts = {}) {
  const { textColor = '#fff', tail = 0.13, outline = true } = opts;
  const x = cx - w / 2, y = cy - h / 2, tw = w * tail;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.fillStyle = shade(color, -0.22);
  [[x, -1], [x + w, 1]].forEach(([ex, dir]) => {
    ctx.beginPath();
    ctx.moveTo(ex - dir * tw * 0.35, y + h * 0.18);
    ctx.lineTo(ex + dir * tw * 0.75, y + h * 0.18);
    ctx.lineTo(ex + dir * tw * 0.75 - dir * tw * 0.3, y + h * 0.6);
    ctx.lineTo(ex + dir * tw * 0.75, y + h * 1.02);
    ctx.lineTo(ex - dir * tw * 0.35, y + h * 1.02);
    ctx.closePath(); ctx.fill();
  });
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = shade(color, -0.4);
  [[x, -1], [x + w, 1]].forEach(([ex, dir]) => {
    ctx.beginPath(); ctx.moveTo(ex, y + h); ctx.lineTo(ex - dir * tw * 0.35, y + h * 1.02); ctx.lineTo(ex, y + h * 0.82); ctx.closePath(); ctx.fill();
  });
  ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = color; rr(ctx, x, y, w, h, h * 0.16); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4; ctx.setLineDash([2, 12]); ctx.lineCap = 'round';
  rr(ctx, x + h * 0.1, y + h * 0.1, w - h * 0.2, h * 0.8, h * 0.1); ctx.stroke(); ctx.setLineDash([]);
  drawLabel(ctx, text, cx, cy + h * 0.03, w * 0.82, h * 0.52, textColor, outline ? shade(color, -0.4) : null);
  ctx.restore();
}

/** Texto centrado, auto-ajustado, con contorno opcional. */
export function drawLabel(ctx, text, cx, cy, maxW, startPx, color, outlineColor, weight = 700) {
  const px = fitFont(ctx, text, maxW, startPx, 18, weight);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (outlineColor) { ctx.lineWidth = Math.max(4, px * 0.16); ctx.strokeStyle = outlineColor; ctx.strokeText(text, cx, cy); }
  ctx.fillStyle = color; ctx.fillText(text, cx, cy);
  return px;
}

export function bingoBall(ctx, x, y, r, color, text) {
  ctx.save(); ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(color, -0.35); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(r * (String(text).length > 1 ? 0.62 : 0.8)); ctx.fillText(text, 0, r * 0.04);
  ctx.restore();
}

export function letterTile(ctx, x, y, size, color, letter, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
  ctx.fillStyle = color; rr(ctx, -size / 2, -size / 2, size, size, size * 0.2); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(ctx, -size / 2 + size * 0.07, -size / 2 + size * 0.07, size * 0.86, size * 0.38, size * 0.14); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(size * 0.74); ctx.fillText(letter, 0, size * 0.05);
  ctx.restore();
}

/** Insignia redonda con festón: "1 añito". */
export function ageBadge(ctx, x, y, r, { bg = '#FFC93C', ring = '#FF7A59', text = '1', label = 'añito', textColor = '#27315F' } = {}) {
  ctx.save(); ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
  ctx.fillStyle = ring; ctx.beginPath();
  const n = 18;
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 ? r * 0.9 : r, a = (Math.PI * i) / n;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; ctx.setLineDash([3, 12]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = textColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(r * (String(text).length > 1 ? 0.62 : 0.86)); ctx.fillText(text, 0, -r * 0.1);
  ctx.font = font(r * 0.25); ctx.fillText(label, 0, r * 0.42);
  ctx.restore();
}

/** Confeti pseudoaleatorio (siempre igual para una semilla). `skip(x,y)` evita zonas. */
export function confetti(ctx, seed, count, W, H, colors, skip = () => false) {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * W, y = rand() * H;
    if (skip(x, y)) continue;
    const c = colors[Math.floor(rand() * colors.length)], s = 10 + rand() * 18, rot = rand() * Math.PI * 2, kind = Math.floor(rand() * 4);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = c; ctx.strokeStyle = c;
    if (kind === 0) { rr(ctx, -s / 2, -s / 4, s, s / 2, 3); ctx.fill(); }
    else if (kind === 1) { ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2); ctx.fill(); }
    else if (kind === 2) { ctx.beginPath(); ctx.moveTo(0, -s / 2); ctx.lineTo(s / 2, s / 2); ctx.lineTo(-s / 2, s / 2); ctx.closePath(); ctx.fill(); }
    else { ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-s / 2, 0); ctx.bezierCurveTo(-s / 4, -s / 2, s / 4, s / 2, s / 2, 0); ctx.stroke(); }
    ctx.restore();
  }
}

export function dots(ctx, seed, count, W, H, color, rMin, rMax, skip = () => false) {
  const rand = rng(seed); ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = rand() * W, y = rand() * H;
    if (skip(x, y)) continue;
    ctx.beginPath(); ctx.arc(x, y, rMin + rand() * (rMax - rMin), 0, Math.PI * 2); ctx.fill();
  }
}

// ───────────────────────── mascotas originales ─────────────────────────
// Perritos de orejas caídas, cara redonda y gorro de fiesta. Diseño propio de Camifest.

export const PUPS = {
  cami:  { fur: '#EBA45E', furDark: '#C97B3D', cream: '#FFF1D8', hat: ['#FF6F91', '#FFD166'], accessory: 'bow', bow: '#FF5C8A', headBow: '#FF5C8A' },
  choco: { fur: '#8E5B3D', furDark: '#5E3823', cream: '#F4E0C2', hat: ['#4DB6E6', '#FFD166'], accessory: 'bowtie', bow: '#27315F' },
  nube:  { fur: '#F2E4CF', furDark: '#D4B48A', cream: '#FFFFFF', hat: ['#7ED6A5', '#FFD166'], accessory: 'flower', bow: '#FF8FB1' },
  pepa:  { fur: '#FFFFFF', furDark: '#9A6A45', cream: '#FFF6E8', spot: '#9A6A45', hat: ['#B79CED', '#FFD166'], accessory: 'bow', bow: '#5BC0EB' },
};

export function pupSvg(o, size = 480) {
  const { fur, furDark, cream, hat, accessory, bow, headBow, spot } = o;
  const ink = '#3B2A25', line = 'rgba(94,56,35,.38)';
  const acc = {
    bow: `<path d="M120 190 L88 172 Q80 190 88 208Z" fill="${bow}"/><path d="M120 190 L152 172 Q160 190 152 208Z" fill="${bow}"/><circle cx="120" cy="190" r="9" fill="${shadeCss(bow)}"/>`,
    bowtie: `<path d="M120 188 L96 176 L96 200Z" fill="${bow}"/><path d="M120 188 L144 176 L144 200Z" fill="${bow}"/><rect x="113" y="180" width="14" height="16" rx="4" fill="${shadeCss(bow)}"/>`,
    flower: `<g transform="translate(120 190)">${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="0" cy="-13" rx="8" ry="12" fill="${bow}" transform="rotate(${i * 72})"/>`).join('')}<circle r="7" fill="#FFD166"/></g>`,
    none: '',
  }[accessory || 'none'];
  const headBowSvg = headBow
    ? `<g transform="translate(168 70) rotate(18)"><path d="M0 0 L-24 -14 Q-30 0 -24 14Z" fill="${headBow}"/><path d="M0 0 L24 -14 Q30 0 24 14Z" fill="${headBow}"/><circle r="7" fill="${shadeCss(headBow)}"/></g>`
    : '';
  const patch = spot ? `<ellipse cx="88" cy="104" rx="31" ry="33" fill="${spot}" clip-path="url(#head)"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300" width="${size}" height="${size * 1.25}">
  <defs><clipPath id="head"><ellipse cx="120" cy="116" rx="76" ry="66"/></clipPath></defs>
  <ellipse cx="120" cy="292" rx="68" ry="7" fill="#000" opacity=".12"/>
  <path d="M168 258 C208 250 218 208 198 186 C216 196 230 236 190 274Z" fill="${furDark}" stroke="${line}" stroke-width="2.5"/>
  <ellipse cx="120" cy="224" rx="60" ry="66" fill="${fur}" stroke="${line}" stroke-width="2.5"/>
  <ellipse cx="120" cy="238" rx="36" ry="48" fill="${cream}"/>
  <ellipse cx="70" cy="284" rx="19" ry="10" fill="${cream}" stroke="${line}" stroke-width="2"/>
  <ellipse cx="170" cy="284" rx="19" ry="10" fill="${cream}" stroke="${line}" stroke-width="2"/>
  <rect x="84" y="232" width="28" height="54" rx="14" fill="${fur}" stroke="${line}" stroke-width="2.5"/>
  <rect x="128" y="232" width="28" height="54" rx="14" fill="${fur}" stroke="${line}" stroke-width="2.5"/>
  <ellipse cx="98" cy="282" rx="20" ry="11" fill="${cream}" stroke="${line}" stroke-width="2"/>
  <ellipse cx="142" cy="282" rx="20" ry="11" fill="${cream}" stroke="${line}" stroke-width="2"/>
  <path d="M92 284 v-7 M99 285 v-8 M106 284 v-7 M136 284 v-7 M143 285 v-8 M150 284 v-7" stroke="${line}" stroke-width="2" stroke-linecap="round"/>
  <path d="M58 70 C24 66 12 114 28 148 C38 168 66 152 68 124 C70 100 70 84 58 70Z" fill="${furDark}" stroke="${line}" stroke-width="2.5"/>
  <path d="M182 70 C216 66 228 114 212 148 C202 168 174 152 172 124 C170 100 170 84 182 70Z" fill="${furDark}" stroke="${line}" stroke-width="2.5"/>
  <ellipse cx="120" cy="116" rx="76" ry="66" fill="${fur}" stroke="${line}" stroke-width="2.5"/>
  ${patch}
  <path d="M120 54 C103 78 103 108 110 130 L130 130 C137 108 137 78 120 54Z" fill="${cream}"/>
  <ellipse cx="120" cy="146" rx="40" ry="31" fill="${cream}"/>
  <ellipse cx="90" cy="112" rx="9.5" ry="12.5" fill="${ink}"/><ellipse cx="150" cy="112" rx="9.5" ry="12.5" fill="${ink}"/>
  <circle cx="93.5" cy="106.5" r="3.8" fill="#fff"/><circle cx="153.5" cy="106.5" r="3.8" fill="#fff"/>
  <circle cx="87.5" cy="117.5" r="1.7" fill="#fff"/><circle cx="147.5" cy="117.5" r="1.7" fill="#fff"/>
  <ellipse cx="69" cy="140" rx="13" ry="8" fill="#FF9AA8" opacity=".75"/><ellipse cx="171" cy="140" rx="13" ry="8" fill="#FF9AA8" opacity=".75"/>
  <path d="M108 164 Q120 194 132 164 Q120 171 108 164Z" fill="#FF7F96"/>
  <path d="M105 131 Q120 122 135 131 Q135 143 120 149 Q105 143 105 131Z" fill="${ink}"/>
  <ellipse cx="113.5" cy="130" rx="5" ry="2.6" fill="#fff" opacity=".5"/>
  <path d="M120 149 V160 M120 160 Q108 173 94 161 M120 160 Q132 173 146 161" fill="none" stroke="${ink}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  ${headBowSvg}
  ${acc}
  <g transform="rotate(-9 120 58)">
    <path d="M90 62 L150 62 L120 2Z" fill="${hat[0]}" stroke="rgba(0,0,0,.12)" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="112" cy="36" r="4.6" fill="${hat[1]}"/><circle cx="127" cy="47" r="4.6" fill="${hat[1]}"/><circle cx="113" cy="53" r="4.1" fill="${hat[1]}"/><circle cx="122" cy="22" r="3.8" fill="${hat[1]}"/>
    <ellipse cx="120" cy="63" rx="35" ry="6.8" fill="${hat[1]}" stroke="rgba(0,0,0,.12)" stroke-width="2"/>
    <circle cx="120" cy="4" r="9" fill="${hat[1]}" stroke="rgba(0,0,0,.12)" stroke-width="2"/>
  </g>
</svg>`;
}

function shadeCss(color) { return color.startsWith('#') ? shade(color, -0.22) : color; }

const svgToImage = (svg) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});

/** Convierte el dibujo en "calcomanía": le pone un contorno blanco alrededor. */
function toSticker(img, outline = 9) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const m = outline + 4, w = iw + m * 2, h = ih + m * 2;
  const sil = document.createElement('canvas'); sil.width = w; sil.height = h;
  const sc = sil.getContext('2d');
  sc.drawImage(img, m, m); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = '#fff'; sc.fillRect(0, 0, w, h);
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const oc = out.getContext('2d');
  oc.shadowColor = 'rgba(0,0,0,.18)'; oc.shadowBlur = 10; oc.shadowOffsetY = 5;
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    oc.drawImage(sil, Math.cos(a) * outline, Math.sin(a) * outline);
  }
  oc.shadowColor = 'transparent';
  oc.drawImage(img, m, m);
  return out;
}

const mascots = {};

/**
 * Elenco de personajes. Cada uno es un archivo characters/personaje-N.png (N = posición + 1).
 * `scale` ajusta su tamaño relativo al dibujarlo (los adultos un poco más altos).
 */
export const ROSTER = [
  { id: 'bingo',  name: 'Bingo',  scale: 0.96 },
  { id: 'bluey',  name: 'Bluey',  scale: 1.0 },
  { id: 'chilli', name: 'Chilli', scale: 1.1 },
  { id: 'bandit', name: 'Bandit', scale: 1.12 },
  { id: 'muffin', name: 'Muffin', scale: 0.92 },
  { id: 'socks',  name: 'Socks',  scale: 0.95 },
  { id: 'rusty',  name: 'Rusty',  scale: 1.0 },
  { id: 'lucky',  name: 'Lucky',  scale: 1.0 },
  { id: 'honey',  name: 'Honey',  scale: 1.0 },
  { id: 'coco',   name: 'Coco',   scale: 1.02 },
];
const customStickers = ROSTER.map(() => null);

export async function loadMascots() {
  for (const [id, def] of Object.entries(PUPS)) {
    mascots[id] = toSticker(await svgToImage(pupSvg(def, 420)));
  }
  return mascots;
}

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

/**
 * Prepara un personaje: lo reduce, le quita la sombra gris plana que traen los PNG bajo los pies
 * (si no, el contorno blanco de la calcomanía la rodearía) y recorta el espacio vacío de alrededor.
 */
function prepareCharacter(img, maxH = 700) {
  const scale = Math.min(1, maxH / img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
  const work = document.createElement('canvas'); work.width = w; work.height = h;
  const g = work.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const frame = g.getImageData(0, 0, w, h);
  const { data } = frame;

  // 1) caja del dibujo (ignorando lo casi transparente)
  const bounds = () => {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    return { x0, y0, x1, y1 };
  };
  let b = bounds();
  if (b.x1 < 0) return work;

  // 2) sombra: es una mancha de transparencia constante en el 25 % de abajo
  const yStart = Math.floor(b.y1 - (b.y1 - b.y0) * 0.25);
  const counts = new Map();
  for (let y = yStart; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    const a = data[(y * w + x) * 4 + 3];
    if (a > 12 && a < 200) counts.set(a, (counts.get(a) || 0) + 1);
  }
  let plateau = 0, best = 0;
  for (const [a, n] of counts) if (n > best) { best = n; plateau = a; }
  if (best > 250) {
    for (let y = yStart; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
      const i = (y * w + x) * 4 + 3;
      if (data[i] <= plateau + 8) data[i] = 0;
    }
    g.putImageData(frame, 0, 0);
    b = bounds();
  }

  // 3) recortar
  const tw = b.x1 - b.x0 + 1, th = b.y1 - b.y0 + 1;
  const out = document.createElement('canvas'); out.width = tw; out.height = th;
  out.getContext('2d').drawImage(work, b.x0, b.y0, tw, th, 0, 0, tw, th);
  return out;
}

/**
 * Carga characters/personaje-1.png … personaje-10.png en segundo plano (para no retrasar la cámara).
 * Los que falten simplemente no se usan. Devuelve cuántos encontró.
 */
export async function loadCustomStickers() {
  let found = 0;
  await Promise.all(ROSTER.map(async (_, i) => {
    try {
      const img = await loadImage(`characters/personaje-${i + 1}.png`);
      customStickers[i] = toSticker(prepareCharacter(img));
      found++;
    } catch { /* ese archivo no existe: se omite */ }
  }));
  return found;
}

export const loadedCharacters = () => customStickers.map((s, i) => (s ? ROSTER[i].id : null)).filter(Boolean);

const FALLBACK_PUPS = ['cami', 'choco', 'nube', 'pepa'];

/**
 * Reparto de un marco: `wanted` son posiciones del elenco (0 = Bingo, 1 = Bluey…).
 * Si falta un archivo se reemplaza por otro personaje que sí esté cargado y no se repita en el marco;
 * si no hay ninguno, queda la mascota original.
 */
export function castFor(wanted) {
  const loaded = customStickers.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  const used = new Set(wanted.filter((i) => customStickers[i]));
  return wanted.map((slot, k) => {
    let idx = customStickers[slot] ? slot : -1;
    if (idx < 0 && loaded.length) {
      idx = loaded.find((i) => !used.has(i)) ?? loaded[k % loaded.length];
      used.add(idx);
    }
    if (idx >= 0) return { img: customStickers[idx], scale: ROSTER[idx].scale };
    return { img: mascots[FALLBACK_PUPS[k % FALLBACK_PUPS.length]], scale: 1 };
  });
}

/** Dibuja la calcomanía con la base en (x, y) y altura `h`. */
export function drawSticker(ctx, img, x, y, h, { flip = false, rot = 0 } = {}) {
  if (!img) return;
  const w = (img.width / img.height) * h;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
}

/** Igual que drawSticker pero para un elemento del reparto (aplica su escala). */
export function place(ctx, member, x, y, h, opts) {
  if (member?.img) drawSticker(ctx, member.img, x, y, h * (member.scale ?? 1), opts);
}

// ───────────────────────── rótulo estilo Bluey ─────────────────────────
// Letras gordas y redonditas, como los títulos de la serie, con el naranja de Bingo, sobre una nube.
// Blue Custard es la fuente principal (hecha como homenaje a la de la serie); no trae letras con acento ni ¡ ¿,
// así que Grandstander las completa si hacen falta.

export const WORD_FAMILY = 'Blue Custard';
export const WORD_STACK = `"${WORD_FAMILY}", "Grandstander", "Fredoka", "Arial Rounded MT Bold", system-ui, sans-serif`;
export const wordFont = (px, weight = 900) => `${weight} ${Math.round(px)}px ${WORD_STACK}`;
export const BINGO_PALETTE = { orange: '#FB971A', deep: '#D9760A', light: '#FFB752', ink: '#5A5A87' };

/** Nube blanca de bordes redondeados. Su alto visible es cercano a 1.08 × h y queda un poco arriba de `cy`. */
export function cloudBlob(ctx, cx, cy, w, h, { fill = '#ffffff', shadow = true } = {}) {
  ctx.save();
  if (shadow) { ctx.shadowColor = 'rgba(40, 50, 110, .26)'; ctx.shadowBlur = h * 0.14; ctx.shadowOffsetY = h * 0.06; }
  ctx.fillStyle = fill;
  ctx.beginPath();
  const bx = cx - w * 0.40, by = cy - h * 0.02, bw = w * 0.80, bh = h * 0.44, br = bh / 2;
  ctx.moveTo(bx + br, by);
  ctx.arcTo(bx + bw, by, bx + bw, by + bh, br);
  ctx.arcTo(bx + bw, by + bh, bx, by + bh, br);
  ctx.arcTo(bx, by + bh, bx, by, br);
  ctx.arcTo(bx, by, bx + bw, by, br);
  ctx.closePath();
  [[-0.30, 0.04, 0.30], [-0.14, -0.20, 0.34], [0.08, -0.28, 0.38], [0.29, -0.08, 0.31], [0.39, 0.16, 0.25], [-0.39, 0.18, 0.24]]
    .forEach(([dx, dy, r]) => { ctx.moveTo(cx + dx * w + r * h, cy + dy * h); ctx.arc(cx + dx * w, cy + dy * h, r * h, 0, Math.PI * 2); });
  ctx.fill();
  ctx.restore();
}

/** Letras separadas a mano (canvas no siempre soporta letterSpacing). */
function spacedText(ctx, text, cx, baseline, spacing) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)) / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => { ctx.fillText(c, x, baseline); x += widths[i] + spacing; });
}

/**
 * Dibuja el nombre con letras al estilo de los títulos de Bluey: naranja de Bingo, con relieve,
 * un poco "bailarinas", sobre una nube. Con `eyebrow` agrega una línea chica arriba (ej. "Fiesta de").
 */
export function drawWordmark(ctx, { text, eyebrow = '', cx, cy, size, cloud = true }) {
  const P = BINGO_PALETTE;
  // Blue Custard dibuja las minúsculas c y a chiquitas y la m y la i altas: así se ve "caMI", como en la serie
  const letters = [...text.toLowerCase()];
  const rots = [-0.05, 0.04, -0.03, 0.05], dys = [0, -0.03, 0.02, -0.025];
  const fs = size * (eyebrow ? 1 : 0.9); // sin la línea de arriba, las letras altas necesitan más aire dentro de la nube
  ctx.save();
  ctx.font = wordFont(fs);
  const widths = letters.map((c) => ctx.measureText(c).width);
  const track = fs * 0.006;
  const total = widths.reduce((a, b) => a + b, 0) + track * (letters.length - 1);
  const cap = fs * 0.79;
  const base = eyebrow ? cy + size * 0.515 : cy + size * 0.38;

  if (cloud) {
    const h = size * (eyebrow ? 1.5 : 1.22);
    cloudBlob(ctx, cx, cy + h * 0.12, total + size * 0.8, h);
  }
  if (eyebrow) {
    ctx.font = wordFont(size * 0.26, 800);
    ctx.fillStyle = P.ink; ctx.textBaseline = 'alphabetic';
    spacedText(ctx, eyebrow.toUpperCase(), cx, cy - size * 0.325, size * 0.05);
  }

  let x = cx - total / 2;
  letters.forEach((chr, i) => {
    const w = widths[i];
    ctx.save();
    ctx.translate(x + w / 2, base + dys[i % dys.length] * fs);
    ctx.rotate(rots[i % rots.length]);
    ctx.font = wordFont(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    // relieve: la misma letra, más oscura y un poco más abajo
    ctx.fillStyle = P.deep; ctx.strokeStyle = P.deep; ctx.lineWidth = fs * 0.04;
    ctx.strokeText(chr, 0, fs * 0.05); ctx.fillText(chr, 0, fs * 0.05);
    // cara de la letra
    const g = ctx.createLinearGradient(0, -cap, 0, 0);
    g.addColorStop(0, P.light); g.addColorStop(0.5, P.orange); g.addColorStop(1, P.orange);
    ctx.fillStyle = g; ctx.strokeStyle = g; ctx.lineWidth = fs * 0.02;
    ctx.strokeText(chr, 0, 0); ctx.fillText(chr, 0, 0);
    ctx.restore();
    x += w + track;
  });
  ctx.restore();
}

/** Rótulo suelto en su propio lienzo (para el inicio y la tarjeta del QR). */
export function renderWordmark({ text, eyebrow = '', width = 720, height = 330, size = 170 }) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  drawWordmark(canvas.getContext('2d'), { text, eyebrow, cx: width / 2, cy: height / 2, size });
  return canvas;
}
