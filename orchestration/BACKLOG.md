# Problemas e oportunidades

| ID | Prioridade | Estado | Item |
|---|---|---|---|
| B-001 | P0 | Fechado | Adapter SVG/Sharp + FFmpeg local, MP4 e ffprobe validados em BM-001; renderer ainda cobre apenas três kinds |
| B-002 | P0 | Fechado | Node/npm/Git/Windows e suíte npm validados em BM-001 |
| B-003 | P0 | Fechado | Remotion documentado; risco de licença sem elegibilidade definida levou à decisão de adapter SVG/FFmpeg local em BM-001 |
| B-004 | P1 | Fechado | Props estritas, valores, timeline e limites de layout testados em BM-001; ampliar junto aos próximos kinds |
| B-005 | P1 | Parcial | Produto e educação entregues em BM-002; 3D, áudio e novos presets seguem no roadmap |
| B-006 | P2 | Aberto | Licença do próprio repositório depende do titular; não presumir licença OSS |
| B-007 | P1 | Parcial | CI e evidência visual/benchmark entregues em BM-002; acompanhar resultados do CI remoto e desempenho futuro |
| B-008 | P2 | Aberto | Skill reutilizável e editor local |

Novos itens: ID, prioridade, evidência, impacto, próximo passo, ciclo sugerido. Fechar apenas com evidência; não remover histórico.

| ID | Prioridade | Estado | Item |
|---|---|---|---|
| B-009 | P0 | Fechado | Pipeline limitado e ordenado por stdin com backpressure, cancelamento, timeout e publicação atômica validados em BM-002 |
| B-010 | P1 | Fechado | QA ffprobe genérica e smoke em manifesto curto com amostragem determinística validados em BM-002 |
| B-011 | P1 | Parcial | Cinco kinds 2D e 3D CPU/WebGL, brandName, validação e layouts responsivos entregues; assets adicionais, áudio e novos presets permanecem no roadmap |
| B-012 | P1 | Parcial | CI run 47091527853 confirmado verde. Orçamentos e benchmark local documentados em BM-002 |

| B-013 | P0 | Fechado | 3D CPU no pipeline integrado e Three.js/WebGL2 opcional com produto multiparte, câmera, materiais e sombra; relatório BM-003 |
| B-014 | P1 | Fechado | Preflight valida código de saída; abort antes/durante encerra o processo. Testes regressivos de falha/cancelamento em BM-003 |
| B-015 | P1 | Parcial | Produto com presets de câmera/material, luzes e shadow map; continuar refinando composição e cenas no roadmap |
| B-016 | P2 | Aberto | Backend WebGL usa SwiftShader CPU; avaliar aceleração por GPU física apenas se benchmarks justificarem e sem quebrar modo headless portátil |

| B-017 | P0 | Fechado | Áudio opcional com SFX, faixas locais contidas e limitadas, ducking/fades, AAC e captions SRT/VTT overlay validados em BM-004; evidência no relatório |
| B-018 | P1 | Fechado | Deadline cobre startup WebGL, preparo, encode e mux; regressões confirmam timeout/abort/cleanup e preservação; smoke WebGL áudio e memória agregada Node/Chrome/FFmpeg medidos. Linux root `--no-sandbox` documentado com recomendação não-root/isolamento |
| B-019 | P1 | Parcial | SDK confiável e Skill local entregues BM-005/BM-006; editor visual permanece no roadmap |

| B-020 | P0 | Fechado | Kind composition integrado com primitives limitadas, timeline, efeitos determinísticos, transições CPU e showcase; evidência reports/BM-005.md |
| B-021 | P1 | Fechado | SRT/VTT escapam markup e flatten quebras/tabs; overlay XML-safe e teste de rollback sidecars; crash entre renames não é atômico |
| B-022 | P1 | Fechado | Limites agregados de 96 layers, 2.048 keys e 300 partículas; preview real, smoke com efeitos/transições e benchmark em BM-005 |
| B-023 | P2 | Aberto | TTS multiplataforma com licença clara e qualidade auditiva; BM-006+ |
| B-024 | P1 | Fechado | Composição raster comum libera transições CPU/WebGL, mantendo timeline, captions e áudio; smoke repetido com dois sentidos e mídia verificada em BM-007 |

| B-025 | P0 | Fechado | Skill local, source brief preservado, compiler/CLI, três avaliações com render e revisão independente do arquivo original; descoberta em sessão nova não verificada por limitação do host. Relatório BM-006 |
| B-026 | P1 | Fechado | Preflight verifica runtime/ferramentas/libx264/backend/orçamento/assets autorizados; QA valida mídia/sidecars e decodifica frames; ausência, asset inválido, timeout e mídia inválida cobertos em testes BM-006 |
| B-027 | P1 | Fechado | Transições crossfade/wipe compostas em PNG independente do backend, cache de um frame por plano, janela serial e reserva de orçamento; smoke WebGL e determinismo verificados em BM-007 |

| B-028 | P0 | Fechado | sampleMotion integrado, tolerância comparada ao interpolador real, SDK com órbita e stagger Unicode, exemplos executáveis e smoke procedural no CI; BM-007 |
| B-029 | P1 | Fechado | Dois desafios 10 s em orientações diferentes, render/QA técnica e rubrica criativa revisada visualmente; defeito de sobreposição corrigido e evidências BM-007 |
| B-030 | P1 | Fechado | Preview declara CPU em cada execução; composição raster compartilhada tem smoke WebGL com transições, áudio e sidecars. Preview WebGL permanece fora do escopo BM-007 |
| B-031 | P2 | Aberto | Descoberta Skill em sessão nova; teste do titular ou agente separado, sem afirmar descoberta ainda |
| B-032 | P1 | Fechado | Restauração de sidecar falha injetada: AggregateError lista e preserva o backup; pipeline evita apagar backup preservado, sem alegar transação crash-atomic; regressão BM-007 |
| B-033 | P2 | Fechado | Rótulos auxiliares reposicionados e ajustados para leitura a 360 px na produção tipográfica BM-008; revisão visual no relatório |

| B-034 | P0 | Fechado | Tipografia Pango medida/rasterizada e TTF local autorizado com contenção/limites, integrado a render, preview e preflight; relatório BM-008 |
| B-035 | P0 | Fechado | PNG/JPEG/WebP local preparado com autorização, realpath, limites, crop/foco e integração CPU/WebGL; relatório BM-008 |
| B-036 | P1 | Fechado | Unicode/graphemes, medição, hierarquia e direção artística revistos em três proporções e em telas de 360 px; relatório BM-008 |

| B-037 | P0 | Fechado | Recuperação BM-008 integrou preparação assíncrona, segurança, métricas/fontes, assets sintéticos, validação e evidências; relatório BM-008 |

| B-038 | P0 | Fechado | CameraRig integrado em CPU/WebGL, troca rig→legacy→rig com FOV/pose restaurados e preview real; evidências em reports/BM-009.md |
| B-039 | P0 | Fechado | Objetos 3D declarativos limitados, materiais/luzes/look e dois desafios renderizados e inspecionados; reports/BM-009.md |
| B-040 | P1 | Parcial | Renderer AMD RX 7600 identificado, modo hardware experimental; startup excedeu 120 s e SwiftShader permanece fallback/default. Repetir apenas quando contexto/driver headless estiver disponível |
| B-041 | P0 | Aberto | Vídeos pessoais de 3 min ou mais por segmentação e montagem global, preservando áudio, legendas, transições e revisão; BM-011 |

| B-042 | P0 | Fechado | createMotionPath, routeFlow e dataChart geram dados v1; integração, casos multi-proporção e produções BM-010 validados em reports/BM-010.md |
| B-043 | P0 | Aberto | Benchmark-agua-v1 fixo criado; execução independente com motor congelado, 300 s e avaliação comparável; suporte de produção longa BM-011 |
| B-044 | P1 | Fechado | simulateParticleField seedado e qualitativo, dataChart sintético e produção retrato integrados/testados em reports/BM-010.md; mídia temporal não foi necessária |
| B-045 | P2 | Aberto | CI teve dois timeouts de apt-get FFmpeg antes de testes (retries verdes); investigar opção segura/portátil sem alterar lockfile desnecessariamente |

B-041 atualizado: alvo de produção longa agora 5 min/9000 frames (inclui o antigo objetivo de 3 min). B-038/B-039 encerrados com BM-009, B-040 parcial (hardware timeout). Discovery B-031 permanece aberto; Prompt 03 criado, mas não substitui teste de Skill independente.

| B-046 | P0 | Parcial | Planejamento e iterador de frames globais implementados; integração, montagem nativa, áudio/legendas e QA de 300 s BM-011 |
| B-047 | P0 | Aberto | Retomada segura de segmentos, journal/hash de inputs e proteção de publicação; BM-011 |
| B-048 | P1 | Aberto | Galeria local de demonstrações por missão, com arquivos reais e metadados reproduzíveis; opcional após estabilidade de produção longa, sem GUI comercial |


| B-049 | P0 | Planejado BM-012 | Captions clean sem caixa/borda obrigatória, tipografia medida e sidecar-only; evitar duplicar headlines; visual QA |
| B-050 | P0 | Planejado BM-013 | Perfil separado, GPU/AMF real, preview seletiva e cache por dependência |
| B-051 | P0 | Planejado BM-014/015 | PNG fixo + 3D + texto simultâneos, alpha, lookdev low-poly premium, motion de objetos |
| B-052 | P1 | Planejado BM-016/017 | Pesquisa/adapters motion, recipes, media temporal, assets, voz e mix stereo |
| B-053 | P0 | Planejado BM-018/019 | Studio local real, projetos/galeria/jobs, storyboard/inspector/timeline e agente/handoff |
| B-054 | P0 | Planejado BM-020 | Validação integral, comparativos congelados água/Premium-20, Studio E2E |
