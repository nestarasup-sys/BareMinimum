# Decisões técnicas

## ADR-001 — Core independente de renderer (aceita, 2026-12-03)
Manifesto JSON v1, timeline pura em JavaScript ESM e Node >=22. Evita acoplamento e permite validar sem browser. TypeScript no adapter conforme missão; preservar contrato do core e testes. Alternativas: acoplar tudo ao Remotion (mais rápido, menor portabilidade) ou Python exclusivo (menos integração React). Revisar após primeiro renderer.

## ADR-002 — Remotion candidato principal (proposta condicionada)
React/Remotion facilita composição, preview e animação por frame. Verificar compatibilidade de versões, instalação e licença; alternativa Canvas/SVG + FFmpeg se bloqueado. Nenhum gasto autorizado. Registrar escolha efetiva no ciclo BM-001, com evidência. Three.js depois.

## ADR-003 — Branch única (aceita)
main, ciclos serializados, publicação fast-forward e revisão pós-entrega. Risco de regressão direta mitigado por checks, um commit por missão, reversão via novo commit e inspeção do SHA remoto. Nunca reescrever histórico.
