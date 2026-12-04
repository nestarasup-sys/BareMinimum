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
- `captionStyle` opcional em manifestos/briefs separa acessibilidade da tipografia de cena. Manifestos v1 antigos continuam no preset `legacy`; briefs novos recebem `clean`, com layout Pango medido e wrap por grafemas Unicode. `legacy` reproduz a caixa histórica; `output:"sidecar"` deixa os pixels sem legenda. Preview e render curto aceitam `--captions=burn-in|sidecar`; o render longo mantém sidecar por padrão e aceita `--captions=burn-in`. Fontes locais autorizadas ficam somente em `assetRoot/fonts/<id>.ttf|.otf` e não são versionadas.
- O SDK oferece `createStyleBible`, `layoutZones`, `zoneForRole` e `zonesOverlap` para direção artística editorial, geométrica e low-poly. `project:preflight` inclui avisos estruturais por frame/ID (bounds aproximados, texto oculto no início, hold estático longo, contraste conhecido e sobreposições prováveis); esses avisos não avaliam estética, e os stills nativos continuam exigindo revisão.
- Flags opcionais: `--concurrency=1..4`, `--max-pixels`, `--max-frames`, `--max-duration-seconds` e `--timeout-ms`. Limites rígidos: 16.777.216 pixels, 3.600 frames, 120 s, concorrência 4, timeout 600.000 ms e 512 MiB estimados para buffers em voo.
- O render envia frames PNG em ordem ao FFmpeg por stdin, com backpressure e buffers limitados. Codifica em parcial na pasta do destino; FFprobe valida antes da substituição atômica. Falha, interrupção ou timeout preservam o MP4 anterior e removem parciais.
- `.github/workflows/ci.yml` executa `npm ci`, `npm test`, `smoke:short`, `smoke:audio`, `smoke:creative`, `smoke:programmatic` e o `smoke:long` com interrupção/retomada em Node 24 e FFmpeg. Ações estão pinadas por SHA; permissões são `contents: read`.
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

## Composição livre e demos (BM-005)

`composition` é uma cena declarativa no manifesto v1. Cada cena aceita 1–96 camadas no total, até 2.048 keyframes e 300 partículas. Primitives: `rect`, `circle`, `ellipse`, `line`, `polygon`, `text`, `particles` e `group` (profundidade máxima 3). Cor é `#RRGGBB`; gradientes têm 2–8 stops hexadecimais; stroke e glow são limitados. `reveal` oferece `wipe` e `circle`. Nenhuma propriedade aceita CSS, SVG, URL ou script arbitrário.

Tracks numéricas de `x`, `y`, `scale`, `rotation` e `opacity` usam keyframes locais (frame inteiro, ordem crescente, 1–64 por propriedade, até 2.048 no manifesto). Easings: linear, ease-in/out/in-out, hold, sine-in-out, back-out e cubic-bezier com controles limitados. `src/creative/sdk.mjs` oferece builders e helpers `stagger`/`sequence` para código-fonte de projeto confiável; esses helpers não são carregados nem executados do JSON. Aleatoriedade em partículas requer `seed` inteiro explícito e o desenho é função direta do frame.

Transições opt-in são declaradas na cena de entrada como `"transitionIn":{"type":"crossfade|wipe|dip","durationInFrames":18}`. A duração precisa ser >=2 frames e menor que a cena. O frame final da cena anterior fica congelado; a cena de entrada anima durante a janela. `dip` passa pelo preto sem sobrepor títulos, útil em cenas editoriais com texto. A duração total e offsets globais de áudio/captions não mudam. CPU/preview/WebGL usam o compositor raster compartilhado.

`examples/creative-showcase.json` é um showcase vertical original de 600 frames/20 s com branding, mockup SaaS e visualização didática sintética; variantes curtas horizontal e quadrada validam 9 s. Os comandos `render:creative-showcase`, `render:creative-landscape` e `render:creative-square` produzem MP4s em `out/`; `preview:creative-showcase` monta contato com legendas e transições. `smoke:creative` usa fixture curta com áudio/captions, efeitos, transições e comparação decodificada. `smoke:creative-webgl` é local opcional e requer Chrome. Contatos leves verificados são anexados ao relatório BM-005.

SRT/VTT exportam tags como texto escapado (`&lt;...&gt;`) e normalizam tabulações/quebras de linha para espaços, prevenindo markup e injeção de cue; overlay também escapa XML. A substituição tenta rollback de sidecars e MP4 em erros normais de I/O. Isso não é uma transação crash-atomic entre vários arquivos; uma interrupção abrupta do processo/SO pode ocorrer entre renames.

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

Em Linux, se executado como root, Puppeteer acrescenta `--no-sandbox` para o Chrome iniciar. Prefira executar como usuário sem privilégios em ambiente isolado; não use essa configuração com manifests/assets não confiáveis. O servidor temporário permanece em `127.0.0.1`.

## Áudio e legendas sincronizadas (BM-004)

O áudio continua opcional e os manifestos anteriores sem `audio` ou `captions` renderizam como vídeo silencioso. Há três SFX determinísticos (`pulse`, `chime`, `sweep`) em `audio.cues`: cada cue exige `effect`, `startFrame`, `durationInFrames` e `gain` (0–1); até 64 cues, cada um com até 2 s. As posições são frames globais da timeline. O PCM de mix é mono 48 kHz; o pico é limitado a 0,85 antes de AAC a 128 kb/s. O vídeo H.264 é copiado durante o mux. O pipeline valida codec, canais, sample rate, início e duração de ambas as faixas com ffprobe antes de publicar.

Faixas gravadas locais ficam em `audio.tracks`; cada item usa `path` relativo à pasta autorizada, `role` (`narration`, `music` ou `ambience`), `startFrame` e `gain`. `durationInFrames`, `trimStartSeconds`, `fadeInFrames` e `fadeOutFrames` são opcionais. O mix alinha os inícios a frames, trunca faixas no limite indicado e completa com silêncio até o fim da timeline. Música/ambiente reduz suavemente para 0,32 do ganho configurado enquanto há narração. Ganho global limita o pico final a 0,85.

Faixas locais exigem uma raiz explicitamente autorizada pelo chamador: `--asset-root=PASTA` na CLI ou `assetRoot` na API `renderVideo`. Sem ela, o render solicitado falha. Caminhos absolutos, `..`, URLs, protocolos e extensões não autorizadas são rejeitados; o caminho real precisa permanecer dentro da raiz mesmo quando há symlink. Limites atuais: 8 faixas, 30 MiB por arquivo, até 120 s por arquivo e formatos WAV, MP3, M4A, AAC, OGG, Opus e FLAC. FFprobe valida e FFmpeg decodifica para PCM dentro do timeout/orçamento antes de iniciar o encode. Os subprocessos recebem argumentos sem shell. Arquivos WAV/MP4 parciais são removidos em sucesso, erro, timeout e abort; um destino existente é preservado em falha.

`captions` é uma lista opcional de `{startFrame, endFrame, text}` em intervalos globais meio-abertos `[startFrame,endFrame)`. O texto é Unicode puro, até 240 code points e duas linhas seguras; intervalos sobrepostos são rejeitados. O pipeline queima uma caixa contrastante sobre os quadros já renderizados, incluindo WebGL, e exporta arquivos `.srt` e `.vtt` ao lado do MP4. Timestamps são arredondados ao milissegundo mais próximo a partir do frame. SRT/VTT são sidecars editáveis; a cópia queimada faz parte do vídeo e não pode ser desligada separadamente.

```sh
npm run render:audio          # SFX sintéticos, sem arquivos locais
npm run smoke:audio           # repetibilidade de vídeo/áudio, PCM decodificado e SRT/VTT
npm run smoke:webgl-audio     # smoke local de WebGL + AAC + overlay e sidecars
node scripts/generate-demo-ambience.mjs out/bm004-assets/ambience.wav
```

Para o showcase local, é possível sintetizar cada frase com uma voz `pt-BR` instalada no Windows, escolhida explicitamente e sem download:

```powershell
./scripts/synthesize-windows-voice.ps1 -Text 'Uma ideia começa com um traço.' -VoiceName 'Microsoft Maria Desktop' -OutputPath out/bm004-assets/voice-01.wav
./scripts/synthesize-windows-voice.ps1 -Text 'O movimento revela novas possibilidades.' -VoiceName 'Microsoft Maria Desktop' -OutputPath out/bm004-assets/voice-02.wav
./scripts/synthesize-windows-voice.ps1 -Text 'E a imagem encontra ritmo e voz.' -VoiceName 'Microsoft Maria Desktop' -OutputPath out/bm004-assets/voice-03.wav
npm run render:audio-vertical
npm run render:audio-landscape
```

Os dois manifestos demonstrativos usam texto original, três cenas, cues, ambiente local, narração e uma legenda por frase. Durações de fala são medidas nos WAVs produzidos e arredondadas a frames; não são alinhamento palavra a palavra. `Microsoft Maria Desktop` foi uma voz Microsoft pt-BR já instalada neste host; `System.Speech.Synthesis.SpeechSynthesizer` seleciona vozes instaladas e exporta WAV conforme [Microsoft Learn](https://learn.microsoft.com/en-us/dotnet/api/system.speech.synthesis.speechsynthesizer?view=net-11.0-pp). O script não baixa vozes nem envia texto à rede. Não foi encontrada uma concessão explícita de redistribuição do áudio da voz do sistema: os WAVs e MP4s TTS do exemplo ficam em `out/` (ignorado pelo Git) e não devem ser redistribuídos sem confirmar os direitos aplicáveis. Vozes de pessoas reais não devem ser imitadas sem autorização. Para outros sistemas, forneça uma gravação local autorizada sob sua raiz de assets.

O `npm run smoke:audio` roda em CI sem voz/modelo: sintetiza cues, decodifica AAC duas vezes, verifica sinal não silencioso, RMS, pico máximo 0,95 full scale, diferença entre renders até 0,01 full scale RMS/2048 unidades PCM, e presença de SRT/VTT. `npm run smoke:webgl-audio` é local quando Chrome está disponível. `npm run render:audio-vertical` usa 720×1280/30 fps/12 s; `npm run render:audio-landscape` usa 960×540/24 fps/12 s. O planejamento puro ainda não valida propriedades de mídia opcionais; `prepareVideo` e `renderVideo` validam o contrato completo.

## Composição integrada (BM-005)

`examples/creative.json` mantém a fixture integrada original (180 frames/6 s); o smoke passou a usar `examples/creative-smoke.json` para cobrir em 108 frames efeitos, transições, captions e AAC sem exigir Chrome. O showcase final e o catálogo declarativo, limites de segurança, semântica CPU/WebGL e comandos estão descritos na seção “Composição livre e demos” acima e em `orchestration/reports/BM-005.md`.

## Skill audiovisual e produção por brief (BM-006 experimental)

A Skill de projeto está em [.agents/skills/bareminimum-video/SKILL.md](.agents/skills/bareminimum-video/SKILL.md); este ciclo validou o workflow manualmente, mas não ofereceu um mecanismo para abrir uma sessão nova e observar descoberta/ativação, que permanece não verificada. Codex usa `.agents/skills/`; Claude Code usa `.claude/skills/`, então a cópia pode ser feita para `.claude/skills/bareminimum-video/` se desejado, mantendo `.agents/skills/bareminimum-video/` como fonte canônica. Consultar [Skills do Codex](https://developers.openai.com/api/reference/cli) e [Agent Skills do Claude](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview). Não é plugin publicado nem instalação no ChatGPT. Requer agente com shell e acesso ao clone.

Para ativar no Claude Code apenas neste clone, copie a pasta completa (não instale globalmente):

```sh
mkdir -p .claude/skills
cp -R .agents/skills/bareminimum-video .claude/skills/bareminimum-video
```

```sh
npm run brief:compile -- examples/brief-launch.json out/nova-project
npm run project:validate -- out/nova-project/manifest.json
npm run project:preflight -- out/nova-project/manifest.json
node src/render/preview.mjs out/nova-project/manifest.json out/nova-project/preview.png
node src/render/render.mjs out/nova-project/manifest.json out/nova-project/final.mp4
npm run project:qa -- out/nova-project/manifest.json out/nova-project/final.mp4 out/nova-project/qa
```

O compiler transforma brief JSON v1 em `sourceBrief.json`, manifesto, storyboard e relatório de validação em pasta nova (não sobrescreve existente). O agente interpreta linguagem natural e escolhe os props; não há LLM embutido. Formatos portrait/landscape/square 720p, 24/25/30/50/60 fps, 1–24 beats, até 30 s e 900 frames. Arredondamento cumulativo para frames, transições e SFX relativos à cena; caption cobre o beat inteiro e começa no início da transição de entrada. O schema em `.agents/skills/bareminimum-video/references/brief.schema.json` descreve o formato, mas o compiler/renderer são a validação autoritativa. Para captions parciais e tracks de áudio locais use manifesto direto e raiz local autorizada. `project:preflight` lista runtime, ferramentas, compatibilidade, orçamento e assets declarados sem executar briefs; `project:qa` exige uma renderização existente, valida ffprobe/sidecars e decodifica amostras em uma contact sheet, sem alegar inspeção visual automática. Fixture NOVA: 252 frames, 8,4 s. Três avaliações manuais e render real constam em `orchestration/reports/BM-006.md`; discovery de Skill em sessão nova permanece não verificado.

## Autoria programática (BM-007 experimental)

O SDK exporta `sampleMotion(durationInFrames, callback, {tolerances?,maxKeys?})`, `motion.orbit(...)` e `text.staggerReveal(text, {mode:"word"|"grapheme",locale,...})`. Código confiável de projeto calcula x/y/scale/rotation/opacity por frame; a amostragem retorna tracks lineares v1 e erro máximo, sem adicionar linguagem ao JSON. O helper tipográfico mantém grapheme clusters Unicode e gera camadas com entrada escalonada. Não carrega JS pelo manifesto. Callback é chamado uma vez por frame e deve ser puro/determinístico; não é sandbox. Limite de 3600 frames e 64 keys por propriedade, com erro explícito se a tolerância não couber. A tolerância vale nos frames inteiros para cada propriedade antes de arredondamentos/transformações de rasterização; não garante distância de pixel, velocidade ou erro subframe. Limites agregados do compositor permanecem.

```sh
npm run build:programmatic -- out/programmatic-orbit.json
node src/render/preview.mjs out/programmatic-orbit.json out/programmatic-orbit-preview.png
node src/render/render.mjs out/programmatic-orbit.json out/programmatic-orbit.mp4
npm run build:programmatic-brand -- out/bm007-wordmark/manifest.json
npm run build:programmatic-product -- out/bm007-product/manifest.json
npm run smoke:programmatic
npm run smoke:transitions-webgl
```

O exemplo orbital (`examples/programmatic-orbit.mjs`) gera 720×1280/30 fps/180 frames/6 s, 23 layers e 650 keys, erro <=0,0015 por eixo; a tolerância vale nos frames inteiros e foi comparada ao interpolador do compositor. Os desafios reproduzíveis (`examples/programmatic-wordmark.mjs` e `examples/programmatic-product.mjs`) cobrem branding vertical e produto 3D horizontal. A transição comum CPU/WebGL congela somente o frame final anterior, compõe crossfade/wipe/dip em raster e aplica caption uma vez depois; o orçamento reserva memória adicional. `preview.mjs` declara que renderiza CPU. CI inclui smokes curtos, autoria procedural e fixture integrada de render longo com restart. Sem dependências novas. Ver [arquitetura atual](orchestration/ARCHITECTURE.md) e [direção do produto](orchestration/ROADMAP.md).

## Tipografia editorial (BM-008 experimental)
Em layers `type:text`, `typography` aceita family (sans/serif/mono), fontFamily (nome local registrado, opcional), fontId (opcional), weight (300..900), align, tracking, lineHeight, maxWidth, maxHeight e maxLines. A preparação assíncrona mede ink bounds por Sharp/Pango e rasteriza o texto final uma vez; a API síncrona `layoutTypography` do SDK permanece estimada para autoria fora do render. Um `fontId` seguro resolve exclusivamente `assetRoot/fonts/<id>.ttf` ou `.otf`; requer `fontFamily`, raiz explícita, assinatura e limites. Não há CSS, URL, download ou instalação automática. Famílias registradas no sistema e fontes aprovadas pelo operador podem ser usadas; fontes não são versionadas.

Layers `type:image` aceitam PNG/JPEG/WebP local estático via `path` relativo, `fit` contain/cover, `focus` para cover e tracks/transforms. O operador fornece `--asset-root=DIR` no preview/render/preflight. A preparação resolve realpath, verifica containment/signature/formato, decodifica e normaliza PNG antes do backend. SVG, vídeo, URLs e paths absolutos não são aceitos. Limites: 8 MiB/arquivo, 4 MP/imagem, 16 MP agregados, 16 layers, 2 MiB por URI, 8 MiB agregados, cache de medição de 16 MiB e 512 layers tipográficos preparados; o orçamento combinado de render e recursos visuais é 512 MiB.

As duas produções são `examples/bm008-type-story.json` e `examples/bm008-image-motion.json`. Gere a imagem abstrata sintética, que não é versionada, com `npm run assets:bm008`; depois use `npm run preview:bm008-type`, `npm run render:bm008-type`, `npm run preview:bm008-image`, `npm run render:bm008-image`, e `npm run project:qa -- <manifest> <video.mp4> <novo-diretorio-qa>`. `npm run smoke:bm008-webgl` repete um fixture local image→3D→image com transições, áudio e captions. Preview continua CPU; as métricas de famílias registradas variam por host. SDK exporta `layoutTypography` com seu comportamento estimado original.

Direção do projeto: uso pessoal do titular; Skill → Framework → Studio local (planejado BM-018–020). Não há metas comerciais. Ver orchestration/PROJECT.md.

### BM-008: preparação visual e imagens experimentais
`prepareVideo` continua síncrono e estrutural. `await prepareVisualResources(plan,{assetRoot,signal})` retorna um plano de runtime com cache privado por WeakMap, utilizado por preview, pipeline e fallback SVG do WebGL. Não serializar recursos, não mutar o plano durante a renderização. Texto estilizado é medido por Sharp/Pango e rasterizado uma vez; fontes customizadas vivem em `assetRoot/fonts/<id>.ttf|otf`. Layers image aceitam PNG/JPEG/WebP locais estáticos, contain/cover/foco e animação comum por transforms/tracks; raiz explícita no preview/render/preflight. Paths usam `/`, realpath e containment. Fontes/imagens são verificadas, limitadas e preparadas antes do encode. O rasterizador decodifica o PNG embutido por frame, mas não relê arquivos locais. Os limites são por imagem/fonte e agregados, combinados ao orçamento do renderer. Não é sandbox contra mutação concorrente maliciosa; Sharp nativo em andamento pode concluir antes do abort. `npm run smoke:bm008-webgl` cobre imagem→3D→imagem, transições, áudio, captions e repetibilidade. Assets gerados ficam fora do Git.

## Composição 3D e câmera programática (BM-009)
`three-d.props.objects` aceita IDs e geometrias fechadas box/sphere/cylinder/cone/torus/icosahedron/dodecahedron, transforms limitados e parenting a objetos anteriores. Materiais limitam cor, metalness, roughness, clearcoat e emissive; `look` limita background/exposure/vignette/ground e luzes ambiente/key/fill/rim. Limites de 32 objetos/30.000 triângulos por cena, 512 objetos/250.000 triângulos por projeto e profundidade de parenting 8. `three-d.props.cameraRig` substitui `turns` e `camera` (não combinar): 2–16 keys crescentes em `at` 0..1 com azimuth/elevation/distance/FOV/targetY e easing linear/smooth/hold, spinTurns opcional. SDK exporta builders e validadores que geram dados serializáveis; JSON não executa código/GLSL/URLs. Composições customizadas e `look` exigem WebGL e falham explicitamente no CPU; presets legados continuam CPU/WebGL. `--backend=webgl` seleciona render; preview aceita `--backend=webgl --scale=0.5` para baixa resolução com proporção preservada. Software SwiftShader é padrão; hardware explícito é experimental e verificado pelo renderer não mascarado. As cenas CPU são aproximações, não equivalência visual. Ver examples/bm009-personal-object.json, examples/bm009-abstract-orbits.json e relatório de evidência.

## SDK de diagramas, dados e simulação (BM-010)
O SDK confiável exporta `createMotionPath`/`routeFlow` para caminhos com distância em pixels e fluxos finitos em layers/tracks v1; não são dinâmica de fluidos nem taxas físicas. `dataChart(values,options)` aceita 2–24 valores finitos em domínio declarado e mapeia linhas, pontos, eixos e labels a layers v1, verificando margens aproximadas para labels. `simulateParticleField(options)` exige seed uint32 explícita e amostra um campo orbital qualitativo por frame absoluto, no máximo 24 partículas/900 frames/1536 keys por chamada. Ambos são dados sintéticos quando assim rotulados nos exemplos; JSON não executa código. O budget agregado do manifesto continua sendo validado pelo motor. O exemplo de regressão original `npm run build:diagram -- out/diagram-flow/manifest.json` mantém 1280×720, 30 fps, 180 frames, 37 layers/235 keys. Produções BM-010: `examples/bm010-water-network.json` e `examples/bm010-scientific-field.json`, geradas com `npm run build:bm010 -- out/nova-pasta`. Renderize e execute `project:qa` normalmente. Ver testes `test/diagram.test.mjs`, `test/simulation.test.mjs`, `test/diagram-integration.test.mjs`; inspeção visual e limitações em `orchestration/reports/BM-010.md`.

## Continuidade e benchmark permanente
[Prompt 03 — Orquestrador](orchestration/prompts/03-orchestrator.md) para novas conversas de manutenção do ChatGPT. [Prompt de teste audiovisual](Prompt%20para%20testar%20capacidade%20do%20app/README.md): ciclo urbano da água, 5 min/9000 frames, produção com motor congelado. O renderer longo nativo foi implementado e validado em produção técnica local na BM-011. O benchmark água v1 continua congelado e não foi executado durante manutenção; use-o apenas em clone de produção depois de a versão estar publicada.

## Renderização longa nativa (BM-011)
Modo opt-in limitado a 300 s, 600 janelas e 900 frames/30 s por segmento; conserva o hard limit do renderer curto (900 frames/30 s), sem rebasear timeline, keyframes ou offsets globais. Use `npm run validate:long -- manifest.json`, `npm run preflight:long -- manifest.json --asset-root=DIR`, `npm run preview:long -- manifest.json nova-pasta/` e `npm run render:long -- manifest.json novo-video.mp4 --asset-root=DIR`. O destino final precisa ser novo; o pipeline cria `<destino>.work/` com journal atômico e cache por hash do manifesto, código, ferramentas, configuração/backend e assets locais. Retoma somente segmentos cujo hash, ffprobe, decodificação e amostras conferem. Segmentos H.264 silenciosos são concatenados por stream-copy compatível; áudio é mixado globalmente e codificado uma vez em AAC 48 kHz. SRT/VTT são globais e captions ficam em sidecar por padrão; `--captions=burn-in` é opcional. Não publique `out/` ou mídia/voz pessoal. Recursos longos: até 2 tracks locais, cada arquivo de áudio <=30 MiB e <=300 s, até 600 captions e 300 s, orçamento visual 128 MiB, mix/armazenamento restritos e limites explícitos no código. `npm run smoke:long` exerce várias janelas, dip/wipe/crossfade, áudio, captions, interrupção e retomada; `npm test` cobre todos os FPS e fixtures de cache. Para saída de cinco minutos, confira metadados/timestamps, amostras de continuidade em todas as fronteiras, escuta quando disponível e contato de 360 px/nativo; QA técnico não aprova estética. SwiftShader é WebGL software e não demonstra desempenho de GPU física.


## Planejamento de evolução profissional BM-011–020
O titular autorizou execução contínua do Codex, uma missão por vez, com gates locais e CI por SHA. [Roadmap](orchestration/ROADMAP.md), [protocolo contínuo](orchestration/CONTINUOUS.md), [padrão visual](orchestration/VISUAL-QUALITY.md), [Prompt 02](orchestration/prompts/02-execution.md). BM-012–020 são PLANNED; não há Studio implementado neste commit. Qualidade de legendas, motion e low-poly premium, composição híbrida, desempenho, integração seletiva de ferramentas e Studio são objetivos, não capacidades já disponíveis. [Premium-20-v1](orchestration/benchmarks/PREMIUM-20-V1.md) é novo teste congelado, distinto do benchmark água v1 preservado.
