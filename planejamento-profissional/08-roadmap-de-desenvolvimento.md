# 08 — Plano futuro de desenvolvimento (não autorizado a iniciar)

A main e BM-011 seguem seu fluxo original. Esta branch é documentação, não nova missão. Se o titular decidir construir o cenário B, escolher explicitamente um local/branch/repo de implementação, preservar v1 e seus outputs. Não fazer rewrite ou merge deste planejamento na main por inércia. Etapas são gates de aprendizagem, não calendário ou promessa.

## 1. Sequência recomendada

| Fase | Escopo / entrega | Gate de saída e condição de parada |
|---|---|---|
| P0 — Prova técnica e visual | Ambiente pinado, Blender HIP/CPU/EEVEE, Motion Canvas vs Remotion, FFmpeg/AMF, 2–3 microshots com mesma direção artística; TTS pt-BR e ASR | Escolher stack por evidência, render e QA, titular prefere resultado; se GPU falha, medir CPU/estilo e reconsiderar, não comprar |
| P1 — Core e workspace | Contratos tipados, project revisions, asset store, CLI, capability registry, worker protocol, job DAG/journal mínimo | Novo projeto com 2 workers, cancel/retoma, schemas e media validated; sem GUI |
| P2 — 3D profissional | Blender adapter com .blend reproducível, materials/HDRI/area lights, camera rig, bevel, models, shadows, EEVEE/Cycles, EXR/alpha | 8–15s anúncio geométrico premium e shot educativo, style frames revisados; preview/final tolerância e GPU logs |
| P3 — Motion e editorial 2D | Selecionar default vencedor; text shaping, paths/morph/masks, components, diagram/data, alpha overlays e aspect layouts | 2 originais 15–30s; sem cards genéricos, captions legíveis, revisão de movimento, dados corretos |
| P4 — Compositor/cor e áudio | Timeline multitrack/handles, EXR/OCIO, comp pass, imported footage, stereo stems, TTS/alignment/QA | 45–60s filme misto com transições simultâneas, áudio global/captions, color ramp/alpha tests, native master |
| P5 — Produção longa e eficiência | Cache incremental, quotas, proxies, retoma e render per shot, 300s conform, exact QA | Vídeo 300s/9000f real; revisão localizada reusa shots, cut/voice continuity, abort and resume; comparar throughput/memória |
| P6 — Agent workflow | Skill/cookbook, CLI tools, MCP opcional, error feedback, project memory e critique loop | Duas fresh sessions sem alterar motor, benchmark-agua-v1 congelado; resultado avaliado pelo titular e relatório de limitações |
| P7 — Especialistas opcionais | Manim/ParaView, simulação física, ComfyUI, richer asset catalog; Unreal/Godot apenas se prova justificar | Cada adapter resolve shot inviável/ruim antes, com custo/licença e QA; parar se duplicação ou hardware insuficiente |
| P8 — Studio opcional | Galeria local, project/storyboard/timeline, preview proxy/compare, inspector, jobs e export, agente por integração suportada | Titular consegue pedir/revisar/export sem terminal quando disponível; não duplicar editores profissionais |

P0–P4 são recomendação se começar do zero. Não esperar concluir toda infraestrutura para ver arte bonita: primeira prova é visual, não só "render succeeded". MVP multimotor pode ter 2 adapters (Blender + motion), media/QA e CLI. Não exigir cada feature futura para cada produção. P6 benchmark mede capacidade, não substitui critérios de manutenção; agente de teste nunca altera código. P7 só expandir sob necessidade; P8 depende de valor de uso real.

## 2. Riscos e estratégias

| Risco | Probabilidade/impacto qualitativos | Mitigação / sinal de stop |
|---|---|---|
| Arquitetura multimotor complexa demais | alta / alta | só 2 workers no MVP, contracts mínimos, artifacts e interfaces versionadas; remover duplicação |
| HIP/Chrome/ROCm incompatíveis ou VRAM insuficiente | média/alta | probe local e profile, CPU/Eevee estilizado ou menos samples/shots; sem hardware claims por flags |
| Cenas bonitas mas muito lentas | alta/alta | choose per shot, style frames early, proxies, bake, cache, render time budget; nunca render longo sem animatic |
| Color inconsistente entre motores | alta/alta | OCIO config e metadata, ramp/alpha tests, view transform uma vez |
| IA produz arte genérica mesmo com motores | alta/alta | lookbook, recipe quality, still review, anti-references, A/B titular, critique loop |
| Script/asset não confiável | média/alta | isolate process, read-only engine, whitelist, network denied, parser limits, staging, no secrets |
| Licença pessoal mal interpretada | média/alta | conferir versão/voz/asset/termos, executar externo, não redistribuir; evitar trials/watermarks |
| Mudança de upstream/driver quebra reproduções | alta/média | pin tools, adapter tests, artifact version and migration, fallback explícito |
| Cache incorreto dá frame antigo | média/alta | hash transitivo, immutable deps, verified metadata, conservative invalidation |
| Narração/timing incoerentes | alta/alta | áudio cedo, alignment, phonetic dictionary, mix/stems, escuta e revisões |
| Excesso de features/GUI e abandono do uso pessoal | média/alta | gates de uso real, sem billing, sem editor genérico, CLI suficiente |
| Benchmark artístico enviesado | alta/média | mesma brief/assets/perfil, blind A/B, separar agente/host/backend, múltiplas execuções |
| Perda de trabalho ou MP4 final | baixa/alta | revisions/journal, publication rollback, backups, fault tests |
| Fatos científicos gerados incorretos | média/alta | claims/units/sources, review de especialista quando necessário, labels illustration |
| Assets gerados inconsistentes/personagem | alta/média | referências, control inputs, model pin, seleções e revisão, usar 3D nativo para consistência |

## 3. Funcionalidades por horizonte

Agora no v1: 2D/SVG, Three custom limited, typography, imagens, SFX/áudio local/captions, procedural diagrams/simulation, QA e Skill; longa produção em andamento. Próxima geração essencial: asset/media temporal, 3D nativo, motion 2D rico, color, editorial multitrack, narração/alignment, cache/retoma, agency APIs, review. Avançado depois: rigs/personagens, deformers, advanced compositing, fluid/cloth/bakes, camera tracking/rotoscoping, motion capture, GIS/maps/volume science, generative assets/clip control, high-end styles, HDR master, alternate languages, accessibility, plugins curated, Studio. Não prometer edição tradicional ou realismo universal. Avaliar imagem/voz legal e máquina.

## 4. Decisões registradas neste estudo (não ADRs ativos da main)

P-ADR-01: orquestração multimotor, não renderer universal; revisar se integration cost exceder benefício.
P-ADR-02: TypeScript core, Python specialists, native hot paths only after profiling.
P-ADR-03: Blender primary 3D + one motion 2D winner; Three/SVG remain useful.
P-ADR-04: project-level manifest + native scene source, no JSON as universal DSL.
P-ADR-05: timeline rational global, artifact contracts, scene-linear selectively, output SDR compatible.
P-ADR-06: cache per dependency, local scheduler, no distributed infrastructure.
P-ADR-07: art direction and visible review as first-class gates, not score by tests.
P-ADR-08: benchmark frozen, no engine mutation by producer; versioned skill/CLI.
P-ADR-09: personal usage expands eligible tools, public repo and asset/model licenses remain; no cost assumed.
P-ADR-10: Studio optional after useful workflow, provider-agnostic, no mandatory paid API.

## 5. Critério para decidir se vale construir

Executar P0 somente se titular autorizar. Se Blender + motion renderer produzirem style frames significativamente melhores, com autonomia e tempo aceitáveis, então justificar integração. Se melhor resultado vier apenas de direção artística usando v1, aproveitar esse aprendizado sem rewrite. Se os dois forem insuficientes, investigar causas (assets/luz/comp/agent) antes de trocar stack novamente. A preferência pessoal do titular é gate, não obrigatoriedade de photorealism. A main continua independente, BM-011 e testes atuais são patrimônio e benchmark de base.
