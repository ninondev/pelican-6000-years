// Shared minimal stub renderer so scenes 02-04 remain valid before fan-out.
import { DEFAULT_MODS } from '../rig/pelican.js';

export function makeStubRenderer(id, titleZh, eraZh, tint) {
  return {
    id, titleZh, eraZh, sceneKey: id,
    ride: {}, mods: u => ({ ...DEFAULT_MODS }), init() {},
    render(ctx, u, info) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, 1000, 1000);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '48px serif';
      ctx.fillText(titleZh, 400, 500);
    },
  };
}
export { DEFAULT_MODS };