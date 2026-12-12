// Marcos de la fiesta. Cada marco se dibuja por código sobre un lienzo transparente 1080×1440
// (proporción 3:4) y la foto/video se ve por la "ventana". Todo el arte es original.

import {
  PALETTE as C, font, rr, shade, windowFrame, scallop, star, sparkle, heart, paw, bone, flower, cloud,
  ladybug, butterfly, balloon, bunting, ribbon, drawLabel, bingoBall, letterTile, ageBadge, confetti, dots,
  sticker, drawSticker, fitFont,
} from './art.js';

export const W = 1080;
export const H = 1440;

const insideRect = (r, pad = 0) => (x, y) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

export const FRAMES = [
  // ───────────── 1. Fiesta ─────────────
  {
    id: 'fiesta', name: 'Fiesta', emoji: '🎉',
    draw(ctx, T) {
      const win = { x: 44, y: 150, w: 992, h: 1010, r: 44 };
      windowFrame(ctx, W, H, win, '#FFF1D2');
      confetti(ctx, 11, 150, W, H, [C.coral, C.sun, C.sky, C.mint, C.pink], insideRect(win, -6));
      scallop(ctx, win, 17, '#FF8A5B', 38);
      bunting(ctx, -20, 26, W + 20, 26, 9, [C.coral, C.sun, C.sky, C.mint, C.pink], { sag: 44, size: 104 });
      balloon(ctx, 218, 905, 74, C.sky, { tilt: 0.1, stringLen: 250 });
      balloon(ctx, 74, 1010, 64, C.sun, { tilt: -0.16, stringLen: 190 });
      balloon(ctx, 128, 935, 88, C.coral, { text: T.age, tilt: -0.05, stringLen: 270 });
      ribbon(ctx, 450, 1292, 660, 124, C.coral, T.phrase);
      ctx.fillStyle = C.brown; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(36, 600);
      ctx.fillText(T.date, 450, 1392);
      drawSticker(ctx, sticker(0), 905, 1414, 410, { rot: 0.03 });
      ageBadge(ctx, 950, 238, 102, { text: T.age, label: T.ageLabel });
    },
  },

  // ───────────── 2. Confeti ─────────────
  {
    id: 'confeti', name: 'Confeti', emoji: '🎊',
    draw(ctx, T) {
      const win = { x: 62, y: 62, w: 956, h: 1096, r: 84 };
      windowFrame(ctx, W, H, win, '#4FC3D9');
      dots(ctx, 5, 260, W, H, 'rgba(255,255,255,.55)', 5, 14, insideRect(win, 6));
      confetti(ctx, 29, 120, W, H, [C.sun, C.coral, C.pink, '#fff', C.lilac], insideRect(win, 6));
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; rr(ctx, win.x, win.y, win.w, win.h, win.r); ctx.stroke();
      balloon(ctx, 930, 150, 70, C.pink, { tilt: 0.12, string: false });
      balloon(ctx, 990, 250, 56, C.sun, { tilt: 0.2, string: false });
      balloon(ctx, 850, 96, 52, C.lilac, { tilt: -0.1, string: false });
      // letrero colgante
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#fff'; rr(ctx, 290, 1150, 690, 160, 40); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = C.coral; ctx.lineWidth = 12; rr(ctx, 306, 1166, 658, 128, 30); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(80,60,50,.6)'; ctx.lineWidth = 5; ctx.beginPath();
      ctx.moveTo(380, 1150); ctx.lineTo(420, 1090); ctx.moveTo(890, 1150); ctx.lineTo(850, 1090); ctx.stroke();
      drawLabel(ctx, T.phrase, 635, 1232, 560, 78, C.navy, null);
      star(ctx, 340, 1338, 30, C.sun, 0.3); star(ctx, 930, 1338, 24, C.pink, -0.3); heart(ctx, 640, 1366, 50, C.coral);
      drawSticker(ctx, sticker(1), 175, 1428, 400, { rot: -0.03 });
    },
  },

  // ───────────── 3. Cielito ─────────────
  {
    id: 'cielito', name: 'Cielito', emoji: '☁️',
    draw(ctx, T) {
      windowFrame(ctx, W, H, { x: 20, y: 20, w: W - 40, h: H - 40, r: 36 }, '#fff');
      ctx.save();
      ctx.beginPath(); rr(ctx, 20, 20, W - 40, H - 40, 36); ctx.clip();
      let g = ctx.createLinearGradient(0, 0, 0, 400);
      g.addColorStop(0, 'rgba(91,192,235,.96)'); g.addColorStop(1, 'rgba(91,192,235,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 400);
      // sol
      ctx.save(); ctx.translate(150, 150);
      ctx.fillStyle = '#FFD84D';
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); rr(ctx, -9, -112, 18, 44, 9); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      cloud(ctx, 330, 190, 120); cloud(ctx, 650, 120, 96); cloud(ctx, 840, 280, 84, 'rgba(255,255,255,.9)');
      // pasto
      const hill = (c1, c2, p) => {
        const gg = ctx.createLinearGradient(0, p[0], 0, H); gg.addColorStop(0, c1); gg.addColorStop(1, c2);
        ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, p[1]);
        ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.quadraticCurveTo(p[6], p[7], W, p[8]); ctx.lineTo(W, H); ctx.fill();
      };
      hill('#8EDB9A', '#58BE7A', [1150, 1250, 300, 1150, 560, 1240, 820, 1330, 1230]);
      hill('#6CCB86', '#3FA864', [1280, 1330, 360, 1270, 640, 1340, 880, 1400, 1300]);
      ctx.restore();
      [[90, 1290, C.pink], [210, 1350, C.sun], [980, 1300, C.coral], [860, 1380, C.pink], [60, 1390, C.lilac]].forEach(([x, y, col], i) => flower(ctx, x, y, 34, col, '#fff', 6, i));
      balloon(ctx, 905, 560, 70, C.pink, { text: T.age, tilt: 0.06, stringLen: 340 });
      balloon(ctx, 985, 640, 52, C.sun, { tilt: 0.12, stringLen: 260 });
      heart(ctx, 960, 430, 42, '#fff', 0.2); heart(ctx, 90, 520, 34, '#fff', -0.2);
      ribbon(ctx, 440, 1268, 660, 124, C.skyDeep, T.phrase);
      drawSticker(ctx, sticker(2), 915, 1420, 400, { rot: 0.02 });
    },
  },

  // ───────────── 4. Patitas ─────────────
  {
    id: 'patitas', name: 'Patitas', emoji: '🐾',
    draw(ctx, T) {
      const win = { x: 70, y: 76, w: 940, h: 1040, r: 52 };
      windowFrame(ctx, W, H, win, '#FFEBCB');
      ctx.fillStyle = 'rgba(184,120,72,.55)';
      for (let x = 70, i = 0; x < W - 40; x += 92, i++) { paw(ctx, x + 20, 38, 34, 'rgba(184,120,72,.6)', (i % 2 ? 0.25 : -0.25)); }
      for (let y = 150, i = 0; y < 1100; y += 96, i++) { paw(ctx, 34, y, 30, 'rgba(184,120,72,.5)', Math.PI / 2 * 0.9 + (i % 2) * 0.2); paw(ctx, W - 34, y + 40, 30, 'rgba(184,120,72,.5)', -Math.PI / 2 * 0.9 - (i % 2) * 0.2); }
      ctx.strokeStyle = '#B87848'; ctx.lineWidth = 12; rr(ctx, win.x, win.y, win.w, win.h, win.r); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.setLineDash([2, 16]); ctx.lineCap = 'round';
      rr(ctx, win.x - 22, win.y - 22, win.w + 44, win.h + 44, win.r + 18); ctx.stroke(); ctx.setLineDash([]);
      heart(ctx, 118, 1130, 44, C.pink, -0.3); heart(ctx, 970, 1140, 38, C.pink, 0.3);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
      bone(ctx, 540, 1286, 650, 134, '#A9693A'); ctx.restore();
      bone(ctx, 540, 1286, 640, 120, '#C98550');
      drawLabel(ctx, T.phrase, 540, 1288, 470, 74, '#FFF4DC', '#7A4A2B');
      ctx.fillStyle = '#9A6A45'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(34, 600);
      ctx.fillText(T.date, 540, 1388);
      drawSticker(ctx, sticker(0), 100, 1432, 360, { rot: -0.04 });
      drawSticker(ctx, sticker(1), 985, 1432, 360, { flip: true, rot: 0.04 });
    },
  },

  // ───────────── 5. ¡Bingo! (el juego) ─────────────
  {
    id: 'bingo', name: '¡Bingo!', emoji: '🎱',
    draw(ctx, T) {
      const win = { x: 50, y: 214, w: 980, h: 950, r: 40 };
      windowFrame(ctx, W, H, win, '#27315F');
      dots(ctx, 77, 180, W, H, 'rgba(255,255,255,.12)', 3, 9, insideRect(win, 6));
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; rr(ctx, win.x, win.y, win.w, win.h, win.r); ctx.stroke();
      ctx.strokeStyle = C.sun; ctx.lineWidth = 5; ctx.setLineDash([2, 16]); ctx.lineCap = 'round';
      rr(ctx, win.x - 22, win.y - 22, win.w + 44, win.h + 44, win.r + 16); ctx.stroke(); ctx.setLineDash([]);
      const cols = ['#FF5A5F', C.sun, C.sky, C.leaf, C.lilac];
      'BINGO'.split('').forEach((ch, i) => letterTile(ctx, 190 + i * 175, 108, 140, cols[i], ch, (i % 2 ? 0.05 : -0.05)));
      bingoBall(ctx, 120, 1280, 74, '#FF5A5F', T.age);
      bingoBall(ctx, 262, 1340, 62, C.sky, T.day);
      bingoBall(ctx, 236, 1212, 52, C.leaf, T.month);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#fff'; rr(ctx, 360, 1218, 540, 150, 30); ctx.fill(); ctx.restore();
      ctx.strokeStyle = C.sun; ctx.lineWidth = 10; rr(ctx, 374, 1232, 512, 122, 22); ctx.stroke();
      drawLabel(ctx, T.phrase, 630, 1296, 440, 72, C.navy, null);
      star(ctx, 392, 1380, 22, C.coral, 0.2); star(ctx, 868, 1210, 22, C.sky, -0.2);
      drawSticker(ctx, sticker(3), 965, 1432, 370, { rot: 0.03 });
    },
  },

  // ───────────── 6. Jardín ─────────────
  {
    id: 'jardin', name: 'Jardín', emoji: '🌼',
    draw(ctx, T) {
      const win = { x: 64, y: 64, w: 952, h: 1070, r: 70 };
      windowFrame(ctx, W, H, win, '#C9EDC9');
      dots(ctx, 41, 160, W, H, 'rgba(255,255,255,.55)', 4, 11, insideRect(win, 6));
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; rr(ctx, win.x, win.y, win.w, win.h, win.r); ctx.stroke();
      const petals = [C.pink, C.sun, '#fff', C.lilac, C.coral];
      for (let i = 0; i < 11; i++) {
        flower(ctx, 40 + i * 100, 32 + (i % 2) * 14, 40, petals[i % 5], i % 2 ? C.coral : C.sun, 6, i);
        flower(ctx, 60 + i * 96, 1100 + (i % 2) * 26, 38, petals[(i + 2) % 5], i % 2 ? C.sun : C.coral, 6, i * 0.7);
      }
      for (let i = 0; i < 7; i++) {
        flower(ctx, 30 + (i % 2) * 14, 190 + i * 140, 36, petals[(i + 1) % 5], C.sun, 6, i);
        flower(ctx, W - 30 - (i % 2) * 14, 150 + i * 140, 36, petals[(i + 3) % 5], C.coral, 6, i * 1.3);
      }
      ladybug(ctx, 110, 210, 54, 0.6); ladybug(ctx, 975, 1010, 50, -0.8);
      butterfly(ctx, 920, 150, 92, C.pink, C.lilac, 0.3); butterfly(ctx, 150, 1010, 74, C.sun, C.orange, -0.4);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#C98F5B'; rr(ctx, 270, 1190, 700, 150, 28); ctx.fill(); ctx.restore();
      ctx.strokeStyle = '#8A5A32'; ctx.lineWidth = 8; rr(ctx, 270, 1190, 700, 150, 28); ctx.stroke();
      ctx.strokeStyle = 'rgba(90,50,20,.22)'; ctx.lineWidth = 4;
      [1232, 1290].forEach((y) => { ctx.beginPath(); ctx.moveTo(290, y); ctx.lineTo(950, y); ctx.stroke(); });
      ctx.fillStyle = '#8A5A32'; [[300, 1218], [940, 1218], [300, 1312], [940, 1312]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); });
      drawLabel(ctx, T.phrase, 620, 1266, 580, 76, '#FFF4DC', '#6B4223');
      drawSticker(ctx, sticker(2), 150, 1434, 390, { rot: -0.03 });
    },
  },

  // ───────────── 7. Polaroid ─────────────
  {
    id: 'polaroid', name: 'Polaroid', emoji: '📷',
    draw(ctx, T) {
      const win = { x: 70, y: 70, w: 940, h: 1030, r: 10 };
      windowFrame(ctx, W, H, win, '#FFFDF7');
      dots(ctx, 3, 220, W, H, 'rgba(120,90,50,.06)', 2, 6, insideRect(win, 4));
      ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 6; rr(ctx, win.x, win.y, win.w, win.h, win.r); ctx.stroke();
      [[150, 56, -0.45], [930, 56, 0.45]].forEach(([x, y, rot]) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = 'rgba(255,214,102,.82)'; rr(ctx, -80, -28, 160, 56, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-80, -8, 160, 8); ctx.restore();
      });
      drawLabel(ctx, T.phrase, 470, 1214, 720, 96, C.navy, null, 600);
      ctx.fillStyle = '#9A8A78'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(40, 500);
      ctx.fillText(T.date + '  ·  ' + T.nick, 470, 1308);
      heart(ctx, 300, 1372, 36, C.pink, -0.2); heart(ctx, 640, 1372, 36, C.pink, 0.2); star(ctx, 470, 1372, 24, C.sun);
      sparkle(ctx, 120, 1250, 26, C.sun); sparkle(ctx, 990, 1160, 22, C.sky);
      drawSticker(ctx, sticker(2), 955, 1432, 300, { rot: 0.07 });
    },
  },

  // ───────────── 8. Estrellas ─────────────
  {
    id: 'estrellas', name: 'Estrellas', emoji: '⭐',
    draw(ctx, T) {
      const win = { x: 58, y: 58, w: 964, h: 1090, r: 130 };
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#1E2761'); g.addColorStop(0.6, '#3A2A78'); g.addColorStop(1, '#5B2F86');
      windowFrame(ctx, W, H, win, g);
      const sk = insideRect(win, 8);
      confetti(ctx, 99, 40, W, H, ['#FFE08A', '#fff', '#FFB3D1'], sk);
      for (let i = 0; i < 46; i++) {
        const a = (i * 137.5) % 360, r = 8 + (i % 5) * 3;
        const x = 40 + ((i * 97) % 1000), y = 30 + ((i * 211) % 1400);
        if (!sk(x, y)) sparkle(ctx, x, y, r, i % 3 ? '#FFE08A' : '#fff', a);
      }
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 10; rr(ctx, win.x, win.y, win.w, win.h, win.r); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 4; ctx.setLineDash([2, 16]); ctx.lineCap = 'round';
      rr(ctx, win.x - 24, win.y - 24, win.w + 48, win.h + 48, win.r + 20); ctx.stroke(); ctx.setLineDash([]);
      // luna
      ctx.fillStyle = '#FFE08A'; ctx.beginPath(); ctx.arc(150, 130, 62, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(176, 112, 54, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      star(ctx, 760, 120, 24, '#fff', -0.3); star(ctx, 330, 60, 18, '#FFD166', 0.3); star(ctx, 1000, 330, 22, '#FFB3D1', 0.2);
      ribbon(ctx, 450, 1286, 660, 126, '#E8B931', T.phrase, { textColor: '#27315F', outline: false });
      ctx.fillStyle = '#FFE08A'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(36, 600);
      ctx.fillText('✦  ' + T.date + '  ✦', 450, 1394);
      ageBadge(ctx, 940, 168, 92, { bg: '#FFE08A', ring: '#FF8FB1', text: T.age, label: T.ageLabel });
      drawSticker(ctx, sticker(0), 905, 1432, 360, { rot: 0.03 });
    },
  },

  // ───────────── 9. Minimal ─────────────
  {
    id: 'minimal', name: 'Sencillo', emoji: '🤍',
    draw(ctx, T) {
      windowFrame(ctx, W, H, { x: 22, y: 22, w: W - 44, h: H - 44, r: 40 }, '#fff');
      ctx.save();
      const w = 760, h = 116, x = (W - w) / 2, y = H - 218;
      ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
      ctx.fillStyle = 'rgba(255,255,255,.94)'; rr(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.restore();
      paw(ctx, x + 70, y + h / 2, 44, C.coral, -0.3);
      heart(ctx, x + w - 70, y + h / 2, 44, C.pink, 0.2);
      drawLabel(ctx, T.phrase, W / 2, y + h / 2 + 3, w - 230, 70, C.navy, null);
      heart(ctx, 92, 92, 40, '#fff', -0.3); star(ctx, W - 92, 92, 32, '#fff', 0.3);
    },
  },
];

/** Datos que se usan al dibujar (frase, nombre, fecha…). */
export function buildTheme(party, phrase) {
  const age = String(party.age);
  const [day, month] = [party.day ?? '12', party.month ?? '12'];
  return {
    phrase, name: party.name, nick: party.nick, age,
    ageLabel: party.age === 1 ? 'añito' : 'años',
    date: party.dateLabel, day: String(day), month: String(month),
  };
}

/** Dibuja un marco en un lienzo nuevo del tamaño pedido (siempre proporción 3:4). */
export function renderFrame(frame, theme, width = W) {
  const height = Math.round((width * H) / W);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.scale(width / W, height / H);
  frame.draw(ctx, theme);
  return canvas;
}
