// Act I · Archaeological cold-open (t = 0..3.5s): a dark museum examination
// table under a warm spotlight. Three framed fragments — 4000 BCE sandstone,
// 1690 CE xuan paper, 1889 CE impasto canvas — illuminate in sequence; a brass
// caliper arc sweeps across them and locks onto their identical R=62 wheel
// geometry; a serif epigraph closes the act before the dissolve into the ride.
import { clamp, lerp, smoothstep, rng, TAU } from './kit/math.js';
import { mkCanvas, bake } from './kit/bake.js';
import { impastoDab } from './kit/brushes.js';
import { INTRO_END, STAGE_W, STAGE_H } from './beat/timeline.js';

const INK_SERIF = '"Songti SC", "Noto Serif CJK SC", serif';

// --- fragment canvases (baked once) -----------------------------------------
// Left: cracked ochre sandstone shard with an ancient curved wheel track.
function shardCanvas() {
  return bake('intro-shard', 420, 340, (ctx, W, H) => {
    const r = rng(4001);
    // Shard body: irregular polygon of sun-baked ochre rock.
    ctx.beginPath();
    const pts = [[0.06, 0.3], [0.2, 0.08], [0.52, 0.02], [0.84, 0.12], [0.98, 0.4],
      [0.9, 0.78], [0.66, 0.97], [0.3, 0.92], [0.08, 0.66]];
    pts.forEach(([px, py], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, px * W, py * H));
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#c08048'); g.addColorStop(0.55, '#a86c38'); g.addColorStop(1, '#7d4a26');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    for (let i = 0; i < 900; i++) {
      const v = r();
      ctx.fillStyle = v > 0.5 ? `rgba(226,182,120,${0.05 + r() * 0.1})` : `rgba(70,38,18,${0.05 + r() * 0.1})`;
      ctx.fillRect(r() * W, r() * H, 1.4, 1.4);
    }
    // cracks
    for (let c = 0; c < 5; c++) {
      ctx.strokeStyle = 'rgba(52,28,12,0.5)'; ctx.lineWidth = 1.4 + r() * 1.4;
      let x = r() * W, y = 0;
      ctx.beginPath(); ctx.moveTo(x, y);
      while (y < H) { x += (r() - 0.5) * 60; y += 20 + r() * 40; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // the ancient curved wheel track: a double groove arc pecked into the face
    ctx.strokeStyle = 'rgba(46,24,10,0.85)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(W * 0.1, H * 1.5, H * 1.28, -1.35, -0.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,190,130,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W * 0.1 - 3, H * 1.5 + 3, H * 1.28, -1.35, -0.6); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(30,16,6,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, px * W, py * H));
    ctx.closePath(); ctx.stroke();
  });
}

// Centre: fibrous xuan-paper fragment with wet-ink spokes and a Bada upturned eye.
function paperCanvas() {
  return bake('intro-paper', 420, 340, (ctx, W, H) => {
    const r = rng(1690);
    // Torn sheet: jittered rectangle with ragged edges.
    ctx.beginPath();
    ctx.moveTo(6, 10);
    for (let x = 6; x < W - 6; x += 26) ctx.lineTo(x + r() * 10, 6 + r() * 12);
    for (let y = 10; y < H - 6; y += 26) ctx.lineTo(W - 6 - r() * 10, y + r() * 8);
    for (let x = W - 6; x > 6; x -= 26) ctx.lineTo(x - r() * 10, H - 6 - r() * 10);
    for (let y = H - 6; y > 10; y -= 26) ctx.lineTo(6 + r() * 10, y - r() * 8);
    ctx.closePath();
    ctx.fillStyle = '#ece5d3'; ctx.fill();
    ctx.save(); ctx.clip();
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(196,184,158,0.14)' : 'rgba(255,252,240,0.16)';
      ctx.fillRect(r() * W, r() * H, 1.6, 1.2);
    }
    for (let i = 0; i < 160; i++) {
      const x = r() * W, y = r() * H, ang = (r() - 0.5) * 0.7;
      ctx.strokeStyle = `rgba(150,138,110,${0.08 + r() * 0.1})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * (10 + r() * 30), y + Math.sin(ang) * (10 + r() * 30));
      ctx.stroke();
    }
    // Wet-ink wheel spokes, upper left of the sheet.
    ctx.strokeStyle = 'rgba(35,34,39,0.88)'; ctx.lineCap = 'round';
    const wx = W * 0.34, wy = H * 0.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + Math.cos(a) * 40, wy + Math.sin(a) * 40,
        wx + Math.cos(a) * 72, wy + Math.sin(a) * 72);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(wx, wy, 74, 0, TAU); ctx.stroke();
    // The Bada upturned eye, lower right of the sheet.
    const ex = W * 0.72, ey = H * 0.62;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(ex, ey, 42, 26, -0.12, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(35,34,39,0.9)';
    ctx.beginPath(); ctx.arc(ex + 6, ey - 14, 7, 0, TAU); ctx.fill();  // pupil at upper rim
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ex - 40, ey - 18);
    ctx.quadraticCurveTo(ex, ey - 44, ex + 44, ey - 20); ctx.stroke();
    ctx.restore();
  });
}

// Right: thick cobalt/gold impasto canvas fragment with a pedal-crank vortex.
function canvasFragment() {
  return bake('intro-impasto', 420, 340, (ctx, W, H) => {
    const r = rng(1889);
    ctx.fillStyle = '#16264c'; ctx.fillRect(0, 0, W, H);
    // woven tooth
    for (let y = 0; y < H; y += 3) {
      ctx.strokeStyle = `rgba(24,38,70,${0.3 + r() * 0.2})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y + r()); ctx.lineTo(W, y + r()); ctx.stroke();
    }
    // cobalt field dabs
    for (let i = 0; i < 420; i++) {
      const [base, light, dark] = ['#1d4ed8', '#7fa6f2', '#160f24'];
      impastoDab(ctx, r() * W, r() * H, (r() - 0.5) * 0.8, 16 + r() * 14, 6 + r() * 4,
        r() > 0.8 ? '#0d9488' : base, light, dark);
    }
    // pedal-crank vortex: concentric gold dabs swirling around a crank centre
    const cx = W * 0.5, cy = H * 0.5;
    for (let ring = 0; ring < 7; ring++) {
      const rad = 14 + ring * 17;
      const n = 8 + ring * 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.5;
        impastoDab(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, a + Math.PI / 2,
          10 + r() * 5, 5 + r() * 3,
          ring < 2 ? '#facc15' : '#e8d27a', '#fff6cf', '#c99a10');
      }
    }
    // crank arm through the centre
    impastoDab(ctx, cx, cy, 0.7, 54, 8, '#facc15', '#fff6cf', '#c99a10');
    // torn canvas edges: dark deckled border
    ctx.strokeStyle = 'rgba(8,12,24,0.9)'; ctx.lineWidth = 8;
    ctx.strokeRect(2, 2, W - 4, H - 4);
  });
}

// --- epigraph: crisp high-contrast serif lines (clean, not eroded) -----------
let epigraph = null;
function epigraphCanvas() {
  if (epigraph) return epigraph;
  epigraph = mkCanvas(1500, 190);
  const g = epigraph.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `500 56px ${INK_SERIF}`;
  g.fillStyle = '#f2ead8';
  g.fillText('艺术史上一直有七个无法解释的巧合。', 750, 52);
  g.font = `500 46px ${INK_SERIF}`;
  g.fillStyle = '#dfc07a';
  g.fillText('直到我们复原了六千年前的第一道车辙。', 750, 138);
  return epigraph;
}

// --- frame helper: dark frame + mat + lit fragment --------------------------
function drawFragment(ctx, x, y, w, h, canvas, light) {
  // frame
  const fg = ctx.createLinearGradient(x, y, x, y + h);
  fg.addColorStop(0, '#3a2f1e'); fg.addColorStop(0.5, '#6e5838'); fg.addColorStop(1, '#241d12');
  ctx.fillStyle = fg;
  ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
  ctx.strokeStyle = 'rgba(216,180,112,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 16, y - 16, w + 32, h + 32);
  ctx.fillStyle = '#14100a';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.globalAlpha = light;
  ctx.drawImage(canvas, x, y, w, h);
  ctx.globalAlpha = 1;
  // museum light pooling on the fragment
  const sp = ctx.createRadialGradient(x + w / 2, y + h * 0.24, w * 0.05, x + w / 2, y + h * 0.4, w * 0.75);
  sp.addColorStop(0, `rgba(255,236,190,${0.2 * light})`);
  sp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sp;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  // era tag under each frame
  ctx.fillStyle = 'rgba(190,160,110,0.85)';
  ctx.textAlign = 'center';
  ctx.font = `500 21px ${INK_SERIF}`;
}

const ERAS = ['4000 BCE', '1690 CE', '1889 CE'];

function drawIntro(ctx, t) {
  // Dark examination table backdrop.
  ctx.fillStyle = '#0b0907';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // warm spotlight cone from above
  const spot = ctx.createRadialGradient(STAGE_W / 2, -260, 120, STAGE_W / 2, 430, 1150);
  spot.addColorStop(0, 'rgba(120,96,58,0.34)');
  spot.addColorStop(0.5, 'rgba(70,56,34,0.16)');
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // examination table surface
  const tbl = ctx.createLinearGradient(0, 760, 0, STAGE_H);
  tbl.addColorStop(0, '#1a150e'); tbl.addColorStop(0.12, '#241d12'); tbl.addColorStop(1, '#0e0b07');
  ctx.fillStyle = tbl;
  ctx.fillRect(0, 760, STAGE_W, STAGE_H - 760);
  ctx.strokeStyle = 'rgba(216,180,112,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 760); ctx.lineTo(STAGE_W, 760); ctx.stroke();

  // three fragments, each illuminating on its beat (0.0 / 0.45 / 0.9)
  const fw = 420, fh = 340, fy = 200, gapC = 560;
  const x0 = STAGE_W / 2 - gapC;
  const canvases = [shardCanvas(), paperCanvas(), canvasFragment()];
  for (let i = 0; i < 3; i++) {
    const beat = i * 0.45;
    const light = 0.12 + 0.88 * smoothstep(beat, beat + 0.3, t);
    const cx = x0 + i * gapC;
    drawFragment(ctx, cx, fy, fw, fh, canvases[i], light);
    ctx.fillStyle = `rgba(222,196,146,${light})`;
    ctx.fillText(ERAS[i], cx + fw / 2, fy + fh + 48);
  }

  // Brass caliper arc: sweeps across all three from t=1.2, locking R=62.
  // The caliper travels with the sweep: its final rest position sits in the
  // dark table band under the epigraph, never crossing a fragment or caption.
  const sweep = smoothstep(1.2, 1.75, t);
  if (sweep > 0) {
    ctx.save();
    ctx.globalAlpha = sweep;
    const ax = lerp(x0 - 340, STAGE_W / 2 - 150, sweep);   // beam left end
    const ay = 892;                                        // beam centreline
    // the caliper: horizontal brass rule resting on the table band, slider
    // head near the left, vernier ticks along the beam, jaws at the right end
    const bg = ctx.createLinearGradient(0, ay - 6, 0, ay + 6);
    bg.addColorStop(0, '#5e4a26'); bg.addColorStop(0.5, '#e8cd8a'); bg.addColorStop(1, '#4a3a1c');
    ctx.fillStyle = bg;
    ctx.fillRect(ax, ay - 5, 300, 10);
    ctx.fillStyle = '#d8bc8a';
    ctx.fillRect(ax + 8, ay - 16, 22, 32);
    ctx.fillStyle = 'rgba(46,36,18,0.9)';
    for (let i = 0; i < 7; i++) ctx.fillRect(ax + 48 + i * 34, ay - 3, 1.8, 6);
    // fixed jaw at the right end, pointing up
    ctx.fillRect(ax + 292, ay - 30, 8, 30);
    // jaws hugging an implied wheel at the centre fragment
    const lock = smoothstep(1.55, 1.85, t);
    const wheelX = x0 + gapC + 420 * 0.34, wheelY = fy + 340 * 0.4;
    if (lock > 0) {
      // caliper jaws: two brass blades clamping the wheel's top and bottom
      ctx.fillStyle = `rgba(216,188,138,${0.9 * lock})`;
      ctx.fillRect(wheelX - 60, wheelY - 85, 120, 7);
      ctx.fillRect(wheelX - 60, wheelY + 78, 120, 7);
      ctx.strokeStyle = `rgba(240,216,150,${0.85 * lock})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(wheelX, wheelY, 78, 0, TAU); ctx.stroke();
      // measure label on a dark brass card under the beam, clear of art
      const lbl = 'R = 62.0 · 吻合';
      ctx.font = `500 30px ui-monospace, "SF Mono", monospace`;
      ctx.textAlign = 'left';
      const lw = ctx.measureText(lbl).width;
      const lx = ax + 60, ly = ay + 34;
      ctx.fillStyle = `rgba(20,15,8,${0.9 * lock})`;
      ctx.beginPath(); ctx.roundRect(lx - 14, ly - 6, lw + 28, 52, 5); ctx.fill();
      ctx.strokeStyle = `rgba(216,180,112,${0.6 * lock})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = `rgba(240,216,150,${lock})`;
      ctx.fillText(lbl, lx, ly + 30);
    }
    ctx.restore();
  }

  // Epigraph: fades in 1.4 → 3.5.
  const epi = smoothstep(1.4, 1.9, t);
  if (epi > 0) {
    ctx.save();
    ctx.globalAlpha = epi;
    ctx.drawImage(epigraphCanvas(), STAGE_W / 2 - 750, 640);
    ctx.restore();
  }
}

// Smooth 0.35s cross-dissolve into the gallery ride (handled by the caller,
// which fades this layer out while the world fades in).
export function introAlpha(t) {
  return 1 - smoothstep(INTRO_END - 0.35, INTRO_END, t);
}

export function drawIntroLayer(ctx, t) {
  if (t >= INTRO_END) return;
  drawIntro(ctx, t);
}