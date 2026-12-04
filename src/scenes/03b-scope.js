// Scene 03b · 示波器实验室 (t = 0..6s panel-local u). 1950 CRT X-Y oscilloscope:
// a luminous phosphor trace morphs a plain sine into a rotating 3:4 Lissajous
// knot as the pelican sprints, sparks arcing from its wheels, LOCK lamp amber.
import { smoothstep, rng, TAU } from '../kit/math.js';
import { makeCrtScreen } from '../kit/substrates.js';
import { bake } from '../kit/bake.js';
import { stampInscribedText } from '../kit/stamps.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const BZ = 70;                          // gunmetal bezel thickness on all edges
const SCREEN = P - BZ * 2;              // CRT screen square (860), inset by bezel
const PHI0 = 1.9;                       // sine->Lissajous phase blend origin
const LAMP_GREEN = '61,255,134';
const LAMP_AMBER = '245,166,35';
const PHOS = '61,255,134';              // phosphor green RGB

function init(_K) {}

// Sprint feel while the harmonic lock engages; fully neutral at u=0 and u=6.
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const pulse = smoothstep(1.7, 2.15, u) * (1 - smoothstep(4.0, 4.5, u));
  m.wind = 0.42 * pulse;
  const eye = smoothstep(1.8, 2.2, u) * (1 - smoothstep(4.0, 4.45, u));
  m.eye = eye > 0.5 ? 'wide' : 'normal';
  return m;
}

// --- Static gunmetal bezel, rotary dials, engraved labels (baked once) -------
function dial(ctx, cx, cy, rad, seed) {
  // brushed bezel ring
  const ring = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
  ring.addColorStop(0, '#3a3f44');
  ring.addColorStop(0.5, '#5a6066');
  ring.addColorStop(1, '#23272b');
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,14,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
  // knurled pointer skirt
  ctx.fillStyle = '#1a1d20';
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.62, 0, TAU); ctx.fill();
  // tick marks around the dial
  ctx.strokeStyle = 'rgba(200,204,208,0.55)';
  const r = rng(seed);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r0 = rad * 0.72, r1 = rad * 0.92;
    ctx.lineWidth = i % 3 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  // pointer knob with a set-screw dimple, angle from seed
  const ang = -Math.PI * 0.75 + r() * Math.PI * 1.5;
  ctx.strokeStyle = '#c8ccd0'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * rad * 0.58, cy + Math.sin(ang) * rad * 0.58);
  ctx.stroke();
  ctx.fillStyle = '#2a2d30';
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.16, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(200,204,208,0.35)';
  ctx.beginPath(); ctx.arc(cx - rad * 0.05, cy - rad * 0.05, rad * 0.06, 0, TAU); ctx.fill();
}

function scopeBezel() {
  return bake('scope-bezel', P, P, (ctx) => {
    // Four brushed gunmetal bars around the edge. Vertical gradient reads as a
    // lit metal strip; horizontal grain lines give the brushed direction.
    const r = rng(1403);
    const bar = (x, y, w, h, vertical) => {
      const g = vertical
        ? ctx.createLinearGradient(x, 0, x + w, 0)
        : ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#2a2d30');
      g.addColorStop(0.5, '#4a4f54');
      g.addColorStop(1, '#1c1f22');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // brushed grain: fine parallel streaks along the long axis
      const n = 90;
      ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        const v = r();
        ctx.strokeStyle = v > 0.5
          ? `rgba(120,128,134,${(0.04 + v * 0.06).toFixed(3)})`
          : `rgba(12,14,16,${(0.05 + v * 0.06).toFixed(3)})`;
        if (vertical) {
          const gx = x + v * w;
          ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
        } else {
          const gy = y + v * h;
          ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
        }
      }
    };
    bar(0, 0, P, BZ, false);                 // top
    bar(0, P - BZ, P, BZ, false);            // bottom
    bar(0, 0, BZ, P, true);                  // left
    bar(P - BZ, 0, BZ, P, true);             // right
    // Inner chamfer: dark bevel lip where bezel meets the tube glass.
    ctx.strokeStyle = 'rgba(6,8,10,0.9)'; ctx.lineWidth = 6;
    ctx.strokeRect(BZ, BZ, SCREEN, SCREEN);
    ctx.strokeStyle = 'rgba(150,158,164,0.25)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(BZ - 3, BZ - 3, SCREEN + 6, SCREEN + 6);

    // Engraved top-bezel label + corner rivets.
    ctx.font = '600 22px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const engrave = (text, x, y, size) => {
      ctx.font = `600 ${size}px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillStyle = 'rgba(10,12,14,0.85)';
      ctx.fillText(text, x, y + 1.4);
      ctx.fillStyle = 'rgba(200,204,208,0.82)';
      ctx.fillText(text, x, y);
    };
    engrave('X-Y HARMONIC · 1950', P / 2, BZ * 0.5, 22);
    const rivet = (x, y) => {
      ctx.fillStyle = 'rgba(12,14,16,0.7)';
      ctx.beginPath(); ctx.arc(x, y + 1, 4.5, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(x - 1.4, y - 1.4, 0.5, x, y, 4.5);
      g.addColorStop(0, '#8f979d'); g.addColorStop(1, '#2a2d30');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 4.2, 0, TAU); ctx.fill();
    };
    for (const cx of [BZ * 0.5, P - BZ * 0.5]) {
      rivet(cx, BZ * 0.5); rivet(cx, P - BZ * 0.5);
    }

    // Bottom-edge control furniture: five rotary dials + a lamp housing + a
    // small vented grille, engraved captions beneath.
    const byC = P - BZ * 0.5;
    const dialXs = [150, 262, 738, 850];
    dialXs.forEach((dx, i) => dial(ctx, dx, byC, 26, 500 + i * 13));
    // captions under dials
    ctx.textAlign = 'center';
    const cap = (t, x) => engrave(t, x, P - 12, 12);
    cap('POSITION', 150); cap('HORIZONTAL', 262);
    cap('INTENSITY', 738); cap('FOCUS', 850);
    // central vent grille (the tube's speaker/vents) between the dials
    for (let i = 0; i < 7; i++) {
      const vx = P / 2 - 66 + i * 22;
      ctx.fillStyle = 'rgba(10,12,14,0.7)';
      ctx.fillRect(vx, byC - 16, 8, 32);
      ctx.fillStyle = 'rgba(120,128,134,0.18)';
      ctx.fillRect(vx, byC - 16, 8, 3);
    }
    // lamp housing plate (lamp glow is drawn live on top)
    ctx.fillStyle = 'rgba(14,16,18,0.85)';
    const lw = 118, lh = 40, lx = P / 2 - lw / 2, ly = BZ * 0.5 - lh / 2;
    ctx.strokeStyle = 'rgba(150,158,164,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(lx, ly, lw, lh, 6) : ctx.rect(lx, ly, lw, lh);
    ctx.fill(); ctx.stroke();
  });
}

// --- Live phosphor road line at y=800 ---------------------------------------
function drawRoadGlow(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const band = ctx.createLinearGradient(0, ROAD_Y - 26, 0, ROAD_Y + 26);
  band.addColorStop(0, 'rgba(61,255,134,0)');
  band.addColorStop(0.5, `rgba(${PHOS},0.16)`);
  band.addColorStop(1, 'rgba(61,255,134,0)');
  ctx.fillStyle = band;
  ctx.fillRect(BZ, ROAD_Y - 26, SCREEN, 52);
  // bright thin core line the rider rides along
  ctx.strokeStyle = `rgba(${PHOS},0.5)`; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(BZ, ROAD_Y); ctx.lineTo(P - BZ, ROAD_Y); ctx.stroke();
  ctx.strokeStyle = 'rgba(214,255,230,0.9)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(BZ, ROAD_Y); ctx.lineTo(P - BZ, ROAD_Y); ctx.stroke();
  ctx.restore();
}

// --- The trace: sine -> rotating 3:4 Lissajous, phosphor bloom --------------
function tracePoint(theta, morph, phi, amp) {
  const cx = P / 2, cy = P / 2;
  const sine = {
    x: cx + (theta / TAU - 0.5) * SCREEN * 0.9,
    y: cy + Math.sin(theta * 4 + PHI0) * amp * 0.6,
  };
  const lix = cx + Math.sin(3 * theta + phi) * amp;
  const liy = cy + Math.sin(4 * theta) * amp;
  return [
    lerpNum(sine.x, lix, morph),
    lerpNum(sine.y, liy, morph),
  ];
}
const lerpNum = (a, b, t) => a + (b - a) * t;

function drawTrace(ctx, u) {
  const morph = smoothstep(1.7, 4.5, u);
  const phi = PHI0 + (u - 1.7) * 0.9 * smoothstep(1.7, 4.5, u) + u * 0.12;
  const amp = SCREEN * (0.16 + 0.22 * morph);
  const N = 260;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * TAU;
    pts.push(tracePoint(th, morph, phi, amp));
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // soft under-glow: wide translucent green stroke (additive bloom)
  strokePath(ctx, pts, 16, `rgba(${PHOS},0.10)`);
  strokePath(ctx, pts, 9, `rgba(${PHOS},0.22)`);
  strokePath(ctx, pts, 4.5, `rgba(${PHOS},0.5)`);
  // bright thin core
  strokePath(ctx, pts, 2, `rgba(198,255,220,0.96)`);
  // travelling beam head-pulse along the trace
  const head = Math.floor(((u * 0.6) % 1) * N);
  const hp = pts[head];
  const g = ctx.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 26);
  g.addColorStop(0, `rgba(${PHOS},0.9)`);
  g.addColorStop(1, `rgba(${PHOS},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(hp[0], hp[1], 26, 0, TAU); ctx.fill();
  ctx.restore();
}

function strokePath(ctx, pts, w, style) {
  ctx.strokeStyle = style; ctx.lineWidth = w;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// --- Electrostatic sparks from the rider's wheels into the trace ------------
function drawSparks(ctx, u) {
  const active = smoothstep(1.7, 2.05, u) * (1 - smoothstep(4.15, 4.5, u));
  if (active <= 0.001) return;
  const prog = u / 6;                     // rider sweeps left->right across panel
  const rx = P * (0.06 + prog * 0.86);
  const wy = ROAD_Y;                      // wheels sit on the phosphor road
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const NARC = 5;
  for (let a = 0; a < NARC; a++) {
    const seed = 900 + a * 27;
    const flick = Math.floor(u * 14 + a * 3);   // deterministic re-route each step
    const r = rng(hashSeed(seed, flick));
    // arc endpoint climbs into the trace region above the wheel
    const tx = rx + (r() - 0.5) * 240;
    const ty = P * 0.42 + r() * (P * 0.28);
    const segs = 7;
    const jit = 26 * active;
    ctx.beginPath();
    ctx.moveTo(rx + (r() - 0.5) * 30, wy - 6);
    for (let s = 1; s <= segs; s++) {
      const f = s / segs;
      const mx = rx + (tx - rx) * f + (r() - 0.5) * jit * (1 - f * 0.4);
      const my = (wy - 6) + (ty - (wy - 6)) * f + (r() - 0.5) * jit;
      ctx.lineTo(mx, my);
    }
    // glow pass + core pass
    ctx.strokeStyle = `rgba(${PHOS},${(0.22 * active).toFixed(3)})`; ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(214,255,230,${(0.9 * active).toFixed(3)})`; ctx.lineWidth = 1.6;
    ctx.stroke();
    // spark bloom at the wheel origin
    const gg = ctx.createRadialGradient(rx, wy - 6, 0, rx, wy - 6, 34);
    gg.addColorStop(0, `rgba(${PHOS},${(0.7 * active).toFixed(3)})`);
    gg.addColorStop(1, `rgba(${PHOS},0)`);
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(rx, wy - 6, 34, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
const hashSeed = (a, b) => (Math.imul(a, 2654435761) ^ Math.imul(b, 40503) >>> 0);

// --- LOCK indicator lamp (top-centre plate): green -> bright amber ----------
function drawLamp(ctx, u) {
  const lock = smoothstep(3.5, 4.5, u);
  const cx = P / 2, cy = BZ * 0.5;
  // colour ramp green->amber
  const mix = (g, a) => Math.round(g + (a - g) * lock);
  const cr = mix(61, 245), cg = mix(255, 166), cb = mix(134, 35);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rad = 15 + lock * 4;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 34 + lock * 20);
  glow.addColorStop(0, `rgba(${cr},${cg},${cb},${(0.55 + lock * 0.4).toFixed(3)})`);
  glow.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 34 + lock * 20, 0, TAU); ctx.fill();
  // lamp glass dome
  const dome = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, rad);
  dome.addColorStop(0, 'rgba(255,255,255,0.9)');
  dome.addColorStop(0.4, `rgba(${cr},${cg},${cb},0.95)`);
  dome.addColorStop(1, `rgba(${Math.round(cr * 0.4)},${Math.round(cg * 0.4)},${Math.round(cb * 0.4)},0.95)`);
  ctx.fillStyle = dome;
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.fill();
  ctx.restore();
  // LOCK label lights up beside the lamp once locked
  const la = 0.15 + lock * 0.85;
  ctx.save();
  ctx.font = '600 15px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(${cr},${cg},${cb},${la.toFixed(3)})`;
  ctx.fillText('LOCK', cx + 30, cy + 1);
  ctx.restore();
}

function render(ctx, u, info) {
  void info;
  ctx.drawImage(makeCrtScreen(P, P, 1403), 0, 0);
  drawRoadGlow(ctx);
  drawTrace(ctx, u);
  drawSparks(ctx, u);
  // static instrument furniture over the tube edges, then the live lamp.
  ctx.drawImage(scopeBezel(), 0, 0);
  drawLamp(ctx, u);
  // faceplate plaque (pale metal, source-over so it reads on the dark glass)
  stampInscribedText(ctx, {
    text: '示波器實驗室 · 一九五〇', x: P / 2, y: P - BZ * 0.5 - 40,
    size: 22, seed: 1550, vertical: false, color: '#c8ccd0',
    alpha: 0.9, gap: 0.24, composite: 'source-over',
  });
}

export default {
  id: 'scope',
  titleZh: '示波器实验室',
  eraZh: '一九五〇',
  eraLabel: '1950年',
  sceneKey: 'scope',
  riderStyle: {
    fillBody: true,
    ink: '#0e5a30', dark: '#0e5a30',
    wash: 'rgba(61,255,134,0.5)',
    rim: 'rgba(61,255,134,0.95)',
    bill: '#7dff9e', billDark: '#2fbf5e', pouch: '#a8ffcb',
    lineW: 2.2, rigWeight: 1.0,
  },
  mods, init, render,
};