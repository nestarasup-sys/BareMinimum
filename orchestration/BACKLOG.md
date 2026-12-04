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
| B-024 | P1 | Aberto | Transições de cena no backend WebGL seguem rejeitadas no preflight/render; smoke confirmou o backend sem transições. Manter explícito até haver composição raster verificável; adiado para BM-007 por escopo |

| B-025 | P0 | Fechado | Skill local, source brief preservado, compiler/CLI, três avaliações com render e revisão independente do arquivo original; descoberta em sessão nova não verificada por limitação do host. Relatório BM-006 |
| B-026 | P1 | Fechado | Preflight verifica runtime/ferramentas/libx264/backend/orçamento/assets autorizados; QA valida mídia/sidecars e decodifica frames; ausência, asset inválido, timeout e mídia inválida cobertos em testes BM-006 |
| B-027 | P1 | Aberto | Acompanhar transições WebGL: suporte requer composição CPU/WebGL isolada e determinística; hoje o preflight rejeita a combinação. Reavaliar em BM-007 |

| B-028 | P0 | Parcial | sampleMotion e demo programática implementados/testados isoladamente; integração e autoria procedural ampliada BM-007 |
| B-029 | P1 | Aberto | Avaliar qualidade artística separada da QA técnica; desafios reais, rubrica e revisão de quadros BM-007+ |
| B-030 | P1 | Aberto | Preview real WebGL, transições comuns e cache limitado; medir antes de ampliar BM-007 |
| B-031 | P2 | Aberto | Descoberta Skill em sessão nova; teste do titular ou agente separado, sem afirmar descoberta ainda |
| B-032 | P1 | Aberto | Revisar publicação de sidecars sob rollback falho, preflight/QA e validação de tracks; preservar backups, não alegar transação crash-atomic |
