// Impasto-era rider pass: a dab halo laid behind the flat-styled bird so the
// rig reads as painted INTO the impasto panel instead of a sticker on top.
// Pure function of pose + stable seed; no state, no clocks.
import { TAU, rng, lerp } from '../kit/math.js';
import { impastoDab } from '../kit/brushes.js';
import { GEOM } from '../rig/pelican.js';

const HALO_PAL = [
  ['#274ba8', '#7fa3e8', '#101f56'],  // lit cobalt
  ['#0d9488', '#52cabb', '#065b53'],  // turquoise
  ['#e8d27a', '#fff6cf', '#c99a10'],  // cadmium glint
];

const R = Math.round;

// dabs: [x, y, ang, len, wid, palIndex] in rig space (bird origin at bb-road).
let table = null;
function haloDabs() {
  if (table) return table;
  const r = rng(3311);
  const blobs = [
    // body shell
    { c: GEOM.bodyC, rx: GEOM.bodyRx + 12, ry: GEOM.bodyRy + 14, n: 44, dir: 'ellipse' },
    // head
    { c: GEOM.headC, rx: GEOM.headR + 11, ry: GEOM.headR + 11, n: 14, dir: 'ellipse' },
    // neck: sample along a straight segment base->head
    { a: GEOM.neckBase, b: GEOM.headC, off: 13, n: 16, dir: 'line', rad: 8 },
    // tail sweep
    { c: [GEOM.bodyC[0] - GEOM.bodyRx * 0.9, GEOM.bodyC[1] + 6], rx: 36, ry: 18, n: 12, dir: 'ellipse' },
    // pouch arc: dabs under the bill line
    { a: GEOM.billBase, b: GEOM.billTip, off: 26, n: 12, dir: 'line', rad: 7 },
    // wheel halos: dabs just OUTSIDE the rim circle, tangent-aligned
    { c: GEOM.rearWheel, rr: GEOM.wheelR + 14, n: 18, dir: 'ring' },
    { c: GEOM.frontWheel, rr: GEOM.wheelR + 14, n: 18, dir: 'ring' },
    // chainring ring so the drivetrain zone reads as painted, not eaten
    { c: GEOM.bb, rr: 24, n: 8, dir: 'ring' },
  ];
  table = [];
  for (const bl of blobs) {
    for (let i = 0; i < bl.n; i++) {
      const a = (i / bl.n) * TAU + r() * 0.5;
      let x, y, ang;
      if (bl.dir === 'line') {
        const k = (i + 0.5) / bl.n;
        x = bl.a[0] + (bl.b[0] - bl.a[0]) * k;
        y = bl.a[1] + (bl.b[1] - bl.a[1]) * k;
        // offset perpendicular, alternating sides
        const dx = bl.b[0] - bl.a[0], dy = bl.b[1] - bl.a[1];
        const dl = Math.hypot(dx, dy) || 1;
        const side = i % 2 === 0 ? 1 : -1;
        x += (-dy / dl) * bl.off * side;
        y += (dx / dl) * bl.off * side;
        ang = Math.atan2(dy, dx);
      } else if (bl.dir === 'ring') {
        x = bl.c[0] + Math.cos(a) * bl.rr;
        y = bl.c[1] + Math.sin(a) * bl.rr;
        ang = a + Math.PI / 2;
      } else {
        x = bl.c[0] + Math.cos(a) * bl.rx;
        y = bl.c[1] + Math.sin(a) * bl.ry;
        ang = a + Math.PI / 2 + (r() - 0.5) * 0.4;
      }
      const roll = r();
      const pal = roll > 0.88 ? 2 : roll > 0.55 ? 0 : 1;
      table.push({
        x, y, ang,
        len: 13 + r() * 9, wid: 5 + r() * 3.5, pal,
      });
    }
  }
  return table;
}

// ctx is already in rig space (caller applies translate/scale).
export function drawRiderHalo(ctx, wind = 0) {
  const dabs = haloDabs();
  ctx.save();
  for (let i = 0; i < dabs.length; i++) {
    const d = dabs[i];
    const [base, light, dark] = HALO_PAL[d.pal];
    const sway = Math.sin(i * 1.7 + wind * 5) * 0.1;
    impastoDab(ctx, d.x, d.y, d.ang + sway, d.len, d.wid, base, light, dark);
  }
  ctx.restore();
  void R;
}
// --- Dab-textured fill painted INTO the rider's silhouette AFTER the rig ---
// The halo surrounds the bird; these dabs lie on top of the wash fill inside
// body/neck/head so the bird's own surface carries the impasto medium instead
// of reading as flat vector line-art pasted over a painted sky (critic D5).
// Palette matches the night sky's lit side so the bird reads moonlit paint.
const BODY_PAL = [
  ['#c9d4ee', '#f4f0dc', '#5f6f9e'],  // moonlit cream body
  ['#8fa3d4', '#d8e2f4', '#3d4f86'],  // cool shadow side
  ['#e8d27a', '#fff6cf', '#c99a10'],  // cadmium glint
];
let bodyTable = null;
function bodyDabs() {
  if (bodyTable) return bodyTable;
  const r = rng(7723);
  bodyTable = [];
  // body shell interior: dabs aligned with the body's long axis
  for (let i = 0; i < 52; i++) {
    const a = r() * TAU, rr = Math.sqrt(r());
    const x = GEOM.bodyC[0] + Math.cos(a) * GEOM.bodyRx * 0.82 * rr;
    const y = GEOM.bodyC[1] + Math.sin(a) * GEOM.bodyRy * 0.8 * rr;
    const roll = r();
    bodyTable.push({ x, y, ang: GEOM.bodyRot + (r() - 0.5) * 0.5,
      len: 14 + r() * 10, wid: 6 + r() * 4,
      pal: roll > 0.9 ? 2 : roll > 0.55 ? 0 : 1 });
  }
  // neck: dabs marching up the S-curve
  for (let i = 0; i < 16; i++) {
    const k = (i + 0.5) / 16;
    const x = lerp(GEOM.neckBase[0] - 4, GEOM.headC[0], k) + (r() - 0.5) * 7;
    const y = lerp(GEOM.neckBase[1], GEOM.headC[1] + 14, k) + (r() - 0.5) * 7;
    bodyTable.push({ x, y, ang: -1.1 + (r() - 0.5) * 0.5,
      len: 10 + r() * 7, wid: 4.5 + r() * 3, pal: r() > 0.85 ? 2 : 0 });
  }
  // folded wing: dabs following the wing's teardrop sweep on the body's side
  for (let i = 0; i < 14; i++) {
    const k = i / 13;
    const x = GEOM.bodyC[0] + 26 - k * 58 + (r() - 0.5) * 8;
    const y = GEOM.bodyC[1] - 14 + Math.sin(k * Math.PI) * -6 + (r() - 0.5) * 8;
    bodyTable.push({ x, y, ang: GEOM.bodyRot - 0.15 + (r() - 0.5) * 0.4,
      len: 12 + r() * 8, wid: 5 + r() * 3, pal: r() > 0.88 ? 2 : r() > 0.5 ? 0 : 1 });
  }
  // head crown
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.0 + r() * 1.0);
    bodyTable.push({ x: GEOM.headC[0] + Math.cos(a) * GEOM.headR * 0.6,
      y: GEOM.headC[1] + Math.sin(a) * GEOM.headR * 0.6,
      ang: a + Math.PI / 2 + (r() - 0.5) * 0.4,
      len: 6 + r() * 4, wid: 3 + r() * 2, pal: 0 });
  }
  return bodyTable;
}

// ctx is already in rig space (caller applies translate/scale). Draw AFTER
// the rig so dabs sit on the wash fill; clipped per-part by placement only
// (no clip needed: dabs are placed inside the silhouette by construction).
export function drawRiderDabs(ctx, wind = 0) {
  const dabs = bodyDabs();
  ctx.save();
  // silhouette mask: body ellipse + neck/head circles. Dabs are placed
  // inside by construction, but the clip guarantees none escapes onto the
  // sky or the bike (critic D5 floating-fleck finding).
  ctx.beginPath();
  ctx.ellipse(GEOM.bodyC[0], GEOM.bodyC[1], GEOM.bodyRx - 2, GEOM.bodyRy - 2, GEOM.bodyRot, 0, TAU);
  ctx.ellipse(GEOM.headC[0], GEOM.headC[1], GEOM.headR + 2, GEOM.headR + 2, 0, 0, TAU);
  const nb = GEOM.neckBase, nh = GEOM.headC;
  const ndx = nh[0] - nb[0], ndy = nh[1] - nb[1],ndl = Math.hypot(ndx, ndy) || 1;
  for (let k = 0; k <= 6; k++) {
    const tt = k / 6;
    ctx.moveTo(nb[0] + ndx * tt + 7, nb[1] + ndy * tt);
    ctx.arc(nb[0] + ndx * tt, nb[1] + ndy * tt, 8, 0, TAU);
  }
  ctx.clip();
  for (let i = 0; i < dabs.length; i++) {
    const d = dabs[i];
    const [base, light, dark] = BODY_PAL[d.pal];
    const sway = Math.sin(i * 2.1 + wind * 4) * 0.08;
    impastoDab(ctx, d.x, d.y, d.ang + sway, d.len, d.wid, base, light, dark);
  }
  ctx.restore();
}
