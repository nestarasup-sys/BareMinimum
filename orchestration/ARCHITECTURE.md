# Arquitetura atual — BM-011 (referência operacional)
Histórico: Git, DECISIONS.md, CHANGELOG.md e relatórios das missões. Este arquivo descreve o estado atual, não repete cronologia.

## Fluxo
Agente com Skill → brief opcional ou autoria programática confiável → manifesto JSON v1 → validação/timeline → render de frames → captions/encode → áudio AAC → QA/publicação. Sem servidor remoto obrigatório, LLM interno ou editor gráfico necessário.

| Módulo | Responsabilidade |
|---|---|
| .agents/skills/bareminimum-video | Instruções de produção, referências e casos de avaliação; discovery em sessão nova ainda não verificado |
| src/production | Compilador de brief, storyboard, CLI, preflight e QA de mídia; validação não é aprovação artística |
| src/core/timeline.mjs | Frames inteiros, intervalos [start,end), versão e tipos de cenas, crossfade/wipe/dip de entrada sem deslocar timeline |
| src/creative | Composição declarativa, tracks/easings, partículas seedadas, máscaras, gradientes, SDK; sampleMotion, órbita e stagger tipográfico Unicode convertem autoria confiável em dados v1 |
| src/render/scenes.mjs | Validação de props e despacho SVG para typography/logo/infographic/product/education/three-d/composition |
| src/render/3d | CPU procedural convexo mantém presets; WebGL2 opcional Three.js/Chrome/SwiftShader e DSL fechada de geometrias, materiais, parenting, câmera e iluminação. Limites agregados por cena/projeto e disposal de recursos únicos. GPU física identificada, modo hardware experimental instável |
| src/audio | SFX, faixas locais autorizadas, mix/fades/ducking PCM mono 48 kHz, captions SRT/VTT |
| src/render/pipeline.mjs / long-pipeline.mjs | Pipeline curto preservado e modo longo opt-in; janelas globais limitadas, H.264, concat segura stream-copy, mix AAC global, captions sidecar, journal/cache verificáveis, QA e publicação sem sobrescrever destino |
| src/render/publication.mjs | MP4 e sidecars com rollback em erros comuns, não transação crash-atomic |
| test / examples / .github/workflows | Regressão, demonstrações e CI Linux/Node 24 sem Chrome obrigatório |

## Contrato e limites
Node >=22.12, Node 24 recomendado, FFmpeg/ffprobe com libx264, Chrome opcional. Manifesto v1: dimensões pares 16..4096, fps 24/25/30/50/60, 1..200 cenas, duração e ids validados. Orçamento padrão de render 4 Mpx/frame, 900 frames, 30 s, concorrência 4; hard limits e flags em budget.mjs. Brief limita formato a portrait/landscape/square 720p e 24 beats, arredonda tempos cumulativos, preserva fonte e storyboard. Direto manifesta recursos adicionais.

Composition: 9 primitives, 96 layers agregadas, 2048 keyframes, 64 por track, 300 partículas, grupos profundidade <=3. Transições crossfade/wipe/dip renderizam frames base independentes do backend, congelam um PNG do frame final anterior em cache local ao plano, serializam somente a janela de transição e acrescentam reserva de 12 bytes/pixel ao orçamento estimado; captions entram uma vez após composição. CPU e WebGL/SwiftShader podem alternar na mesma timeline. Preview aceita backend explícito CPU/WebGL e escala reduzida opcional; WebGL fecha o renderer mesmo em falha. Áudio/captions preservam offsets globais. Áudio local apenas sob raiz explicitamente autorizada, realpath e limites, protocolos file,pipe. Não aceita código/markup, URLs ou scripts arbitrários de JSON. TTS Windows opcional, direitos da voz local não confirmados para redistribuição. Fontes dependem do host e arquivos locais autorizados; imagens locais suportadas. Shaders arbitrários não implementados.

## Extensão e segurança
Manter dois caminhos: manifesto declarativo para dados não confiáveis e autoria JS/TS confiável, executada explicitamente pelo operador em ambiente isolado. SDK gera dados, nunca carrega callback do manifesto. O código confiável tem privilégios do runtime, não é sandbox. Testar determinismo, segurança, orçamento, compatibilidade e vídeo real. Sem rede automática, licença comercial presumida ou serviço pago. Manter pipeline e validação compartilhados. Priorizar qualidade visual por desafios reais, não expandir JSON por conveniência. Não duplicar renderizadores nem adotar GUI sem necessidade.

## Próximos passos
BM-009 DONE. Extensão declarativa limitada com geometria/material/parenting e look por cena; CPU rejeita explicitamente recursos exclusivos WebGL. Prévia WebGL partilha o compositor raster e escala opcional. SwiftShader continua padrão portátil; hardware AMD não inicializou dentro de 120 s neste host. Consulte reports/BM-009.md. BM-010 DONE (diagramas/dados/simulação). BM-011 passa a validar vídeo pessoal de 5 minutos (9000 frames a 30 fps) com montagem global e QA, sem elevar hard limits para contornar orçamento.

## Tipografia e imagem BM-008
Campo opcional typography em layer text: estilo fechado, wrap de palavras, linhas explícitas, width/height/lines limitados. A API síncrona `layoutTypography` mantém estimativa para autoria; o renderer prepara métricas Pango reais e PNG do texto antes de frames, via Sharp/Pango e cache de layout limitado. `fontFamily` é nome seguro de família local; `fontId` referencia somente TTF/OTF em `assetRoot/fonts/<id>`, com contenção realpath, assinatura e limites. Sem URL, CSS, instalação ou download. Fontes não são versionadas.

Image layers aceitam PNG/JPEG/WebP estático, recorte contain/cover/foco, transform e tracks. `prepareVisualResources` prepara fontes, layouts e imagens sob assetRoot antes do backend e guarda contexto em WeakMap do plano; os frames continuam síncronos e a API JSON não carrega bytes. Preview, preflight, CPU, WebGL fallback e pipeline usam o mesmo plano. Limites de arquivo/pixels/layers/bytes são agregados com o orçamento de frames; o cache de ink rasterizado é limitado a 16 MiB. O PNG é redecodificado internamente pelo rasterizador em cada frame, sem reler o asset original. Não é sandbox contra mutação concorrente maliciosa no diretório nem interrompe operações Sharp nativas instantaneamente. Ver decisão ADR-013 e relatório BM-008.

## 3D reutilizável e CameraRig (BM-009)
`scene-model.mjs` valida geometrias fechadas, IDs, transforms, parenting ordenado/profundidade, materiais PBR simples e controles look. Limites por cena e agregados de malhas/triângulos protegem o projeto; browser deduplica geometria e libera recursos únicos ao trocar cena. Nenhum código ou shader vem do manifesto. CPU preserva presets legados e falha com indicação quando recebe composição/look exclusivos WebGL. `cameraRig` mantém 2–16 keys normalizadas com easing e spin opcional; posição/alvo/FOV são compartilhados entre adaptadores, mas geometria/iluminação CPU não é visualmente equivalente a WebGL. Preview WebGL usa compositor e captions compartilhados e fecha renderer em `finally`.

## Diagramas, dados e simulação (BM-010)
`src/creative/diagram.mjs` oferece `createMotionPath` (distância e tangente em pixels), `routeFlow` (pacotes finitos) e `dataChart` (valores limitados mapeados a layers/tracks v1). `src/creative/simulation.mjs` oferece campo orbital qualitativo seedado, amostrado por frame absoluto e limitado a 1.536 keyframes. Tudo é SDK confiável que gera dados v1, usa o orçamento/renderer atual e não executa JSON. Produções em `examples/bm010-water-network.json` e `examples/bm010-scientific-field.json`; baseline original 6 s, 37 layers/235 keys, continua em `examples/diagram-flow-baseline.mjs` e `build:diagram`. Ver relatório BM-010. Benchmark congelado usa somente recursos publicados, sem alteração do motor durante produção.

## Render longo (BM-011; implementação local em validação)
`frame-windows.mjs` planeja janelas <=900 frames/30 s, total <=300 s e <=600 janelas; não mutila manifestos/cenas nem rebaseia tracks. `renderFrameWindow` mantém frames absolutos, contexto da transição no frame de origem e caption única por frame. O pipeline curto reutiliza o iterador sem mudar budgets. `long-pipeline.mjs` codifica segmentos silenciosos H.264 com timebase comum, verifica cada segmento e concatena via demuxer restrito a filenames internos e protocolo `file,pipe`; produz mix PCM global, um AAC, SRT/VTT global, QA de stream/timestamps/frames/áudio/fronteiras e contato. Journal por rename atômico retoma só segmento com hash, ffprobe, decode e amostras válidas; fingerprint inclui renderer/código, manifesto, ferramenta, configuração e assets. Diretório exclusivo `.work/`, sem symlink e limite de disco; não sobrescreve destino. Preflight exige raiz para mídia local. Dip-through-black evita títulos concorrentes; crossfade/wipe continuam disponíveis. O build 300 s/9000f permanece em `out/` e nunca é commitado. Candidate BM-011 aguarda local gate e CI; ver `reports/BM-011.md`.


## Roadmap de evolução autorizado (planejamento, não capacidade atual)
BM-012–020 foram detalhadas e aguardam implementação sequencial. CONTINUOUS.md rege lote delegado; VISUAL-QUALITY.md estabelece captions clean, identidade, style frames e revisão. BM-013 mede GPU/perf/cache, BM-014 composição híbrida, BM-015 lookdev Three, BM-016 motion/adapter externo por prova, BM-017 mídia/áudio, BM-018/019 Studio local e BM-020 validação. Não interpretar planos como features existentes. A arquitetura operacional acima deve ser atualizada a cada entrega real. Estudo profissional em branch separada não é migração autorizada.
