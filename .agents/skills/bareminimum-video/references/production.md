# Production reference

## Choose an approach
- Composition: original layered 2D motion with rect/circle/ellipse/line/polygon/text/particles/group, gradients, masks, glow, tracks and easing. Use src/creative/sdk.mjs from trusted project code if constructing many layers. Manifest JSON never evaluates code.
- Built-ins: typography, logo, infographic, product (2D mockup), education, three-d (procedural CPU or WebGL product). Read examples/creative-showcase.json, examples/three-d-webgl.json or examples/extended.json selectively.
- CPU is the default and supports crossfade/wipe; WebGL optional Chrome backend uses SwiftShader CPU, rejects transitions. CPU 3D and WebGL product geometry differ. No physical GPU benchmark, photorealism, arbitrary image/video import or arbitrary shaders guaranteed.
- Audio: cues pulse/chime/sweep, authorized local tracks and ducking, mono AAC 48 kHz. Offline Windows voice adapter is optional; redistribution rights depend on voice. Captions burn in and export SRT/VTT. Do not assume word-level timing or human listening.
- Render budget default: <=4 Mpx/frame, <=900 frames, <=30 s, concurrency 4. Longer durations require explicit supported limits. Use smaller previews and intentional pacing.
- Formats: portrait 720x1280, landscape 1280x720, square 720x720 in the brief compiler; direct manifest supports other valid even dimensions.

## Brief compiler
examples/brief-launch.json is a working-contract fixture pending integrated verification. Required metadata: version=1, title, audience, objective, direction, format, fps, beats. Each beat: id, kind, durationMs, intent, props; optional caption, transition {type,durationMs}, sfx [{effect,offsetMs,durationMs,gain}]. Props are the normal renderer props; composition keyframes stay local integer frames. Timing uses rounded cumulative boundaries to avoid per-shot drift. Caption is whole shot, not inferred speech alignment. SFX offsets are relative to shot start. For finer caption intervals, local tracks or custom sizes use direct manifest. Storyboard preserves requested times, frame boundaries and actual times. Full validator is separate from the pure compiler.

## Commands (from repo root)
npm run brief:compile -- examples/brief-launch.json out/nova-project
npm run project:validate -- out/nova-project/manifest.json
node src/render/preview.mjs out/nova-project/manifest.json out/nova-project/preview.png
node src/render/render.mjs out/nova-project/manifest.json out/nova-project/final.mp4
ffprobe -v error -show_streams -show_format -of json out/nova-project/final.mp4

Compile output must be a new directory; use a new revision directory for iteration. Do not overwrite a user's existing work. Validation reports manifest-only status, not file/media availability.

## Creative checklist
Story first: hook, progression, payoff. Establish palette, typographic scale, safe areas and rhythm; vary composition by shot. Prefer a deliberate motion vocabulary and restrained effects. Check actual rendered frames, not only SVG. Respect rights and privacy. If adapting a project, preserve original and only modify requested elements.
