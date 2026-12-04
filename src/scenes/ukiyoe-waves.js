// Ukiyoe wave machinery: crest line, Hokusai claw froth, wave masses and the
// stone causeway. Split out of 02-ukiyoe.js so the scene module stays under
// the size cap. All functions are pure in their inputs.
import { clamp, lerp, rng, fbm, TAU } from '../kit/math.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const INK = '#191a1e';
const FOAM = '#f4efe0', FOAM_HI = '#fdfbf3';

export function crestY(x, yBase, amp, humps, phase, seed, ripple = 0.5) {
  let h = 0;
  for (const hp of humps) {
    const d = (x - (hp[0] + phase)) / hp[1];
    h += hp[2] * Math.exp(-d * d);
  }
  return yBase - amp * (h + (fbm(x * 0.008 + phase * 0.004, seed, 3) - 0.5) * ripple);
}

// Hokusai claw: a froth finger that rises from the crest, then hooks OVER
// itself — built as an explicit polygon (spine + width profile) so the recur
// is guaranteed geometric, plus a foam ball at the hooked tip.
export function foamClaw(ctx, x, y, len, curl, w) {
  // spine: rises up (angle -PI/2), bends toward +x, then the tip reverses
  // and curls back down over the finger — the classic great-wave claw.
  const n = 14, spine = [];
  let a = -Math.PI / 2;
  let px = x, py = y;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    spine.push([px, py]);
    // bend right through the run; past t=0.62 the bend REVERSES (hook over)
    const bend = t < 0.62 ? curl * 0.16 : -curl * 0.34;
    a += bend;
    px += Math.cos(a) * (len / n);
    py += Math.sin(a) * (len / n);
  }
  // width profile: fat at the root, tapering to the hooked tip
  const half = spine.map((_, i) => {
    const t = i / n;
    return w * (0.95 - 0.72 * t) * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.4)));
  });
  const edge = sign => spine.map((p, i) => {
    const pv = spine[Math.max(0, i - 1)], nx = spine[Math.min(n, i + 1)];
    const dx = nx[0] - pv[0], dy = nx[1] - pv[1], dl = Math.hypot(dx, dy) || 1;
    const hw = sign > 0 ? half[i] : -half[i];
    return [p[0] - (dy / dl) * hw, p[1] + (dx / dl) * hw];
  });
  const shape = [...edge(1), ...edge(-1).reverse()];
  const fill = (dx, dy, color) => {
    ctx.beginPath();
    ctx.moveTo(shape[0][0] + dx, shape[0][1] + dy);
    for (const q of shape) ctx.lineTo(q[0] + dx, q[1] + dy);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  ctx.save();
  // carved shadow so the froth reads pressed into the block
  ctx.globalCompositeOperation = 'multiply';
  fill(3, 4, 'rgba(58,92,124,0.32)');
  ctx.globalCompositeOperation = 'source-over';
  fill(0, 0, FOAM);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  // foam ball at the hooked tip
  const tip = spine[n], pv = spine[n - 2];
  const ta = Math.atan2(tip[1] - pv[1], tip[0] - pv[0]);
  const bx = tip[0] + Math.cos(ta) * w * 0.4, by = tip[1] + Math.sin(ta) * w * 0.4;
  ctx.beginPath(); ctx.arc(bx, by, w * 0.62, 0, TAU);
  ctx.fillStyle = FOAM_HI; ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

// One wave mass: gradient body, broken ivory foam lip, keyblock outline, claws.
export function waveMass(ctx, o) {
  const {
    yBase, amp, humps, phase, seed, yBot, claw = 0, clawScale = 1,
    lift = '#4c7f9f', mid = '#1d4a70', deep = '#0b2438', outline = 2.2,
    foam = 0.46, ripple = 0.5,
  } = o;
  const x0 = -30, x1 = P + 30, n = 104;
  const top = Array.from({ length: n + 1 }, (_, i) => {
    const x = lerp(x0, x1, i / n);
    return [x, crestY(x, yBase, amp, humps, phase, seed, ripple)];
  });
  ctx.save();
  ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
  for (const q of top) ctx.lineTo(q[0], q[1]);
  ctx.lineTo(x1, yBot); ctx.lineTo(x0, yBot); ctx.closePath();
  const g = ctx.createLinearGradient(0, yBase - amp, 0, yBot);
  g.addColorStop(0, lift); g.addColorStop(0.4, mid); g.addColorStop(1, deep);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = outline; ctx.globalAlpha = 0.88; ctx.stroke();
  // broken foam lip: only where the paper tooth lets the ink skip
  ctx.globalAlpha = 1; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const f = fbm(top[i][0] * 0.05, seed + 5, 3);
    if (f < foam) continue;
    const a = clamp((f - foam) * 3.4, 0, 1);
    ctx.strokeStyle = i % 3 ? FOAM : FOAM_HI;
    ctx.globalAlpha = 0.32 + a * 0.62; ctx.lineWidth = 2.5 + a * 8;
    ctx.beginPath();
    ctx.moveTo(top[i][0], top[i][1] + 1); ctx.lineTo(top[i + 1][0], top[i + 1][1] + 1);
    ctx.stroke();
  }
  ctx.restore();
  if (!claw) return;
  const rr = rng(seed * 7 + 1), xs = humps.map(hp => [hp[0] + phase, 1]);
  for (let i = 0; i < claw; i++) {
    xs.push([lerp(30, P - 30, (i + 0.5 + (rr() - 0.5) * 0.4) / claw), 0.72 + rr() * 0.34]);
  }
  for (const [x, mul] of xs) {
    const sc = clawScale * mul;
    foamClaw(ctx, x, crestY(x, yBase, amp, humps, phase, seed, ripple) + 4,
      amp * 0.95 * sc, 2.5, 9.5 * sc);
  }
}

// Continuous stone causeway: reaches both panel edges, so a seam crossing
// never leaves the rider floating.
export function drawCauseway(ctx) {
  const top = ROAD_Y - 8, bot = top + 96;
  ctx.save();
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#dcca9f'); g.addColorStop(0.42, '#c2aa7f'); g.addColorStop(1, '#8e7855');
  ctx.fillStyle = g; ctx.fillRect(-24, top, P + 48, bot - top);
  ctx.fillStyle = 'rgba(244,236,214,0.34)'; ctx.fillRect(-24, ROAD_Y - 5, P + 48, 15);
  const r = rng(501);
  // four rough courses of setts across the whole width
  for (let row = 0; row < 4; row++) {
    const y = top + 22 + row * 20, step = 33 + row * 4;
    for (let x = -24; x < P + 30; x += step) {
      const tone = 150 + Math.floor(r() * 60);
      ctx.fillStyle = `rgba(${tone},${tone - 18},${tone - 46},${0.2 + r() * 0.24})`;
      ctx.beginPath();
      ctx.ellipse(x + (r() - 0.5) * 9, y + (r() - 0.5) * 5,
        step * 0.33 + r() * step * 0.15, 3 + r() * 2, (r() - 0.5) * 0.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(74,58,36,0.28)'; ctx.lineWidth = 0.9; ctx.stroke();
    }
  }
  // wet-line: the stone's top edge is an irregular waterline, not a ruler
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.82;
  ctx.beginPath();
  for (let x = -24; x <= P + 24; x += 14) {
    const y = top + Math.sin(x * 0.05 + 1.7) * 2.2 + Math.sin(x * 0.013) * 1.6;
    if (x === -24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // bottom edge: half-submerged, so it dissolves into the sea instead of a
  // clean cut (the sticker read came from two ruler-straight edges)
  ctx.beginPath();
  for (let x = -24; x <= P + 24; x += 12) {
    const y = bot - 6 + Math.sin(x * 0.04 + 0.6) * 5 + Math.sin(x * 0.011 + 2) * 4;
    if (x === -24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.3; ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -24; x <= P + 24; x += 14) {
    const y = top + 3.4 + Math.sin(x * 0.05 + 2.3) * 1.8;
    if (x === -24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // cast shadow: the causeway presses a dark wet band into the water below
  const sh = ctx.createLinearGradient(0, bot - 20, 0, bot + 44);
  sh.addColorStop(0, 'rgba(9,32,52,0.62)');
  sh.addColorStop(0.5, 'rgba(11,38,60,0.34)');
  sh.addColorStop(1, 'rgba(13,44,68,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = sh;
  ctx.fillRect(-24, bot - 20, P + 48, 64);
  ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(58,72,48,0.72)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 34; i++) {
    const x = -20 + r() * (P + 40), lean = (r() - 0.5) * 8;
    ctx.beginPath(); ctx.moveTo(x, top + 1);
    ctx.quadraticCurveTo(x + lean * 0.5, top - 7, x + lean, top - 14 - r() * 8); ctx.stroke();
  }
  ctx.restore();
}
