# BareMinimum

CLI local para planejar e renderizar vídeos parametrizados por manifesto JSON. O core monta uma timeline em frames; o adapter atual rasteriza cenas SVG com Sharp e codifica H.264 com FFmpeg.

## Requisitos e instalação

- Git, Node.js `>=22` (Node 24 LTS recomendado) e npm.
- FFmpeg com encoder `libx264` disponível em `PATH`; `ffprobe` para o smoke de metadados.
- Windows, macOS ou Linux com binário pré-compilado do Sharp disponível para a versão de Node.

No clone:

```sh
npm ci
npm test
```

Sharp é fixado no lockfile (Apache-2.0). FFmpeg é ferramenta de sistema; sua licença depende da compilação instalada. O render recebe somente dados JSON, usa SVG gerado internamente e não faz requisições de rede.

## Showcase

`examples/showcase.json` é um manifesto sintético 1080×1920, 30 fps, com 210 frames. Seus valores de infográfico são demonstrativos, sem representar dados reais.

```sh
npm run plan:demo      # valida e imprime a timeline
npm run preview:demo   # cria out/showcase-preview.png (mosaico de frames escolhidos da timeline)
npm run render:demo    # cria out/showcase.mp4
npm run smoke:demo     # renderiza duas vezes, confere ffprobe e compara 9 frames
```

O smoke valida H.264, `yuv420p`, dimensões, fps, contagem e duração e compara pixels dos nove frames extraídos entre duas renders locais. A comparação exata vale para o mesmo ambiente/encoder; não é promessa de MP4 binariamente idêntico entre máquinas.

## Capacidades e limites atuais

- Implementados: tipografia cinética, infográfico de barras proporcionais, revelação de monograma tipográfico, apresentação de produto vetorial e explicação educacional por etapas. Os dois novos tipos tiveram render isolado; a validação integrada é BM-002.
- O layout é calculado a partir das dimensões do manifesto, com texto central e margens seguras; animações usam somente frames inteiros e easing determinístico.
- `three-d` ainda não tem renderer e falha explicitamente. O mockup de produto é 2D, não 3D.
- Props aceitas são estritas por cena; HTML, caracteres de controle e sequências de path traversal são rejeitados. Não há carregamento de HTML, scripts ou assets externos.
- Fontes usam Arial/sans-serif do ambiente. As métricas podem variar ligeiramente se a fonte substituta do sistema for diferente.
- Nenhum dado de usuário, serviço pago, autenticação ou licença do próprio repositório é pressuposto.

## Resolução de problemas

- `Could not start ffmpeg`: instale uma compilação local que inclua `libx264` e adicione `ffmpeg`/`ffprobe` ao `PATH`.
- Erro de encoder `libx264`: verifique `ffmpeg -encoders` e use uma compilação com H.264 habilitado.
- Erro de instalação Sharp: use uma versão suportada de Node e reinstale as dependências com `npm ci`.
- Para alterar cenas, edite o manifesto JSON e use somente props documentadas no validador de `src/render/scenes.mjs`.

- [Orquestração](orchestration/README.md)
- [Missão atual](orchestration/missions/CURRENT.md)
- [Integração](orchestration/prompts/01-integration.md)
- [Execução](orchestration/prompts/02-execution.md)

Branch única: main. Repositório público: não incluir segredos nem assets sem autorização.

## Showcase ampliado (BM-002)
`npm run preview:extended` e `npm run render:extended` usam `examples/extended.json` (480 frames, 16 s). Preview aceita caminho de saída como segundo argumento. Amostragem início/meio/fim por cena, limitada a 24 quadros; quando o limite é atingido nem todas as fronteiras são mostradas.

Props: `product` = name (36), headline (60), features (2–4 textos de até 32 caracteres); `education` = title (48), steps (2–4 objetos label até 28/detail até 48). `logo` aceita brandName opcional; sem ele mostra o texto da marca. Todos usam texto puro. O produto é um dispositivo vetorial genérico; não é importação de foto/modelo. Limite atual: tema fixo e layout normalizado em retrato, com letterboxing em paisagem. Veja BM-002 para hardening.
