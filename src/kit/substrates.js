// Specialized substrate bakers for the Pelican Butterfly-Effect panels:
// sun-baked Sahara sandstone, Han stone-rubbing ink, and a 1950 CRT
// phosphor screen. Split from bake.js to keep each kit module under cap.
import { rng, noise2, fbm, clamp } from './math.js';
import { bake } from './bake.js';

// Sun-baked ochre sandstone: cracked arid rock face for the Sahara petroglyph
// panel. Warm iron-oxide body, wind-scoured tonal drift, mineral grain, and a
// few deep desiccation fissures branching across the face.
export function makeSandstone(w, h, seed) {
  return bake('sandstone', w, h, (ctx, W, H) => {
    // Base: warm ochre gradient, lighter at the top where the sun lands.
    const base = ctx.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#c98a4e');
    base.addColorStop(0.4, '#b5743c');
    base.addColorStop(0.78, '#9c5f30');
    base.addColorStop(1, '#7d4a26');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const r = rng(seed);
    // Wind-scoured tonal drift: broad soft blotches of paler bleached rock and
    // darker desert-varnish pooling, so the face never reads as flat fill.
    for (let i = 0; i < 40; i++) {
      const x = r() * W, y = r() * H, rad = 80 + r() * 300;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const pale = r() > 0.5;
      g.addColorStop(0, pale ? 'rgba(224,178,120,0.16)' : 'rgba(96,54,26,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Horizontal strata bedding: faint sedimentary bands
    for (let y = 0; y < H; y += 26 + r() * 20) {
      ctx.strokeStyle = `rgba(120,70,36,${(0.05 + r() * 0.07).toFixed(3)})`;
      ctx.lineWidth = 2 + r() * 4;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const yy = y + (noise2(x * 0.01, y * 0.05, seed) - 0.5) * 10;
        x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // Mineral grain speckle: quartz flecks and dark iron granules
    for (let i = 0; i < 12000; i++) {
      const x = r() * W, y = r() * H;
      const v = r();
      ctx.fillStyle = v > 0.62
        ? `rgba(236,198,140,${(0.06 + r() * 0.12).toFixed(3)})`
        : `rgba(78,42,20,${(0.05 + r() * 0.11).toFixed(3)})`;
      ctx.fillRect(x, y, 1 + r() * 1.8, 1 + r() * 1.6);
    }
    // Desiccation fissures: a few deep branching cracks with lit upper lips.
    ctx.lineCap = 'round';
    for (let c = 0; c < 7; c++) {
      let x = r() * W, y = r() < 0.5 ? 0 : H;
      const down = y === 0 ? 1 : -1;
      const steps = 10 + (r() * 8) | 0;
      ctx.strokeStyle = 'rgba(58,30,14,0.55)';
      ctx.lineWidth = 2.2 + r() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < steps; s++) {
        x += (r() - 0.5) * 90;
        y += down * (24 + r() * 46);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      // lit lip on one side so the crack reads as depth, not a drawn line
      ctx.strokeStyle = 'rgba(226,182,120,0.28)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    // Fine surface tooth via fbm so no region collapses to one bin
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = (fbm(x * 0.22, y * 0.22, seed + 400, 3) - 0.5) * 16;
        const i = (y * W + x) * 4;
        d[i] = clamp(d[i] + n, 0, 255);
        d[i + 1] = clamp(d[i + 1] + n * 0.9, 0, 255);
        d[i + 2] = clamp(d[i + 2] + n * 0.7, 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Black-ink stone rubbing (拓片): the carved-white-on-ink ground of a Han
// pictorial stone. Mottled ink body with carved relief speckle showing through,
// plus a decorative geometric frieze band along the top and bottom margins.
export function makeHanRubbing(w, h, seed) {
  return bake('hanrubbing', w, h, (ctx, W, H) => {
    // Ink ground: near-black with a cool graphite cast.
    ctx.fillStyle = '#161618';
    ctx.fillRect(0, 0, W, H);
    const r = rng(seed);
    // Mottled ink pooling: broad soft patches of soot-black and lifted graphite
    // so the ink reads as hand-rubbed, not a flat fill.
    for (let i = 0; i < 44; i++) {
      const x = r() * W, y = r() * H, rad = 90 + r() * 300;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const lift = r() > 0.5;
      g.addColorStop(0, lift ? 'rgba(52,52,58,0.20)' : 'rgba(6,6,8,0.24)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Carved relief speckle: pale chalky stone showing through the ink where the
    // surface is worn, denser in patches so the carving texture reads.
    for (let i = 0; i < 16000; i++) {
      const x = r() * W, y = r() * H;
      const patch = fbm(x * 0.006, y * 0.006, seed + 77, 3);
      if (patch < 0.42 && r() > 0.6) continue;    // spare the deepest ink pools
      const v = r();
      ctx.fillStyle = v > 0.5
        ? `rgba(231,224,208,${(0.05 + r() * 0.16).toFixed(3)})`
        : `rgba(150,146,134,${(0.04 + r() * 0.1).toFixed(3)})`;
      ctx.fillRect(x, y, 0.9 + r() * 1.8, 0.9 + r() * 1.6);
    }
    // Decorative geometric frieze: a repeating meander (Greek-key / 回纹) band
    // near the top and bottom margins, in pale relief — the stone's border.
    const frieze = (yTop, bandH) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(226,219,201,0.5)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, yTop); ctx.lineTo(W, yTop);
      ctx.moveTo(0, yTop + bandH); ctx.lineTo(W, yTop + bandH);
      ctx.stroke();
      const unit = bandH, x0 = 6;
      ctx.lineWidth = 2;
      for (let x = x0; x < W - unit; x += unit * 1.4) {
        ctx.beginPath();
        // a square meander hook per unit
        ctx.moveTo(x, yTop + bandH * 0.82);
        ctx.lineTo(x, yTop + bandH * 0.2);
        ctx.lineTo(x + unit * 0.8, yTop + bandH * 0.2);
        ctx.lineTo(x + unit * 0.8, yTop + bandH * 0.6);
        ctx.lineTo(x + unit * 0.4, yTop + bandH * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    };
    frieze(H * 0.045, H * 0.052);
    frieze(H * 0.9, H * 0.052);
    // Fine ink tooth
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = (fbm(x * 0.3, y * 0.3, seed + 500, 2) - 0.5) * 10;
        const i = (y * W + x) * 4;
        d[i] = clamp(d[i] + n, 0, 255);
        d[i + 1] = clamp(d[i + 1] + n, 0, 255);
        d[i + 2] = clamp(d[i + 2] + n * 1.1, 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Deep CRT phosphor screen with a copper graticule grid: the oscilloscope tube
// face for the 1950 lab panel. Near-black green-black glass, faint P1 afterglow
// bloom at centre, and an etched 10x8 division graticule in dim copper.
export function makeCrtScreen(w, h, seed) {
  return bake('crt', w, h, (ctx, W, H) => {
    // Glass body: very dark green-black.
    ctx.fillStyle = '#06180e';
    ctx.fillRect(0, 0, W, H);
    // Phosphor afterglow: a soft central bloom so the tube reads as lit glass,
    // brightest at the centre and falling to the dark corners.
    const bloom = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.02, W * 0.5, H * 0.5, W * 0.62);
    bloom.addColorStop(0, 'rgba(20,64,38,0.55)');
    bloom.addColorStop(0.5, 'rgba(12,44,26,0.28)');
    bloom.addColorStop(1, 'rgba(2,10,6,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);
    // Etched copper graticule: fine minor divisions + brighter major axes.
    const cols = 10, rows = 8;
    const gx = W / cols, gy = H / rows;
    ctx.lineWidth = 1;
    for (let c = 0; c <= cols; c++) {
      const x = c * gx;
      const major = c === cols / 2;
      ctx.strokeStyle = major ? 'rgba(120,150,96,0.34)' : 'rgba(88,116,70,0.16)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let rr = 0; rr <= rows; rr++) {
      const y = rr * gy;
      const major = rr === rows / 2;
      ctx.strokeStyle = major ? 'rgba(120,150,96,0.34)' : 'rgba(88,116,70,0.16)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Minor tick dots along the central axes (real CRT graticule detail)
    ctx.fillStyle = 'rgba(150,182,120,0.4)';
    for (let c = 0; c <= cols * 5; c++) {
      const x = (c / (cols * 5)) * W;
      ctx.fillRect(x - 0.6, H * 0.5 - 3, 1.2, 6);
    }
    for (let rr = 0; rr <= rows * 5; rr++) {
      const y = (rr / (rows * 5)) * H;
      ctx.fillRect(W * 0.5 - 3, y - 0.6, 6, 1.2);
    }
    // Scanline tooth: faint horizontal raster lines so the phosphor reads as a
    // scanned tube, plus a subtle fbm grain for glass texture.
    ctx.globalAlpha = 0.5;
    for (let y = 0; y < H; y += 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y, W, 1);
    }
    ctx.globalAlpha = 1;
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = (noise2(x * 0.4, y * 0.4, seed) - 0.5) * 7;
        const i = (y * W + x) * 4;
        d[i] = clamp(d[i] + n * 0.6, 0, 255);
        d[i + 1] = clamp(d[i + 1] + n, 0, 255);
        d[i + 2] = clamp(d[i + 2] + n * 0.6, 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    // Vignette: darken the tube corners like a real curved CRT face.
    const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.35, W * 0.5, H * 0.5, H * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  });
}
