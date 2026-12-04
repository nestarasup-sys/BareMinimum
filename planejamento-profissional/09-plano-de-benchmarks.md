# 09 — Protocolo de validação comparativa e provas de conceito

Nenhuma destas provas foi executada nesta auditoria. São planos reproduzíveis para eventual desenvolvimento autorizado, separados do benchmark permanente de cinco minutos. O objetivo é substituir discussão abstrata sobre "melhor tecnologia" por comparação de qualidade, custo e autonomia. Não alterar prompt-agua-v1. Não usar ranking de GitHub stars como critério.

## 1. Matriz P0: testes equivalentes

| ID | Tarefa fixa | Candidatos | Evidência de aceitação |
|---|---|---|---|
| V01 | 8s/1080p30: três sólidos geométricos de metal fosco, vidro/frosted e plástico acetinado, fundo de estúdio, bevel, luz grande, macro e câmera em dolly/orbit | v1 Three atual, Three enriquecido, Blender EEVEE, Cycles CPU/HIP | material distinto, reflexos/sombras plausíveis, sem clipping/flicker, 3 style frames nativos e MP4; preferência do titular, tempo/RAM/VRAM |
| V02 | 8s/1080p30: título editorial pt-BR acentos/ligaturas, morph de path e composição com 2.5D/parallax | v1 SVG, Motion Canvas, Remotion, Pixi/Skia somente se necessário | kerning/line breaks, safe margins, alpha, motion fidelity, frame seek/revision, autonomia |
| V03 | 12s/720p30: água em seção de tubulação, câmera e fluxo direcional, labels e factual markers | Blender + motion, v1 SDK, Manim quando adequado | clareza de direção, scale/units, não confundir ilustração e física, no overlap de labels |
| V04 | 12s: composição de EXR 3D + RGBA título, crossfade real e grade, com alpha edges | compositor Blender/OIIO/OCIO + FFmpeg vs PNG display pipeline | ramp/alpha test e uniformidade de cor, sem double tonemap, frames/timestamps exatos |
| V05 | 30–60s de locução pt-BR com siglas, números e pausas, música/FX | Windows SAPI, Piper, Kokoro candidato e voz autorizada (quando possível) | escuta cega, pronúncia, WER/ASR auxiliar, duração/timing, LUFS/peak, CPU/VRAM e licença |
| V06 | mesma fonte 1080p/30fps/15s, conteúdo com linhas e gradientes/texto | FFmpeg libx264 vs h264_amf quando disponível | frame count e stream tags, bitrate/quality target, SSIM/PSNR/perceptual compare, encode elapsed; não confundir com render speed |
| V07 | mesmo projeto de 4 shots e revision alterando título/camera/voice | scheduler/cache proposed | hit/miss correto, re-render apenas dependencies, cancel/restart/corruption, no stale frames |
| V08 | 300s benchmark v1, código congelado, fresh agent | v1 quando BM-011 pronta vs future stack se construída | integridade, duration/frames/chapters, factuality, voice, artistic rubrica v1, total elapsed, revisions |

V01 é prioritário porque o usuário gostou de geometrias 3D; o objetivo não é copiar estética de marca, mas ver diferença real de material/luz/câmera. Configurar mesma geometria aproximada, lentes e paleta; em teste de motor, manter direção artística e inputs iguais, não comparar versão antiga mal dirigida com nova mais bem dirigida sem separar o fator. Em teste de pipeline completo, permitir criatividade por adapter e medir qualidade resultante, documentar diferenças. V02 testa precisamente qualidade visual além de cards. V03 avalia ciência. V08 mantém prompt original congelado, sem facilitar.

## 2. Registro de ambiente e execução

- Hardware/CPU/RAM/GPU/VRAM e driver efetivos, OS, storage, runtime, Blender/Chrome/FFmpeg exact build, model/font/asset hashes, engine flags, color config, license status. Anotar se hardware sharing/display, energia e temperatura quando mensurável.
- Render cold/warm; pelo menos 2 runs equivalentes, preferível 3, reportar median/range, p50/p95 frame latency, elapsed/real-time factor, peak RAM process tree/VRAM, disk, cache. Não excluir falha lenta; registrar timeout e retry. Encode isolado e end-to-end separados. 
- Mesmos resolution/FPS/frame count, seed, style frames, assets, codec/preset/target, audio. Se comparação de qualidade exigir diferenças, registrar. Perf público Blender Open Data [R06] contextualiza hardware, não equivale a tempo de nossos shots. Sem benchmark inventado.
- Artefatos: original scene source, log, hashes, PNG stills/contacts native and 360px, clips/MP4, QA JSON, frame samples before/during/after transition, audio WAV/mix e caption sidecar. Guarde localmente; só docs ou contatos licenciados e pequenos no Git.

## 3. Rubrica e decisões

Gates técnicos eliminatórios: render real, exata duração/frames, integridade, sem engine edit pelo produtor, no watermarks não solicitados, direitos, sem bugs críticos de cor/alpha/áudio/timing. Visual: titular avalia A/B preferencialmente sem identificação do motor, com mesmo conteúdo, 0–5 por material/luz, composition, motion, legibility, style, factual clarity, narrative, sound. Agent score separado; N/A para mídia não vista/ouvida. Não usar VMAF ou número de efeitos como qualidade artística. Avaliar também autoria: tempo/token quando medido, número de tool calls/retries, mudanças de engine (proibido), scenes geradas/revisadas, assets usados, dificuldade de fazer ajuste posterior, reproducibility. Testar fresh session só com skill/registry, sem instruções anteriores.

Decisão de seleção: escolha o 2D default que superar v1 em qualidade e velocidade de revisão, mantendo legal e export; se dois têm forças diferentes, incluir segundo somente por necessidade concreta. Blender escolhido conceitualmente para 3D, confirmar HIP/EEVEE/Cycles e visual; se CPU muito lento, restringir a hero shots e use stylized rendering, não abandonar qualidade toda. AMF opcional se melhora encode e qualidade aceitável. Se ComfyUI/modelo local falhar, continue com assets autorizados/procedural; não obrigar IA generativa. Se TTS inadequado, preferir voz gravada/import e report. Nenhuma nota de arquitetura substitui teste.

## 4. Formulário de prova (copiar para out/ em futura execução)

- ID e revision / fecha / objetivo:
- Engine/adapter e versões / hardware real:
- Comando e exit / perfil / input hash / artifacts:
- Timing: import, compile, prep/bake, render, comp, encode, QA, revisão:
- Cold/warm runs, frame latency, RSS tree, VRAM, disk, cache hits:
- Exact frames, FPS, duration, audio, color/alpha, captions:
- Visual evidence timestamps / issues / before-after:
- Avaliação do titular e agente (0–5/N/A, justificativa):
- Limite de ambiente vs engine vs autoria:
- Licença/asset source / decisão de adotar, investigar ou descartar:

Não realizar agora; esta branch contém planejamento, sem outputs ou scripts executáveis.
