# Pairar

Sandbox de voo: uma pessoa normal, de t-shirt vermelha e calças escuras, a voar por uma cidade sem fim, com carros e gente nas ruas.
Corre no Safari do iPad (toque ou comando) e em qualquer browser com WebGL 2 (teclado e rato, comando).

    npm install
    npm run build      # gera docs/index.html, um único ficheiro; só os sons ficam à parte, em docs/som

Aberto como ficheiro, o jogo funciona mas não tem som, porque o browser não deixa ler os sons do disco. Para o ouvir no computador: `python3 -m http.server --directory docs`.

## Pôr online

Jogar: https://otsugua.github.io/flying-dream/

O jogo compilado fica em `docs/`. O GitHub Pages serve a branch `main`; o `index.html` da raiz só encaminha para `docs/`.
No iPad, abre o endereço no Safari e usa Partilhar → Adicionar ao ecrã principal para jogar em ecrã inteiro.

## As duas cidades

A cidade normal e a Elétrica não têm fim em nenhuma direção. Sobe-se até aos 1600 metros. Escolhe-se em Pausa, Mundo.

### O ritmo da cidade

Com o dia e noite ligado, a hora e o dia da semana decidem quanta gente e quantos carros há, que lojas estão abertas e quando enchem as esplanadas e os bares. O dia da semana escolhe-se em Pausa, Mundo.

- **Sítios onde se entra:** as lojas abertas, as carruagens do metro quando param na estação e os bares em alguns terraços. Entra-se a andar.
- **Discotecas:** abrem ao fim da tarde e fecham de manhã. Entra-se pela porta ou a voar, pela claraboia aberta no telhado. Na pista, a ação (X no comando, F no teclado) põe a pessoa a dançar; andar pára. As luzes e quem dança seguem o compasso da música que lá se ouve. Ao longe, dão-se pelos projetores no telhado.
- **Becos:** passagens estreitas entre prédios, com escadas de incêndio, contentores, graffitis, portas de serviço e cordões de luz.
- **Acontecimentos:** um músico de rua, um carro avariado, uma falha de luz num quarteirão, uma ambulância e, ao domingo de manhã, uma feira nos jardins. Acontecem sem aviso.

## Controlos

| | iPad | Comando | Teclado |
|---|---|---|---|
| Voar, andar | polegar esquerdo | stick esquerdo | WASD |
| Olhar | arrastar à direita | stick direito | arrastar o rato |
| Subir, levantar voo | Subir | A / ✕ | espaço |
| Descer, aterrar | Descer | B / ○ | C |
| Acelerar | Acelerar, ou stick até ao limite | RT / R2, conforme a pressão | Shift |
| Travar | | LT / L2, conforme a pressão | |
| Curva fechada (só em Perícia) | botão Curva | LT / L2 a meio da curva | X |
| Sentar, deixar-se cair, entrar num carro, fazer festas | botão que aparece quando dá | X / □ | F |
| Pirueta | | LB, RB | Q, E |
| Ao volante: acelerar, travar, virar | polegar esquerdo, ou Acelerar e Travar | RT, LT, stick esquerdo | WASD |
| Ao volante: derrapar, buzina, sair | Derrapar, Buzina, Sair | A / ✕, B / ○, X / □ | espaço, C, F |
| Momento seguinte do dia (ou outro ambiente, com o dia e noite desligado) | botão redondo | Y / △ | M |
| Tempo | botão ao lado do ambiente | cruz, para cima | T |
| Primeira ou terceira pessoa | botão do olho | R3 | V |
| Pausa | botão pausa | Start | P ou Esc |
| Esconder botões | | View | H |

**Voo livre ou Perícia:** na Pausa escolhes como voas. O Livre é o de sempre. Em Perícia a velocidade ganha-se: mergulhar dá balanço, subir e curvar apertado gastam-no, passar rente às paredes, à rua ou ao rio empurra-te, e tocar custa quase tudo. Um toque de travão a meio de uma curva roda-te depressa; se o largares quando já olhas para a saída, sais mais rápido. Não há pontos: sentes no vento, no rasto, na câmara e no som.

**A rua reage:** um carro abana e dá sinal se pousares nele, os toldos fazem-te saltar, o vapor abre-se à tua passagem e os néons e semáforos refletem-se no chão molhado.

**A cidade reage:** papéis e folhas levantam-se, os pombos fogem (ou acompanham-te, se voares com calma), os cordões de luzes e as bandeiras balançam, as poças ondulam e os vidros tremem.

**Rio e pontes:** nos ambientes Dourado, Noite azul e Névoa verde há um rio com seis pontes diferentes, passeios e relvados. Rente à água deixas espuma atrás de ti; não se pousa nela, mas podes sentar-te no muro do cais, andar nos cabos ou passar por baixo dos arcos. A chuva pica a água e a neve deixa-lhe placas de gelo.

**Metro:** comboios vazios, com horário e estações, em linhas elevadas. Podes voar ao lado, pousar no tejadilho e deixar-te levar, e ao saltar ficas com a velocidade do comboio. Na Elétrica as cápsulas correm mais depressa, em carris de luz com arcos.

**Elétrica:** o quarto ambiente é outra cidade, com desenho próprio: torres empilhadas, pontes habitadas, ecrãs, hologramas e naves vazias que se desviam de quem voa. As letras, os anúncios e os veículos são inventados. Ao mudar de cidade o ecrã escurece um instante.

**Dia e noite:** vem ligado, e desliga-se em Pausa, Mundo. O sol nasce atrás do terraço inicial e põe-se ao fundo das avenidas, em frente; do outro lado nasce a lua cheia, e a cidade acende-se. Escolhe-se a hora numa régua e a duração de um dia (10, 20 ou 40 minutos, ou parado); ao nascer e ao pôr do sol o tempo corre mais devagar. O ar é limpo: só há neblina rente às ruas antes de o sol nascer, a não ser que se escolha o tempo Nevoeiro. Com o dia e noite desligado ficam os quatro ambientes de sempre.

**Edifícios para atravessar:** há três tipos, espalhados pelas duas cidades. A torre oca tem portais em baixo, portões altos, varandas, duas passagens e o topo aberto; a estufa tem as pontas, os lados e uma abertura no telhado; o parque de estacionamento tem seis pisos, rampas e um poço ao meio. Os três primeiros ficam perto do terraço inicial: a estufa e a torre em frente, à esquerda, e o parque à direita. Na estufa e no parque não chove nem neva.

**Cidade antiga:** nos ambientes Dourado, Noite azul e Névoa verde há bairros de casas com mansardas, pátios e chaminés, e, entre eles, catedral, igreja barroca, teatro, palácio, câmara com torre do relógio e igrejas de bairro. Na catedral voas pelo portal, pela nave e sais pela torre. São desenhos próprios, sem copiar edifícios reais.

**Edifícios da Elétrica:** oito tipos singulares: argola, torre em hélice, árvore de jardins suspensos, colmeia de cápsulas, zigurate com túnel e poço, torre de telhados, esfera entre agulhas e reator aberto. Quase todos se atravessam a voar.

**Personagem:** uma das pessoas que andam na rua, o rapaz da t-shirt vermelha, com cabelo quase rapado, calças escuras e ténis. É o mesmo corpo, a mesma cara e a mesma roupa de `tools/gente.py`, com mais pormenor porque se vê sempre de perto: 5900 triângulos, mãos com dedos e pintura mais nítida. As personagens anteriores estão no histórico, até ao commit `5596464`.

**Ruas vivas:** à volta de quem joga andam cerca de 240 carros e 330 pessoas na cidade normal, 140 e 220 na Elétrica. Os carros guardam distância, param nos vermelhos e nas passadeiras, e os autocarros encostam nas paragens: quem espera entra e sai alguém. As pessoas passeiam sozinhas, a par ou a correr, conversam em roda, sentam-se nos bancos e nas esplanadas, fazem fila nos quiosques e abrem o guarda-chuva quando chove. Reparam em quem voa e fogem de uma aterragem forte.

**Carros:** dezoito modelos inventados, do citadino ao camião, com supercarros, clássicos e três da Elétrica. O casco é gerado em `src/carrosgeo.js`; a frota de cada cidade escolhe-se em `src/mobilia.js`.

**Conduzir:** entra-se em qualquer carro parado, na rua ou no trânsito, menos nos autocarros em serviço. Cada modelo tem peso, velocidade e motor próprios, derrapa, empurra os outros quando bate, e levanta-se voo dele em andamento. Quem anda a pé desvia-se sempre: não se atropela ninguém. Na primeira pessoa vê-se o interior, com o volante e os mostradores a funcionar. A física está em `src/conduz.js`, o interior em `src/cabina.js` e os motores, sintetizados, em `src/motores.js`.

**Cães e gatos:** seis corpos (gato, rafeiro, pastor, terrier, salsicha e galgo), com pelo e coleira variados. Há cães à trela, que param para cheirar, e cães e gatos sem dono, sobretudo nos becos. Os gatos dormem em cima dos contentores, sobem às escadas de incêndio, espreitam os pombos e escondem-se debaixo dos carros quando chove ou se assustam. Os cães correm atrás de ti, dos gatos e dos carros, e uivam às sirenes. De perto dá para lhes fazer festas. As poses estão em `src/bichogeo.js` e o comportamento em `src/bichos.js`.

**Movimento:** andar, trote, corrida e sprint vêm de capturas diferentes, misturadas conforme a velocidade. A inverter o sentido a correr, a pessoa trava de lado, roda por cima do pé de fora e arranca; no ar, abre o peito, as pernas passam à frente e o corpo roda enquanto a velocidade se gasta. A roupa enche e bate com o vento.

**Primeira pessoa:** vês pelos olhos da personagem, com braços, mãos, pernas e roupa. As mãos mudam com o voo: abertas a planar, punhos a acelerar, palmas para a frente a travar.

**Meteorologia:** limpo, nublado, nevoeiro, chuva, tempestade e neve, em qualquer ambiente. Em "Vai mudando" (o que vem de origem) o tempo muda sozinho. A chuva molha as ruas e as fachadas; a neve acumula-se, guarda pegadas e derrete. Com "Reduzir movimento" ligado no iPad, os clarões são mais fracos.

**Pausa:** as opções estão em cinco separadores (Mundo, Jogo, Controlos, Imagem e Som), uma por linha, com o jogo à vista ao lado para se ver o que muda. Tudo se faz com o comando: LB e RB trocam de separador, cima e baixo escolhem a linha, esquerda e direita mudam o valor, A confirma e B volta ao jogo. No teclado são as setas, Q e E, Enter e Esc. Em Controlos aparece o mapa de botões do aparelho que estás a usar.

**Som:** a música acompanha o voo: quase nada quando estás parado, inteira quando aceleras. Na cidade normal é orquestral, com uma harmonia para cada ambiente (com o dia e noite, muda com a hora); na Elétrica é techno a 130 batidas por minuto. O vento muda com a velocidade e a altura, os passos com o chão, e o que está na cidade ouve-se do lado certo. A música desliga-se em Pausa, Som, sem calar o resto, e os volumes da música, dos efeitos e do ambiente acertam-se em separado.

Em Imagem há um limite de 30 fps, que poupa bateria e aquece menos. "Mostrar fps" põe um contador no canto: imagens por segundo, o mínimo do último meio segundo e a resolução em uso.

**Fluidez:** a cidade é desenhada com menos pontos do que o ecrã tem, e cada imagem junta-se às anteriores até ter a resolução toda. Em Auto, o jogo escolhe quantos pontos desenha; só corta no detalhe ao longe em último caso. "Testar desempenho", na Pausa, demora cerca de um minuto e dá um texto para copiar: quanto custa cada parte e a quantos fps se voa em cada nível.

## Desempenho

- `src/render.js`: a reconstrução temporal (`TAAU_FS`), os níveis de resolução (`escala`) e a preparação dos shaders (`aquece`)
- `src/main.js`: `Q` (qualidades) e `NV` (níveis que o Auto percorre: pontos desenhados e tamanho da imagem reconstruída, em fração do ecrã)
- `src/visao.js`: o que se vê: pirâmide da câmara e um mapa de profundidade de 96×60, feito no processador com os prédios grandes. `CityView.ve` escolhe os quarteirões em cada imagem; carros, pontes, comboios e interiores perguntam a `escondida`
- `src/teste.js`: o teste da Pausa. Tira cada parte à vez e compara com a imagem completa, medida logo antes e logo depois
- `tools/desempenho/`: medições num browser sem ecrã, sempre com o caminho completo do `docs/index.html`: `custo`, `solucos`, `processador`, `triangulos`, `cintilacao`, `niveis`, `movimento`, `referencias`, `chamadas` (ordens WebGL por imagem), `perfil` (processador por função), `auto` (o Auto com relógios simulados), `comparar` (duas versões, as mesmas vistas, ponto por ponto) e `tapado` (em voo, cada imagem com e sem o mapa de prédios)

Regras para mexer no motor:

1. Medir antes e depois, no mesmo voo, uma medição de cada vez. Os tempos do browser sem ecrã servem para comparar versões, não para prever os do iPad.
2. Nenhum shader se compila em voo. Um material novo entra em `aquecer()`, e `solucos` tem de dar `ligadosEmVoo: 0`.
3. Nada de criar texturas ou alvos a meio do voo. O trabalho pesado divide-se por várias imagens.
4. Comparar imagens paradas e em movimento com a versão anterior. Rastos só se veem em movimento.
5. O que se mexe sem deixar profundidade (chuva, neve, riscos de vento) vai para `P.fx`, fora da reconstrução.
6. Cada alvo limpa-se antes de se pintar por cima: nas placas gráficas por blocos, como a do iPad, isso evita ler da memória a imagem antiga. `chamadas` tem de dar `passagensSemLimpar: 0`.
7. O que manda são os números do iPad. O segundo teste num iPad mini mostrou que desenhar mais ou menos pontos quase não conta: pesam a geometria e as ordens de desenho da cidade (6 a 8 ms) e os passos à resolução do ecrã (3 a 5 ms).
8. Uma peça que saia da caixa do seu quarteirão (`cobre`) desaparece cedo demais. Ao mexer na geometria dos prédios, correr `tapado`: só pode dar pontos isolados, que são luzes distantes a passar por frestas da malha e que assim deixam de se ver.
9. Terceiro teste no iPad mini, já com a escolha por quarteirão: 60 fps no Dourado e 54 na Elétrica com chuva, com a qualidade normal. Os prédios deixaram de pesar; o maior custo é a reconstrução (3,4 ms), depois os pontos da cena (2,5 a 4 ms), a rua e as obras (1,5 a 1,8 ms) e o brilho (1,4 ms).

10. Os efeitos de imagem ligam-se em `Pipeline.efeitos`, cada um de 0 a 1. `LEVES` está sempre ligado: o halo, as riscas, os raios e a claridade à volta de cada ponto juntam-se numa imagem a um quarto da resolução (`LUZ_FS`); feitos no ecrã inteiro custavam sete vezes mais.
11. `PESADOS` são as sombras nos cantos e de contacto (`SOM_FS`) e os reflexos (`REF_FS`), a metade da resolução. `P.luz` (0 a 1) é a força de todos: a zero, as passagens não se fazem. Desligam-se em Pausa, Imagem, na Imagem Leve, e sozinhos nos três níveis mais baixos do Auto. Os reflexos só se calculam com chão molhado ou rio por perto e só mostram o que está no ecrã.
12. A distância vai no alfa da cena, em 16 bits (`packD`). A fórmula tem erro proporcional à distância; com outra, as normais tiradas da profundidade enchem o chão de anéis ao pé da câmara.
13. Nenhuma peça suspensa pode ficar sem tampa por baixo, nem uma fita de luz tapar um telhado. `furos` pinta de cor viva o avesso das paredes em vistas ao acaso e conta o que sobra (as fitas de néon vermelhas também contam: ver as imagens); `apoio` procura peças soltas e faces no mesmo plano. Correr os dois ao mexer em `src/eletrica.js`.
14. Com o dia e noite o ar é limpo, e a cidade só se esbate perto de onde deixa de ser desenhada (`uFim`). Quem mexer no raio de `CityView` tem de acertar `uFim` em `src/dia.js`.

## Som

Todos os sons e as duas músicas são originais, feitos por síntese em `tools/som`, sem gravações nem amostras de terceiros.

- `src/audio.js`: o que se ouve, a que volume e em que espaço (`EF`: sons de cada acontecimento; `VOL`: equilíbrio geral; `update`: vento, chuva, rio e cidade)
- `src/musica.js`: as duas partituras (`Epica`, `Tecno`, `MODOS`: acordes e melodias de cada ambiente). Tocam ao vivo a partir de sons soltos, com um segundo de avanço, e seguem a intensidade do voo
- `src/ouvido.js`: onde está quem ouve, o chão que pisa e o que há à volta; `src/salas.js`: os ecos; `src/banco.js`: descarrega os bancos
- `tools/som/`: `base`, `orquestra`, `techno`, `efeitos`, `ambiente` e `clube` fazem os sons (o das discotecas só se descarrega quando há uma por perto); `montar.py` junta-os em `docs/som/*.mp3` e escreve `src/som.json` (precisa de numpy, scipy e ffmpeg; depois, `npm run build`)
- Medir: `ver.py` (espectros), `emendas.py` (estalos nos laços), `ouve.mjs` (grava uma das músicas), `cenas.sh` (um voo inteiro, com o nível de cada canal) e `mede.py`

## Onde mexer

- `src/menu.js`: a Pausa (`ABAS`: separadores e linhas; `AJUDA`: mapa de botões; `nav`: comandos do menu); `src/ui.js`: o resto do ecrã; `src/input.js`: toque, teclado e comando

- `src/pericia.js`: as três técnicas do modo Perícia e os seus números; `src/rasto.js` desenha o rasto
- `src/antigo.js` e `src/futuros.js`: onde estão os edifícios singulares de cada cidade, as peças simples e os sólidos; a geometria está em `antigogeo.js` e `futurogeo.js`, com as mesmas medidas, e os materiais em `antigoview.js` e `futuroview.js`. Cada edifício tem três versões, conforme a distância (`Leve` e `Minimo`, em `ruageo.js`). `antigos` e `futuros`, em `tools/desempenho/`, confirmam que o que se vê bate certo com o que se toca
- `src/tempo.js`: meteorologia (`TEMPOS`: nuvens, escuridão, chuva, neve, nevoeiro, trovoada e vento de cada tempo)
- `src/texturas.js`: os 12 materiais (betão, tijolo, pedra, metal, asfalto...), gerados ao arrancar
- `src/mobilia.js`: o que há em cada rua e onde (carros, semáforos, bancos, toldos, letreiros, vapor); `src/ruageo.js`: as formas; `src/rua.js`: materiais, luzes, letras e reações
- `src/rio.js`: traçado do rio, tipos de ponte, linhas, estações e horário do metro (é daqui que saem as colisões e o desenho); `src/obrageo.js`: as formas; `src/obra.js`: materiais, água e esteira; `src/metro.js`: comboios em movimento e quem vai às costas deles
- `src/dia.js`: dia e noite. `T` são as cores de cada hora, `NASCE` e `POE` as horas do sol, `MOMENTOS` as paragens do botão; as faixas do crepúsculo desenham-se em `hazeColor`, em `src/glsl.js`
- `src/ocos.js`: edifícios para atravessar, onde ficam (`PERTO`, `ocoEm`), medidas e colisões; `src/ocogeo.js`: as formas; `src/interiores.js`: o desenho e o vidro
- `src/vida.js`: papéis, pombos, cordões de luzes, bandeiras, ondas e vidros
- `src/player.js`: velocidades, inércia, aterragem, animação (molas por osso, ondas, vento, olhar, pés no chão), meia-volta no chão (`meiaVolta`) e no ar (`rv`)
- `src/rig.js`: esqueleto dos dois corpos, músculos (`musculos`), capturas de movimento (`sample`, `gesto`), poses do corpo e formas da mão (`HANDS`: cada dedo tem raiz, meio, ponta e abertura)
- `src/body.js`: a personagem: malha, pele e roupa; a cabeça sai na primeira pessoa. `src/gente.js`: as pessoas da rua; `src/transito.js`: os carros, os semáforos e as paragens; `src/rua.js`: desenha tudo o que está na rua
- `src/ritmo.js`: quanta gente, quantos carros e que lojas abrem a cada hora (`LOJAS`); `src/acontece.js`: os pequenos acontecimentos e de quanto em quanto tempo surgem; `src/rede.js`: o quarteirão sem luz
- `tools/montras/cena.js`: as cenas das lojas, em geometria; `src/montras.js` desenha-as como montra na fachada e `src/sala.js` como sala; `src/lugares.js`: a loja aberta à frente do jogador; `src/carruagem.js`: o interior do metro; `src/bares.js` e `src/terraco.js`: os bares nos terraços
- `src/becos.js`: onde se abrem os becos e o que têm; `src/becogeo.js`: as formas
- `src/clubes.js`: onde ficam as discotecas, horário, paredes, mobília e quem lá está; `src/clube.js`: o desenho, as luzes e o compasso (`BPM`). As luzes nunca piscam mais de três vezes por segundo e ficam calmas com "Reduzir movimento"
- `src/fontes.js`: que sons saem de cada sítio (bares, carros, metro, músico, sirene) e o que os abafa
- `src/main.js`: câmara e ciclo do jogo; os braços da primeira pessoa estão em `src/player.js` (`VER` e `primeira`)
- `src/moods.js`: as quatro paletas (luz, nuvens, janelas, cor); `cidade: 1` escolhe a cidade elétrica
- `src/eletrica.js`: regras da cidade elétrica (edifícios, pontes, painéis); `src/eletricaview.js`: ecrãs, letras, naves e hologramas
- `src/cityview.js`: o que se desenha a cada distância (`CORTE`, `HALO`, `PROP`: quanto mais altos, mais cedo desaparecem as peças pequenas)
- `src/city.js`: regras da cidade; `src/glsl.js`: fachadas, chão e céu
- `assets/icone/`: o ícone em 1024 px nas três paletas; os tamanhos em uso estão em `docs/icones/`
- `tools/pessoa.py`: a personagem, a partir de uma das pessoas de `tools/gente.py` (o último argumento diz qual): reduz as malhas do corpo e da roupa com `tools/simplifica.mjs`, prende-as ao esqueleto e escreve `assets/pessoa.bin` e `pessoa.webp`. `tools/gente.py` gera as pessoas da rua e `tools/graffiti.py` os graffitis e cartazes

## Créditos

- Corpo e roupa: MakeHuman, CC0. Cabelo: culturalibre, pacote comunitário hair01 do MakeHuman, CC0; o rabo de cavalo é do MakeHuman, CC0.
- Estar parado, andar e correr: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- Letra: Josefin Sans, SIL Open Font License.
- Motor gráfico: three.js, licença MIT.

Textos completos das licenças em `LICENCAS.txt`.
