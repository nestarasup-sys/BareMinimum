# Production reference

## Choose an approach
- Composition: original layered 2D motion with rect/circle/ellipse/line/polygon/text/particles/group, gradients, masks, glow, tracks and easing. Use src/creative/sdk.mjs from trusted project code if constructing many layers. Manifest JSON never evaluates code.
- Built-ins: typography, logo, infographic, product (2D mockup), education, three-d (procedural CPU or WebGL product). Read examples/creative-showcase.json, examples/three-d-webgl.json or examples/extended.json selectively.
- CPU is the default. The optional Chrome/WebGL backend uses SwiftShader CPU and the shared raster compositor supports crossfade/wipe between CPU/SVG and WebGL frames. Captions are composited once after transitions. The previous outgoing frame is cached only across the transition; transitions render serially with an additional budget reserve. Preview always declares CPU and does not reproduce WebGL appearance. CPU 3D and WebGL product geometry differ. No physical GPU benchmark, photorealism, arbitrary image/video import or arbitrary shaders guaranteed.
- Audio: cues pulse/chime/sweep, authorized local tracks and ducking, mono AAC 48 kHz. Offline Windows voice adapter is optional; redistribution rights depend on voice. Captions burn in and export SRT/VTT. Do not assume word-level timing or human listening.
- Render budget default: <=4 Mpx/frame, <=900 frames, <=30 s, concurrency 4. Longer durations require explicit supported limits. Use smaller previews and intentional pacing.
- Formats: portrait 720x1280, landscape 1280x720, square 720x720 in the brief compiler; direct manifest supports other valid even dimensions.

## Brief compiler and diagnostics
`examples/brief-launch.json` is an integrated fixture. Required metadata: version=1, title, audience, objective, direction, format, fps, beats. Each beat: id, kind, durationMs, intent, props; optional caption, transition {type,durationMs}, sfx [{effect,offsetMs,durationMs,gain}]. The machine-readable authoring shape is `references/brief.schema.json`; semantic props remain compiler/renderer validated. Props use normal renderer contracts; composition keyframes stay local integer frames. Timing uses rounded cumulative boundaries to avoid per-shot drift. Caption is whole beat (including incoming transition), not inferred speech alignment. SFX offsets are relative to beat start. For partial caption intervals, local audio tracks or custom sizes use direct manifest. Storyboard preserves requested times and actual frame boundaries.

## Commands (from repo root)
npm run brief:compile -- examples/brief-launch.json out/nova-project
npm run project:validate -- out/nova-project/manifest.json
npm run project:preflight -- out/nova-project/manifest.json
node src/render/preview.mjs out/nova-project/manifest.json out/nova-project/preview.png
node src/render/render.mjs out/nova-project/manifest.json out/nova-project/final.mp4
npm run project:qa -- out/nova-project/manifest.json out/nova-project/final.mp4 out/nova-project/qa

Compile output and QA report directory must be new directories; use a new revision directory for iteration. Do not overwrite a user's existing work. Preflight reports `manifest-valid` separately from `renderApproved`, checks Node/Sharp/FFmpeg/ffprobe/libx264, optional Chrome, backend compatibility, render budget and declared local assets. It does not download or execute briefs/assets, prove WebGL context startup or render media. QA uses ffprobe, verifies video/audio timing and expected SRT/VTT contents, decodes representative frames and writes a JSON report plus contact sheet (<=500 KiB). Inspect the sheet yourself; the tool does not make an automated visual-quality claim. Output validation is not proof of factual accuracy or audio listening.

## Creative checklist
Story first: hook, progression, payoff. Establish palette, typographic scale, safe areas and rhythm; vary composition by shot. Prefer a deliberate motion vocabulary and restrained effects. Check actual rendered frames, not only SVG. Respect rights and privacy. If adapting a project, preserve original and only modify requested elements.

## Autoria programática experimental
Código JS confiável de projeto pode usar `sampleMotion` exportado pelo SDK para calcular trajetórias/órbitas e gerar tracks v1, com tolerância por propriedade; `motion.orbit` é uma função amostrada de exemplo. `text.staggerReveal` monta camadas separadas por palavra ou grapheme cluster Unicode, com locale explícito (`und` padrão). Consulte `examples/programmatic-orbit.mjs`, `examples/programmatic-wordmark.mjs` e `examples/programmatic-product.mjs`; gere JSON com `npm run build:programmatic-brand -- out/nova-pasta/manifest.json` ou `npm run build:programmatic-product -- out/nova-pasta/manifest.json`. Execute somente código de autoria explicitamente confiável; jamais carregar código, comandos, paths ou callbacks do brief/manifesto. Não há sandbox. Gere manifesto e valide/renderize como sempre. Discovery da Skill em sessão nova permanece não verificado; B-031 segue aberto. Avalie estética separadamente do status render-approved: hierarquia, legibilidade, contraste, margens, identidade, originalidade, continuidade, ritmo e adequação ao pedido. Prefira design original a aumentar quantidade de efeitos.

## Tipografia estilizada (BM-008 experimental)
Layer text pode usar typography opcional; leia README e examples/typography-editorial.json. Layout ainda estima métricas, famílias genéricas dependem do host, não prometer precisão tipográfica. Inspecionar quadros e revisar legibilidade em tela pequena. Fontes e imagens locais serão integradas na BM-008, não assumir suporte antes de testes. Produção pessoal local; não enviar arquivos privados nem versionar fontes/assets sem direitos de redistribuição.
