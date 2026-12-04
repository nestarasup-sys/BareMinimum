# Centro de orquestração

**Modo vigente: execução contínua delegada BM-011 → BM-020.** Autorização do titular 04/12/2026. Uma missão ativa, main única, sem alterações simultâneas. Leia [CONTINUOUS.md](CONTINUOUS.md) antes de executar. Este fluxo substitui pausa obrigatória entre missões até BM-020; fora do lote, orquestrador volta a aprovar avanço. Não confundir DONE técnico com preferência estética do titular.

## Leitura mínima por missão
AGENTS.md, este índice, STATUS.md, RULES.md, CONTINUOUS.md, [VISUAL-QUALITY.md](VISUAL-QUALITY.md), missions/CURRENT.md e missão ativa. ROADMAP contém fila e gates; PROJECT visão pessoal; consulte ARCHITECTURE e relatórios anteriores conforme módulos. [RESEARCH.md](RESEARCH.md) contém fontes iniciais e critérios de adoção; aprofundar quando pertinente. DECISIONS/BACKLOG/CHANGELOG são histórico, não leitura integral necessária.
Estados PLANNED (futura) → READY → IN_PROGRESS → REVIEW (candidato local validado) → DONE (CI e fechamento delegado). BLOCKED local retorna apenas após causa resolvida. Checkpoint persistente out/orchestration/<ID>/checkpoint.md, SHA e evidências por tarefa; nunca sobrescrever trabalho local. Gates CI do base, candidato e encerramento; não usar run de SHA diferente. Codex atualiza CURRENT para próxima ID da fila somente depois de concluir predecessor, sem inventar missão. Última BM-020 DONE para; sem BM-021.
Qualidade visual não equivale a QA técnica; style frames e crítica de imagens reais obrigatórios em desafios, revisão concreta e tempos separados. Não limitar número de tarefas. Studio local incluído nas missões 018–020, sem editor comercial obrigatório.

## Continuidade
- [Prompt 01](prompts/01-integration.md): integração inicial uma vez.
- [Prompt 02](prompts/02-execution.md): executar ou retomar lote contínuo, uma instrução para todas as missões autorizadas.
- [Prompt 03](prompts/03-orchestrator.md): ChatGPT revisa, desenvolve e dirige após lote/pausa ou bloqueio; não escreve durante execução.
- [Roadmap](ROADMAP.md) e [missão ativa](missions/CURRENT.md).
- [Benchmark água v1](../Prompt%20para%20testar%20capacidade%20do%20app/PROMPT.md) e [Premium-20-v1](benchmarks/PREMIUM-20-V1.md): produção com motor congelado, não manutenção. Sem modificações tracked, bypass ou commit de produção.
- [Planejamento profissional separado](https://github.com/nestarasup-sys/BareMinimum/tree/planning/professional-architecture/planejamento-profissional): estudo para consultar, não merge/rewrite autorizado.
