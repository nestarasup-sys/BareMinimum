# Decisões técnicas

## ADR-001 — Core independente de renderer (aceita, 2026-12-03)
Manifesto JSON v1, timeline pura em JavaScript ESM e Node >=22. Evita acoplamento e permite validar sem browser. TypeScript no adapter conforme missão; preservar contrato do core e testes. Alternativas: acoplar tudo ao Remotion (mais rápido, menor portabilidade) ou Python exclusivo (menos integração React). Revisar após primeiro renderer.

## ADR-002 — Adapter SVG local no BM-001 (aceita, 2026-12-03)
Remotion foi avaliado conforme a documentação oficial de [render](https://www.remotion.dev/docs/render), [compatibilidade](https://www.remotion.dev/docs) e [licença](https://www.remotion.dev/docs/license/pricing). A documentação consultada informa Node mínimo 16 e render por CLI/API. Google Chrome 158.0.8127.91 está instalado, embora não esteja no PATH; Remotion também pode baixar seu Headless Shell. A licença Remotion é proprietária/source-available: licença gratuita depende do porte e tipo do titular; empresas não elegíveis pagam por uso, com automação a partir de US$ 100/mês. Como a elegibilidade do titular deste repositório público não está documentada e nenhum custo foi autorizado, não foi adotado.

Adapter implementado: SVG determinístico, rasterização local com Sharp 0.35.6 (Apache-2.0) e encode com FFmpeg local. Esta escolha evita fornecedor e serviço online; FFmpeg permanece pré-requisito do sistema, não dependência npm. Node 24.22.3 excede o mínimo do Sharp (20.9); FFmpeg/ffprobe 8.1.2 e libx264 validados nesta máquina. Revisitar Remotion quando a elegibilidade/licença estiver definida ou quando preview interativo for necessário. Three.js fica fora deste ciclo.

## ADR-003 — Branch única (aceita)
main, ciclos serializados, publicação fast-forward e revisão pós-entrega. Risco de regressão direta mitigado por checks, um commit por missão, reversão via novo commit e inspeção do SHA remoto. Nunca reescrever histórico.

## ADR-004 — Manter SVG e desenvolver biblioteca própria (aceita)
BM-001 entrega funcional sem serviço externo; manter Sharp/FFmpeg e contrato v1, evitando dependências duplicadas. BM-002 entrega cenas product/education vetoriais com props validadas, cinco kinds 2D e pipeline com backpressure, saída atômica e limites de recursos. Avaliar 3D real no BM-003 com Blender headless ou Three.js, benchmark e licença, não instalar ambos sem justificativa. Autorização do titular cobre instalar ferramentas necessárias, mas não pressupõe gastos, aceitação de licença comercial em nome dele ou publicação de segredos.

## ADR-005 — Tema opcional de paleta fechada (aceita, 2026-12-03)
O manifesto v1 mantém compatibilidade: `theme` é opcional, aceita somente `dark` ou `light` e usa `dark` quando omitido. Paletas são internas ao renderer; não são aceitos CSS, URLs nem cores arbitrárias. Isso fornece identidade compartilhada sem transformar dados do manifesto em código ou recursos externos.

## ADR-006 — 3D procedural CPU primeiro, avançado opcional (aceita)
Implementação mínima própria de malhas convexas projetadas, usando Sharp/FFmpeg já existentes. Não requer GPU, browser ou instalação adicional. Acesso a Blender não disponível no ambiente do orquestrador; Three.js e Blender devem ser avaliados no host executor. Referências: https://threejs.org/docs/pages/WebGLRenderer.html (WebGL2); https://docs.blender.org/manual/en/latest/advanced/command_line/render.html (headless); https://www.blender.org/support/faq/ (GPL e scripts com bpy). Não publicar scripts derivados ou assumir licenciamento de integração sem verificar condições. Preferir backend que suporte materiais, profundidade, iluminação e produto 3D, com fallback explícito e benchmark. Não reimplementar um renderer geral do zero.
