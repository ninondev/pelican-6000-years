---
name: qwen4-mastercraft
description: High-craft Canvas2D brush physics, medium-eroded typography, and precision cinema player UI rules for Qwen4-35B-A3B.
---

# Mastercraft Execution Rules

1. **Pure Deterministic Canvas2D Pipeline**: Use unified top-left coordinates (`1920x1080` stage, `1000x1000` panel local units) with offscreen `document.createElement('canvas')` bakes. Never mix WebGL center-origin transforms with 2D canvases.
2. **Typography-as-Medium (`stampInscribedText` & `stampSeal`)**: Never call naked `ctx.fillText()` directly onto artwork. Render glyphs onto an offscreen canvas with slight per-glyph baseline/angle micro-jitter, modulate alpha with FBM paper-tooth noise (creating dry ink gaps or carved stone chips), add a subtle 0.8px blurred ink-bleed pass where wet, and composite onto the substrate with `multiply`.
3. **Cinema vs. Studio Clean Separation**: When `window.renderAt(t)` is called programmatically, set `document.documentElement.dataset.capture = '1'` to hide all HTML player controls so headless audits and `work/showpiece.mp4` capture pure 1080p cinema frames; clear it only during interactive live playback/mouse activity.
4. **Studio Chrome Craft Floor**:
   - Apply `font-variant-numeric: tabular-nums` on all timecodes, beat counters, and ms telemetry so digits never jitter at 60fps.
   - Use `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` and `:active { transform: scale(0.97) }` on buttons; keyboard shortcuts (`Space`, `K`, `M`, `F`, `ArrowLeft/Right`) take effect in 0ms with zero transition delay.
   - Tinted obsidian/warm-paper OKLCH neutrals only; zero gradient text, zero decorative `01/02` badges, zero purple SaaS glow.
