# Arquitetura

Fluxo: brief → manifesto versionado → validação/planejamento → registro de cenas → composição determinística → renderer → validação de mídia/frames → exportação. Core puro em src/core, CLI em src/cli.mjs, exemplos e testes separados. Core independente de browser e fornecedor. Contrato v1: version=1, width/height pares 16..4096, fps em 24/25/30/50/60, scenes (1..200) com id único, kind, durationInFrames positivo e props objeto. Limites de 10 min por cena e 1 h total são guardrails iniciais; renders devem ter orçamento bem menor. Intervalos [start,end); frames inteiros; sem sobreposição no v1. Tipos conhecidos não significam renderer implementado; validar props por tipo na camada de cena. Rejeitar tipo sem renderer com erro claro.

Proposta inicial: React + TypeScript/Remotion para adapter 2D, SVG/CSS estáticos calculados por frame; Three.js/R3F depois, sem relógio real. FFmpeg/ffprobe para mídia e QA. Documentação: https://www.remotion.dev/docs/render e https://www.remotion.dev/docs/three. Remotion sujeito a licença; avaliar https://www.remotion.dev/docs/license/pricing antes de adoção comercial, sem contratar plano automaticamente. Se licença/ambiente inviável, avaliar adapter Canvas/SVG + FFmpeg e registrar decisão. Não acoplar o manifesto ao framework. Não escolher bibliotecas duplicadas sem necessidade.

Futuro: src/render, src/scenes, src/motion, src/audio, src/qa, assets autorizados, templates e skills/bareminimum-video/SKILL.md, criados só quando úteis. Assets locais com origem/licença, seeds explícitas, perfis de exportação, QA de quadros e mídia. Sem código arbitrário vindo de briefs; sem acesso a rede por padrão no render. Não implementar API paga, autenticação ou editor antes de validar CLI.

## Atualização após BM-001
O adapter vigente é SVG + Sharp + FFmpeg, conforme ADR-002; Remotion não é dependência. `extra-scenes.mjs` implementa product/education com perfis de layout e progresso por duração; `qa.mjs` seleciona amostras da timeline. BM-002 integrou e validou pipeline limitado e publicação atômica. 3D real é próximo ciclo, sem simular que SVG seja um renderer 3D.

## Atualização após BM-002
O adapter implementa cinco tipos 2D com layouts retrato, quadrado e paisagem, tema opcional `dark`/`light` no manifesto v1 e movimento derivado da duração. A renderização rasteriza lotes limitados com Sharp e transmite PNG ordenados ao FFmpeg por stdin; ffprobe verifica o arquivo temporário antes da troca atômica. Orçamentos, timeout e cancelamento são aplicados pela CLI. 3D real continua explicitamente fora do adapter.
