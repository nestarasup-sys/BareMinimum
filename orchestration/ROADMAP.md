# Roadmap — evolução profissional pessoal até BM-020
BM-000–012 DONE técnico delegado (BM-012 candidato `99ffeae317b0a6dd4b68a8cad5119d0c46b061ca`, CI `47322064701` success). BM-013 READY documental; aguarda CI do commit docs-only de fechamento antes de qualquer implementação. BM-014–020 PLANNED. Titular autorizou sequência contínua 04/12/2026, gates obrigatórios, avanço delegado ao Codex. Ordem fixa por dependência neste lote, não criar BM-021. Atualizar status após gates conforme CONTINUOUS; não modificar escopo para simular conclusão.

| Missão | Estado | Foco | Gate principal |
|---|---|---|---|
| [BM-011](missions/BM-011.md) | DONE | Produção longa nativa | 300s/9000f, janelas, áudio/captions global, retoma/QA, CI candidato verde |
| [BM-012](missions/BM-012.md) | DONE | Qualidade visual, direção artística, legendas editoriais | Candidate `99ffeae`, CI `47322064701`; CI de fechamento pendente |
| [BM-013](missions/BM-013.md) | READY | Desempenho, GPU, cache, preview | Aguardar CI de fechamento BM-012 antes da implementação |
| [BM-014](missions/BM-014.md) | PLANNED | Composição 2D/3D, imagem, tipografia cinética | PNG fixo + 3D + texto no mesmo frame, alpha e transições reais |
| [BM-015](missions/BM-015.md) | PLANNED | 3D estilizado premium/low-poly | bevel, PBR/env/luzes/sombras, motion de objeto, câmeras distintas |
| [BM-016](missions/BM-016.md) | PLANNED | Motion design, SDK e motores externos | bake-off, autoria livre, efeitos/transições, recipes e produções |
| [BM-017](missions/BM-017.md) | PLANNED | Mídia, assets, narração, som e acabamento | vídeo layer, catálogo, fala autorizada, mix estéreo, color/export |
| [BM-018](missions/BM-018.md) | PLANNED | Studio local I | projetos/revisions, galeria, player, jobs e export real |
| [BM-019](missions/BM-019.md) | PLANNED | Studio local II e agentes | storyboard, timeline, inspector, revisão seletiva, tools/handoff |
| [BM-020](missions/BM-020.md) | PLANNED | Consolidação e validação | benchmarks congelados, produções variadas, Studio E2E, QA/CI e guia |

## Prioridades
Qualidade visual 50%, desempenho 25%, liberdade criativa 15%, estabilidade 5%, docs 5% como orientação de foco, não pesos de aceitação nem permissão para enfraquecer segurança/estabilidade. Qualidade técnica e gates são obrigatórios. Não limitar tarefas por missão; subtarefas necessárias, evidência e checkpoints.
Preservar o que funciona, integrar solução externa madura quando melhor em prova, não reconstruir por impulso. Three.js/2D atual podem alcançar low-poly/premium; investigar ferramentas candidatas conforme RESEARCH. Studio local integrado, no SaaS.
Benchmarks independentes e congelados: [água v1](../Prompt%20para%20testar%20capacidade%20do%20app/README.md), 300s; [Premium-20-v1](benchmarks/PREMIUM-20-V1.md), 20s, tipografia/3D e fixture captions. Agente produtor não altera engine. Resultado honesto, comparação técnica e estética separadas. Após BM-020, parar e apresentar ao titular/revisor; não prometer execução de todas numa noite.
