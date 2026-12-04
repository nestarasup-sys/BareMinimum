# Histórico de alterações

## 2026-12-04 — BM-012 DONE técnico delegado; fechamento em validação
- Legendas versionadas clean/legacy/sidecar com overlay compacto, métricas Sharp/Pango, wrap Unicode e integração no preview/curto/longo/CPU/WebGL; briefs novos escolhem clean, manifestos antigos preservam legacy.
- SDK e brief recebem style bible semântica/zonas; preflight agrega lints estruturais heuristicamente datados com override intencional. Produções e fontes de teste permanecem em `out/`, fora do Git.
- Duas peças originais reais (10s) e seis variantes caption (12s, landscape/portrait) revisadas; colisão brand/subtitle corrigida após preflight. PREMIUM after mantém o hash do baseline por não exercitar as novas opções. Relatório completo em `reports/BM-012.md`.
- Candidato `99ffeae317b0a6dd4b68a8cad5119d0c46b061ca`, CI GitHub `47322064701` success; gates locais concluídos: 135/135 testes, smokes da CI e QA de mídia. BM-012 DONE técnico delegado, BM-013 READY. CI do commit docs-only atual ainda precisa passar antes de iniciar a missão seguinte; aprovação estética do titular não foi declarada.

## 2026-12-04 — BM-011 encerramento técnico delegado
- Candidato `d7db0a595814652ccf0b50783d8312bd7da85bdf`, CI GitHub `47298861552` success; fechamento docs-only `633044c2ea934f776c18bbc31bd19e2e2ebfa2b3`, CI `47299163956` success. BM-011 DONE e BM-012 IN_PROGRESS por autorização contínua.

## 2026-12-04 — BM-011 (executor; candidato local, CI pendente)
- Modo longo opt-in até 300 s/600 janelas/900 quadros por janela, sem elevar limites curtos; CLI validate/preflight/preview/render e orçamento de mix/armazenamento global.
- Segmentos H.264 silenciosos com timebase comum, concat demuxer interno `safe=1` por stream-copy, uma mix PCM/AAC global, sidecars SRT/VTT, journal/fingerprint de inputs e retomada apenas de segmentos hash/ffprobe/decode/sample verificados.
- QA longa inclui decode integral, 9000 timestamps contínuos, 43 amostras de fronteira, comparação pixel-a-pixel pós-concat, áudio 48 kHz com tolerância explícita, contact sheet real e métricas por fase. CI adiciona `smoke:long`; dip-through-black disponível junto de crossfade/wipe.
- Produção técnica local original 1280×720/30 fps/9000 frames/300 s criada com voz pt-BR local e trilha procedural não redistribuíveis, 26 captions SRT/VTT; dois renders completos após corrigir títulos sobrepostos; mídia fica ignorada em `out/`. Report: `reports/BM-011.md`.

## 2026-12-04 — BM-009
- CameraRig integrado em preview/render CPU e WebGL; extensão 3D declarativa de geometrias fechadas, materiais físicos simples, parenting, orçamento agregado e look por cena; SDK gera dados sem executar código do manifesto.
- Preview WebGL compõe transições e captions pelo caminho compartilhado, suporta escala reduzida e fecha renderer em falha. CPU informa incompatibilidade para features exclusivamente WebGL.
- Dois desafios 3D pessoais distintos, paisagem 9 s e retrato 10 s, renderizados com áudio/captions, QA e inspeção de quadros; smoke WebGL repetível. GPU física permanece experimental após timeout em AMD RX 7600.
- Evidência detalhada em `orchestration/reports/BM-009.md`.

## 2026-12-03 — BM-007
- SDK confiável inclui amostragem de trajetória, órbita e texto escalonado por palavra/grapheme Unicode com locale explícito; dois exemplos executáveis verticais/horizontais usam essas APIs.
- Crossfade/wipe usam frames base e composição raster comum CPU/WebGL; cache anterior é local/limitado, janela serial e reserva de memória entram no orçamento. Preview declara CPU.
- Rollback de sidecars preserva e informa backup se a restauração falhar; smoke procedural curto entrou na CI e um fixture local cobre WebGL 2D→3D→2D com áudio/captions.
- Relatório BM-007 registra desafios renderizados, QA técnica, rubrica visual separada, revisão de um defeito, benchmarks e limitações.

## 2026-12-03 — BM-005
- Ampliada a composição declarativa com ellipse/polygon/gradient/stroke/groups, easing cubic-bezier e helpers SDK confiáveis; limites globais de layers, keyframes e partículas.
- Adicionados reveal wipe/circle, partículas determinísticas com seed, glow limitado, crossfade/wipe entre cenas e rejeição explícita de transição no WebGL; áudio e captions mantêm offsets globais.
- Corrigida exportação SRT/VTT para markup literal e sem injeção por quebras de linha; teste de rollback dos sidecars e whitelist FFmpeg `file,pipe`.
- Showcases originais de 20 s retrato e variantes 9 s paisagem/quadrado com SFX/captions; metadados e contatos inspecionados no relatório BM-005.

## 2026-12-03 — BM-004
- Integradas cues PCM e até oito faixas locais limitadas/contidas por assetRoot, FFprobe/decode com orçamento, trim/fades, ducking, pico 0,85 e mux AAC sem recodificar o vídeo.
- Adicionadas captions globais com overlay CPU/WebGL e SRT/VTT; CI smoke testa frames, AAC decodificado, RMS/pico, repetibilidade e sidecars sem voz/modelo.
- Adicionados showcases sintéticos verticais e horizontais com três cenas, SFX, ambiente local, narração TTS pt-BR local e legendas; voz e vídeos TTS permanecem fora do Git. Evidências em `reports/BM-004.md`.

## 2026-12-03 — BM-003
- Integradas as malhas 3D CPU ao pipeline comum; câmera hero/orbit, temas e amostragem de 1/4 e 3/4 de volta.
- Incluído backend Three.js/WebGL2 opcional em Chrome headless SwiftShader, produto multiparte com luzes, materiais e sombras; timeline 2D e FFmpeg compartilhados.
- Corrigidos preflight ffprobe e cancelamento antes/durante probe; smoke curto cobre os seis kinds e backend WebGL determinístico local.
- Dois exemplos mistos, benchmark equivalente, inspeção visual e relatório em `reports/BM-003.md`.

## 2026-12-03 — BM-002
- Cinco cenas 2D, layouts retrato/paisagem/quadrado e tema opcional claro/escuro no manifesto v1.
- Render limitado com Sharp/FFmpeg stdin, backpressure, orçamento, cancelamento e substituição atômica; QA genérica via ffprobe e smoke determinístico.
- Adicionados fixtures e scripts para smoke curto, paisagem e quadrado, além de CI Linux com Node 24.
- Relatório, benchmark e inspeção visual: `reports/BM-002.md`.

## 2026-12-03 — BM-000
- Inicialização do repositório main, governança de ciclos, prompts, roadmap e BM-001.
- Core de validação de manifesto/timeline, CLI de planejamento, fixture e testes Node.
- 13 verificações lógicas em JavaScript executadas; execução npm e mídia pendentes.

## 2026-12-03 — BM-001 (revisado e aceito)
- Adapter SVG/Sharp e FFmpeg local com tipografia, barras proporcionais e monograma animados por frame.
- Adicionados preview, render e smoke; validação estrita de props, tipos não implementados e CLI inválida.
- Showcase validado via ffprobe e inspeção de nove frames decodificados; setup, dependências e decisão de licença documentados.

## 2026-12-03 — BM-002 / intervenção do orquestrador
- Revisão da entrega BM-001, aprovação baseada em código e evidência do Codex (sem MP4 original no Git).
- Implementados product/education, logo brandName opcional, amostragem QA genérica, preview parametrizado e manifesto de cinco cenas.
- Teste local isolado: três testes Node aprovados, Sharp/FFmpeg render de duas cenas 720x1280, 30 fps, 180 frames/6 s; inspeção visual de seis frames. Integração completa e performance são gate BM-002.

## 2026-12-03 — BM-003 / intervenção do orquestrador
- BM-002 aceita; CI remoto confirmado. Mantido pipeline limitado.
- Novo kind three-d: malhas convexas, perspectiva, normais, iluminação difusa, três shapes e três cores, integrado ao dispatcher; fixture e comandos 3D, testes unitários e integração.
- Render isolado 720×1280/30 fps/180 frames/6 s e 2 testes Node aprovados; integração completa, backend avançado e produto 3D serão gate BM-003.

## 2026-12-03 — BM-004 / intervenção do orquestrador
- BM-003 aceita, CI confirmado; WebGL avançado preservado.
- Novo sintetizador PCM de 3 SFX, timeline em amostras, mix e QA AAC, fixture sound-motion, integração mux atômico e testes.
- Quatro testes unitários isolados verdes; mux real de 180 frames/6 s com áudio AAC 48 kHz mono/6 s e vídeo copiado. Pipeline completo pendente de execução no clone. Deadline interno passa a incluir inicialização do backend; probe inicial verifica exit code.

## 2026-12-03 — BM-005 / intervenção do orquestrador
- BM-004 aceita, CI confirmado.
- Novo kind composition, layers rect/circle/text/line, transform e tracks x/y/scale/rotation/opacity, 5 easings, cor hex estrita, limites e SVG determinístico.
- Três testes unitários locais aprovados. Demo de duas cenas 720x1280/30 fps/180 frames/6 s H.264 renderizada com Sharp/FFmpeg, seis frames inspecionados. Integração e transições/efeitos pendentes.

## 2026-12-03 — BM-006 / intervenção do orquestrador
- BM-005 aceita, CI 47227599764 confirmado.
- Skill local bareminimum-video com workflow, referências e casos de avaliação; compiler de brief com storyboard, arredondamento cumulativo, SFX/captions/transições e validação reutilizada; CLI de produção, fixture NOVA e testes.
- 29 verificações do compiler puro executadas no ambiente JS; integração Node/CLI, descoberta da Skill e render do fixture ainda pendentes. Sem dependências novas.

## 2026-12-03 — BM-006 / execução do Codex
- Integração local concluída: 66/66 testes; quickstart brief→manifest→preflight→preview→render→QA; smokes short/audio/creative e WebGL aprovados. Fixture NOVA: 720×1280, 30 fps, 252 frames/8,4 s, áudio AAC e três legendas.
- Adicionados preflight (runtime, FFmpeg/libx264, ffprobe, Chrome opcional, orçamento/asset paths) e QA real com ffprobe, validação de sidecars/áudio, decode amostras, JSON e contact sheet <=500 KiB. Brief source é preservado e erros indicam beat/layer.
- Três pedidos originais renderizados (vertical SaaS 10 s, educação paisagem 8 s, produto 3D WebGL 6 s); dois estilos de authoring, revisão sem sobrescrever e folhas leves inspecionadas. Descoberta da Skill em sessão separada não verificada; transições WebGL continuam explicitamente rejeitadas e B-027 fica para BM-007.
- O workflow CI existente executará a suíte acima no commit de `main`; nenhuma dependência nova.

## 2026-12-03 — BM-007 / intervenção do orquestrador
- BM-006 aceita, CI 47235857343 confirmado no SHA entregue.
- SDK sampleMotion: funções confiáveis → tracks v1 com tolerância e estatísticas, exemplo orbital e teste de integração. Três testes Node isolados passaram; demo isolada 180 frames/6 s, 23 layers, 650 keys. Sem nova dependência.
- Arquitetura operacional consolidada, leitura mínima por ciclo, roadmap de qualidade criativa e CI base obrigatório. BM-007 READY, integração e novos gates no executor.

## 2026-12-03 — BM-008 / intervenção do orquestrador
- BM-007 aceita após CI 47242217327 success. Visão pessoal e três níveis formalizados.
- Tipografia estilizada opcional, layout estimado, multiline, alinhamento, famílias genéricas, peso/tracking/lineHeight, teste e fixture editorial. 3 testes Node isolados verdes; render isolado 180 frames/6 s, 2 estilos, revisão visual de texto de apoio. Integração pendente.

## 2026-12-03 — BM-008 / recuperação
- Codex reportou BLOCKED no SHA 6002e3f, 82/82 testes e render tipográfico integrado, sem push; relatório local ainda não acessível ao orquestrador.
- Implementados prepareVisualResources, cache de layout e camada image local, integração experimental CPU/WebGL/preview/preflight e 3 testes isolados verdes; teste integrado novo pendente.
- Mesma BM-008 permanece READY para retomada controlada, com handoff de docs locais e gates originais preservados.

## 2026-12-03 — BM-008 / retomada e validação do executor
- Backup externo dos cinco arquivos locais do bloqueio e patch conferido; main fast-forward para 35641519c5a0b08a9a683ecb4f4b047a3ccfe3f3. CI do SHA do orquestrador run 47246497130 success.
- Pango/Sharp integrado para medidas reais e raster PNG do texto; autorização e limites de fontes/imagens, preparação compartilhada, cache e orçamento. Corrigidos clipping de revelação e colisão da descrição com legenda; adicionados duas produções e fixture sintética gerada localmente.
- Suíte 90/90, QA de vídeos tipográfico 720×1280/30 fps/10 s e imagem 1280×720/24 fps/12 s, smokes CPU e WebGL/SwiftShader repetíveis com áudio/captions. Relatório `reports/BM-008.md` registra comandos, metadados, revisão visual e limites.
- Primeira tentativa de CI foi cancelada ao limite de 15 min durante apt-get, com mirror Ubuntu baixando pacotes muito lentamente. Retry do mesmo SHA concluiu em 1m26s: npm ci, testes e smokes verdes (run 47253498887, attempt 2).
- A01–A06 validadas; implementação publicada e missão em REVIEW aguardando orquestrador. BM-009 não iniciada.

## 2026-12-04 — BM-009 / orquestrador
- BM-008 aprovada, CI 47256194179 success no HEAD entregue; 90/90 reportados, recuperação concluída.
- CameraRig compartilhado CPU/WebGL com percurso e FOV keyframed, SDK e exemplo. Cinco testes Node isolados passaram, estudo CPU de 6 s renderizado e seis quadros inspecionados; WebGL e integração pendentes.
- Roadmap explicita produção de vídeos pessoais de 3 min por segmentos em BM-011, sem aumentar hard limits sem evidência. BM-009 READY.

## 2026-12-04 — BM-010 / orquestrador
- BM-009 aprovada, CI final 47266101327 verde; 101 testes reportados, composição 3D e preview WebGL; hardware opcional timeout.
- SDK de diagramas (createMotionPath/routeFlow), exemplo de 37 layers/235 keys, 3 testes isolados e estudo de 6 s renderizado; integração pendente.
- Prompt 03 permanente para novo ChatGPT; benchmark-agua-v1 de 5 min com motor congelado em pasta solicitada, instruções, rubrica. BM-011 passa a validar 300 s/9000 frames por segmentos e montagem nativos. BM-010 READY. Sem dependências novas.

## 2026-12-04 — BM-010 / execução do Codex (REVIEW)
- Preservado build de diagrama original 6 s/37 layers/235 keys. SDK confiável ampliado com dataChart e simulação seedada qualitativa, além de trajetórias/routeFlow; integrações em produções pessoais 16:9 e 9:16 de 15 s.
- Dois MP4s H.264/AAC com captions passaram QA; revisão nativa/360 px corrigiu colisão de rótulo na peça de rede. Duas execuções de render comparadas em nove quadros decodificados sem diferenças RGB observadas.
- CI base encontrou divergência de RGB entre decodes H.264 em plataformas; smoke passou a aplicar limites RGB explícitos, mantendo SDK determinístico exato. CI do commit de implementação 64fec54 verde (47272550757); detalhes em `reports/BM-010.md`. Planejamento BM-011 em `plans/BM-011.md`; nenhuma implementação da missão seguinte.

## 2026-12-04 — BM-011 / orquestrador
- BM-010 aceita: CI 47273047706 success no HEAD final; 111 testes e 2 produções reportadas.
- Implementados planFrameWindows e renderFrameWindow, extração do loop do pipeline curto e teste integrado. 4 testes isolados verdes, prova Sharp/FFmpeg isolada de 3 s/90 frames, 3 blocos com PNGs idênticos ao contínuo e concat stream-copy verificada. Sem nova dependência, sem novo comando longo ainda.
- BM-011 READY: montagem/retoma/áudio/QA nativos de 300 s; benchmark v1 intacto. Galeria local futura registrada no backlog.


## 2026-12-04 — Planejamento profissional contínuo BM-011–020 / orquestrador
- Titular autorizou lote contínuo, Studio e pesquisa/instalação local gratuita/legal; Codex recebe fechamento técnico delegado e avanço sequencial conforme CONTINUOUS. Sem limite de tarefas, sem pausa obrigatória entre missões; main única e CI por SHA. Após BM-020 parar.
- Feedback visual: wordmark limpo preferido, caixa de caption/borda ciano rejeitada, 3D básico e órbitas repetitivas. Novo VISUAL-QUALITY, RESEARCH e benchmark Premium-20-v1 congelado. Água v1 preservado.
- BM-012–020 PLANNED com checklists, dependências, gates e produções reais; BM-011 READY preservada e adaptada ao lote. CI anterior 47274267585 cancelada, exigir CI novo e baseline. Apenas docs/Skill/prompt; sem código/deps alterados e nenhuma missão futura implementada nesta preparação. Planejamento profissional em branch separada intacto.
