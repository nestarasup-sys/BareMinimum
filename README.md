# BareMinimum

CLI local para planejar e renderizar vídeos parametrizados por manifesto JSON. O core monta uma timeline em frames; cenas 2D e o backend 3D CPU usam SVG/Sharp e FFmpeg. O backend 3D avançado renderiza produto com Three.js/WebGL2 em Chrome headless e envia os quadros ao mesmo pipeline de FFmpeg.

## Requisitos e instalação

- Git, Node.js `>=22.12.0` (Node 24 LTS recomendado) e npm.
- FFmpeg com encoder `libx264` disponível em `PATH`; `ffprobe` para o smoke de metadados.
- Windows, macOS ou Linux com binário pré-compilado do Sharp disponível para a versão de Node.
- Para o backend opcional `webgl`: Chrome/Chromium local; o browser não é baixado pelo npm. Se não for detectado automaticamente, configure `BAREMINIMUM_CHROME_PATH`.
- Limites seguros padrão de render: 4 Mpx/frame, 900 frames, 30 s, concorrência 4 e timeout 120 s.

No clone:

```sh
npm ci
npm test
```

Sharp, Three.js e puppeteer-core são fixados no lockfile; Three.js usa MIT. FFmpeg e Chrome são ferramentas locais; a licença do FFmpeg depende da compilação instalada. O backend WebGL atende somente em loopback para carregar o módulo instalado e não faz requisições externas nem recebe código/URLs do manifesto.

## Showcase

`examples/showcase.json` é um manifesto sintético 1080×1920, 30 fps, com 210 frames. Seus valores de infográfico são demonstrativos, sem representar dados reais.

```sh
npm run plan:demo      # valida e imprime a timeline
npm run preview:demo   # cria out/showcase-preview.png (mosaico de frames escolhidos da timeline)
npm run render:demo    # cria out/showcase.mp4
npm run smoke:demo     # renderiza duas vezes, confere ffprobe e compara 9 frames
npm run smoke:short    # smoke genérico curto dos seis kinds, incluindo 3D CPU, usado pela CI
npm run preview:extended && npm run render:extended
npm run preview:landscape && npm run render:landscape
npm run preview:square && npm run render:square
```

O smoke valida H.264, `yuv420p`, dimensões, fps, contagem e duração e compara pixels dos nove frames extraídos entre duas renders locais. A comparação exata vale para o mesmo ambiente/encoder; não é promessa de MP4 binariamente idêntico entre máquinas.

## Capacidades e limites atuais

- Implementados: tipografia cinética, infográfico de barras proporcionais, revelação de monograma tipográfico, mockup 2D de produto e etapas educativas em cartões.
- Layouts específicos aproveitam espaço em retrato, quadrado e paisagem. O posicionamento permanece responsivo, com margens seguras e easing por frames inteiros.
- `theme` é um campo opcional do manifesto v1: `"dark"` (padrão) ou `"light"`. Paletas são predefinidas e validadas; CSS, URLs e cores arbitrárias não são aceitos. Manifestos anteriores continuam válidos.
- `three-d` CPU continua padrão e não exige GPU/browser. `--backend=webgl` ativa Three.js/WebGL2 com geometria 3D de produto, câmera animada, materiais standard com metalness/roughness, luzes e sombra de mapa de profundidade. O perfil headless padrão usa SwiftShader no CPU; Chrome/Chromium é opcional para 2D e CI.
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

## 3D procedural and WebGL (BM-003)

```sh
npm run preview:3d
npm run render:3d
npm run smoke:3d
npm run render:3d-webgl-demo
npm run smoke:3d-webgl
npm run render:mixed
npm run render:mixed-webgl
```

Manifesto `examples/three-d.json`: 720×1280, 30 fps, 180 frames, 6 s. Props fechadas: title (até 48 code points), shape (`cube`/`octahedron`/`prism`), material (`cyan`/`gold`/`violet`), turns (0.25–3) e câmera opcional (`hero`/`orbit`). CPU usa projeção de malhas convexas, sem z-buffer, PBR, sombras físicas, interseções ou importação de modelos.

Backend avançado: `npm run render:3d-webgl-demo` renderiza `examples/three-d-webgl.json` (720×1280, 30 fps, 90 frames/3 s). Seis tipos na mesma timeline estão em `examples/mixed.json`; use `--backend=webgl` para substituir somente a cena `three-d` pela versão WebGL e manter as outras no SVG/Sharp. `camera` seleciona `hero` ou `orbit`; `material` seleciona presets de cor, metalness e rugosidade. As formas produzem um frasco, dispositivo de áudio ou pote com múltiplas peças geométricas e rótulo local gerado em canvas. Nada é baixado do manifesto.

Three.js 0.187.0 (MIT) usa WebGL 2; `puppeteer-core` 26.0.0 controla um Chrome/Chromium já instalado. O renderer seleciona SwiftShader para execução headless previsível, então a GPU discreta do host não é usada pelo backend atual. A iluminação usa hemisférica e três direcionais, com material standard de metalness/roughness e sombra de mapa de profundidade; não há ray tracing, transmissão física, importação nem texturas externas. `npm run smoke:3d-webgl` renderiza duas vezes e compara amostras decodificadas no mesmo ambiente. O CI não instala Chrome nem executa o backend WebGL; valida o backend CPU com o smoke curto.

## Áudio procedural experimental (BM-004)
`npm run render:audio` usa examples/sound-motion.json (180 frames/6 s), com campo opcional `audio: {cues: [...]}`. Cada cue tem exatamente effect (pulse/chime/sweep), startFrame global inteiro, durationInFrames inteiro (1 frame até 2 s), gain de 0 a 1. Até 64 cues; duração total até 120 s, respeitando orçamento de render. O sintetizador gera WAV PCM mono 48 kHz em memória limitada; overlap com escala de pico 0,85. FFmpeg multiplica o áudio AAC 128 kb/s com o vídeo sem recodificar H.264; verifica ambas as faixas antes da troca do destino. Sem audio, comportamento anterior. O arquivo WAV e os dois MP4 temporários são removidos; o valor temporaryBytes agora inclui soma dos temporários no modo áudio. Não aceita arquivos, URLs, scripts nem narração nesta versão. Cues e mux foram testados isoladamente em Linux; integração do clone e narração/legendas são gates BM-004. O CLI de planejamento puro ainda não valida os campos opcionais de mídia; usar prepareVideo/render para validação completa.
