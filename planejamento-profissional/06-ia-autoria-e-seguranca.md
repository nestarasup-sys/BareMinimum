# 06 — Arquitetura para agentes de IA

## 1. O que a IA deve receber

Uma biblioteca grande sem boa interface de autoria gera vídeos ruins e gasto de tokens. Não obrigar o agente a ler toda a base ou reinventar pipelines. Ele deve receber: (a) descrição de capacidades reais e seus limites; (b) cookbook de receitas e exemplos de qualidade; (c) ferramentas de alto nível com schemas; (d) feedback de imagens, tempo, áudio e erros específicos; (e) revisão de projeto, não edição do motor. Skill curta funciona como orientação, ferramentas fazem trabalho verificável. O agente tem liberdade no projeto (código de cena, assets, composição, duração, revisão), não autorização implícita para alterar engine.

### Registry e ferramentas propostas (nomes ilustrativos, não implementados)

| Grupo | Operações | Retorno esperado |
|---|---|---|
| Descoberta | capabilities.list, engine.probe, recipes.search | adapters/version/device/licença, restrições e exemplos pequenos |
| Projeto | project.create/read/revise/diff, project.validate | IDs/revisions e patches validados, não arquivos globais |
| Direção | brief.set, claims.add, storyboard.set, style.create | objetivos, tempos, fontes e identidade |
| Assets | assets.search/import/inspect, assets.proxy, material.apply | IDs, hashes, licença e visual de preview; sem URL arbitrária em decoder |
| Cena | shot.create/update, camera.rig, layout.measure, scene.compile | dados/código de projeto dentro do workspace e erros estruturados |
| Áudio | voice.prepare, align.words, audio.mix, caption.build | WAV, word timecodes, métricas e gaps |
| Render | render.plan, render.still, render.preview, render.submit/status/cancel/resume | jobs, orçamento, frame paths, logs e erro; status real, não promessa |
| Revisão | inspect.frame/contact/clip/audio, qa.run, compare.revisions | artifacts visíveis, metrics, issues com range, não só texto de sucesso |
| Export | editorial.conform, export.master/delivery, export.verify | MP4/master/sidecars reais e manifest de entrega |

CLI com stdout JSON estável e exit codes; docs e help descrevem schemas; MCP local é facade das mesmas operações, não obrigatoriedade. Não expor tool "exec shell qualquer" como default; agente local com shell continua opção de autoria confiável. Tool calls devem distinguir dry-run/preflight/approved. Referências de assets e revision, não path irrestrito. IDs idempotentes para evitar criar duas renderizações; jobs explicitamente canceláveis/consultáveis. Se integração com ChatGPT/Codex requer modelo/API, usar método oficialmente suportado/autorizado, sem extrair cookies/credenciais ou assumir Plus inclui API. O core não depende de fornecedor ou plano de IA.

## 2. Loop de produção

1. Interpretar intenção, investigar fatos e assets, escolher constraints. Gerar brief com claim refs e narrativa, perguntar apenas essencial.
2. Escolher art direction + shot grammar e mostrar stills representativos; crítica explícita, preservar escolhas e anti-referências.
3. Gerar storyboard e locução real ou proxy, calcular tempos; escolher engine por shot com capability matrix; não usar todos por quantidade.
4. Criar cenas com recipes nativas e composição livre. Se falta capacidade, alterar projeto de forma legítima (reduzir efeito/detalhe, escolher outro adapter disponível) ou declarar limitação. Não editar engine/lockfile. Geração de script de projeto permitido apenas no sandbox, não inserir código em manifesto de dados.
5. Preview com frames em momentos críticos, clip de movimento quando possível, áudio disponível; obter artefatos reais, não julgar apenas JSON. Visual lints geram alertas, IA critica como designer, registra coordenadas/timestamps e correção proposta. Exemplo: "shot 14, 00:31.2, label cruza protagonista; mover para lower third sem cobrir caption."
6. Aplicar patch à nova revisão de projeto, renderizar apenas dependencies afetadas, comparar A/B. Limit de iterações por shot e orçamento temporal; se saturar, explicar problema e apresentar alternativas.
7. Final render, QA exato, review auditável. Entregar arquivos e relatório. Nunca afirmar que ouviu/viu quando tool não acessível. Se indisponível ambiente, manifest reproduzível + bloqueio, não vídeo inventado.

Autonomia não significa ausência de controle. O usuário aprova estilo/resultado quando deseja, não cada detalhe. A arquitetura deve permitir ação repetida e reprodutível em nova sessão. Projeto mantém decisões e memória em disco (brief/style/shot revisions, logs, issues e assets), não raciocínio oculto nem contexto privado. Prompt 03 de manutenção fica separado; benchmark-agua-v1 em clone congelado não autoriza manutenção. Testar fresh session com apenas skill/registry e solicitação, avaliar capacidade de descobrir e executar sem ajuda.

## 3. Interface de autoria: dois níveis e recipes

Nível 1 semântico: createDiagram(nodes, edges, flow, emphasis), createProductShot(asset, camera, materialPreset, stage), createTitle(text, style, timing), createChart(data, axes, annotations), soundCue(event, beat), timeline.place. Não são templates fixos: retornam componentes editáveis e scene artifacts. Schemas de alto nível curtos, exemplos bons/ruins, retornos com IDs e bounds.

Nível 2 nativo confiável: bpy scripts de cena, Motion Canvas/Remotion code de projeto, Manim scene etc., com APIs nativas completas. O agente pode combinar modifiers/shaders/curves/paths/physics sem pedir expansão de JSON; runtime roda isolado, pinado e revisável. Código criado é do vídeo, não do framework. Para workflows generativos: grafo pinado e allowlisted nodes, parâmetros, seed, model identity. Não baixar plugin arbitrário com autoexec. Uma recipe inclui id/version, engine, constraints, inputs, example still/clip, style tokens, limits, output contract, attribution. Biblioteca de componentes semânticos (tubulação, corte transversal, diagrama de rede, rig de produto, câmera de macro, title animation) reutiliza técnica, não força estética. Não colocar referência autoral externa no Git sem licença.

## 4. Segurança e isolamento

O usuário é pessoal, mas projeto público e input de IA são riscos reais. Scripts de autoria confiável são código executável; Node/Python sandbox ingênuo não é barreira. Propor execução por processo de baixo privilégio (conta local dedicada/isolamento OS/VM se disponível), workspace montado RW só para projeto, motor/deps RO, assets importados RO; bloquear rede por default, permitir download apenas fase explícita e autorizada; sem segredos no ambiente, sem shell interpolado. Windows ACL/restricted process ou sandbox avaliada, Linux namespace/container com GPU pass-through opcional (não presumir). Se não há isolamento suficiente, modo script exige confiança explícita e reporta limite; não alegar sandbox por realpath. Validação de path/format/bytes antes de decoder, negar junction/symlink escape, URLs embutidas e external references de GLTF/BLEND/SVG, desabilitar autoexec, allowlist codecs/nodes/addons. Manter dependências e advisories atualizados; pin executáveis e hash. OIIO/EXR/FFmpeg são parsers de inputs potencialmente hostis, limites de dimensões/bytes/frames/tempo, process kill e logs, evitar executar metadados. Testar zip bombs, links, paths UNC, Unicode, file mutation e subprocesso filho. Não prometer proteção absoluta.

Permissões: produção pode ler catálogo e escrever workspace; maintenance somente branch/clone específico autorizado; dados externos, gastos, downloads grandes ou uso de voz/imagem pessoal dependem das permissões explícitas. Downloads autorizados registram origem/licença/hash, nunca token. MCP/API local bind loopback e token/IPC, sem exposição LAN default; request size, allowlisted paths, origin/CSRF quando HTTP, cancel/revogar jobs. Manter controle humano de export/publish externo. Nenhum commit/push do agente produtor.
