# Arquitetura atual — BM-009 (referência operacional)
Histórico: Git, DECISIONS.md, CHANGELOG.md e relatórios das missões. Este arquivo descreve o estado atual, não repete cronologia.

## Fluxo
Agente com Skill → brief opcional ou autoria programática confiável → manifesto JSON v1 → validação/timeline → render de frames → captions/encode → áudio AAC → QA/publicação. Sem servidor remoto obrigatório, LLM interno ou editor gráfico necessário.

| Módulo | Responsabilidade |
|---|---|
| .agents/skills/bareminimum-video | Instruções de produção, referências e casos de avaliação; discovery em sessão nova ainda não verificado |
| src/production | Compilador de brief, storyboard, CLI, preflight e QA de mídia; validação não é aprovação artística |
| src/core/timeline.mjs | Frames inteiros, intervalos [start,end), versão e tipos de cenas, transição de entrada sem deslocar timeline |
| src/creative | Composição declarativa, tracks/easings, partículas seedadas, máscaras, gradientes, SDK; sampleMotion, órbita e stagger tipográfico Unicode convertem autoria confiável em dados v1 |
| src/render/scenes.mjs | Validação de props e despacho SVG para typography/logo/infographic/product/education/three-d/composition |
| src/render/3d | CPU procedural convexo; WebGL2 opcional Three.js/Chrome/SwiftShader, produto multiparte, câmeras, materiais e sombras de mapa. Sem GPU física medida |
| src/audio | SFX, faixas locais autorizadas, mix/fades/ducking PCM mono 48 kHz, captions SRT/VTT |
| src/render/pipeline.mjs | Sharp PNG em lotes limitados/ordenados, composição raster comum CPU/WebGL, FFmpeg stdin, backpressure, timeout/abort, H.264/yuv420p, mux AAC e ffprobe |
| src/render/publication.mjs | MP4 e sidecars com rollback em erros comuns, não transação crash-atomic |
| test / examples / .github/workflows | Regressão, demonstrações e CI Linux/Node 24 sem Chrome obrigatório |

## Contrato e limites
Node >=22.12, Node 24 recomendado, FFmpeg/ffprobe com libx264, Chrome opcional. Manifesto v1: dimensões pares 16..4096, fps 24/25/30/50/60, 1..200 cenas, duração e ids validados. Orçamento padrão de render 4 Mpx/frame, 900 frames, 30 s, concorrência 4; hard limits e flags em budget.mjs. Brief limita formato a portrait/landscape/square 720p e 24 beats, arredonda tempos cumulativos, preserva fonte e storyboard. Direto manifesta recursos adicionais.

Composition: 9 primitives, 96 layers agregadas, 2048 keyframes, 64 por track, 300 partículas, grupos profundidade <=3. Transições crossfade/wipe renderizam frames base independentes do backend, congelam um PNG do frame final anterior em cache local ao plano, serializam somente a janela de transição e acrescentam reserva de 12 bytes/pixel ao orçamento estimado; captions entram uma vez após composição. CPU e WebGL/SwiftShader podem alternar na mesma timeline. Preview é declarado como CPU. Áudio/captions preservam offsets globais. Áudio local apenas sob raiz explicitamente autorizada, realpath e limites, protocolos file,pipe. Não aceita código/markup, URLs ou scripts arbitrários de JSON. TTS Windows opcional, direitos da voz local não confirmados para redistribuição. Fontes dependem do host e arquivos locais autorizados; imagens locais suportadas. Shaders arbitrários não implementados.

## Extensão e segurança
Manter dois caminhos: manifesto declarativo para dados não confiáveis e autoria JS/TS confiável, executada explicitamente pelo operador em ambiente isolado. SDK gera dados, nunca carrega callback do manifesto. O código confiável tem privilégios do runtime, não é sandbox. Testar determinismo, segurança, orçamento, compatibilidade e vídeo real. Sem rede automática, licença comercial presumida ou serviço pago. Manter pipeline e validação compartilhados. Priorizar qualidade visual por desafios reais, não expandir JSON por conveniência. Não duplicar renderizadores nem adotar GUI sem necessidade.

## Próximos passos
BM-008 DONE. BM-009: direção cinematográfica 3D e preview WebGL fiel, materiais/luzes e GPU opcional. Preview existente ainda CPU; discovery independente da Skill não foi verificada. Ver ROADMAP.md e o relatório BM-008 para limites e evidências.

## Tipografia e imagem BM-008
Campo opcional typography em layer text: estilo fechado, wrap de palavras, linhas explícitas, width/height/lines limitados. A API síncrona `layoutTypography` mantém estimativa para autoria; o renderer prepara métricas Pango reais e PNG do texto antes de frames, via Sharp/Pango e cache de layout limitado. `fontFamily` é nome seguro de família local; `fontId` referencia somente TTF/OTF em `assetRoot/fonts/<id>`, com contenção realpath, assinatura e limites. Sem URL, CSS, instalação ou download. Fontes não são versionadas.

Image layers aceitam PNG/JPEG/WebP estático, recorte contain/cover/foco, transform e tracks. `prepareVisualResources` prepara fontes, layouts e imagens sob assetRoot antes do backend e guarda contexto em WeakMap do plano; os frames continuam síncronos e a API JSON não carrega bytes. Preview, preflight, CPU, WebGL fallback e pipeline usam o mesmo plano. Limites de arquivo/pixels/layers/bytes são agregados com o orçamento de frames; o cache de ink rasterizado é limitado a 16 MiB. O PNG é redecodificado internamente pelo rasterizador em cada frame, sem reler o asset original. Não é sandbox contra mutação concorrente maliciosa no diretório nem interrompe operações Sharp nativas instantaneamente. Ver decisão ADR-013 e relatório BM-008.

## Câmera BM-009 (experimental)
`src/render/3d/camera-rig.mjs` é módulo puro compartilhado com browser por rota local fixa. `cameraRig` substitui turns/camera em three-d: 2–16 keys em tempos normalizados 0..1, azimuth/elevation/distance/fov/targetY, linear/smooth/hold, spinTurns opcional. Ângulos sem wrap automático. CPU projeta malha convexa aproximada, WebGL recebe mesma posição/alvo/fov; não é equivalência visual. Legacy sem rig preservado. Testes isolados e estudo CPU passaram; integração WebGL/CI pendente. Não expandir contrato em linguagem; priorizar composição 3D reutilizável e extensões confiáveis explicitamente executadas.
