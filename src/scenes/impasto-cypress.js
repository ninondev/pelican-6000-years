// The dark green-black cypress of the 星夜 panel: a flame-like vertical
// mass on the left, its licks and interior strokes driven by u.
// Split from 03-impasto.js to keep the scene under the module cap.
import { fbm, noise2, rng } from '../kit/math.js';
import { ROAD_Y } from '../beat/timeline.js';

// Dark green-black cypress: flame-like vertical mass, left side, over the road.
function drawCypress(ctx, u) {
  const sway = (fbm(u * 0.55, 3.7, 61, 2) - 0.5) * 6; // ±3 units at the tip
  const cx = 96, base = ROAD_Y + 162, top = 116;
  ctx.save();
  ctx.fillStyle = '#0a1410';
  ctx.beginPath();
  ctx.moveTo(cx - 58, base);
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const k = i / segs;
    const y = base - k * (base - top);
    const w = 58 * Math.pow(1 - k, 0.8) + 7;
    const lick = (fbm(k * 6.3, u * 0.4, 62, 2) - 0.5) * 30 * (0.3 + k);
    ctx.lineTo(cx - w + lick * 0.4 - k * k * sway * 0.2, y);
  }
  for (let i = segs; i >= 0; i--) {
    const k = i / segs;
    const y = base - k * (base - top);
    const w = 54 * Math.pow(1 - k, 0.8) + 6;
    const lick = (fbm(k * 6.3 + 40, u * 0.4 + 11, 63, 2) - 0.5) * 30 * (0.3 + k);
    ctx.lineTo(cx + w + lick * 0.4 + k * k * sway, y);
  }
  ctx.closePath();
  ctx.fill();
  // flickering flame licks along both edges
  ctx.fillStyle = '#0d1a13';
  for (let i = 0; i < 9; i++) {
    const k = 0.12 + i * 0.095;
    const y = base - k * (base - top);
    const side = i % 2 ? 1 : -1;
    const w = 52 * Math.pow(1 - k, 0.8);
    const flick = (noise2(i * 3.1, u * 0.7, 64) - 0.5) * 16;
    ctx.beginPath();
    ctx.moveTo(cx + side * (w - 6), y + 26);
    ctx.quadraticCurveTo(cx + side * (w + 22 + flick), y + 4, cx + side * (w * 0.5 + flick), y - 30);
    ctx.quadraticCurveTo(cx + side * (w * 0.4), y + 4, cx + side * (w - 10), y + 26);
    ctx.closePath();
    ctx.fill();
  }
  // interior: upward S-curl flame strokes in 3 greens, denser at the tip
  const rr = rng(771);
  const greens = ['#13251a', '#1a3524', '#24452c'];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 58, base);
  for (let i = 0; i <= segs; i++) {
    const k = i / segs;
    const y = base - k * (base - top);
    const w = 58 * Math.pow(1 - k, 0.8) + 7;
    const lick = (fbm(k * 6.3, u * 0.4, 62, 2) - 0.5) * 30 * (0.3 + k);
    ctx.lineTo(cx - w + lick * 0.4 - k * k * sway * 0.2, y);
  }
  for (let i = segs; i >= 0; i--) {
    const k = i / segs;
    const y = base - k * (base - top);
    const w = 54 * Math.pow(1 - k, 0.8) + 6;
    const lick = (fbm(k * 6.3 + 40, u * 0.4 + 11, 63, 2) - 0.5) * 30 * (0.3 + k);
    ctx.lineTo(cx + w + lick * 0.4 + k * k * sway, y);
  }
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 90; i++) {
    const k = rr() * rr();                    // biased toward the base..tip mid
    const y = base - k * (base - top) * (0.06 + 0.94 * rr());
    const wHere = (56 * Math.pow(1 - k, 0.8) + 7) * (0.15 + 0.85 * rr());
    const x = cx + (rr() - 0.5) * 2 * wHere;
    const len = 30 + rr() * 46;
    const lean = (rr() - 0.5) * 18 + sway * k * 0.5;
    ctx.strokeStyle = greens[i % 3];
    ctx.lineWidth = 2.5 + rr() * 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + lean * 0.9, y - len * 0.35, x - lean * 0.6, y - len * 0.7, x + lean, y - len);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}


export { drawCypress };
