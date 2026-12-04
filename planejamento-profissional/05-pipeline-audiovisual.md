# 05 — Pipeline audiovisual completo, formatos, cor e som

## 1. Do pedido até a entrega

| Fase | Entrada | Saída persistida / critério |
|---|---|---|
| Brief e pesquisa | pedido, fontes autorizadas, duração | brief semântico, claims+fontes, audiência, constraints; dúvidas críticas somente |
| Roteiro e locução | brief | texto por beat, pronúncia, storyboard e tempos estimados; revisão de factualidade |
| Look development | referências e style bible | 3–6 style frames, materiais/câmeras/layouts aprovados ou revistos; ainda não render final |
| Animatic | storyboard, locução proxy ou real | vídeo proxy com cortes e tempo, marcadores, duração e ritmo; ajustar antes de caro 3D |
| Asset build | biblioteca, import, procedural, generation opcional | asset manifest hash/licença e proxies; materiais, models, imagens, rig, áudio; sem rede no render |
| Autoria de shots | beats + assets + style bible | cenas nativas (.blend/TSX/TS/Manim), parâmetros versionados, preview, dependency graph |
| Render por shot | job graph e perfil | frames/passes ou intermediários, metadata, logs, journal; validar cada artifact |
| Editorial/conform | shots/handles, timeline | trim, retime, overlap, graphics, captions, áudio/mix, grade, comp; prévia timeline |
| QA e revisão | frames, vídeo, áudio, claims | inspeção técnica e artística, issues com timestamps e patch de projeto; retoma incremental |
| Export/publicação | revisão aprovada | master, MP4, WAV/stems, SRT/VTT, storyboard, manifest e QA; arquivos reais e preservação do anterior |

A locução não deve ser acrescentada no fim como decoração. Gerar áudio cedo, medir a duração real de cada frase e ancorar beats/markers; ajustar roteiro/tempo sem cortar palavras. Priorizar clareza. Não confiar no comprimento textual como duração. Voice-over em português brasileiro, dicionário de pronúncia e normalização de números/siglas.

## 2. Timeline e transições

Modelo editorial multicamada: V1 footage/render 3D; V2 composição ilustrativa e overlays; V3 títulos/captions; A1 diálogo/voz, A2 música, A3 FX, A4 ambiente. Quantidades variáveis, sem impor quatro tracks. Clips têm source range, target range, retime e fade; efeitos podem ser local (clip), shot/pass ou global (grade). Transição usa handles da origem e destino em movimento e curva de mistura; nenhum frame congelado por acidente. Para corte de 12 frames centrado em boundary, reservar handles 6 em cada lado (ou regra explícita diferente); contabilizar duração sem duplicar frames. J-cut/L-cut de áudio independentes. Se não há handles, usar corte seco ou explicitar freeze. Retiming de mídia precisa de política nearest/blend/optical flow (artefatos e custo); não aplicar optical flow a texto sem inspeção. Motion blur usa amostragem de subframes com shutter angle ou motion vectors onde suportado, não blur fixo. Stateful sim bake antes; escolher boundary em shot sempre que possível, mas funcionar se corte dentro.

## 3. Color pipeline e formato intermediário

Esta é uma mudança de arquitetura importante: PNG sRGB de screenshot não é barramento ideal para VFX. Para 3D físico e composição, usar espaço de trabalho scene-linear explícito (config OCIO pinado, por exemplo linear Rec.709/sRGB no início; ACEScg apenas quando pipeline de fato suportar), EXR half-float RGBA/passes. Texturas de cor (albedo/emission) transformadas segundo metadata; normal/roughness/metalness/depth são dados, não aplicar gamma. Imagens display-referred sRGB de UI/2D convertidas ou compostas em etapa display apropriada conforme intenção; não interpretar um PNG já tonemapped como luz física. Definir alpha straight/premultiplied na entrada/saída, unpremultiply quando transformação de cor requer; testar halos/edge. Em linear, alpha over corretamente e transparência premult; color transforms sem re-aplicar view transform. Blender AgX pode ser look do projeto; ACES é alternativa, não empilhar AgX + ACES. Compor luz/cor antes da view transform, grade criativo deliberado, converter e tag final Rec.709 SDR, matriz/range/primárias/transfer consistentes; verificar scopes e testes com chart/calibration. HDR final opcional só com monitor/QA/metadata. Depth units, normal space, motion vector convention e IDs documentados; normalizar no adapter ou rejeitar. Cryptomatte e AOV opcionais quando shader/renderer permitem. Não prometer todos os passes em EEVEE/Three.

| Artefato | Formato inicial | Motivo |
|---|---|---|
| Cena nativa | .blend, TS/TSX, JSON params, Python scene file | Editável, reproduzível, não flatten cedo |
| Modelos | GLB/glTF, .blend; USD opcional | Runtime versus autoria; verificar conversão |
| Texturas | PNG/JPEG/TIFF/EXR conforme canal | Cor e dados separados, resoluções/proxies |
| Stills/proxy 2D | PNG/PNG alpha, WebP/JPEG para contato | Portabilidade, alpha, inspeção |
| Passes 3D/VFX | EXR half-float RGBA/Z/AOV quando necessário | HDR, multi-channel, recomposição |
| Clip intermediário | FFV1/MKV lossless ou ProRes/DNxHR apropriado (verificar build, alpha/bit depth) | Render por shot, evitar perda múltipla; proxies H.264 leves |
| Áudio | WAV PCM 48kHz 24-bit/float interno, stems | Edição/mix e alinhamento; WAV 16-bit fallback |
| Editorial | JSON revision + OTIO opcional | Interchange de cuts, não confiar em round-trip total |
| Delivery | MP4 H.264/AAC stereo, yuv420p/Rec.709; SRT/VTT; master opcional | Compatibilidade; export 720p/1080p/4K conforme orçamento |
| Manifest QA | JSON/Markdown, hashes e logs | Evidência sem publicar mídia privada |

Para shots simples, não obrigar EXR; gráfico sRGB com alpha pode ser bom. A política é preservar qualidade necessária com menor custo. Não converter todo vídeo em EXR de múltiplos canais se não houver benefício.

## 4. Linguagem visual e efeitos

3D: escala em metros ou unidade definida, bevel e normais, procedural texture/UV, PBR com metallic/roughness/specular/transmission/IOR/coat/normal, HDRI e area lights, sombras de contato, GI/reflexos, volume quando necessário, DOF e motion blur com parâmetros de lente. Rig de câmera orbit/dolly/truck/tilt/rack-focus, focal length/film gate, target constraints, keyframes/splines, per-object animation, parent hierarchy e deformers. Não usar câmera em rotação incessante como solução universal. Para estilos low-poly/cel/shaded, adaptar material e luz, não tratar realismo como sinônimo de qualidade.

2D: paths e morph com topologia compatível, boolean, trim paths, dashed strokes, gradients e fills, masking/mattes, blur, shadows, blending, parallax/2.5D, nested comps, procedural layout, text shaping/variable fonts, keyframes e expressions frame-driven, camera 2D, sprites e partículas instanciadas. Texto lógico e bounds acessíveis à QA. Gráficos com eixos, escalas, units, colors e labels não sobrepostos; dados reais ou sintéticos declarados. Captions como overlay track distinto e sidecars; opção de burn-in no export, não necessariamente nos intermediários. Import de SVG e imagens sanitizado, não aceitar execução de JavaScript de SVG.

Simulações: rigidbody, cloth, partículas e fluidos no Blender quando visual; bake deterministic-ish por seed/version/cache; modelagem científica com solvers/inputs verificáveis. Não ajustar dt conforme tempo de execução. Scene graph pode carregar baked transforms, particle buffers, meshes ou VDB quando necessário. Evitar sim pesada por efeito de 2s se uma curva/instância resolve.

## 5. Áudio profissional local

- Narration worker prepara áudio por frase/capítulo com voz autorizada, pronúncia, prosódia e versão. Medir samples e time range; ASR/alinhador mapeia palavras, usar revisão quando impreciso. Ajuste de velocidade moderado sem degradar voz; reescrever antes de esticar demais.
- Trilha e efeitos com licença local, eventos ancorados a beat/action. Música como elemento narrativo, não loop alto sobre fala. Stems dialogue/music/SFX/ambience, gain/pan/fades, sidechain ducking, EQ/compressores/limiter; mix em float e bus stereo, preservar headroom. Normalização loudnorm em duas passagens quando adequado; exemplo de alvo web pessoal -16 LUFS integrated e true peak <= -1 dBTP, não padrão universal, perfil escolhido e validado; diferença entre loudness e pico. Para voz mono central, manter stereo music.
- Global audio timeline em sample units; mux AAC uma vez ao final. Se clip áudio for segmentado, usar PCM/stems e concat sample-exact, tratar priming/padding, delay, fade entre cortes e silêncio intencional. Export WAV master, stems opcional, SRT/VTT global. QA: samples, duração, canais, RMS/loudness/peaks, clipping, gaps, ASR vs roteiro e escuta. Nunca afirmar voz natural sem ouvir. Não clonar voz de pessoa sem autorização apropriada.
- FFmpeg é ferramenta de mídia, não IA de áudio. TTS local opcional, provedor pago somente escolha explícita; se indisponível, reportar, aceitar import de voz humana, não converter tom/SFX em "narração".

## 6. Exemplo de produção futura de 300 s

Projeto de 9 capítulos com ~40–70 shots conforme roteiro, sem número obrigatório. Locução e animatic definem cortes. Alocar Blender a shots que ganham com profundidade/objetos (torneira, estações, tubulações), motion renderer a labels, fluxos, mapas e diagramas, footage/autorizado a establishing shots; compositar com style bible consistente. Render apenas os shots que mudam; cada shot com handles e perfil final. Mix global 14,4M samples por canal a 48kHz/300s. Delivery 9000 frames a 30fps em arquivo único. Essa arquitetura não garante que o benchmark v1 seja COMPLETE nem substitui o prompt original. O estudo descreve fluxo futuro, não produção realizada.
