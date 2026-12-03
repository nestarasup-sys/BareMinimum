# BareMinimum

Motor de produção audiovisual programática. Em fundação; não há renderer integrado ainda.

## Começar
Requisitos atuais: Git, Node.js >=22 (24 LTS recomendado) e npm. Sem dependências externas no ciclo 000.

    npm test
    npm run plan:demo

O planejador lê um manifesto JSON e produz uma timeline em frames. Não gera MP4 ainda.

- [Orquestração](orchestration/README.md)
- [Missão atual](orchestration/missions/CURRENT.md)
- [Integração](orchestration/prompts/01-integration.md)
- [Execução](orchestration/prompts/02-execution.md)

Branch única: main. Repositório público: não incluir segredos nem assets sem autorização.
