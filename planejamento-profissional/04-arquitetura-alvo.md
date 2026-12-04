# 04 — BareMinimum profissional projetado do zero (cenário B)

**Proposta, não implementação.** Nome de trabalho: BareMinimum Professional Architecture. Não é uma v2 autorizada nem migração do v1. Objetivo: produção pessoal local de alta qualidade com IA, sem exigir que o agente construa a infraestrutura de um vídeo a cada solicitação. A arquitetura deve poder existir sem GUI e sem serviço pago. Qualidade visual e narrativa têm precedência sobre quantidade de funcionalidades. Escolher poucos motores, adicionar especialistas sob evidência.

## 1. Princípios de desenho

- O BareMinimum é diretor técnico, compositor/editorial, gerenciador de projetos e camada de ferramentas; Blender/Motion Canvas/Remotion/etc. são ferramentas de execução. Não criar renderer físico, decoder, editor de curvas, solver, TTS ou sistema de fontes do zero.
- Uma fonte de verdade de intenção, tempo editorial e dependências; várias representações nativas de cena. Não tentar converter todas as ferramentas para uma árvore JSON universal; isso destrói expressividade. Manifesto de projeto refere a artifacts e scene adapters, não especifica cada nó do Blender.
- Dois modos de autoria: operações declarativas validadas de alto nível para agente (seguras, descoberta fácil); arquivos de cena/código confiável dentro de workspace, com runtime isolado e permissões explícitas. Nunca executar texto de roteiro, metadados ou arquivo importado como instrução. Scripts de produção não alteram runtime ou dependências.
- Preview rápido, style frame fiel quando importa, render final reproduzível. Cache e dependências explícitas por shot/passe, não por vídeo inteiro. Estado persistente em disco, não chat.
- Composição audiovisual profissional significa vídeo, som, imagens, animação, tempo, cor, revisão e arte; não somente render de uma cena. Tolerar que um shot use uma ferramenta e outro use outra, com contrato de saída comum.
- A arquitetura inicial é local, single-user e modular, não cluster/microservices. Adapters como processos filhos para isolar Python/C++/drivers/dependências. Studio opcional é cliente da mesma API.

## 2. Arquitetura lógica

```mermaid
flowchart TD
  U[Usuário e agente] --> API[CLI JSON e API local / MCP opcional]
  API --> P[Project store + revision + asset catalog]
  API --> D[Direção criativa e planejamento editorial]
  D --> P
  P --> C[Compiler de plano / capability registry]
  C --> J[Job DAG + scheduler + cache + journal]
  J --> B[Blender worker: bpy / EEVEE / Cycles]
  J --> M[Motion worker: Motion Canvas ou Remotion]
  J --> G[Graphics worker: Three / Pixi / SVG]
  J --> S[Science worker: Manim / ParaView]
  J --> A[Asset / voice workers opcionais]
  B --> F[Artefatos: frames / passes / clips]
  M --> F
  G --> F
  S --> F
  A --> F
  F --> E[Editorial + compositor + cor + som]
  E --> Q[QA técnico + revisão criativa]
  Q --> PUB[Master / MP4 / sidecars]
  Q --> API
  J --> P
  ST[Studio opcional] --> API
```

A = fronteira de ferramentas externas e assets (permissões, modelos, formatos). J = única fila local, jobs persistidos; workers escrevem somente seus outputs. E = compositor/editorial comum, não concatenador de screenshots arbitrário. Q = devolve evidência de crítica por shot e bloqueios claros. Não existe LLM obrigatório dentro do motor; agente dirige por CLI ou ferramentas MCP. Modelo/provider não é ligado ao schema.

## 3. Módulos e estrutura proposta

| Caminho conceitual | Responsabilidade / dependências |
|---|---|
| packages/contracts | TypeScript + JSON Schema/Zod ou equivalente; IDs, time rational, JobSpec, Artifact, Capability, errors, compat. Não depender de motores |
| packages/core | Projeto, revisões, timeline semântica, validadores e planner; CRUD não destrutivo, diffs; sem render |
| packages/asset-store | Import, hash, provenance, proxies, metadata, rights, content-addressed cache; SQLite índice, arquivos reais |
| packages/editorial | Tracks, clips, transitions, transforms, anchors, nested sequences, retime, cut/effects; conform/export OTIO opcional |
| packages/creative-sdk | API de shot, componentes/design tokens, câmeras, curvas, diagramas, style recipes; gera scene jobs/dados tipados |
| packages/worker-protocol | JSON-RPC simples ou NDJSON stdio versionado, log/progresso, capabilities, cancel/health e erros |
| packages/scheduler | DAG, execução bounded, prioridade, GPU/RAM/disk tokens, timeouts, retoma, hashes; SQLite journal |
| packages/compositor | Passes, masks, alpha/cor, linear workflow, editorial mapping, áudio/stems, FFmpeg/OIIO/Blender adapter |
| packages/qa | Stream/timestamp, frame sampling, visual lints, áudio, factual review evidence, contacts, compare versions |
| apps/cli | Entrada principal, JSON machine-readable e modo humano, preflight/render/inspect/revise/export |
| apps/local-api | Opcional, loopback/IPC autenticado, sem expor internet; mesma lógica core, MCP facade |
| apps/studio | Futuro, React/TypeScript + navegador local/desktop (Electron ou Tauri depois de medir); timeline simplificada, chat/provider opcional, galeria, compare |
| workers/blender | Adapter TS invoca executável Blender background + scripts bpy pinados; .blend, import, bake, render passes |
| workers/motion | Um renderer de motion design escolhido por bake-off, scene code TS/TSX em projeto isolado |
| workers/webgraphics | Three/Pixi/SVG quando escolhido, GPU capability, textures/glTF, preview e final gráfico |
| workers/science | Python (Manim/NumPy/ParaView) sob necessidade e contrato de dados |
| workers/media | FFmpeg/ffprobe, proxies, EXR/OIIO, OCIO; encode e inspect |
| workers/voice | TTS/ASR/alinhamento local, PCM WAV e word timing JSON |
| workers/generative | ComfyUI opcional (isolado) com workflow pinado e outputs registrados |
| library | Receitas de estilo, components, rig/material/node groups, sound events, exemplos com direitos e versões |
| tests / benchmarks | Contract tests, golden frames, fixtures audio/timeline, perf local e rubrica artística, agentes novos |

Monorepo npm/pnpm é opção; Python workers independentes (uv/venv ou executável isolado, versão compatível com bpy) com lock e ferramentas detectadas. Não criar 18 packages vazios: começar contracts/core/CLI + 2 workers + media/QA, separar quando tamanho justificar. Interface em português para usuário, API/documentação técnica em português ou inglês consistente.

## 4. Modelo de projeto e contratos

### ProjectRevision (fonte de verdade)
- projectId, revisionId, parentRevisionId, schemaVersion, engineBuild, createdAt (metadado, nunca fonte de animação).
- Brief e roteiro com beatId, factual claims/sources, language, audience, targetDuration, output profiles, styleBibleRef.
- Scene/shot: shotId, intent, timeline span, sceneSpec {adapterId, adapterVersion, entryRef, parameterRef, inputAssetIds}, camera/renderIntent, handles, expected artifacts, dependencies, factual labels.
- Editorial: video/graphics/overlay tracks, audio dialogue/music/SFX/ambience buses, captions tracks, clips com sourceRange/timeMap/destinationRange, transitions com overlap real, keyframe/effect refs. Níveis z/blend/opacity, transform e crop; nested sequences com limites e ciclos proibidos.
- Assets: content hash (SHA-256), mime/format, path local interno, provenance/license, importedAt, media metadata (dims/fps/timecode/alpha/space), proxy relation, optional version and source. Não guardar URL arbitrária como input de decoder.
- Approvals: style frames, roteiro, rough cut, revisão, delivery; evidência e decisão do titular/agent; não exige manual para tudo.
- Render config separado do conteúdo (preview/final, resolution, samples, backend, device, color, codec, safety caps); perfil e versões entram no fingerprint.

Tempo: usar inteiro racional ou ticks com numerator/denominator serializados (sem float acumulativo), FPS 24/25/30/50/60 e 24000/1001, 30000/1001 testados; audio samples em 48 kHz, conversão com arredondamento acumulado explicitamente definido. Intervalos meio-abertos; timeline global independente de frame local. SMPTE drop-frame é rótulo de timecode, não descartar frames. Shot mantém handles e source time, corte/reverse/retime por função; captions em tempo editorial, não em segment time. V1 frame exact importável. Simulações dependentes de histórico exigem bake ou checkpoint, não execução em ordem aleatória sem estado.

### Worker capability manifest
Cada adapter descreve: id/version, host requirements, accepted scene types, max resolution/frames, pixel and color formats, alpha/depth/motion/ID passes, GPU and CPU modes, stateful or seekable, preview support, subframe support, audio support, supported assets, resource estimate method, license status, security constraints, version and health check. Discover real availability, não usar feature flags falsos. Exemplo: Blender Cycles pode renderizar EXR/PBR/DOF, Motion worker pode gerar RGBA/sRGB e shapes, SVG adapter não oferece depth. Um job incompatível falha com alternativas específicas; nunca fallback silencioso.

### RenderJob / Artifact (contrato, não código)
```json
{
  "schemaVersion": 1,
  "jobId": "shot-014-final-v3",
  "adapter": "blender",
  "sceneRef": "scene/014",
  "revisionId": "r003",
  "frameRange": {"start": 96, "endExclusive": 240},
  "fps": {"num": 30, "den": 1},
  "profile": {"width": 1920, "height": 1080, "tier": "final"},
  "inputs": ["asset:sha256:..."],
  "expected": {"color": "scene-linear", "alpha": "premultiplied", "passes": ["rgba", "depth"]},
  "budget": {"timeoutMs": 600000, "gpuSlots": 1}
}
```
Valores meramente ilustrativos. O adapter deve devolver metadata real: output paths relativos autorizados, hashes, size, exact frame range/fps/timebase, color encoding/config, alpha association, passes, codec, logs, renderer/device/versions, elapsed and peak resource measurements quando disponíveis, warnings e status. Protocolo hello/probe → prepare → render/preview/inspect → cancel/close; progresso de jobId e frame sem bloquear stdout; stderr e logs separados, no max bytes. Cancel mata processo/árvore quando possível, publica somente após sucesso e verifica arquivos. Nenhum shell interpolation de texto do agente.

## 5. Estratégia de integração de motores

- Blender: gerar script confiável de projeto por API/receita, não concatenar código de um JSON. Executar background com autoexec desabilitado em .blend não confiável, cwd e output controlados, importar materiais/GLB de staging, salvar cena reprodutível. bpy interno fixa versão, plugins allowlisted; render por frame range. Usar template rig/material/node group versionado. Render pass EXR, PNG para arte simples; export de preview e final com metadata. EEVEE e Cycles têm diferenças, escolher por shot e testar style frame final.
- Motion: cenas TS/TSX em workspace com dependencies fixed, sem acesso a runtime do motor. Remotion ou Motion Canvas decide-se por prova (03/09). Frame-driven pure functions; se generators stateful, precompute seek/checkpoint. Render transparent overlay/clip com timing, color/alpha e fonts. Não declarar todos os efeitos compatíveis entre eles. Components sofisticados, não templates de slides.
- Three/Pixi: preview interativo/3D gráfico ou final quando estilo pede. Contexto persistente, fixed time, instancing, asset load explicit, GPU probe. Sem fallback silencioso. GLB otimizado e textura/LOD. Reusar código de domínio, não tentar converter shader de Cycles para Three automaticamente.
- Science: dados e units separados de representação; render/plot/manim em workers próprios, registrando dados/modelo. Export RGBA com legenda ou clip, explicar escala.
- Generative: workflows ComfyUI pinados, seed/model/version/prompt/source, GPU lock e permissões. Outputs são assets revisáveis, não verdade factual nem controle direto do engine.
- Media/comp: recebe frames e clips com metadata, converte espaço de cor quando necessário, timeline compõe layers e áudio, render final. Nenhum worker decide timeline inteira independentemente.
- SDK legado: adaptador para manifest v1 que roda o motor antigo em subprocesso ou importa o que for semanticamente equivalente; não migrar automaticamente recursos faltantes. Fallback de estilo explícito e relatado. Sem alteração da main por este estudo.

## 6. Requisitos não funcionais e limites

Local/offline quando assets/tools presentes, Windows como prioridade e Linux CI, path Unicode e espaços, hardware AMD como alvo de validação não hardcode. Jobs com orçamento de RAM/VRAM, disco e duração, cancelamento e log; health checks. Formatos de projeto versionados/migrações reversíveis e fixtures. Isolamento de projeto, backups e integridade. Observabilidade por shot, p50/p95, throughput, cache hit ratio e motivo, version hash. Sem escala multi-tenant, login, billing, cluster, cloud obrigatória ou telemetria externa. Sem editor tradicional obrigatório. Dados privados e licenças continuam locais. Não prometer estética cinematográfica de qualquer prompt; exigir revisão, referências e recursos.

## 7. Studio futuro (opcional)

Uma interface visual, não apenas editor de código: biblioteca local de projetos e resultados; prompt/chat de direção (pode iniciar sessão externa com contrato e importar resultado, integração direta depende de API/plano autorizado); painel de roteiro/storyboard, timeline por capítulos/tracks, scrub/preview proxy com comparação A/B, ajuste de propriedades permitidas, seletores de estilo/asset/voz, revisão por shot com marcadores, jobs/progresso/erro/retoma, export. Editor de node graphs e keyframes avançado apenas quando necessário; abrir .blend, OTIO ou projeto nativo em software próprio quando usuário desejar. Não precisar implementar Blender dentro da GUI. API local e CLI mantêm autonomia mesmo sem Studio. O usuário fala "troque a luz da cena 14", agente propõe patch no projeto, invalida somente dependencies afetadas, prévia, novo revisionId, export. Histórico não destrutivo, undo/redo por revisões e snapshots, sem alterar código do motor.
