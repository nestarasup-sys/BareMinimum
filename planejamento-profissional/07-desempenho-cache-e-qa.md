# 07 — Desempenho, processamento paralelo e garantia de qualidade

## 1. Custo real e níveis de qualidade

Medir, não supor que GPU ou linguagem nova resolve. Render de 9000 frames: se média 0,1s/frame = 15min; 0,5s = 75min; 2s = 5h; 10s = 25h. Números são aritmética, não previsão de Cycles/RX 7600. Por isso seletividade é fundamental: não renderizar 5 minutos inteiros com path tracing se 20% dos shots realmente precisam dele.

| Perfil proposto | Resolução / técnica | Objetivo |
|---|---|---|
| Layout | 360p ou still | legibilidade e composição, sem sim pesada |
| Animatic | 480/540p, proxy e voz temporária | ritmo, corte, tempo e narrativa |
| Lookdev | stills finais selecionados, amostragem média | material/luz/cor real do backend final |
| Draft | 720p, samples/geometry/texture reduzidos | revisar movimento, som e transições |
| Final | 1080p padrão profissional pessoal, ou 720p benchmark; 4K opcional | qualidade escolhida, samples/denoise/blur e cor |
| Master | mesmo final, intermediário de alta qualidade/stems | reexport sem nova renderização criativa |

Valores são defaults propostos, não fixos nem garantia de qualidade. Cada tier tem cache key diferente. Preview pode ser proxy/Eevee/Three; se final Cycles, style frame no próprio Cycles para confirmar look. Aceleração de render gráfico, de simulação/IA e de decode/encode são coisas diferentes. Não dizer "GPU ligada" sem identificar workload e renderer.

## 2. Hardware local (RX 7600 mencionada nos relatórios)

BM-009 tentou Chrome hardware e excedeu 120 s; não mediu renderer. A placa AMD é candidata a Blender Cycles HIP em combinação suportada [R02/R06], mas teste local obrigatório. Diagnóstico: OS/build, GPU/VRAM efetiva, driver, Blender device enumeration, um frame conhecido CPU/HIP e EEVEE, comparação de imagem e logs, tempo cold/warm. Não mudar drivers globais de imediato; se erro, registrar causa e fallback. WebGPU/ANGLE/Chrome: probe renderer real, run determinism/image and context loss. AMF: testar encoders listados no FFmpeg, H.264/HEVC/AV1 conforme build/driver; encode uma fonte de referência, medir bitrate/qualidade e frame count. NVENC não é opção AMD. Encoding rápido não acelera ray tracing nem desenho SVG. ComfyUI/ROCm: matriz exata de placa/OS/modelo, VRAM real e teste pequeno; evite rodar modelo pesado e Blender simultaneamente. Piper CPU e ASR CPU/Vulkan candidato, não assumir CUDA. Não recomendar compra sem resultado de profiling e preferência.

## 3. Scheduler e pipeline de jobs

DAG nós: import/proxy → style/voice → scene build → sim bake → render per shot/range/pass → comp/grade → mix → conform → encode → QA. Cada nó tem resource estimate, dependencies/hash, priority, state PENDING/RUNNING/VALIDATED/FAILED/CANCELLED/STALE. Fila local persistida SQLite; locks por project/revision/render device; CPU tokens, RAM budget, GPU slots/VRAM, IO/disk budget; lease/heartbeat para jobs órfãos; recuperar após crash verificando artifacts. Não introduzir Redis/Kubernetes/Celery em projeto pessoal. Workers separados por engine, reutilizar processo/contexto quando seguro, reciclar após jobs/limiar de memória; evitar startup Chrome/Blender por frame. Parallelizar shots independentes no CPU; GPU inicialmente 1 job pesado por device, não oversubscribe; reservar capacidade para UI. Batches adaptativos a VRAM/memória e throughput. Backpressure: buffers limitados e gravação ordenada; process tree cancellation, stdout/stderr bounded. Simulações com temporal history só paralelizar depois de bake/checkpoint. Render range com handles e global time. 
- Latency first for preview: prioridade alta, abort de preview obsoleto, debounce UI, coarse-to-fine; final menor prioridade e progress.
- Work granularity: shot (padrão) ou range de 50–300 frames ajustado a custo; não fixar 900 por todo engine. Para v1 compat, <=900/30s. Cada janela tem frame IDs absolutos; QA sem gap/overlap.
- Encoders com parâmetros versionados, intermediários uniformes; concat stream-copy apenas se compatibilidade e PTS/DTS/duração/exact frame count comprovados. Caso contrário conform em frame-exact decode + encode único, não esconder recodificação. AAC global para priming/padding. Arquivos temporários no mesmo volume quando rename necessário.

## 4. Cache incremental e retomada

Chave por nó = hash canônico de parâmetros relevantes, revision semantic (não createdAt), código de cena, recipe version, assets transitivos, renderer/tool version, config, perfil, color transform, fonts, seed, sim bake, hardware/driver quando afeta resultado, frame/subframe range e dependências. Não usar apenas caminho ou mtime. Um cache de preview nunca satisfaz final. Mudar voz invalida timing/animatic/mix/shot se anchor mudou; trocar cor do título invalida graphics/comp e delivery, não render físico de cena sem título; mudar LUT de grade invalida comp/export, não EXR scene-linear; mover câmera invalida shot render e comp, não import asset. Alterar transição invalida handles/comp nos dois shots afetados. Não prometer invalidation minimal perfeita; começar conservador, explicar cache miss.

Content-addressed blob store; cada artifact escrito em temp exclusivo, fsync onde necessário, validação metadata/decode/hash, rename, SQLite commit. Após crash, arquivos órfãos não são "valid"; reconcile journal, manter backups e outputs publicados; não deletar qualquer path fornecido por manifesto. Quotas e GC mark-sweep/LRU apenas de blobs não referenciados/pinned; usuário preserva projetos/delivery; mostrar espaço previsto antes de grande job. Fingerprint de inputs antes/depois e staging immutable, lock per artifact. Reuso deve validar hash e renderer/metadata; se fonte sistema ou cache opaco não identificável, refazer. Logs de cache hit/miss. Não usar banco para armazenar GB de frames; DB para índice/journal.

## 5. Custos de armazenamento, memória e banda

A 1920x1080 RGBA8 = 8.294.400 bytes/frame (~7,91 MiB), 9000 frames ~74,65 GB sem compressão. EXR RGBA half 8 bytes/pixel ~149,3 GB brutos/5 min antes de passes/compressão. 4K RGBA8 ~33,18 MB/frame e ~298,6 GB/9000 frames. Mesmo em 720p, RGBA8 ~3,69 MB/frame, ~33,18 GB/9000. RGBA8 1080p30 ~249 MB/s de raw frame transfer; screenshot PNG comprime mas adiciona CPU/I/O. EXR com depth, normals etc. custa mais; só salvar passes necessários para shots complexos. Compressão depende de conteúdo, não presumir fator. Alternar intermediários de shot e frames lossless/EXR seletivos; usar SSD local quando disponível, prever espaço e preservar master. Streaming decode/encode com buffers limitados, downsample proxies, texture mipmaps/LOD, instancing, shared geometry, render target reuso, cache de texto/paths, atlas se útil. Só implementar raw pipe/zero-copy/GPU native quando profiling provar gargalo; não sacrificar cor/alpha/cancel. 
Áudio stereo float32 48kHz x300s ~115,2 MB por stem, quatro stems ~461 MB sem cópias. Mix em blocos/stream, resampling controlado, peak/loudness duas passagens; evitar guardar tudo em Float32 arrays. 
Estimativas explícitas, não medir RAM total pelo RSS Node. Coletar CPU time/wall, process tree RSS e VRAM, disco high-water, cache, encode/decode timings, per-frame p50/p95/slowest, cold/warm. Frames/s e real-time factor (wall/outputSeconds). Testar mesma cena, perfil, driver, versão, seed; três repetições se viável. Não comparar motores com cenas diferentes e concluir velocidade.

## 6. QA técnica aprofundada

| Gate | Verificação |
|---|---|
| Project | schema, deps resolvidos, IDs, durations, clocks, assets rights/availability, capability compatibility |
| Shot/frame | exact frames/dimensions/fps, alpha/color metadata, render success, no NaN/inf, sample image and expected motion; full decode quando viável |
| Editorial | no gap/duplicate/unintended overlap, transitions/handles and retime, timebase/PTS monotonic, captions correct, audio aligned |
| Audio | sample count/duration/channel layout, loudness/true peak/clipping, unexpected silence/gaps, compare words/captions, escuta |
| Color | chart/ramps, no double transform, scopes/levels, tags match, premultiplied edge test |
| Delivery | ffprobe/ffmpeg decode, codec/dimensions, exact video frames, duration tolerance explicit for audio, sidecars parse/coverage, checksums, playback |
| Integrity | engine immutable during production, input/hash, cache and publication journal, output paths, cancellation/restore |
| Visual/artistic | style frames, native/360p, sampled and motion clips, overlap/contrast alerts, human/agent critique and revision |

Compare pre-encode exact pixels on same pinned runtime when deterministic; encoded lossy frames use tolerância, perceptual metrics (SSIM/PSNR/VMAF se reference adequada; VMAF não mede beleza, gráficos podem ter artefatos não capturados). HDR compare space and exposure. GPU/temporal simulation may not bit-identical; document tolerance and expected behavior. Detect cuts/blank/flicker heuristically, don't treat intentional still/fade/overlap as automatic fail; annotate expected events. Sample across entire project, scene changes and all render boundaries, verify decoded frame counts exactly. Audio gaps no more than explicit tolerance; compare PCM near junctions and timecodes. Agent visual review based on actual pixels, video playback if available and voice audition, not just QA JSON.

## 7. Operational reliability

Failure injection: killed encoder, worker crash, GPU context loss, missing asset/font, path escape, corrupt cache, wrong frame count, mismatched color, journal interrupted, disk full, cancellation during bake/encode/mux, output locked on Windows, publication rollback, restart. Test no original data loss and no reused invalid artifact. CI CPU minimal deterministic fixtures; real GPU and 1080p long tests local or dedicated machine only when available; logs and contact sheets with rights, no huge binaries on public repo. Dependency lock and version matrix, SBOM/license inventory, review upstream releases and patch CVEs; no upgrade blindly. Quality budgets independent of safety caps: use preview reduction on slow hardware, preserve final required quality or report inability.
