# Regras e critérios gerais

- main somente; fetch/fast-forward antes de trabalhar; sem force push, reset destrutivo, conflitos ignorados ou branches paralelas. Verificar SHA remoto antes de publicar.
- Implementar P0 antes de P1, respeitar dependências. Não refatorar fora do escopo. Registrar desvios em decisão/backlog. Reusar fatos existentes, investigar lacunas específicas.
- Versões de dependências fixadas e lockfile quando introduzidas. Preferir Node LTS. Não instalar ferramentas globais ou contratar serviços sem autorização necessária. Não gravar segredos, assets privados ou binários grandes no Git público. Não atribuir licença ao projeto sem decisão do titular.
- Frames derivados do tempo da timeline, seed explícita para aleatoriedade, sem Date.now/Math.random em render. Textos sem clipping, margens seguras, contraste e hierarquia; validar início/meio/fim e transições. Fontes e assets com direitos de uso. Sem texto falso em dados reais.
- Testar casos válidos e inválidos, comandos reproduzíveis, regressões e render real quando exigido. Não confundir smoke de lógica com teste de vídeo. Registrar código de saída e ambiente; não exigir igualdade binária de MP4 entre máquinas, comparar propriedades e quadros com tolerância documentada.
- Definição de pronto: checklist obrigatório concluído com evidência, testes exigidos verdes, diff revisado, docs atualizadas, nenhum segredo, relatório e status REVIEW. Se bloqueado, preservar alterações locais, registrar motivo, não publicar missão incompleta. Só orquestrador aprova DONE.
