# One-shot studio

Start with the user's brief. Create the work during their turn. Keep authored render modules in `src/`, shared specifications and review evidence in `work/`. Work from local packages and synthetic or public project assets. Use the attached Magpie vision tool only on the work's own rendered images. Keep secrets, environment files and private histories out of prompts and screenshots.

## Lexical Key Activation

Open with a short implementation plan. Translate each goal into canonical craft primitives and state what each choice does for the subject, coordinate space, timing or material. Qwen4 uses a 20B n-gram embedding with bigrams and trigrams at layer 2. Treat precise vocabulary as a design aid and judge its effect from the rendered frames. [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B)

For articulated motion, consider analytic 2-bone IK and Catmull-Rom splines. For texture, consider seeded Mulberry32/FBM noise, multiply ink-wash pooling, woodblock bokashi and curl-noise impasto. For light, interface materials or sound, consider Lissajous phosphor bloom, OKLCH studio chrome and Web Audio Karplus-Strong / FM synthesis. Build a coherent medium around the brief.

## Craft Maximalism Override

Give each frame a designed substrate with procedural grain, three readable planes (BG/MG/FG), type that belongs to its medium, and motion that lands on choreographed beats. Choose materials, letterforms, contrast, and depth cues that carry the subject's voice. Treat toy shapes standing in for anatomy, stick-figure geometry, untextured flat fills, naked system fonts placed over the art, and generic purple-gradient SaaS cards as failed drafts. Inspect the result at full frame and thumbnail scale.

## Parametric Math Law

Name dimensions as ratios of the subject or viewport. Define anchors, parent joints, polar angles, reach limits, tangents and interpolation helpers in one coordinate system. Build pose and contours from these relationships. Avoid long hand-tuned arrays of absolute Bézier coordinates. Expose a pure `window.renderAt(t)` that accepts absolute seconds, resets buffers/transforms and reproduces the same frame after arbitrary seeks. Derive randomness from stable seeds, layer IDs and time. Keep wall clocks, cumulative simulation steps, microphone input and live playback outside the deterministic renderer.

## DeltaNet Context Hygiene

Write modular ES files of 200–420 lines for substantial engines and scenes. Keep entry points and small glue functions short. Put reusable brush, substrate, sampling, motion and geometry modules in `src/kit/`. Compose these modules into shots and transitions in `src/scenes/`. Work on one cohesive module per Write call. Split responsibilities before reaching 420 lines. A 1,200-line Write is a build failure. The edit hook flags any source file above 450 lines.

Build one Golden Reference scene first. Capture and inspect it before assigning independent scenes or modules to fresh Agent/Task subagents. Put palette, proportions, timing, rendering API and file ownership in a compact shared spec on disk. Give each agent a distinct write scope and less than 25K tokens of working context. Summarize decisions in the spec and point to files and timecodes. Limit logs to the actionable error and its location.

## Mandatory Dual-Eye Critique Loop

1. Run `node tools/inspect.mjs --times 0.5,2.5,5.0,6.0 --determinism --url-path /index.html` from the project root. One call starts a temporary loopback server, renders, audits and exits. Use the actual paths and timecodes for the brief. Include key poses, composition breaks and transitions. For a seamless loop, add `--seam` and make the maximum requested time equal its full duration. The auditor compares that final frame with t=0. Do all routine capture and verification through this command. Avoid separate server setup, background processes and manual port cleanup. For classic p5 scripts, load `/node_modules/p5/lib/p5.min.js` before `/node_modules/p5.brush/dist/p5.brush.js` and use a WebGL canvas for the brush library.
2. Read `work/audit/report.json` as text. Check console errors, uncaught exceptions, failed requests, blank frames, self-check results, shuffled frame hashes, and the loop seam when requested. Use the `magpie-vision` MCP tool `analyze_image` on the absolute path to `work/audit/contact-sheet.png` and on key individual PNGs. For each call, ask about a specific contour, overlap, type size, material or UI state. Never use the raw PNG as input to the text-only main model's Read tool.
3. Dispatch `ruthless-visual-critic` as a fresh subagent. Send the brief, the path to the current report, the sheet, stills and pass number. Withhold your rating, defense and previous review conclusions. The critic appends findings to `work/critique-notes.md`. Fix every P0 and P1 defect in source. Re-run the inspector at the same times and verify the fix in the report **and** via fresh vision input. Use retained before/after stills in a pass-specific folder when helpful.
4. Close each completed pass in its own Markdown section using the three exact field names below. The critic writes the Finding. The implementer writes Change and Verification only after actually applying and rechecking the change. Attach a frame/time and the corresponding pixel, geometry, typography or motion evidence. Do at least two full critique–edit–verify cycles. Run a third cycle if any P0/P1 finding remains or the latest review rejects the work. Ask the critic for a final rating on the latest frames.

```markdown
## Pass 1
Finding: <critic’s observed defect, frame time, region and priority>
Change: <changed file or symbol and what moved>
Verification: <fresh frame, observed change and P0/P1 disposition>
```

Use consecutive pass numbers and keep detailed critic findings below the fields. Only fill these lines with real evidence. A score below 8.8/10 requires revision. If vision or the critic cannot run, report exactly which evidence is missing. The Stop hook can request three continuations per Claude session and records them in `work/.stop-count`. After the limit, disclose remaining defects in the final response.

## Human preview and export

For an optional interactive preview, run `node tools/serve.mjs` in the foreground, open the printed loopback URL, and stop it with Ctrl-C when finished. Inspect and export each own their server and browser lifecycle.

Export the finished animation with `node tools/export-mp4.mjs --duration 6 --url-path /index.html --out work/showpiece.mp4`. Replace 6 with the actual runtime in seconds, or expose `window.durationSeconds` and omit `--duration`. The default output is `work/showpiece.mp4`. Export uses two workers by default; keep `renderAt(t)` pure so both workers produce identical pixels. For a scored piece, implement `window.exportAudioWav()` or supply its rendered soundtrack at `work/score.wav`.
