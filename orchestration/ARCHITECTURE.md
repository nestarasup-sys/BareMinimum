# Arquitetura atual — BM-008 (referência operacional)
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

Composition: 8 primitives, 96 layers agregadas, 2048 keyframes, 64 por track, 300 partículas, grupos profundidade <=3. Transições crossfade/wipe renderizam frames base independentes do backend, congelam um PNG do frame final anterior em cache local ao plano, serializam somente a janela de transição e acrescentam reserva de 12 bytes/pixel ao orçamento estimado; captions entram uma vez após composição. CPU e WebGL/SwiftShader podem alternar na mesma timeline. Preview é declarado como CPU. Áudio/captions preservam offsets globais. Áudio local apenas sob raiz explicitamente autorizada, realpath e limites, protocolos file,pipe. Não aceita código/markup, URLs ou scripts arbitrários de JSON. TTS Windows opcional, direitos da voz local não confirmados para redistribuição. Fonts dependem do sistema; assets visuais externos e shaders arbitrários não implementados.

## Extensão e segurança
Manter dois caminhos: manifesto declarativo para dados não confiáveis e autoria JS/TS confiável, executada explicitamente pelo operador em ambiente isolado. SDK gera dados, nunca carrega callback do manifesto. O código confiável tem privilégios do runtime, não é sandbox. Testar determinismo, segurança, orçamento, compatibilidade e vídeo real. Sem rede automática, licença comercial presumida ou serviço pago. Manter pipeline e validação compartilhados. Priorizar qualidade visual por desafios reais, não expandir JSON por conveniência. Não duplicar renderizadores nem adotar GUI sem necessidade.

## Próximos passos
BM-007: autoria procedural, transições CPU/WebGL, rollback de sidecars, smoke procedural e produções com direção artística independente. Preview permanece CPU e descreve essa limitação em cada execução. Discovery da Skill em sessão nova permanece sem validação. BM-008+ guiadas por limitações visuais observadas (tipografia, assets, 3D, composição, performance). Ver ROADMAP.md.

## Tipografia BM-008
Campo opcional typography em layer text: estilo fechado, wrap de palavras, linhas explícitas, largura/altura e quantidade de linhas limitadas, ajuste estimado, famílias genéricas. src/creative/typography.mjs; legado inalterado. Sem métricas reais, fontes locais cadastradas ou imagem externa ainda. Testes isolados aprovados e integração pendente. Framework pessoal; Studio local opcional, sem infraestrutura comercial.

### Recuperação BM-008
Separar validação estrutural síncrona de prepareVisualResources assíncrono antes de iniciar backend/encode. Contexto de runtime por WeakMap, lookup scene/layer; composição síncrona usa layout preparado e imagens PNG internas. Mesmo plano entregue ao WebGL, cujo fallback já chama renderFrameSvg; preview/preflight usam a preparação comum. Não aceitar dados base64/path arbitrário no manifesto, somente path relativo sob assetRoot explícito. A02 deve trocar layout estimado por medido na etapa de preparação, preservando API/legado. Limites locais e combined budget; sem garantia de segurança contra troca maliciosa de arquivos durante leitura, nem cancelamento instantâneo de operação Sharp nativa. Integração ainda não validada no clone.
