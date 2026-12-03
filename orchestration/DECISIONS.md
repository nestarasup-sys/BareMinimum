# Decisões técnicas

## ADR-001 — Core independente de renderer (aceita, 2026-12-03)
Manifesto JSON v1, timeline pura em JavaScript ESM e Node >=22.12 (engines atuais, promovido para suportar o Puppeteer Core opcional); evita acoplamento e permite validar sem browser. TypeScript no adapter conforme missão; preservar contrato do core e testes. Alternativas: acoplar tudo ao Remotion (mais rápido, menor portabilidade) ou Python exclusivo (menos integração React). Revisar após primeiro renderer.

## ADR-002 — Adapter SVG local no BM-001 (aceita, 2026-12-03)
Remotion foi avaliado conforme a documentação oficial de [render](https://www.remotion.dev/docs/render), [compatibilidade](https://www.remotion.dev/docs) e [licença](https://www.remotion.dev/docs/license/pricing). A documentação consultada informa Node mínimo 16 e render por CLI/API. Google Chrome 158.0.8127.91 está instalado, embora não esteja no PATH; Remotion também pode baixar seu Headless Shell. A licença Remotion é proprietária/source-available: licença gratuita depende do porte e tipo do titular; empresas não elegíveis pagam por uso, com automação a partir de US$ 100/mês. Como a elegibilidade do titular deste repositório público não está documentada e nenhum custo foi autorizado, não foi adotado.

Adapter implementado: SVG determinístico, rasterização local com Sharp 0.35.6 (Apache-2.0) e encode com FFmpeg local. Esta escolha evita fornecedor e serviço online; FFmpeg permanece pré-requisito do sistema, não dependência npm. Node 24.22.3 excede o mínimo do Sharp (20.9); FFmpeg/ffprobe 8.1.2 e libx264 validados nesta máquina. Revisitar Remotion quando a elegibilidade/licença estiver definida ou quando preview interativo for necessário. Three.js não foi adotado no ciclo BM-001; a avaliação posterior e adoção opcional estão registradas no ADR-006.

## ADR-003 — Branch única (aceita)
main, ciclos serializados, publicação fast-forward e revisão pós-entrega. Risco de regressão direta mitigado por checks, um commit por missão, reversão via novo commit e inspeção do SHA remoto. Nunca reescrever histórico.

## ADR-004 — Manter SVG e desenvolver biblioteca própria (aceita)
BM-001 entrega funcional sem serviço externo; manter Sharp/FFmpeg e contrato v1, evitando dependências duplicadas. BM-002 entrega cenas product/education vetoriais com props validadas, cinco kinds 2D e pipeline com backpressure, saída atômica e limites de recursos. Avaliar 3D real no BM-003 com Blender headless ou Three.js, benchmark e licença, não instalar ambos sem justificativa. Autorização do titular cobre instalar ferramentas necessárias, mas não pressupõe gastos, aceitação de licença comercial em nome dele ou publicação de segredos.

## ADR-005 — Tema opcional de paleta fechada (aceita, 2026-12-03)
O manifesto v1 mantém compatibilidade: `theme` é opcional, aceita somente `dark` ou `light` e usa `dark` quando omitido. Paletas são internas ao renderer; não são aceitos CSS, URLs nem cores arbitrárias. Isso fornece identidade compartilhada sem transformar dados do manifesto em código ou recursos externos.

## ADR-006 — 3D procedural CPU e backend WebGL2 opcional (aceita, 2026-12-03)
O fallback CPU mantém render sem browser/GPU por malhas convexas no adapter próprio. Blender não está instalado neste host; não foi instalado, pois isso adicionaria runtime grande e scripts Python acoplados. Chrome/Chromium está instalado e criou contexto WebGL2 headless com SwiftShader. Selecionados Three.js 0.187.0 (MIT; [licença oficial](https://threejs.org/license/)) e puppeteer-core 26.0.0, sem baixar browser. [WebGLRenderer do Three.js usa WebGL2](https://threejs.org/docs/pages/WebGLRenderer.html); Chrome headless documenta execução sem UI e suporte WebGL/SwiftShader [em modo headless](https://developer.chrome.com/blog/supercharge-web-ai-testing). O backend injeta PNGs no pipeline atual, renderiza produto com depth buffer, materiais Standard, luzes e sombras de mapa; fallback CPU explícito, sem troca automática.

Validação no host: AMD Radeon RX 7600 presente, mas o renderer é forçado a SwiftShader CPU para execução headless previsível; a GPU dedicada não foi usada. Os backends não são instalados/ativados automaticamente em tempo de render. O loopback serve apenas a página interna e os módulos Three instalados; manifesto não fornece URLs nem código. Benchmark CPU/WebGL usa a mesma `examples/mixed.json`; veja `reports/BM-003.md`.

## ADR-007 — Áudio alinhado por frames, mux separado (aceita experimental)
PCM 48 kHz mono, eventos procedural pulse/chime/sweep; mistura determinística e escala de pico, sem pacote novo. AAC no container MP4, vídeo copiado (não recodificado), validar metadados completos antes de publicar. Opt-in audio em manifesto v1. Usar FFmpeg existente para mix/decode de mídia autorizada; avaliar TTS offline por qualidade, licença, voz e suporte PT-BR, sem serviços pagos. SRT/VTT e overlay como módulos independentes. Manter fallback de vídeo silencioso apenas quando áudio omitido, nunca silenciosamente se solicitado. Deadline do renderer inclui inicialização WebGL (sinal interno) e mux; validar regressões no executor.
