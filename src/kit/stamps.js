// Medium-eroded stamps and inscriptions: brush-shear glyphs, dry-ink erosion,
// cinnabar seals. Split from brushes.js to keep each module under 420 lines.
import { rng, fbm, TAU } from './math.js';
import { mkCanvas, blurBuffer } from './bake.js';

// Glyph helper: draw text on offscreen canvas with per-glyph micro-jitter.
function glyphCanvas(text, size, seed) {
  const chars = [...text];
  const cw = Math.ceil(size * 1.35);
  const c = mkCanvas(cw * chars.length, Math.ceil(size * 1.6));
  const g = c.getContext('2d');
  const r = rng(seed);
  g.fillStyle = '#000';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  chars.forEach((ch, i) => {
    g.save();
    g.translate(cw * (i + 0.5), c.height / 2 + (r() - 0.5) * size * 0.07);
    g.rotate((r() - 0.5) * 0.06);
    // brush pressure: shear the glyph, then lay two offset passes so the
    // stroke weights vary like hand writing (heavier where the brush lands)
    const sh = (r() - 0.5) * 0.22;
    g.transform(1, 0, sh, 1, 0, 0);
    g.font = `${size}px "Songti SC", "STSong", "Noto Serif CJK SC", serif`;
    g.fillText(ch, 0, 0);
    g.globalAlpha = 0.55;
    g.fillText(ch, (r() - 0.5) * size * 0.09, (r() - 0.5) * size * 0.09);
    g.globalAlpha = 0.3;
    g.fillText(ch, (r() - 0.5) * size * 0.14, (r() - 0.5) * size * 0.12);
    g.globalAlpha = 1;
    g.restore();
  });
  return c;
}

// Eroded inscribed text: dry ink gaps via FBM alpha erosion + faint bleed, multiplied.
export function stampInscribedText(ctx, opts) {
  const {
    text, x, y, size = 30, seed = 5, vertical = true,
    color = '#26241f', alpha = 0.88, gap = 0.34, bleed = 0.7, advance,
    // Dark substrates (slate, night sky) need source-over: multiply would
    // erase light ink completely.
    composite = 'multiply',
  } = opts;
  const chars = [...text];
  const step = advance ?? size * 1.16;
  ctx.save();
  ctx.globalCompositeOperation = composite;
  chars.forEach((ch, i) => {
    // Per-glyph brush character: size jitter, shear and rotation from the seed
    // so no two glyphs share identical metrics (printed-type tell).
    const jr = rng(seed + i * 37);
    const jSize = size * (0.94 + jr() * 0.12);
    const shear = (jr() - 0.5) * 0.09;
    const tilt = (jr() - 0.5) * 0.05;
    const gc = glyphCanvas(ch, jSize, seed + i * 17);
    const px = vertical ? x : x + i * step;
    const py = vertical ? y + i * step : y;
    // Erosion mask: punch dry gaps with fbm
    const ec = mkCanvas(gc.width, gc.height);
    const e = ec.getContext('2d');
    e.drawImage(gc, 0, 0);
    e.globalCompositeOperation = 'destination-out';
    const img = e.getImageData(0, 0, ec.width, ec.height);
    const d = img.data;
    for (let yy = 0; yy < ec.height; yy++) {
      for (let xx = 0; xx < ec.width; xx++) {
        const n = fbm(xx * 0.09 + i * 31, yy * 0.09, seed + 91, 3);
        if (n < gap) d[(yy * ec.width + xx) * 4 + 3] = 0;
        else if (n < gap + 0.12) d[(yy * ec.width + xx) * 4 + 3] *= 0.45;
      }
    }
    e.putImageData(img, 0, 0);
    // Ink-bleed underlay via software blur (deterministic)
    if (bleed > 0) {
      const bc = mkCanvas(ec.width, ec.height);
      const bg = bc.getContext('2d');
      bg.drawImage(ec, 0, 0);
      bg.globalCompositeOperation = 'source-in';
      bg.fillStyle = color;
      bg.fillRect(0, 0, bc.width, bc.height);
      ctx.globalAlpha = alpha * 0.22 * bleed;
      ctx.drawImage(blurBuffer(bc, 1), Math.round(px - ec.width / 2), Math.round(py - ec.height / 2));
    }
    ctx.globalAlpha = alpha;
    // Tint via composite
    const tint = mkCanvas(ec.width, ec.height);
    const t = tint.getContext('2d');
    t.drawImage(ec, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = color;
    t.fillRect(0, 0, tint.width, tint.height);
    ctx.save();
    ctx.translate(px, py);
    ctx.transform(1, tilt, shear, 1, 0, 0);
    ctx.drawImage(tint, -ec.width / 2, -ec.height / 2);
    ctx.restore();
  });
  ctx.restore();
}

// Cinnabar seal stamp: carved text block with eroded paste texture.
export function stampSeal(ctx, text, x, y, size, seed, opts = {}) {
  const { composite = 'multiply', alpha = 0.9, border = true } = opts;
  const chars = [...text];
  const s = size;
  const c = mkCanvas(s, s);
  const g = c.getContext('2d');
  const r = rng(seed);
  g.fillStyle = '#000';
  // carved square border: the seal reads as a stamped block, not loose text
  if (border) {
    const inset = s * 0.06;
    g.lineWidth = Math.max(1.5, s * 0.055);
    g.strokeStyle = '#000';
    g.strokeRect(inset, inset, s - inset * 2, s - inset * 2);
    // erode the border corners so it looks stamped, not drawn
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++) {
      const ex = r() * s, ey = r() < 0.5 ? r() * inset * 2 : s - r() * inset * 2;
      g.beginPath(); g.arc(ex, ey, 0.6 + r() * s * 0.03, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Two chars stack vertically; one char centers
  const list = chars.length === 1 ? [chars[0]] : [chars[0], chars[1]];
  list.forEach((ch, i) => {
    g.save();
    g.translate(s / 2 + (r() - 0.5) * s * 0.03, list.length === 1 ? s / 2 : s * (0.27 + i * 0.46));
    g.rotate((r() - 0.5) * 0.08);
    g.font = `bold ${s * (list.length === 1 ? 0.72 : 0.42)}px "Songti SC", "STSong", "Noto Serif CJK SC", serif`;
    g.fillText(ch, 0, 0);
    g.restore();
  });
  // Erode the paste
  const img = g.getImageData(0, 0, s, s);
  const d = img.data;
  for (let yy = 0; yy < s; yy++) {
    for (let xx = 0; xx < s; xx++) {
      const i = (yy * s + xx) * 4;
      const n = fbm(xx * 0.13, yy * 0.13, seed + 33, 3);
      const edge = Math.min(xx, yy, s - 1 - xx, s - 1 - yy) < s * 0.05 ? 0.6 : 0;
      d[i + 3] *= n < 0.22 + edge ? 0.15 : 0.82 + n * 0.2;
    }
  }
  g.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = composite;
  const tint = mkCanvas(s, s);
  const t = tint.getContext('2d');
  t.drawImage(c, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = '#b3342b';
  t.fillRect(0, 0, s, s);
  ctx.globalAlpha = alpha;
  ctx.drawImage(tint, x - s / 2, y - s / 2);
  ctx.restore();
}
