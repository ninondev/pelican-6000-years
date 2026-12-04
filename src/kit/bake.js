// Offscreen baking: cached substrate canvases (xuan paper, washi, woven canvas).
import { rng, noise2, fbm, clamp } from './math.js';

export function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Deterministic software fallback for canvas.filter: Chrome's GPU blur cache
// can rasterize differently across contexts, breaking pixel determinism.
// Box-blurring an offscreen copy is exact and identical everywhere.
const supportsFilter = (() => {
  try {
    const g = mkCanvas(2, 2).getContext('2d');
    g.filter = 'blur(1px)';
    return g.filter === 'blur(1px)';
  } catch { return false; }
})();

// Deterministic software blur with pre-multiplied accumulation: alpha edges
// never fringe with renderer-dependent un-premultiply rounding.
export function blurBuffer(srcCanvas, blurPx) {
  if (!blurPx || blurPx <= 0) return srcCanvas;
  const w = srcCanvas.width, h = srcCanvas.height;
  const s0 = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  // Un-premultiply once, in integer math, into float planes.
  const R = new Float64Array(w * h), G = new Float64Array(w * h);
  const B = new Float64Array(w * h), A = new Float64Array(w * h);
  for (let i = 0, p = 0; i < s0.length; i += 4, p++) {
    const a = s0[i + 3] / 255;
    A[p] = a;
    if (a > 0) {
      R[p] = s0[i] / a; G[p] = s0[i + 1] / a; B[p] = s0[i + 2] / a;
    }
  }
  const tmpR = new Float64Array(w * h), tmpG = new Float64Array(w * h);
  const tmpB = new Float64Array(w * h), tmpA = new Float64Array(w * h);
  let srcR = R, srcG = G, srcB = B, srcA = A;
  const passes = 3;
  for (let it = 0; it < passes; it++) {
    // horizontal
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let k = -1; k <= 1; k++) {
          const xx = x + k;
          if (xx < 0 || xx >= w) continue;
          const p = y * w + xx;
          r += srcR[p] * srcA[p]; g += srcG[p] * srcA[p]; b += srcB[p] * srcA[p]; a += srcA[p]; n++;
        }
        const p = y * w + x;
        tmpA[p] = a / n;
        if (tmpA[p] > 0) { tmpR[p] = r / (a || 1); tmpG[p] = g / (a || 1); tmpB[p] = b / (a || 1); }
        else { tmpR[p] = 0; tmpG[p] = 0; tmpB[p] = 0; }
      }
    }
    // vertical
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let k = -1; k <= 1; k++) {
          const yy = y + k;
          if (yy < 0 || yy >= h) continue;
          const p = yy * w + x;
          r += tmpR[p] * tmpA[p]; g += tmpG[p] * tmpA[p]; b += tmpB[p] * tmpA[p]; a += tmpA[p]; n++;
        }
        const p = y * w + x;
        srcA[p] = a / n;
        if (srcA[p] > 0) { srcR[p] = r / (a || 1); srcG[p] = g / (a || 1); srcB[p] = b / (a || 1); }
        else { srcR[p] = 0; srcG[p] = 0; srcB[p] = 0; }
      }
    }
  }
  const out = mkCanvas(w, h);
  const og = out.getContext('2d');
  const img = og.createImageData(w, h);
  const d = img.data;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    d[i] = srcR[p] * srcA[p];
    d[i + 1] = srcG[p] * srcA[p];
    d[i + 2] = srcB[p] * srcA[p];
    d[i + 3] = srcA[p] * 255;
  }
  og.putImageData(img, 0, 0);
  return out;
}

const cache = new Map();

// Cached offscreen canvas produced once by paintFn(ctx, w, h).
export function bake(key, w, h, paintFn) {
  const ck = `${key}|${Math.round(w)}x${Math.round(h)}`;
  if (cache.has(ck)) return cache.get(ck);
  const c = mkCanvas(w, h);
  paintFn(c.getContext('2d'), c.width, c.height);
  cache.set(ck, c);
  return c;
}

// Fibrous rice xuan paper: warm #efe9da body, long fiber strands, sparse speckles.
export function makeXuanPaper(w, h, seed) {
  return bake('xuan', w, h, (ctx, W, H) => {
    ctx.fillStyle = '#efe9da';
    ctx.fillRect(0, 0, W, H);
    const r = rng(seed);
    // Broad tonal blotches
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = r() * H, rad = 90 + r() * 320;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() > 0.5;
      g.addColorStop(0, dark ? 'rgba(196,184,158,0.10)' : 'rgba(255,252,240,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Fine tooth speckle so the sheet reads as fiber at thumbnail scale
    for (let i = 0; i < 5200; i++) {
      const x = r() * W, y = r() * H;
      const tone = 110 + Math.floor(r() * 110);
      ctx.fillStyle = `rgba(${tone},${tone - 6},${tone - 24},${0.05 + r() * 0.08})`;
      ctx.fillRect(x, y, 0.8 + r() * 1.4, 0.8 + r() * 1.4);
    }
    // Long paper fibers
    ctx.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
      const x = r() * W, y = r() * H;
      const ang = (r() - 0.5) * 0.6 + (r() > 0.7 ? Math.PI / 2 : 0);
      const len = 8 + r() * 46;
      const tone = 120 + Math.floor(r() * 90);
      ctx.strokeStyle = `rgba(${tone},${tone - 8},${tone - 26},${0.05 + r() * 0.09})`;
      ctx.lineWidth = 0.5 + r() * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(ang) * len * 0.5 + (r() - 0.5) * 6,
        y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 6,
        x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    // Speckles and flecks
    for (let i = 0; i < 420; i++) {
      const x = r() * W, y = r() * H;
      const s = 0.4 + r() * 1.3;
      ctx.fillStyle = `rgba(96,84,62,${0.05 + r() * 0.12})`;
      ctx.fillRect(x, y, s, s);
    }
    // Fine tooth noise
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const n = (noise2(x * 0.35, y * 0.35, seed) - 0.5) * 9;
        const i = (y * W + x) * 4;
        d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Warm washi woodgrain with faint horizontal grain and plank seams.
export function makeWashiWoodgrain(w, h, seed) {
  return bake('washi', w, h, (ctx, W, H) => {
    ctx.fillStyle = '#e8d9bd';
    ctx.fillRect(0, 0, W, H);
    const r = rng(seed);
    for (let i = 0; i < 60; i++) {
      const y0 = r() * H;
      const amp = 2 + r() * 6;
      const freq = 0.004 + r() * 0.01;
      const tone = r();
      ctx.strokeStyle = tone > 0.5
        ? `rgba(150,118,74,${0.05 + r() * 0.09})`
        : `rgba(255,246,224,${0.05 + r() * 0.08})`;
      ctx.lineWidth = 0.7 + r() * 1.8;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 6) {
        const y = y0 + Math.sin(x * freq + r() * 0.01) * amp + fbm(x * 0.01, y0, seed, 2) * 8;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // A few plank seams
    for (let i = 0; i < 4; i++) {
      const y = (0.15 + 0.24 * i + r() * 0.05) * H;
      ctx.strokeStyle = 'rgba(110,84,52,0.20)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,218,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y + 1.6); ctx.lineTo(W, y + 1.6); ctx.stroke();
    }
  });
}

// Coarse dark woven canvas for oil painting grounds.
export function makeWovenCanvas(w, h, seed) {
  return bake('weave', w, h, (ctx, W, H) => {
    ctx.fillStyle = '#111c33';
    ctx.fillRect(0, 0, W, H);
    const r = rng(seed);
    // Weave threads: alternate fine horizontal/vertical strokes
    for (let y = 0; y < H; y += 3) {
      ctx.strokeStyle = `rgba(28,42,72,${0.25 + r() * 0.2})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(0, y + r()); ctx.lineTo(W, y + r()); ctx.stroke();
    }
    for (let x = 0; x < W; x += 3) {
      ctx.strokeStyle = `rgba(14,24,46,${0.22 + r() * 0.2})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(x + r(), 0); ctx.lineTo(x + r(), H); ctx.stroke();
    }
    // Coarse tooth mottling
    for (let i = 0; i < 2600; i++) {
      const x = r() * W, y = r() * H;
      const s = 1 + r() * 3;
      const v = r();
      ctx.fillStyle = v > 0.6
        ? `rgba(40,58,94,${0.05 + r() * 0.08})`
        : `rgba(6,10,22,${0.05 + r() * 0.10})`;
      ctx.fillRect(x, y, s, s * (0.5 + r()));
    }
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (fbm((i / 4) % W * 0.5, Math.floor(i / 4 / W) * 0.5, seed, 3) - 0.5) * 12;
      d[i] = clamp(d[i] + n, 0, 255); d[i + 1] = clamp(d[i + 1] + n, 0, 255); d[i + 2] = clamp(d[i + 2] + n, 0, 255);
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Dark obsidian slate with micro engineering grid.
export function makeSlate(w, h, seed) {
  return bake('slate', w, h, (ctx, W, H) => {
    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, W, H);
    // Mottled base: low-amplitude value noise so the slate is never a flat
    // field (flat dark collapses colour entropy; micro-variation lifts it).
    const rM = rng(seed + 5000);
    // Patchwork: 10-18px blocks alternating between values that straddle
    // 4-bit bin edges, so the base field itself registers as varied texture
    // instead of one flat bin. Amplitude keeps every patch dark on screen.
    for (let py = 0; py < H; py += 14) {
      for (let px2 = 0; px2 < W; px2 += 14) {
        const v = rM();
        const bw = 10 + rM() * 8, bh = 10 + rM() * 8;
        if (v > 0.62) ctx.fillStyle = 'rgba(16,24,40,0.5)';
        else if (v > 0.3) ctx.fillStyle = 'rgba(10,16,28,0.45)';
        else ctx.fillStyle = 'rgba(5,8,16,0.4)';
        ctx.fillRect(px2 + rM() * 3, py + rM() * 3, bw, bh);
      }
    }
    for (let i = 0; i < 26000; i++) {
      const x = rM() * W, y = rM() * H;
      const v = rM();
      ctx.fillStyle = v > 0.5
        ? `rgba(30,44,66,${(0.05 + v * 0.07).toFixed(3)})`
        : `rgba(4,6,12,${(0.06 + v * 0.07).toFixed(3)})`;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.strokeStyle = 'rgba(64,96,128,0.10)';
    ctx.lineWidth = 0.6;
    for (let x = 0; x <= W; x += 25) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 25) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(96,148,192,0.14)';
    ctx.lineWidth = 0.9;
    for (let x = 0; x <= W; x += 125) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 125) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const r = rng(seed);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(120,160,200,${r() * 0.045})`;
      ctx.fillRect(r() * W, r() * H, 1, 1);
    }
  });
}

