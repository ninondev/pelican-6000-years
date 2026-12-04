// MoE ground-plane props: causeway, badge, telemetry scope columns and the
// PCB trace field. Split out of 04-sparse-moe.js so the matrix/routing scene
// module stays under the size cap. All functions are pure in u.
import { lerp, clamp, hash, TAU } from '../kit/math.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';
import { stampInscribedText, stampSeal } from '../kit/stamps.js';

const P = PANEL_SIZE;
const GRID = 16;
const CELL = P * 0.034;
const GRID_X0 = P * 0.304;
const GRID_Y0 = P * 0.084;
const bandX = u => lerp(P * 0.34, P * 0.62, clamp(u / 6, 0, 1));

function drawArcs(ctx, u, mx) {
  const { cx, cy, decay, active, bi } = mx;
  const bx = bandX(u);
  const by = ROAD_Y - 18;                 // fades just above the causeway
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  let n = 0;
  for (const i of active) {
    const gx = i % GRID, gy = (i / GRID) | 0;
    const x = GRID_X0 + gx * CELL, y = GRID_Y0 + gy * CELL;
    const amber = hash(bi, i, 'tint') % 4 === 0;
    const alpha = decay * (0.30 + 0.22 * ((hash(i, bi, 'a') % 60) / 60));
    // Curved cubic: bow the mid-section sideways, converge near-vertical.
    const sway = ((hash(i, 'sway') % 200) - 100) * 0.9;
    const c1x = x + sway, c1y = lerp(y, cy, 0.72);
    const c2x = lerp(x, bx, 0.45) - sway * 0.5, c2y = lerp(cy, by, 0.55);
    const grad = ctx.createLinearGradient(x, y, bx, by);
    grad.addColorStop(0, amber ? `rgba(245,158,11,${alpha})` : `rgba(34,211,238,${alpha})`);
    grad.addColorStop(0.75, amber ? `rgba(245,158,11,${alpha * 0.35})` : `rgba(34,211,238,${alpha * 0.35})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by);
    ctx.stroke();
    n++;
  }
  // The shared gold node also feeds the drivetrain.
  const goldA = 0.32 + 0.12 * Math.sin(u * TAU * 2);
  const gg = ctx.createLinearGradient(cx, cy, bx, by);
  gg.addColorStop(0, `rgba(251,191,36,${goldA})`);
  gg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = gg;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.bezierCurveTo(cx + 20, lerp(cy, by, 0.5), bx - 30, lerp(cy, by, 0.75), bx, by);
  ctx.stroke();
  // Convergence pool at the band: the drivetrain drinks the routed tokens.
  const pool = ctx.createRadialGradient(bx, by, 0, bx, by, 64);
  pool.addColorStop(0, `rgba(34,211,238,${0.28 * decay + 0.1})`);
  pool.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(bx - 64, by - 64, 128, 128);
  ctx.restore();
  void n;
}

// --- Left backdrop: vector-scope telemetry columns ---------------------------
function drawTelemetry(ctx, u, ws) {
  const cols = [P * 0.046, P * 0.100, P * 0.154, P * 0.208];
  const top = P * 0.09, bot = P * 0.54, w = P * 0.036;
  ctx.save();
  cols.forEach((x, ci) => {
    const tint = ci % 2 === 0 ? '34,211,238' : '245,158,11';
    // Column rail + header tick block
    ctx.strokeStyle = `rgba(${tint},0.16)`;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(x - 3, top - 10 - k * 4);
      ctx.lineTo(x + 3, top - 10 - k * 4);
      ctx.stroke();
    }
    // Glyph ticks: scrolling monospace-ish bars, values from ws.dist
    const scroll = ws.dist * (0.5 + ci * 0.16);
    for (let ry = 0; ry < 26; ry++) {
      const y = top + 6 + ry * (bot - top - 12) / 25;
      const v = hash(ci, ry, Math.floor(scroll + ry * 0.35)) % 100 / 100;
      if (v < 0.42) continue;
      const len = 3 + v * w;
      ctx.globalAlpha = 0.18 + v * 0.4;
      ctx.strokeStyle = `rgba(${tint},0.8)`;
      ctx.lineWidth = v > 0.86 ? 2.2 : 1.1;
      ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + 4 + len, y); ctx.stroke();
    }
    // Polyline path plot: SVG-scope trace driven by dist + wheelAngle
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = `rgba(${tint},0.9)`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const N = 22;
    let headY = top;
    for (let s = 0; s <= N; s++) {
      const t = s / N;
      const y = top + t * (bot - top);
      const jitter =
        Math.sin(ws.dist * 0.021 + s * 1.7 + ci * 2.4) * (0.35 + ws.wheelAngle * 0.004) +
        Math.sin(u * 2.0 + s * 0.9 + ci) * 0.3;
      const px = x + w * 0.62 + jitter * w * 0.55 + (hash(ci, s) % 100) / 100 * 1.4;
      if (s === 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
      headY = y;
    }
    ctx.stroke();
    // Live head pulse riding the trace
    const hy = top + ((u * 0.35 + ci * 0.25) % 1) * (bot - top);
    ctx.fillStyle = `rgba(${tint},0.95)`;
    ctx.beginPath(); ctx.arc(x + w * 0.62, hy, 2.1, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    void headY;
  });
  // Column footer legend rule
  ctx.strokeStyle = 'rgba(96,148,192,0.22)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cols[0] - 6, bot + 14);
  ctx.lineTo(cols[3] + w + 10, bot + 14);
  ctx.stroke();
  ctx.restore();
}

// Faint PCB trace field across the whole slate so the right half of the frame
// carries structure instead of dead black. Pure functions of position + u.
function drawTraceField(ctx, u) {
  ctx.save();
  ctx.strokeStyle = 'rgba(34,211,238,0.20)';
  ctx.lineWidth = 1.1;
  const rows = 19;
  for (let row = 0; row < rows; row++) {
    const y = row < 12 ? P * 0.08 + row * P * 0.044
      : P * 0.84 + (row - 12) * P * 0.042;
    let x = -20;
    let seg = 0;
    while (x < P + 20) {
      const h = hash(row, seg, 77);
      const len = 50 + h * 150;
      const rise = (hash(row, seg, 91) - 0.5) * 30;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * 0.5, y + rise * 0.4);
      ctx.lineTo(x + len, y + rise);
      ctx.stroke();
      // occasional via dot
      if (hash(row, seg, 103) > 0.62) {
        ctx.fillStyle = 'rgba(34,211,238,0.30)';
        ctx.beginPath(); ctx.arc(x + len, y + rise, 2.2, 0, TAU); ctx.fill();
      }
      x += len + 18 + hash(row, seg, 117) * 46;
      seg++;
    }
  }
  // slow scanning shimmer travelling with the beat
  const sx = ((u * 160) % (P + 300)) - 150;
  const shim = ctx.createLinearGradient(sx - 90, 0, sx + 90, 0);
  shim.addColorStop(0, 'rgba(34,211,238,0)');
  shim.addColorStop(0.5, 'rgba(120,224,244,0.05)');
  shim.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = shim;
  ctx.fillRect(sx - 90, P * 0.08, 180, P * 0.5);
  ctx.restore();
}

// --- Luminous engineering causeway at y=800 ----------------------------------
function drawRoad(ctx, u) {
  // Road bed
  const bed = ctx.createLinearGradient(0, ROAD_Y, 0, P);
  bed.addColorStop(0, 'rgba(12,22,36,0.9)');
  bed.addColorStop(1, 'rgba(5,9,16,0.95)');
  ctx.fillStyle = bed;
  ctx.fillRect(-8, ROAD_Y, P + 16, P - ROAD_Y + 8);
  // Under-causeway circuitry: dim conduit rows and via pads so the band below
  // the road reads as infrastructure, not a void.
  ctx.save();
  ctx.strokeStyle = 'rgba(34,211,238,0.20)';
  ctx.lineWidth = 1.2;
  for (let row = 0; row < 6; row++) {
    const y = ROAD_Y + 22 + row * 30;
    let x = -20;
    let seg = 0;
    while (x < P + 20) {
      const hh = hash(row, seg, 231);
      const len = 60 + hh * 130;
      const rise = (hash(row, seg, 233) - 0.5) * 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + rise);
      ctx.stroke();
      if (hash(row, seg, 237) > 0.7) {
        ctx.fillStyle = 'rgba(34,211,238,0.30)';
        ctx.beginPath(); ctx.arc(x + len, y + rise, 2.2, 0, TAU); ctx.fill();
      }
      x += len + 24 + hash(row, seg, 239) * 50;
      seg++;
    }
  }
  ctx.restore();
  // Survey ticks every 50u, continuous past both edges
  ctx.strokeStyle = 'rgba(34,211,238,0.30)';
  ctx.lineWidth = 1;
  for (let x = -50; x <= P + 50; x += 50) {
    const long = ((x % 250) + 250) % 250 === 0;
    ctx.beginPath();
    ctx.moveTo(x, ROAD_Y + 4);
    ctx.lineTo(x, ROAD_Y + (long ? 20 : 12));
    ctx.stroke();
  }
  // Deep under-glow, then the luminous edge line
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createLinearGradient(0, ROAD_Y - 26, 0, ROAD_Y + 10);
  glow.addColorStop(0, 'rgba(34,211,238,0)');
  glow.addColorStop(1, 'rgba(34,211,238,0.14)');
  ctx.fillStyle = glow;
  ctx.fillRect(-8, ROAD_Y - 26, P + 16, 36);
  ctx.restore();
  // Ground-contact pool: the luminous rail is brightest under the rider so
  // the bike never floats in dead black.
  const riderX = lerp(P * 0.2, P * 0.8, clamp(u / 6, 0, 1));
  const pool = ctx.createRadialGradient(riderX, ROAD_Y, 8, riderX, ROAD_Y, 190);
  pool.addColorStop(0, 'rgba(120,224,244,0.30)');
  pool.addColorStop(0.5, 'rgba(34,211,238,0.10)');
  pool.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = pool;
  ctx.fillRect(riderX - 200, ROAD_Y - 40, 400, 120);
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,232,250,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-8, ROAD_Y); ctx.lineTo(P + 8, ROAD_Y); ctx.stroke();
  ctx.strokeStyle = 'rgba(34,211,238,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-8, ROAD_Y + 2.5); ctx.lineTo(P + 8, ROAD_Y + 2.5); ctx.stroke();
  // Scattered server-pad clusters below the causeway: dark field punctuated
  // by bright pads and status LEDs (variance, not uniform lift).
  for (let i = 0; i < 40; i++) {
    const x = hash(i, 301) * P;
    const y = ROAD_Y + 18 + hash(i, 302) * (P - ROAD_Y - 30);
    const lit = hash(i, Math.floor(u * 2), 303) % 100 / 100;
    const warm = hash(i, 304) > 0.8;
    ctx.fillStyle = warm
      ? `rgba(245,158,11,${(0.12 + lit * 0.3).toFixed(3)})`
      : `rgba(34,211,238,${(0.10 + lit * 0.26).toFixed(3)})`;
    const s3 = 2 + hash(i, 305) * 3;
    ctx.fillRect(x, y, s3, s3 * 0.6);
    if (hash(i, 306) > 0.75) {
      ctx.fillStyle = `rgba(160,235,250,${(0.2 + lit * 0.3).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x + s3 / 2, y - 2, 1.4, 0, TAU); ctx.fill();
    }
  }
  // Under-road light pulses: bright dashes sliding beneath the causeway
  const pxU = ((u * 260) % (P + 400)) - 200;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ug = ctx.createLinearGradient(pxU - 90, 0, pxU + 90, 0);
  ug.addColorStop(0, 'rgba(34,211,238,0)');
  ug.addColorStop(0.5, 'rgba(80,220,244,0.20)');
  ug.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = ug;
  ctx.fillRect(pxU - 90, ROAD_Y + 40, 180, 5);
  ctx.restore();
  // A slow energy pulse sliding along the rail, tied to panel time only.
  const px = ((u * 220) % (P + 400)) - 200;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pg = ctx.createLinearGradient(px - 120, 0, px + 120, 0);
  pg.addColorStop(0, 'rgba(34,211,238,0)');
  pg.addColorStop(0.5, 'rgba(160,235,250,0.28)');
  pg.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(px - 120, ROAD_Y - 3, 240, 6);
  ctx.restore();
}

// --- Crisp instrument badge, mid-right ---------------------------------------
function drawBadge(ctx) {
  const x = P * 0.655, y = P * 0.575, w = P * 0.26, h = P * 0.20;
  // Dark card with 1u cyan border and corner registration marks
  ctx.fillStyle = 'rgba(9,15,25,0.92)';
  ctx.fillRect(x, y, w, h);
  // faint halo so the card sits IN the slate instead of floating on black
  ctx.save();
  const bg2 = ctx.createRadialGradient(x + w * 0.5, y + h * 0.5, h * 0.2, x + w * 0.5, y + h * 0.5, w * 0.85);
  bg2.addColorStop(0, 'rgba(34,211,238,0.07)');
  bg2.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = bg2;
  ctx.fillRect(x - w * 0.4, y - h * 0.6, w * 1.8, h * 2.2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(34,211,238,0.85)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(34,211,238,0.4)';
  const c = 9;
  [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([px, py, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(px + sx * c, py);
    ctx.lineTo(px, py);
    ctx.lineTo(px, py + sy * c);
    ctx.stroke();
  });
  // Hairline inner rule + tick strip
  ctx.strokeStyle = 'rgba(96,148,192,0.3)';
  ctx.beginPath();
  ctx.moveTo(x + 16, y + h * 0.52);
  ctx.lineTo(x + w - 16, y + h * 0.52);
  ctx.stroke();
  for (let k = 0; k < 12; k++) {
    ctx.strokeStyle = k % 3 === 0 ? 'rgba(245,158,11,0.55)' : 'rgba(96,148,192,0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 18 + k * (w - 36) / 11, y + h - 18);
    ctx.lineTo(x + 18 + k * (w - 36) / 11, y + h - (k % 3 === 0 ? 26 : 22));
    ctx.stroke();
  }
  // Inscribed type: crisp (low erosion gap), cool ink on dark card
  stampInscribedText(ctx, {
    text: '稀疏激活', x: x + 30, y: y + h * 0.30, size: 30, seed: 404,
    vertical: false, color: '#bfe3f2', alpha: 0.95, gap: 0.12, bleed: 0.4,
    composite: 'source-over',
  });
  stampInscribedText(ctx, {
    text: '35B-A3B · 二〇二六', x: x + 22, y: y + h * 0.66, size: 12, seed: 405,
    vertical: false, color: '#a8cde8', alpha: 0.95, gap: 0.16, bleed: 0.3,
    composite: 'source-over', advance: 14,
  });
  // Cinnabar activation seal, top-right beside the title. multiply would
  // crush it to black on the dark card, so paste it opaque.
  stampSeal(ctx, '激活', x + w - 34, y + h * 0.30, 36, 406,
    { composite: 'source-over', alpha: 0.95 });
}

export { drawArcs, drawTelemetry, drawTraceField, drawRoad, drawBadge };
