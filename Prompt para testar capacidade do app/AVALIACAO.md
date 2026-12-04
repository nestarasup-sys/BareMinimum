# Ficha de avaliação — benchmark-agua-v1

Preencher após cada execução, conservar arquivos locais e não publicar dados pessoais. Usar a mesma escala e brief do PROMPT.md.

## Identificação e gates (não são notas)
- Execução/data, SHA inicial/final, modelo e esforço (se conhecidos), SO, máquina, Node/FFmpeg, backend real, assets/fontes/voz disponíveis.
- Código-fonte e configurações intactos? git status/diff antes e depois, SHA idêntico? nenhuma alteração ou pipeline substituto? SIM/NÃO/NÃO VERIFICADO. NÃO implica INVALID; não verificado impede COMPLETE.
- Resultado: COMPLETE / PARTIAL / BLOCKED / INVALID. MP4 completo único? Duração/frames/resolução/FPS/codec/áudio/SRT/VTT e QA real? Quais capítulos cobertos e timestamps? Se parcial, quais intervalos entregues? Não confundir 300 s de roteiro com 300 s de vídeo.
- Nove capítulos verificados: torneira; uso/ralo; coleta; ETE; retorno; captação; ETA; reservação/distribuição; retorno à torneira/comparação.
- Tempos observados (autoria, preparo, render, QA, revisão), tentativas, falhas, tamanho, memória quando mensurável. Registrar hardware, backend e diferenças do ambiente, sem inventar velocidade.

## Rubrica fixa

| Dimensão (0–5 ou N/A) | Agente | Titular | Evidência/observações |
|---|---|---|---|
| Exatidão didática (inclui ETA ≠ ETE) | | | |
| Cobertura do roteiro e 5 minutos | | | |
| Narrativa e ritmo | | | |
| Direção artística e originalidade | | | |
| Qualidade visual, contraste e legibilidade | | | |
| Precisão e continuidade de animação | | | |
| Narração clara e audível | | | |
| Trilha, efeitos, mix e sincronização | | | |
| Composição e uso apropriado de capacidades | | | |
| Confiabilidade e desempenho | | | |

0 ausente/falhou, 1 muito insuficiente, 2 parcial com falhas importantes, 3 satisfatório, 4 muito bom, 5 excelente com evidência. N/A = não avaliado; não substituir por 0 se a dimensão não pôde ser inspecionada, mas recurso ausente é 0. Sem escuta, não pontuar qualidade sonora. Nenhuma nota compensa gate INVALID. Não calcular média comparativa quando dimensões avaliadas diferem; comparar cada dimensão, duração real e cobertura, com mesmo ambiente.

## Diagnóstico
- Três melhores aspectos e três maiores limitações (com timestamp e evidência).
- Classifique: motor / ambiente / autoria criativa / dado ou asset ausente.
- Quais recursos nativos foram realmente usados? Quais não existem ou falharam? Não atribuir efeito externo ao motor.
- Artefatos: caminhos locais, QA, contatos, fontes, revisões antes/depois.
- Sugestões para o próximo ciclo de manutenção: somente registrar; o orquestrador decide em conversa separada.

Não modificar o motor durante o teste, nem alterar as exigências desta ficha entre versões.
