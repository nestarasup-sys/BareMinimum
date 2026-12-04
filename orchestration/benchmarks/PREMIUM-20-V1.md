# Premium-20-v1 — protocolo fixo de comparação visual

Novo teste de 20 s, distinto do benchmark-agua-v1, criado em planejamento; não mudar regras do benchmark de saneamento. Congelar este arquivo após publicação. Não usar produção para editar motor. Em missões de manutenção, executar baseline e depois repetir na nova versão em workspaces separados; desenvolvimento genérico, não hardcode para este filme. Se requisito não suportado no snapshot, registrar e produzir melhor versão legítima possível; não simular capacidade.

## Pedido fixo para o produtor

Produza uma peça original de motion design de 20 segundos, 600 frames a 30 fps, 1280x720 landscape, H.264 MP4. Português brasileiro e sem narração. Use recursos instalados/autorizados e publicados do BareMinimum, sem modificar arquivos rastreados, código, lockfile, budgets ou criar pipeline externo. Use composição de tipografia cinética e três formas geométricas (placa, disco e anel; equivalentes simples quando necessário), direção premium minimalista, grafite/preto suave, branco e metal/tons neutros; materiais estilizados são suficientes, não exigir foto-real. Foco em qualidade, movimento controlado, hierarquia e enquadramento; não copiar marca. Sound design discreto se suportado, sem voz. Não duplicar headline como legenda; não incluir captions burn-in só para preencher tela. Exportar sidecars quando realmente necessários e solicitados; o teste de legenda separado abaixo é obrigatório para manutenção.

| Frames | Ação / texto |
|---|---|
| 0–119 | “Menos ruído.” texto entra com reveal ou movimento curto, forma isolada em composição assimétrica; câmera fixa |
| 120–239 | “Mais intenção.” novo ângulo ou recorte de detalhe, um movimento de objeto (alternativa legítima se não suportado); não repetir órbita |
| 240–359 | “Forma. Luz. Ritmo.” (apresentar em sequência legível ou conjunto com hierarquia); composição de três formas, câmera preferencialmente fixa |
| 360–479 | “Tudo em equilíbrio.” composição organizada, movimento de encaixe/reframe; sem dois títulos concorrentes |
| 480–599 | Wordmark BareMinimum branco dominante, subtítulo “Motion, designed by code.” menor, espaço negativo, fim estável legível; sem placa de legenda duplicada |

Antes de render integral, produzir stills f60/180/300/420/540 (e fronteiras), inspecionar nativo/360px, corrigir. Sem crossfade de títulos legíveis concorrentes; sem cards/retângulos de UI decorativos, rotações repetidas, glow gratuito, fontes ilegíveis. Usar câmera e objeto com propósito. Não exigir efeitos inexistentes: indicar limitações honestamente. Produção completa inclui MP4 exato, QA, shot list/manifest, evidências e relato do que foi realmente visto/ouvido. Tempo de autoria e render separados, hardware/backend identificado, no engine modifications. Compare antes/depois em mesma resolução e ambiente; se hardware/versão diferente, não atribuir velocidade ao código.

## Fixture adicional de captions (manutenção, não parte do vídeo principal)

12 s, 16:9 e 9:16, fundo escuro, claro e imagem texturizada, uma linha e duas linhas em pt-BR, acentos e fonte custom autorizada, caption atravessando transição, com overlay e sidecar-only quando implementado. Compare caption legacy e clean no mesmo frame; legibilidade, bounds, contraste, nenhuma duplicação e timings SRT/VTT. Deve preservar acessibilidade; não esconder legendas para passar teste. QA de vídeo real e contactos, aprovação estética humana pendente.

## Relatório

SHA do motor antes/depois, integridade git, manifest hash, versions, backend/device, tempo de autoria/render/QA, memória/disco, frames exact, lista de capacidades não suportadas, links de evidência local. Use rubrica VISUAL-QUALITY, sem nota artística auto-inventada se não viu. Resultado COMPLETE/PARTIAL/BLOCKED/INVALID; COMPLETE requer o pedido fixo e mídia QA, não garante preferência. Não alterar este protocolo para melhorar score.
