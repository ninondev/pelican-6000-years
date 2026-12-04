// Splayed-hand ochre petroglyph print, extracted to keep 00a-sahara.js under cap.
import { rng, TAU } from '../kit/math.js';

// Splayed-hand ochre print — a small custom petroglyph motif.
const OCHRE = '#7a2816';         // earth red-ochre pigment

function drawHandprint(ctx, x, y, size, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = OCHRE;
  // palm
  ctx.beginPath();
  ctx.ellipse(0, size * 0.1, size * 0.34, size * 0.4, 0, 0, TAU);
  ctx.fill();
  // five splayed fingers
  const fingers = [
    [-0.34, -0.5, 0.30], [-0.16, -0.72, 0.36], [0.02, -0.78, 0.38],
    [0.20, -0.70, 0.34], [0.40, -0.42, 0.26],
  ];
  for (const [fx, fy, fl] of fingers) {
    ctx.save();
    ctx.translate(fx * size, fy * size);
    ctx.rotate(fx * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.07, size * fl * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // eroded paste: punch a few dry gaps so it reads stamped, not solid
  ctx.globalCompositeOperation = 'destination-out';
  const r = rng(409);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc((r() - 0.5) * size * 0.9, (r() - 0.5) * size * 1.2, 0.6 + r() * size * 0.05, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export { drawHandprint };
