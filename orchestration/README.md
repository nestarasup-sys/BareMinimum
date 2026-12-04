# Centro de orquestração

Leitura mínima por ciclo: AGENTS.md, este índice, STATUS.md, RULES.md, missions/CURRENT.md e missão ativa. Consulte ARCHITECTURE.md apenas para módulos envolvidos; DECISIONS.md, BACKLOG.md e relatórios anteriores apenas quando pertinentes. PROJECT.md define objetivo, ROADMAP.md direção, CHANGELOG.md histórico; não são leitura obrigatória integral. O Prompt 02 permanece estável. Para produção de vídeo (não manutenção), usar Skill e referências relevantes, sem ler missões históricas.

Estados: READY → IN_PROGRESS → REVIEW → DONE (orquestrador aprova); BLOCKED retorna a IN_PROGRESS só após resolver causa. Uma missão ativa, main única, ciclos serializados, fetch/fast-forward e SHA esperado. Codex publica somente após checks obrigatórios locais; orquestrador registra claramente testes integrados que não conseguiu executar e verifica CI, sem afirmar validação inexistente. Se HEAD recém-publicado pelo orquestrador ainda não tiver CI verde, conferir a CI primeiro e corrigir regressões antes de ampliar escopo. Preservar histórico no Git. Um relatório objetivo por executor, evidências reproduzíveis e limitações, sem repetir conteúdo em vários documentos. Atualizar somente registros afetados; checklist, STATUS e CHANGELOG são obrigatórios. Sem alterações simultâneas.

## Continuidade entre conversas
- [Prompt 01](prompts/01-integration.md): integração inicial Codex, uma vez.
- [Prompt 02](prompts/02-execution.md): executor Codex, reutilizar a cada ciclo.
- [Prompt 03](prompts/03-orchestrator.md): nova sessão ChatGPT assume revisão, desenvolvimento ativo e próximas missões; não depende de memória de conversa. Se executor estiver trabalhando, não escrever.
- [Benchmark audiovisual fixo v1](../Prompt%20para%20testar%20capacidade%20do%20app/PROMPT.md): produção de 5 minutos, motor congelado; **não** é missão de desenvolvimento. Instruções e rubrica na mesma pasta.
Codex pode atualizar apenas campo Status do CURRENT para a mesma missão; não trocar ID/arquivo. Orquestrador deve confrontar checklist, relatório e CI, reconciliar divergências de status e trocar ponteiro só após aprovação.
