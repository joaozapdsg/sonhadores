# Sonhadores — Game Design Document

> Versão 0.3 · documento vivo, atualize conforme o jogo evolui.
> Números marcados com 🧪 são valores iniciais **a ajustar em playtest**.

---

## 1. Visão geral

**Pitch:** Sonhadores é um jogo de estratégia com cartas em tempo real, jogado dentro de sonhos. Cada partida acontece em duas camadas ao mesmo tempo, o **Sonho** e o **Pesadelo**, e o jogador escolhe onde atacar e onde defender. Para vencer, precisa apagar as Lamparinas que mantêm o sonho do inimigo de pé.

**Pilares de design**
1. **Duas frentes, uma decisão:** toda jogada é uma escolha entre Sonho e Pesadelo.
2. **Liberdade de sonho:** qualquer personagem é possível; o absurdo é bem-vindo.
3. **Partidas curtas e intensas:** de 3 a 4 minutos, com decisões a cada segundo.
4. **Aprender aos poucos:** cada arena adiciona **uma** regra nova sobre a base.
5. **Progresso sempre visível:** tudo pode ser conquistado jogando; quem quiser pode acelerar com Gemas.

**Público:** jogadores casuais e midcore de PC que gostam de estratégia rápida e de colecionar.
**Plataforma:** PC, no navegador (TypeScript + Phaser + Vite). Controle por mouse: arrastar a carta e soltar.
**Modo inicial:** solo contra bots, com progressão completa. PvP online fica para depois.
**Referências de gênero:** estratégia em tempo real com cartas e jogos de deck com tropas autônomas. O jogo não usa nenhum nome, personagem, arte ou layout de outros jogos.

---

## 2. Mundo e história

Toda pessoa que dorme abre um **reino dos sonhos**. Lá dentro, a **inspiração** (a matéria-prima das ideias, da coragem e da criatividade) se acumula como luz.

Os **Guardiões do Sono** são seres capazes de entrar nos sonhos alheios. Alguns protegem os sonhadores; outros roubam inspiração. O jogador é um Guardião iniciante que defende o próprio sonho e invade os dos rivais.

- **Lamparinas:** as luzes que mantêm um sonho de pé. Se todas se apagam, o sonhador acorda e o Guardião é expulso.
- **Sonho:** a camada clara, macia e colorida, onde vivem as criaturas boas e absurdas.
- **Pesadelo:** a camada escura e distorcida, onde vivem os medos.
- **Fendas:** rasgos onde as duas camadas se tocam. Só seres **Lúcidos** atravessam.
- **Sono:** a energia que os Guardiões usam para invocar criaturas.

Como tudo acontece num sonho, **qualquer coisa pode virar carta**: gigantes, bruxas, fadas, objetos vivos ou medos de infância.

---

## 3. Regras da partida

> **v0.3:** a partida passou a ter **duas rodadas** (Sonho, depois Pesadelo) e **dois decks**. A Fenda e a travessia entre camadas saíram.

### 3.1 Formato: duas rodadas
1. **Rodada do Sonho** (1:30): só entram as cartas do **deck do Sonho**.
2. **Transição:** o campo "apodrece" numa animação e vira o Pesadelo.
3. **Rodada do Pesadelo** (1:30): só entram as cartas do **deck do Pesadelo**.

- Cada rodada usa **um campo só, em tela cheia** (celular em pé): o jogador embaixo, o inimigo em cima, 1 Lamparina de cada lado.
- Tropas, Sono e mão **não passam** de uma rodada para a outra. Cada rodada começa do zero.
- A Arena 1 (Cochilo) tem só a rodada do Sonho (tutorial).

### 3.1b Escuridão (só no Pesadelo)
A partir de 20 s de rodada, a cada 22 s as luzes **piscam por 1,6 s** (aviso) e depois **apagam por 3,5 s**. No escuro, **as Lamparinas não atiram**: é a janela para empurrar um ataque. Dá identidade à segunda rodada e premia quem guarda Sono para o momento certo. No simulador, os Apagões na arena 2 subiram de ~17% para ~30% das rodadas, sem desequilibrar.

### 3.2 Tempo e energia
| Item | Valor 🧪 |
|---|---|
| Duração de cada rodada | 1:30 (sem prorrogação) |
| Energia ("Sono") máxima | 10 |
| Recarga | +1 a cada 2 s (dobra nos últimos 45 s da rodada). Era 2,8 s; acelerado após playtest: jogo estava monótono |
| Energia inicial | 7 |
| Vida da Lamparina | 3000 |
| Ataque da Lamparina | 70 de dano por segundo, alcance 6 (acerta terra e ar) |
| Tempo para a tropa surgir | 1 s |

### 3.3 Decks e mão
- O jogador monta **dois decks de 6 cartas**: um do **Sonho** e um do **Pesadelo**.
- Cartas de Sonho só vão no deck do Sonho e cartas de Pesadelo, só no do Pesadelo. **Cartas Lúcidas podem ir em qualquer um dos dois, mas cada carta só pode estar em um deck** (não dá para pôr a mesma Lúcida nos dois).
- Isso cria a estratégia de montagem: por exemplo, um Sonho agressivo e um Pesadelo defensivo, ou os dois equilibrados.
- A mão tem **4 cartas**, com a próxima carta visível. Ao jogar uma carta, ela vai para o fim da fila (ciclo).
- As tropas são soltas na **metade do campo do jogador**. Feitiços e cartas com "Emboscada" podem ir em qualquer ponto.

### 3.4 Pontuação e vitória
- Uma rodada termina quando **uma Lamparina apaga** ou quando **o tempo acaba**.
- **Pontos da rodada** = vida que sobrou na sua Lamparina **+ 1000** se você apagou a Lamparina inimiga (bônus de Apagão).
- **Vence a partida quem somar mais pontos** nas duas rodadas. Pontuação igual é empate.
- **Por que o bônus de Apagão:** sem ele, quem sai na frente da primeira rodada pode só se defender na segunda. Com ele, atacar sempre vale a pena e a virada é possível.

### 3.5 Comportamento das tropas
- As tropas andam em direção à Lamparina inimiga.
- Elas atacam o **alvo válido mais próximo** dentro do raio de percepção (cerca de 5 casas 🧪). Construções e Lamparinas também contam como alvo.
- Tropas marcadas como "só Lamparina" ignoram as outras.
- Voadoras só são atingidas por quem tem alvo "ar".
- Tropas **invisíveis** não podem ser alvo até atacarem pela primeira vez.

### 3.6 Cartas Lúcidas
As Lúcidas são as únicas que cabem nos dois decks e **mudam de efeito conforme a rodada** em que estão. Exemplo: o Gato que Sorri desvia do primeiro golpe no Sonho e fica invisível até atacar no Pesadelo.

---

## 4. Cartas

**Raridades:** Comum, Rara, Épica, Lendária.
**Velocidade:** Lenta, Média, Rápida, Muito rápida.
**Alcance:** "Corpo" ≈ 1 tile; os demais em tiles. Todos os números são 🧪.

### 4.1 Sonho
| Carta | Tipo | Custo | Vida | Dano | Vel. | Alcance | Alvo | Habilidade | Raridade |
|---|---|---|---|---|---|---|---|---|---|
| Carneirinho | Tropa (x3) | 2 | 200 | 40 | Rápida | Corpo | Terra | Surgem 3. Se pularem juntos, causam um atordoamento curto. | Comum |
| Cavaleiro de Pijama | Tropa | 3 | 1100 | 130 | Média | Corpo | Terra | — | Comum |
| Fada dos Dentes | Tropa voadora | 3 | 450 | 90 | Rápida | 5 | Ar/Terra | Cada abate dá +1 de Sono. | Comum |
| Piloto de Avião de Papel | Tropa voadora | 2 | 150 | 300 (área) | Muito rápida | Corpo | Terra | Kamikaze: explode no primeiro alvo. | Comum |
| Gigante de Algodão | Tanque | 5 | 2400 | 120 | Lenta | Corpo | Só Lamparina | Ao morrer, vira 3 Nuvenzinhas (150 de vida, 30 de dano). | Rara |
| Castelo de Almofadas | Construção | 4 | 1200 | — | — | — | — | Atrai as tropas inimigas próximas. Dura 25 s. | Comum |
| Chuva de Estrelas | Feitiço | 3 | — | 280 | — | Raio 3 | Ar/Terra | Dano em área. | Rara |
| Canção de Ninar | Feitiço | 2 | — | — | — | Raio 3 | Ar/Terra | Adormece os inimigos por 3 s. | Rara |

### 4.2 Pesadelo
| Carta | Tipo | Custo | Vida | Dano | Vel. | Alcance | Alvo | Habilidade | Raridade |
|---|---|---|---|---|---|---|---|---|---|
| Dentes Caindo | Enxame (x6) | 2 | 80 | 50 | Rápida | Corpo | Terra | — | Comum |
| Poste Apagado | Construção | 3 | 900 | 70 | — | 6 | Ar/Terra | Torre defensiva. Dura 30 s. | Comum |
| Grito no Escuro | Feitiço | 2 | — | 180 | — | Raio 2,5 | Ar/Terra | Empurra os inimigos para trás. | Comum |
| Sombra | Tropa | 3 | 500 | 160 | Rápida | Corpo | Terra | Invisível até o primeiro ataque. | Rara |
| Aranha Gigante | Tropa | 4 | 900 | 100 | Média | 3 | Ar/Terra | A teia reduz a velocidade em 40% por 2 s. | Rara |
| Monstro do Armário | Tropa | 4 | 1500 | 180 | Média | Corpo | Terra | Emboscada: pode ser solto em qualquer ponto da camada, inclusive no lado inimigo. | Rara |
| Bruxa | Tropa | 5 | 700 | 110 | Média | 5 | Ar/Terra | Invoca 2 Morceguinhos a cada 7 s. | Épica |

### 4.3 Lúcidas (cabem em qualquer deck; o efeito muda com a rodada)
| Carta | Tipo | Custo | Vida | Dano | Vel. | No Sonho | No Pesadelo | Raridade |
|---|---|---|---|---|---|---|---|---|
| Gato que Sorri | Tropa | 3 | 400 | 140 | Rápida | Desvia do 1º golpe e salta 2 casas à frente | Invisível até o 1º ataque | Épica |
| Sonâmbulo | Tropa | 5 | 1600 | 150 | Lenta | Só ataca Lamparinas; recupera 25 de vida/s | Só ataca Lamparinas; +30% de dano | Épica |
| Areia do Sono | Feitiço | 3 | — | 80 | — | Raio 2,5; deixa os inimigos 50% mais lentos por 3 s | Raio 2,5; adormece os inimigos por 2 s | Rara |
| Relojoeiro | Tropa | 6 | 1800 | 100 | Lenta | Aliados 25% mais rápidos | Inimigos 25% mais lentos | Lendária |

### 4.4 Decks iniciais
- **Sonho:** Carneirinho, Cavaleiro de Pijama, Fada dos Dentes, Chuva de Estrelas, Gato que Sorri, Areia do Sono.
- **Pesadelo:** Dentes Caindo, Grito no Escuro, Monstro do Armário, Aranha Gigante, Poste Apagado, Sonâmbulo.

### 4.5 Arquitetura de conteúdo
Cada carta e cada regra de arena é **definida em dados** (JSON), não em código. Adicionar uma carta nova deve exigir apenas:
1. Uma entrada no JSON com os atributos.
2. Uma habilidade, se for nova, escolhida de uma biblioteca de efeitos reutilizáveis (dano em área, lentidão, invocação, aura, teleporte, etc.).
3. Um sprite.

---

## 5. Arenas

Cada arena tem um **Sonho** e um **Pesadelo** do mesmo lugar e acrescenta **uma regra nova** à base. As regras antigas que dependiam de jogar nas duas camadas ao mesmo tempo (Fendas, troca de camadas) foram substituídas.

| # | Arena | Regra nova | Troféus 🧪 | Cartas liberadas |
|---|---|---|---|---|
| 1 | **Cochilo** | Só a rodada do Sonho (tutorial). | 0 | Deck do Sonho |
| 2 | **Quarto de Infância** | As duas rodadas. | 100 | Deck do Pesadelo |
| 3 | **Escola Sem Fim** | O sinal da escola toca a cada 30 s e todas as tropas correm 2 s. | 300 | Piloto de Avião de Papel, Canção de Ninar |
| 4 | **Casa da Vó** | Portas no campo teleportam tropas. | 600 | Castelo de Almofadas, Sombra |
| 5 | **Mar de Travesseiros** | Áreas do terreno afundam e voltam com o tempo. | 1000 | Gigante de Algodão |
| 6 | **Cidade de Ponta-Cabeça** | No meio de cada rodada o campo gira 180° (os lados se invertem). | 1400 | Bruxa |
| 7 | **Relógio Derretido** | Zonas de tempo lento (−40%) e rápido (+40%). | 1900 | Relojoeiro |
| 8 | **Labirinto de Espelhos** | A primeira tropa que cada um joga ganha uma cópia espelhada. | 2500 | — (novas cartas na v1.0) |
| 9 | **Sono Profundo** | Uma terceira rodada curta, o **Abismo**, só com cartas Lendárias, se der empate. | 3200 | Lendária |
| 10 | **Despertar** | Regras das arenas 3 a 9 aparecem aleatoriamente. | 4000 | Lendária exclusiva |

**Visual de cada arena:** o Sonho e o Pesadelo da mesma arena são versões "boa" e "ruim" do mesmo lugar. Por exemplo, o Quarto de Infância é aconchegante no Sonho e tem o armário entreaberto e sombras compridas no Pesadelo.

---

## 6. Progressão

### 6.1 Troféus e nível
- Vitória: **+30** troféus; derrota: **−15** 🧪. Nas arenas 1 e 2 não se perde troféu.
- Ao alcançar uma arena, o jogador não cai abaixo do piso dela.
- **Nível da conta:** sobe com XP de partidas e missões. Cada nível dá recompensas e libera recursos (missões, eventos, modo campanha).

### 6.2 Cartas e upgrades
- Cartas são obtidas em recompensas. Cópias repetidas + **Poeira de Sonho** (a moeda do jogo) servem para subir o nível da carta.
- Cada nível dá cerca de **+8% de vida e dano** 🧪.
- Para evitar desequilíbrio no matchmaking, o nível das cartas do bot acompanha os troféus.

### 6.3 Recompensas: Travesseiros
No lugar de baús, o jogador ganha **Travesseiros**, e eles se abrem "dormindo em cima":

| Travesseiro | Tempo para abrir 🧪 | Conteúdo |
|---|---|---|
| Fronha Simples | 3 h | Cartas comuns e Poeira |
| Travesseiro Fofo | 8 h | Garantia de uma Rara |
| Travesseiro de Plumas | 12 h | Garantia de uma Épica |
| Travesseiro Estrelado | 24 h | Chance de uma Lendária |

- Há 4 espaços para guardar travesseiros, e só 1 abre por vez.

### 6.4 Moedas e Gemas
| Moeda | Como ganha | Para que serve |
|---|---|---|
| **Poeira de Sonho** | Partidas, travesseiros, missões | Upgrade de cartas |
| **Gemas** 💎 | Compra com dinheiro real; também em pouca quantidade em missões, conquistas e login diário | Ver tabela abaixo |

**Usos das Gemas** 🧪
| Uso | Custo |
|---|---|
| Abrir travesseiro na hora | 1 Gema a cada 10 min restantes (mín. 5) |
| Converter em Poeira de Sonho | 1 Gema = 20 Poeira |
| Comprar cartas na Loja do Dia | 6 ofertas que giram a cada 24 h |
| Comprar travesseiros direto | Fofo 60 · Plumas 160 · Estrelado 400 |
| Cosméticos | Skins de Lamparina, emotes, verso de carta |

**Pacotes de Gemas** 🧪: 80 · 500 · 1200 · 2500 · 6500. O primeiro pacote comprado vale em dobro.

**Regras de equilíbrio**
- Gemas **aceleram** a progressão, mas não vendem nada exclusivo de jogabilidade: tudo também é obtido jogando.
- O matchmaking usa **troféus + nível médio do deck**, para que quem gastou não enfrente apenas iniciantes.
- O pagamento real fica para depois da 1.0. Antes disso, as Gemas existem só como moeda do jogo.

### 6.5 Prêmio diário: Travesseiro do Bom Dia
Ao entrar no jogo pela primeira vez no dia, o jogador ganha o **Travesseiro do Bom Dia**, que abre na hora.
- Ele segue uma **sequência de 7 dias** que recompensa mais a cada dia seguido:

| Dia | Recompensa 🧪 |
|---|---|
| 1 | 100 Poeira |
| 2 | Fronha Simples |
| 3 | 10 Gemas |
| 4 | 200 Poeira + 1 carta Rara |
| 5 | Travesseiro Fofo |
| 6 | 20 Gemas |
| 7 | Travesseiro de Plumas + 1 carta Épica garantida |

- Perder um dia **não zera** a sequência, apenas pausa. Depois do dia 7, ela recomeça.
- O dia "vira" à meia-noite do horário local do jogador.

### 6.6 Missões e conquistas
- **Missões diárias** (3 por dia), como "Vença 2 partidas", "Apague 3 Lamparinas de Pesadelo" e "Use 5 cartas Lúcidas".
- **Conquistas** permanentes, como "Primeira vitória sem perder Lamparina", "Atravesse 100 Fendas" e "Vença em todas as arenas".

### 6.7 Campanha solo
Cada arena tem uma sequência de **5 sonhadores** (bots com decks temáticos) seguida de um **Pesadelo Chefe** com regras especiais. Por exemplo, o chefe da Casa da Vó controla as portas. Vencer o chefe dá um Travesseiro de Plumas e um título.

---

## 7. IA do bot

O bot segue um ciclo de decisão a cada 0,5 s 🧪:

1. **Ameaça?** Se há tropas inimigas perto de uma Lamparina do bot, ele joga uma carta de defesa naquela camada (escolhendo um contra-ataque pelo tipo: feitiço contra enxame, tanque contra atiradores, etc.).
2. **Energia cheia?** Para não desperdiçar Sono, ele ataca a camada onde o jogador tem menos defesa.
3. **Combo:** se tem energia ≥ 8, monta um ataque com um tanque na frente e suporte atrás.
4. **Lúcidas:** solta as cartas Lúcidas na camada mais disputada para que atravessem para a menos defendida.

**Dificuldades**
| Nível | Atraso de reação | Erros | Nível das cartas |
|---|---|---|---|
| Sonolento | 1,5 s | 25% de jogadas aleatórias | −1 |
| Desperto | 0,8 s | 10% | igual |
| Lúcido | 0,3 s | 0% | igual |
| Pesadelo (chefes) | 0,3 s | 0%, com regras especiais | +1 |

---

## 8. Direção de arte e som

**Estilo:** 2D com traço suave e formas arredondadas, cara de livro infantil um pouco estranho. Tem humor leve e não é assustador demais.

| | Sonho | Pesadelo |
|---|---|---|
| Paleta | Lilás, azul-claro, rosa, creme, dourado | Roxo profundo, verde doentio, vermelho escuro, preto azulado |
| Luz | Difusa, com brilho | Contraste duro e sombras compridas |
| Movimento | Flutuante, elástico | Tremido, com cortes |

**Legibilidade das duas camadas:** as bordas das camadas têm cores fortes. Cada tropa ganha um contorno na cor do seu jogador (azul ou vermelho). A camada onde a última ação aconteceu pisca levemente, e há indicadores de vida das Lamparinas no topo.

**Som:** caixinha de música e sintetizadores suaves no Sonho; a mesma melodia distorcida e mais lenta no Pesadelo. A trilha faz crossfade conforme a câmera ou a ação muda de camada. Os efeitos são macios (puf, plim) no Sonho e secos (rangido, sussurro) no Pesadelo.

---

## 9. Interface

**Telas principais**
1. **Menu (Quarto do Guardião):** botão de jogar, travesseiros, missões e nível.
2. **Deck:** coleção, montagem de até 3 decks salvos e upgrade de cartas.
3. **Mapa de arenas:** uma trilha vertical com as 10 arenas e a campanha de cada uma.
4. **Partida.**
5. **Resultado:** vitória ou derrota, troféus, XP e travesseiro ganho.

**HUD da partida**
- No topo: o tempo, a vida das 4 Lamparinas e o nome e troféus do oponente.
- No centro: as duas camadas lado a lado, com as Fendas destacadas.
- Na base: a mão de 4 cartas, a próxima carta e a barra de Sono.
- Ao arrastar uma carta, a camada válida acende e a inválida escurece.

---

## 10. Escopo e roadmap

### MVP: "dá pra jogar e é divertido?"
- Arenas 1 e 2.
- As 8 cartas do deck inicial.
- Bot no nível Desperto.
- Partida completa, com tela de resultado.
- Arte em formas geométricas e cores (placeholder).
- **Critério de sucesso:** jogar 5 partidas seguidas e querer jogar mais uma.

### Alpha
- Arenas 3 a 5 e cerca de 14 cartas.
- Troféus, nível de conta, travesseiros e upgrade de cartas.
- Gemas (sem pagamento real ainda) e Travesseiro do Bom Dia.
- Progresso salvo no navegador (localStorage).
- Primeira arte de verdade.

### 1.0
- As 10 arenas e as 19 cartas, mais as novas da arena 8.
- Campanha solo com chefes, missões diárias e conquistas.
- Som e música completos.
- Conta online opcional, com progresso salvo na nuvem.

### Pós-lançamento
- PvP online: o servidor é autoritativo e só trafega eventos ("carta X na posição Y, camada Z").
- Temporadas: cada uma se passa no sonho de uma pessoa nova (uma criança, um astronauta, um idoso…), com arena e cartas temáticas.
- Eventos semanais com modificadores (só pesadelos, energia dobrada, fendas por todo lado).

### Riscos e mitigação
| Risco | Mitigação |
|---|---|
| Duas camadas confundem o jogador | Introduzir o Pesadelo só na arena 2; dar camadas com cores bem distintas; manter o HUD limpo; testar com quem nunca jogou. |
| Balanceamento | Cartas em JSON; registrar a taxa de vitória por carta em partidas contra bots; ajustar com frequência. |
| Bot burro ou injusto | Regras simples e transparentes; dificuldade ajustável; nunca "trapacear" com energia extra (exceto chefes, de forma explícita). |
| Escopo cresce demais | Respeitar o MVP; cada arena nova é só uma regra plugável. |
| Desempenho com muitas tropas | Limite de unidades por camada; pooling de objetos; colisão simplificada. |

---

## 11. Questões em aberto

- [x] **Nome do jogo:** Sonhadores.
- [x] **Layout:** as duas camadas ficam lado a lado.
- [x] **Monetização:** Gemas compráveis, que aceleram a progressão (ver 6.4).
- [ ] Apagar uma Lamparina amplia a zona onde se pode soltar tropas naquela camada?
- [ ] A Lamparina do Pesadelo deve ter vida ou comportamento diferente da do Sonho?
- [ ] Haverá um "herói" (o Guardião) com uma habilidade própria por partida?
- [ ] Qual o comportamento exato das cópias espelhadas na arena 8?
- [ ] Como apresentar a lore: textos nas cartas, cutscenes curtas ou diálogos dos chefes?
- [ ] Qual plataforma de pagamento usar quando as Gemas puderem ser compradas?

---

## Atualização (dezembro de 2026)

### Arenas
| # | Nome | Troféus | Rodadas | Regra |
|---|---|---|---|---|
| 1 | Cochilo | 0 | Sonho | — |
| 2 | Quarto de Infância | 100 | Sonho → Pesadelo | — |
| 3 | Sótão Esquecido | 250 | Sonho → Pesadelo | Escuridão a cada 14 s (mais frequente) |
| 4 | Biblioteca Infinita | 500 | Pesadelo → Sonho | Ao contrário: começa no Pesadelo |
| 5 | Castelo das Nuvens | 900 | Sonho → Pesadelo | Sono 25% mais rápido |

### Cartas novas
- Destravam na arena 3: Ursinho de Pelúcia (abraça e deixa lento), Estrela Cadente (feitiço pequeno e certeiro), Morcegos (enxame voador), Palhaço da Caixa (explode em área).
- Arena 4: Pipa Encantada (voadora que atira em tudo), Fantasma do Corredor (invisível e voador).
- Arena 5: Lobo do Tapete (cada abate devolve Sono).
- Natal (evento de dezembro): Rena Saltitante (dano em área), Boneco de Neve (construção que congela), Presente Assombrado (solta morcegos).

### Começo da jornada
Criar o Guardião → 3 quadros de história → **escolher Time Sonho ou Time Pesadelo** (as cartas iniciais do lado escolhido começam no nível 2) → tutorial.

### Natal
Neve na ilha, nos menus e no Sonho; pisca-pisca; árvore de Natal na ilha com um presente por dia; Noite de Natal (24 e 25/12) com Poeira e XP em dobro.
