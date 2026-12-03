# BareMinimum

CLI local para planejar e renderizar vídeos parametrizados por manifesto JSON. O core monta uma timeline em frames; o adapter atual rasteriza cenas SVG com Sharp e codifica H.264 com FFmpeg.

## Requisitos e instalação

- Git, Node.js `>=22` (Node 24 LTS recomendado) e npm.
- FFmpeg com encoder `libx264` disponível em `PATH`; `ffprobe` para o smoke de metadados.
- Windows, macOS ou Linux com binário pré-compilado do Sharp disponível para a versão de Node.
- Limites seguros padrão de render: 4 Mpx/frame, 900 frames, 30 s, concorrência 4 e timeout 120 s.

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
npm run smoke:short    # smoke genérico curto dos cinco kinds, usado pela CI
npm run preview:extended && npm run render:extended
npm run preview:landscape && npm run render:landscape
npm run preview:square && npm run render:square
```

O smoke valida H.264, `yuv420p`, dimensões, fps, contagem e duração e compara pixels dos nove frames extraídos entre duas renders locais. A comparação exata vale para o mesmo ambiente/encoder; não é promessa de MP4 binariamente idêntico entre máquinas.

## Capacidades e limites atuais

- Implementados: tipografia cinética, infográfico de barras proporcionais, revelação de monograma tipográfico, mockup 2D de produto e etapas educativas em cartões.
- Layouts específicos aproveitam espaço em retrato, quadrado e paisagem. O posicionamento permanece responsivo, com margens seguras e easing por frames inteiros.
- `theme` é um campo opcional do manifesto v1: `"dark"` (padrão) ou `"light"`. Paletas são predefinidas e validadas; CSS, URLs e cores arbitrárias não são aceitos. Manifestos anteriores continuam válidos.
- `three-d` tem backend experimental de malhas convexas projetadas em SVG: cubo, octaedro e prisma, perspectiva, rotação, descarte de faces ocultas e iluminação difusa. O mockup de produto anterior permanece 2D. O backend 3D avançado e a validação integrada estão na BM-003.
- Props aceitas são estritas por cena; HTML, caracteres XML inválidos, substitutos Unicode malformados e sequências de path traversal são rejeitados. Não há carregamento de HTML, scripts ou assets externos.
- Fontes usam Arial/sans-serif do ambiente. As métricas podem variar ligeiramente se a fonte substituta do sistema for diferente.
- Flags opcionais: `--concurrency=1..4`, `--max-pixels`, `--max-frames`, `--max-duration-seconds` e `--timeout-ms`. Limites rígidos: 16.777.216 pixels, 3.600 frames, 120 s, concorrência 4, timeout 600.000 ms e 512 MiB estimados para buffers em voo.
- O render envia frames PNG em ordem ao FFmpeg por stdin, com backpressure e buffers limitados. Codifica em parcial na pasta do destino; FFprobe valida antes da substituição atômica. Falha, interrupção ou timeout preservam o MP4 anterior e removem parciais.
- `.github/workflows/ci.yml` executa `npm ci`, `npm test` e `npm run smoke:short` em Node 24 e instala FFmpeg. Ações estão pinadas por SHA; permissões são `contents: read`.
- Nenhum dado de usuário, serviço pago, autenticação ou licença do próprio repositório é pressuposto.

## Resolução de problemas

- `Could not start ffmpeg`: instale uma compilação local que inclua `libx264` e adicione `ffmpeg`/`ffprobe` ao `PATH`.
- Erro de encoder `libx264`: verifique `ffmpeg -encoders` e use uma compilação com H.264 habilitado.
- Erro de instalação Sharp: use uma versão suportada de Node e reinstale as dependências com `npm ci`.
- Erro de orçamento: reduza dimensão/duração ou ajuste flags sem exceder os limites rígidos acima; diminua `--concurrency` em máquinas com pouca memória.
- Timeout/interrupção não apaga o MP4 anterior; confira duração e espaço em disco antes de repetir.
- Para alterar cenas, edite o manifesto JSON e use somente props documentadas no validador de `src/render/scenes.mjs`.

- [Orquestração](orchestration/README.md)
- [Missão atual](orchestration/missions/CURRENT.md)
- [Integração](orchestration/prompts/01-integration.md)
- [Execução](orchestration/prompts/02-execution.md)

Branch única: main. Repositório público: não incluir segredos nem assets sem autorização.

## Showcase ampliado (BM-002)
`npm run preview:extended` e `npm run render:extended` usam `examples/extended.json` (480 frames, 16 s). Preview aceita caminho de saída como segundo argumento. Amostragem início/meio/fim por cena, limitada a 24 quadros; quando o limite é atingido nem todas as fronteiras são mostradas.

Props: `product` = name (36), headline (60), features (2–4 textos de até 32 caracteres); `education` = title (48), steps (2–4 objetos label até 28/detail até 48). `logo` aceita brandName opcional; sem ele mostra o texto do monograma. Todos usam texto puro. O produto é um dispositivo vetorial genérico, não uma foto/modelo. Preview amostra início/meio/fim de cada cena, até 24 frames; se houver mais candidatos, seleciona uniformemente e algumas fronteiras podem ficar fora.

## 3D procedural experimental (BM-003)

```sh
npm run preview:3d
npm run render:3d
npm run smoke:3d
```

Manifesto examples/three-d.json: 720×1280, 30 fps, 180 frames, 6 s. Props estritas: title (até 48 code points), shape (cube/octahedron/prism), material (cyan/gold/violet), turns (0.25–3). Não usa GPU nem novos pacotes. Os módulos de geometria e render foram testados isoladamente e usados para render real; execução integrada no clone é gate BM-003. A geometria é tridimensional, mas o rasterizador é SVG e o modelo de iluminação é difuso; sombra decorativa, sem sombras físicas, reflexos, texturas, z-buffer, interseções ou importação de modelos. Não confundir com Blender/Cycles.
