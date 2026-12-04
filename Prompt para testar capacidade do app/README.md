# Prompt para testar capacidade do app

Benchmark fixo **benchmark-agua-v1**: vídeo educativo audiovisual de 5 minutos sobre o ciclo urbano da água. Este é um teste do BareMinimum congelado, não uma missão de programação do motor.

## Como usar

1. Abra uma nova conversa do Codex (preferencialmente local e com shell) ou outra IA capaz de executar o repositório. Se o desenvolvimento estiver em andamento, use um clone limpo separado para não interferir. Não é necessário ter lembranças de conversas anteriores.
2. Copie integralmente [PROMPT.md](PROMPT.md) e envie sem editar. Opcionalmente indique o SHA/clone específico que deseja testar e a pasta autorizada de assets. Não use os Prompts 01/02/03 nessa sessão de produção.
3. Deixe o agente investigar, criar e renderizar somente com recursos disponíveis nessa versão, sem modificar o motor. O teste pode ser executado mesmo se a versão ainda não atingir 5 minutos: resultado parcial ou bloqueado é evidência útil.
4. Guarde a produção e o relatório localmente, fora de arquivos rastreados, e avalie usando [AVALIACAO.md](AVALIACAO.md). Compare sempre o mesmo prompt. Não faça commit/push de resultados, voz, fontes, imagens ou mídia pessoal.

Fixe SHA, modelo/agente e esforço quando possível; mantenha máquina/backend/assets semelhantes ou registre diferenças. A criatividade estocástica impede atribuir toda diferença ao framework: compare múltiplas execuções quando viável. Não ajustar o prompt v1 para favorecer uma versão; se futuramente necessário, crie benchmark v2 separado. A atual BM-010 trabalha capacidades de simulação/diagramas; BM-011 tem como objetivo produção longa. Ainda não se afirma suporte a 300 s em um vídeo final.

O prompt é autossuficiente. A folha de avaliação é auxiliar para o titular; não é necessário copiar todos os arquivos para uma conversa. Chat apenas com acesso de leitura ao GitHub não implica capacidade de renderização local.
