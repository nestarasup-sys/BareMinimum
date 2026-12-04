# BareMinimum — planejamento de uma geração profissional

**Branch exclusiva de estudo:** planning/professional-architecture.  
**Snapshot auditado:** 5dc9c03587fbdcd843407c51fc2a3ff62ca25b37 (main, abertura BM-011).  
**Data:** 04/12/2026.  
**Estado:** planejamento conceitual e auditoria documental, não implementação, não missão ativa.

A main continua intacta. Esta branch nasce do commit auditado e acrescenta somente esta pasta de documentação. O código existente permanece como referência histórica para leitura, não como obrigação de arquitetura futura. Não fazer merge ou migrar código sem pedido explícito. O usuário pode abandonar o estudo sem impacto no v1. Não instalar, contratar ou iniciar reconstrução com base neste documento.

## Resumo executivo

O BareMinimum atual é boa base de engenharia para animação programática: timeline, validação, SDK confiável, recursos locais, backpressure, QA e produção determinística. Não é ainda uma ferramenta audiovisual profissional. As folhas de contato demonstram linguagem de slides/cards, tipografia/labels comprimidos, transições que sobrepõem conteúdo e 3D com pouca materialidade. O problema combina arte, subset de ferramentas e fluxo de validação. SVG continua útil para gráficos/ícones/diagramas; não deve ser linguagem universal. 
A arquitetura ideal é um orquestrador audiovisual multimotor local: **TypeScript core + Blender/Python (EEVEE/Cycles) + Motion Canvas ou Remotion (escolha por prova) + FFmpeg + compositor/color management**, Three/Pixi para preview/gráficos quando útil, Manim/ParaView para ciência, voice worker e geração local opcionais. Em vez de implementar simuladores, modeladores, shaders, codecs, TTS e editor próprios, integrar aplicações maduras com contratos de artefato e timeline globais, projeto revisionado, cache incremental, assets/licenças, tools para IA e feedback visual. Núcleo não depende de GUI, cloud, API paga ou modelo específico. Studio local opcional depois de workflow comprovado.
Qualidade de imagem deve ser gate de style frames, lookbook/shot grammar, composição de cor e crítica/revisão, além de QA técnica. A capacidade de um motor de cinema não garante que IA use bem. O melhor próximo passo *se autorizado* é um bake-off visual curto com sólidos geométricos 3D e motion tipográfico, não reescrever o v1 inteiro. A produção longa continua BM-011 na main, benchmark congelado em outra pasta.

## Leitura recomendada

| Documento | Conteúdo |
|---|---|
| [01 — Auditoria atual](01-auditoria-atual.md) | Cenário A: módulos, tecnologias, limites, méritos, dívida e evidência |
| [02 — Auditoria visual](02-auditoria-visual.md) | Nove folhas de contato, diagnóstico, SVG, direção artística e QA |
| [03 — Pesquisa e stacks](03-pesquisa-e-stacks.md) | Tecnologias, comparações, linguagens, alternativas e critérios |
| [04 — Arquitetura alvo](04-arquitetura-alvo.md) | Cenário B: módulos, contratos, diagramas e Studio |
| [05 — Pipeline audiovisual](05-pipeline-audiovisual.md) | Produção, editorial, formatos, cor, 2D/3D, áudio |
| [06 — IA e segurança](06-ia-autoria-e-seguranca.md) | Tools/SDK/CLI, agente, revisão, isolamento e permissões |
| [07 — Desempenho e QA](07-desempenho-cache-e-qa.md) | GPU AMD, scheduling, cache/retoma, storage e qualidade |
| [08 — Roadmap futuro](08-roadmap-de-desenvolvimento.md) | Fases, gates, riscos, decisões e funcionalidades |
| [09 — Benchmark e provas](09-plano-de-benchmarks.md) | Testes A/B e critérios de seleção |
| [10 — Fontes](10-fontes-e-evidencias.md) | Pesquisa upstream, fontes, licenças e lacunas |

## Escopo e honestidade metodológica

Auditoria estática de arquitetura/código central e relatórios, árvore completa listada, nove contatos originais inspecionados. Não revisão de todas as linhas nem pentest, não ouvi/assisti MP4s locais BM-008–010, não reproduzi renders, não instalei/benchmarkei motores externos. CI final BM-010 estava verde; CI snapshot BM-011 estava em andamento na consulta. Fontes externas oficiais/upstream sustentam capacidade declarada; escolhas são hipóteses arquiteturais, não performance medida. Comparação numérica do doc 03 é julgamento qualitativo e deve ser substituída por A/B local. Direitos/compatibilidade/versões devem ser verificados na implementação. Uso pessoal permite considerar licenças não comerciais, mas não elimina termos, watermark, copyright, privacidade ou consentimento. Nenhum serviço pago autorizado por este estudo. A branch tem histórico de referência herdado; somente novos Markdown foram acrescentados.

**Não modificar o projeto atual por causa deste planejamento.** Se houver interesse futuro, confirmar escopo e decidir por prova P0; preservar todo o trabalho já realizado.
