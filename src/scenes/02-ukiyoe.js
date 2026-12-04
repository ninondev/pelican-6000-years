// Scene 02 · 葛飾北斎浮世絵 (panel-local u = 0..6s, global t = 6..12s).
// Nishiki-e woodblock: wiped bokashi sky, Prussian sea, claw-froth breakers, a
// continuous causeway at y=800, and a sea-gust beat (u 1.2 → 4.8) carrying
// sakura petals and two tumbling sedge hats (kasa) across the panel.
import { clamp, lerp, smoothstep, rng, fbm, noise2, TAU } from '../kit/math.js';
import { makeWashiWoodgrain, bake } from '../kit/bake.js';
import { xieyiStroke } from '../kit/brushes.js';
import { stampInscribedText, stampSeal } from '../kit/stamps.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { crestY, foamClaw, waveMass, drawCauseway } from './ukiyoe-waves.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE, HORIZON = 500, INK = '#191a1e';
const FOAM = '#f4efe0', FOAM_HI = '#fdfbf3';
// Bokashi ramps: Prussian blue at the top edge, pale then warm cream at horizon.
const SKY = [[0, '#0e2b47'], [0.18, '#163a5f'], [0.42, '#3d6d8f'],
  [0.64, '#8aabbc'], [0.84, '#cbc4ab'], [1, '#eadcc3']];
const SEA = [[0, '#e6d9c0'], [0.06, '#8aa9ba'], [0.22, '#3d6d8f'],
  [0.52, '#1d4a70'], [1, '#0b2438']];

function rampAt(stops, t) {
  let i = 1;
  while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [t0, a] = stops[i - 1], [t1, b] = stops[i];
  const k = clamp((t - t0) / (t1 - t0 || 1), 0, 1);
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = s => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, k));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// Wiped bokashi: stacked gradient strips, then fbm mottling so the ink reads as
// pulled across a woodgrain block instead of a smooth CSS ramp.
function bokashi(ctx, w, h, stops, seed, mottle = 1) {
  for (let i = 0; i < 36; i++) {
    const ya = h * i / 36, yb = h * (i + 1) / 36 + 1.2;
    const g = ctx.createLinearGradient(0, ya, 0, yb);
    g.addColorStop(0, rampAt(stops, i / 36)); g.addColorStop(1, rampAt(stops, (i + 1) / 36));
    ctx.fillStyle = g; ctx.fillRect(-2, ya, w + 4, yb - ya);
  }
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
    const a = (fbm(x * 0.016, y * 0.075 + seed, seed, 3) - 0.5) * 0.19 * mottle;
    ctx.fillStyle = a > 0 ? `rgba(255,249,235,${(a * 0.9).toFixed(3)})`
      : `rgba(14,34,58,${(-a).toFixed(3)})`;
    ctx.fillRect(x, y, 3, 3);
  }
}

// Snow-veined cone: slightly concave flanks, jagged cap with downward fingers.
function drawFuji(ctx) {
  const cx = 318, halfW = 208, base = HORIZON + 3, peakY = 300;
  const flank = dir => Array.from({ length: 31 }, (_, i) => [
    cx + dir * lerp(14, halfW, i / 30),
    lerp(peakY, base, Math.pow(i / 30, 0.62))]);
  const body = [...flank(-1), ...flank(1).reverse()];
  const poly = pts => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
  };
  const tri = (a, b, c) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); };
  ctx.save();
  poly(body);
  const g = ctx.createLinearGradient(0, peakY, 0, base);
  g.addColorStop(0, '#8d9cae'); g.addColorStop(0.45, '#5f7d94'); g.addColorStop(1, '#3f5d75');
  ctx.fillStyle = g; ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(24,48,72,0.34)';
  tri([cx + 4, peakY], [cx + halfW + 10, base], [cx - 20, base]); ctx.fill();
  const rr = rng(311);
  ctx.beginPath();
  ctx.moveTo(cx - 17, peakY - 1); ctx.lineTo(cx + 17, peakY - 1);
  for (let i = 11; i >= 0; i--) {
    const t = i / 11;
    ctx.lineTo(lerp(cx + 19, cx - 21, t), peakY + 30 + rr() * 18 + Math.abs(Math.sin(t * 7.3)) * 26);
  }
  ctx.closePath(); ctx.fillStyle = '#f3f2ea'; ctx.fill();
  ctx.strokeStyle = 'rgba(40,64,88,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(120,150,178,0.45)';
  tri([cx + 16, peakY], [cx + 22, peakY + 50], [cx + 5, peakY + 72]); ctx.fill();
  ctx.restore();
  poly(body);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.stroke();
  ctx.globalAlpha = 1; ctx.restore();
}

function skyPlate() {
  return bake('ukiyoe-sky', P, HORIZON, (ctx, W, H) => {
    bokashi(ctx, W, H, SKY, 71, 1);
    drawFuji(ctx);
    const g = ctx.createLinearGradient(0, H - 62, 0, H);
    g.addColorStop(0, 'rgba(234,220,195,0)'); g.addColorStop(1, 'rgba(240,228,204,0.85)');
    ctx.fillStyle = g; ctx.fillRect(0, H - 62, W, 62);
  });
}

function seaPlate() {
  return bake('ukiyoe-sea', P, 210, (ctx, W, H) => {
    bokashi(ctx, W, H, SEA, 23, 0.75);
    for (let i = 0; i < 9; i++) {
      const y = 34 + i * 15 + noise2(i * 3.7, 4, 8) * 8;
      ctx.strokeStyle = `rgba(240,234,216,${0.1 + noise2(i, 9, 12) * 0.16})`;
      ctx.lineWidth = 1.2 + (i > 5 ? 0.7 : 0);
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 24) {
        const yy = y + Math.sin(x * 0.013 + i) * 2.2;
        x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(25,26,30,0.5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 2.5); ctx.lineTo(W, 2.5); ctx.stroke();
  });
}

// Crest height: gaussian humps ride over fbm swell, travelling with `phase`
// so the breakers visibly advance while the gust is up.
// Gust props: sakura petals and two Edo travellers' sedge hats, all seeded.
const KASA = [
  { x0: -70, y0: 396, vx: 268, vy: 54, r: 55, spin: 1.9, ph: 0.4, seed: 611 },
  { x0: -190, y0: 566, vx: 320, vy: 28, r: 41, spin: -2.5, ph: 1.9, seed: 622 }];
const PETALS = Array.from({ length: 16 }, (_, i) => {
  const r = rng(810 + i * 17);
  return {
    x0: -300 + r() * 460, y0: 170 + r() * 580,
    vx: 236 + r() * 158, vy: -12 + r() * 96,
    s: 0.72 + r() * 0.72, spin: (r() - 0.5) * 7.5, ph: r() * TAU };
});

// Five-notched sakura petal, tumbling.
function drawPetal(ctx, x, y, ang, s) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -8.6);
  ctx.bezierCurveTo(6.4, -7.6, 7.8, 0.4, 3.4, 6.4);
  ctx.quadraticCurveTo(1.7, 8.8, 0, 5.4);
  ctx.quadraticCurveTo(-1.7, 8.8, -3.4, 6.4);
  ctx.bezierCurveTo(-7.8, 0.4, -6.4, -7.6, 0, -8.6);
  ctx.closePath();
  ctx.fillStyle = '#e8b4bc'; ctx.fill();
  ctx.strokeStyle = 'rgba(174,104,120,0.8)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 4.4);
  ctx.strokeStyle = 'rgba(198,120,136,0.5)'; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.restore();
}

// Edo traveller's sedge hat: straw cone, radial ribs, chin strap.
function drawKasa(ctx, x, y, ang, r, u, seed) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -r, 0, r * 0.6);
  g.addColorStop(0, '#e0c489'); g.addColorStop(0.55, '#c49a58'); g.addColorStop(1, '#8f6c39');
  // chin straps trailing behind, wobbling with the gust
  ctx.strokeStyle = 'rgba(126,44,38,0.85)'; ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const sx = i ? r * 0.62 : -r * 0.62;
    ctx.beginPath(); ctx.moveTo(sx, r * 0.3);
    ctx.quadraticCurveTo(sx - r * 0.3 + Math.sin(u * 5 + i * 1.4 + seed) * 6, r * 0.95,
      sx - r * 0.5 + Math.sin(u * 6.3 + i + seed) * 9, r * 1.5);
    ctx.quadraticCurveTo(sx - r * 0.9, r * 1.9, sx - r * 1.3, r * 1.7);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, -r * 0.96);
  ctx.quadraticCurveTo(r * 0.74, -r * 0.24, r, r * 0.3);
  ctx.quadraticCurveTo(0, r * 0.62, -r, r * 0.3);
  ctx.quadraticCurveTo(-r * 0.74, -r * 0.24, 0, -r * 0.96);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(96,68,32,0.5)'; ctx.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath(); ctx.moveTo(0, -r * 0.96); ctx.lineTo(i * r * 0.24, r * 0.6); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(80,58,28,0.35)'; ctx.fillRect(-r, r * 0.2, r * 2, r * 0.45);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -r * 0.9, r * 0.12, 0, TAU);
  ctx.fillStyle = '#6f5227'; ctx.fill(); ctx.restore();
}

// Vertical woodblock title cartouche (短冊) top-right, with a cinnabar seal.
function drawCartouche(ctx) {
  const x0 = 806, y0 = 54, w = 148, h = 316;
  const rr = (x, y, rw, rh, rad) => { ctx.beginPath(); ctx.roundRect(x, y, rw, rh, rad); };
  ctx.save();
  // misregistered keyblock underlay so the banner does not float
  ctx.fillStyle = 'rgba(60,52,40,0.22)'; rr(x0 + 4, y0 + 5, w, h, 8); ctx.fill();
  ctx.fillStyle = 'rgba(243,236,219,0.97)'; rr(x0, y0, w, h, 8); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(25,26,30,0.45)'; ctx.lineWidth = 1;
  rr(x0 + 7, y0 + 7, w - 14, h - 14, 5); ctx.stroke();
  ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgba(180,164,132,0.35)';
  for (let i = 0; i < 90; i++) {
    const q = rng(900 + i);
    ctx.fillRect(x0 + 10 + q() * (w - 20), y0 + 10 + q() * (h - 20), 1.6, 1.6);
  }
  ctx.globalAlpha = 1; ctx.restore();
  stampInscribedText(ctx, { text: '富嶽騎行圖', x: x0 + w - 46, y: y0 + 50, size: 40,
    seed: 71, vertical: true, color: '#22201c', alpha: 0.9, gap: 0.3 });
  stampInscribedText(ctx, { text: '天保二年', x: x0 + 33, y: y0 + 66, size: 26,
    seed: 72, vertical: true, color: '#3a3730', alpha: 0.78, gap: 0.34 });
  // square hanko beside the signature column
  stampSeal(ctx, '北斎', x0 + 34, y0 + h - 40, 44, 73, { composite: 'source-over', alpha: 0.92 });
}

// Sea gust: neutral outside [0.55, 5.45] as the seam contract requires.
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const wind = smoothstep(1.2, 2.0, u) * (1 - smoothstep(4.0, 4.8, u));
  m.wind = wind; m.billOpen = 0.14 * wind;
  m.eye = u > 1.7 && u < 4.4 ? 'wide' : 'normal';
  return m;
}

function render(ctx, u) {
  const gust = smoothstep(1.05, 1.7, u) * (1 - smoothstep(4.45, 5.15, u));
  const drift = u * 16;
  ctx.drawImage(makeWashiWoodgrain(P, P, 13), 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.95; ctx.drawImage(skyPlate(), 0, 0); ctx.restore();
  ctx.drawImage(seaPlate(), 0, HORIZON);
  const far = [[120, 220, 0.5], [480, 300, 0.78], [880, 240, 0.6]],
    mid = [[60, 260, 0.55], [400, 320, 0.92], [790, 280, 0.7]],
    big = [[250, 300, 0.7], [640, 360, 1.0], [990, 260, 0.6]],
    lip = [[180, 200, 0.6], [560, 260, 0.86], [900, 200, 0.55]],
    surge = [[140, 280, 0.72], [520, 340, 1.0], [900, 280, 0.76]];
  waveMass(ctx, { yBase: 548, amp: 24, humps: far, phase: drift * 0.3, seed: 131, yBot: 644,
    outline: 1.8, foam: 0.52, lift: '#7ba3ba', mid: '#2f6187', deep: '#16405f' });
  waveMass(ctx, { yBase: 616, amp: 44, humps: mid, phase: drift * 0.5, seed: 141,
    yBot: 772, claw: 3, clawScale: 0.8, outline: 2, ripple: 0.6 });
  // the great swell: tall Prussian mass whose crest overhangs the lip
  waveMass(ctx, { yBase: 712, amp: 96, humps: big, phase: drift * 0.7, seed: 151,
    yBot: 810, claw: 6, clawScale: 1.7, outline: 2.6, ripple: 0.7 });
  xieyiStroke(ctx, [[150 + drift * 0.6, 700], [320 + drift * 0.6, 666], [490 + drift * 0.6, 682]],
    { width: 5, seed: 191, alpha: 0.28, tremor: 0.9, bristles: 7, dryFrom: 0.42, color: '#dfe6ea' });
  waveMass(ctx, { yBase: 792, amp: 26, humps: lip, phase: drift * 0.9, seed: 161, yBot: 846,
    claw: 3, clawScale: 0.7, outline: 1.9, foam: 0.42,
    lift: '#5c8fae', mid: '#1d4a70', deep: '#0d2c44' });
  drawCauseway(ctx);
  // Foam lap: the sea washes OVER the causeway's seaward edge, so the stone
  // is occluded by froth instead of sitting in front of the water (critic D6
  // "sticker-like integration"). Broken ivory lip + claw tips along the top.
  ctx.save();
  const lapSeed = 211;
  const rrL = rng(lapSeed);
  for (let i = 0; i < 58; i++) {
    const x = -20 + (i / 57) * (P + 40) + (rrL() - 0.5) * 14;
    const y = ROAD_Y - 10 + rrL() * 9;
    const w = 12 + rrL() * 30;
    ctx.globalAlpha = 0.4 + rrL() * 0.42;
    ctx.fillStyle = rrL() > 0.72 ? FOAM_HI : FOAM;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, 3 + rrL() * 3.2, (rrL() - 0.5) * 0.3, 0, TAU);
    ctx.fill();
  }
  // hooked claw tips rising from the water and curling OVER the stone edge
  for (let i = 0; i < 5; i++) {
    const x = 90 + i * 200 + rrL() * 110;
    foamClaw(ctx, x, ROAD_Y - 2, 30 + rrL() * 16, 2.6, 8 + rrL() * 4);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  waveMass(ctx, { yBase: 926, amp: 42, humps: surge, phase: drift, seed: 171,
    yBot: P + 20, claw: 8, clawScale: 1.9, outline: 2.4, ripple: 0.65, foam: 0.36 });
  // spray arcs above the great swell, dry-brush keyblock accents
  const sx = 640 + drift * 0.7;
  xieyiStroke(ctx, [[sx - 96, 596], [sx - 34, 566], [sx + 44, 578], [sx + 118, 618]],
    { width: 6, seed: 181, alpha: 0.46, tremor: 0.8, bristles: 9, dryFrom: 0.4, color: '#e9e3d2' });
  xieyiStroke(ctx, [[sx - 58, 560], [sx + 18, 540], [sx + 88, 556]],
    { width: 4, color: FOAM, alpha: 0.4, tremor: 0.7, bristles: 7, dryFrom: 0.45 });
  // sakura petals and tumbling kasa, positions pure functions of u
  if (gust > 0.001) {
    ctx.save();
    ctx.globalAlpha = clamp(gust, 0, 1);
    for (let i = 0; i < PETALS.length; i++) {
      const p = PETALS[i];
      drawPetal(ctx, p.x0 + p.vx * u, p.y0 + p.vy * u + Math.sin(u * 2.4 + p.ph) * 22
        + (fbm(u * 0.9 + i, i, 5) - 0.5) * 46, p.ph + u * p.spin, p.s);
    }
    for (const k of KASA) {
      drawKasa(ctx, k.x0 + k.vx * u, k.y0 + k.vy * u + Math.sin(u * 3 + k.ph) * 9,
        Math.sin(u * 1.7 + k.ph) * 0.34 + u * k.spin * 0.16, k.r, u, k.seed);
    }
    ctx.restore();
  }
  drawCartouche(ctx);
  // Butterfly-effect hook: the pelican's sea-gust sprint whips the swell a
  // touch taller as it passes (u > 1.2), curling the foam claws higher.
  if (u > 1.2) {
    const whip = smoothstep(1.2, 2.2, u) * (1 - smoothstep(4.6, 5.4, u));
    if (whip > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.1 * whip;
      ctx.drawImage(seaPlate(), 0, HORIZON - 26 * whip);
      ctx.restore();
    }
  }
}

export default {
  id: 'ukiyoe', titleZh: '葛飾北斎浮世絵', eraZh: '天保二年', eraLabel: '1831年', sceneKey: 'ukiyoe',
  ride: { hold: [1.2, 4.8], speed: 1.45, ramp: 0.5, note: 'sea-gust sprint' },
  riderStyle: { fillBody: true, wash: 'rgba(240,232,210,0.95)',
    washSoft: 'rgba(196,206,214,0.85)', ink: INK, lineW: 2.4, bill: '#c98f3d',
    billDark: '#96662a', pouch: '#dcae63', dark: INK,
    // woodblock keyline texture: sumi strokes over the wash fill; heavier
    // rig strokes so the tapered keyline survives the busy sea backdrop
    brush: 'rgba(74,66,58,0.8)', rigWeight: 1.35 },
  init() {}, mods, render,
};