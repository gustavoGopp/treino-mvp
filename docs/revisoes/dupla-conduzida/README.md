# A dupla conduzida

31/12/2026. É a 2ª entrega da ordem escolhida na sessão de ideias (`docs/revisoes/ideias-2026-12`). **Aprovada pelo Gustavo em 31/12/2026 ("Construir tudo"): as telas, as regras A e B e o texto "Em qual dos dois?".** Construída no mesmo dia; o que saiu diferente do desenho está em "Como ficou".

## Como ficou

![A rodada, o descanso, a pergunta e a lista, no celular](feito-celular.png)

![No computador](feito-computador.png)

As fotos são do app, com uma pessoa fictícia.

| Diferente do desenho | Por quê |
|---|---|
| O descanso mantém "Série 2 feita" e "Mudar", em vez de "Começar a rodada 2" | o botão novo pediria um toque a mais por rodada; dar trabalho para registrar é uma das queixas do dono |
| Existe "Fazer em dupla" | desfaz um "Fazer separado" tocado sem querer |
| Na dupla, as séries feitas mostram só carga × repetições (o "sobrando" continua ao abrir a série) | cabem numa linha, e "Série feita" fica à vista até o fim |
| Em tela de até 700 px de altura, a linha "Última vez" some na dupla | o mesmo motivo; medido em quatro tamanhos de celular |
| Por 1 segundo depois de salvar, "Série feita" não responde | os dois botões ficam no mesmo lugar, e um toque duplo registraria o outro exercício |

**A revisão independente** (quem revisou não escreveu o código) achou estes defeitos na primeira versão. Cada um virou teste:

| O que falhava | Agora |
|---|---|
| **Grave:** quem saía da tela com "Em qual dos dois?" aberta perdia a dor, e o treino seguinte pedia mais | a dor é guardada nos dois já no toque; a resposta tira do outro |
| "Desfazer a última série" tirava a série errada quando a pessoa invertia a ordem | tira a última de verdade, e o botão diz de qual exercício |
| Com os dois encerrados, só um ganhava a oferta de alternativa | as duas, uma depois da outra |
| Pular ou separar no meio da rodada tirava o descanso | volta ao exercício que já começou, com o descanso dele |
| "Senti algo" ficava fora de alcance durante a pergunta | continua ao alcance |
| Um toque duplo no sintoma respondia a pergunta sem a pessoa ver (2ª rodada da revisão) | por 1 segundo, os dois botões não respondem |

Também consertados, porque a dupla passava por ali: "Desfazer" uma série com dor apagava a nota, se havia outra série no exercício; e a última série do treino, salva pela tela do descanso, deixava um descanso correndo sem nada a seguir.

O resto deste documento é a proposta aprovada, com os desenhos de antes do código.

## O problema

Quando o treino não cabe no tempo pedido, o programa junta dois exercícios numa dupla: faz um, faz o outro, e só então descansa (`tempo.superserie`). A tela não conta isso a ninguém. Ela manda descansar depois de cada série, e o treino passa do tempo prometido.

| Medido em 14.482 programas de pessoas fictícias | |
|---|---|
| Pessoas com dupla em algum dia (com o peso de cada perfil na população) | 39% |
| Dias com dupla: treino de 30 min / 45 min / 60 min / 75 min ou mais | 38% / 33% / 11% / até 4% |
| Tempo a mais por dia com dupla, do jeito que a tela conduz hoje | 4 min em média; 19 no pior caso |
| Dias com dupla que passam mais de 10% do tempo pedido | hoje, 32%; com a dupla conduzida, 3% |
| Duplas em que um exercício tem mais séries que o outro | 54% |

São minutos estimados pelo modelo do app, e não cronometrados.

| Pessoa fictícia | Dia | Hoje a tela leva a | O programa promete |
|---|---|---|---|
| Bruno, 45 min | Superior A | 54 min | 45 min |
| Carla, 45 min | Superior | 51 min | 43 min |
| Ana, 45 min | Corpo todo A | 51 min | 44 min |
| Elisa, 30 min | Corpo todo A | 32 min | 29 min |

## O que muda

1. **A tela conduz.** Faça o 1º, troque, faça o 2º, descanse. O descanso é o maior dos dois, como a conta do tempo já supõe.
2. **"Fazer separado"**, para quando o aparelho está ocupado ou a pessoa prefere. Vale só neste treino.
3. **A lista do programa mostra a dupla.** Hoje ela só aparece dentro da folha do exercício, com o nome "bi-set".

O programa não muda: mesmos exercícios, séries e cargas. O formato dos dados guardados também não.

**O que sai.** O nome do exercício em letra grande dá lugar aos dois quadros, e um descanso por rodada deixa de existir.

![A rodada: o 1º exercício, o 2º e o descanso](telas-rodada.png)

![A série que sobra, a pergunta do "Senti algo" e a lista do programa](telas-casos.png)

Em celular baixo (360 × 640), os nomes ficam em uma linha, para o botão "Série feita" continuar à vista.

## Os exemplos

Supino com 4 séries e puxada com 3, descanso de 1:45.

| Nesta situação | Hoje | Passa a ser |
|---|---|---|
| Salvou a 1ª série do supino | descanso de 1:45 | "Agora: puxada", sem descanso |
| Salvou a 1ª série da puxada | descanso de 1:45 | descanso de 1:45; "a seguir, rodada 2 de 3" |
| Acabaram as 3 rodadas; falta 1 série do supino | — | descanso, e a 4ª série do supino sozinha |
| Tocou em "Fazer separado" | — | termina um, depois o outro, com o descanso inteiro em cada série |
| Tocou em "Desfazer" já na puxada | volta ao supino | volta ao supino |
| Fechou o app no meio da rodada | abre no 1º exercício incompleto | abre no exercício que falta naquela rodada |
| Trocou um dos dois por uma alternativa | troca | a alternativa entra na dupla; se treinar o mesmo músculo do outro, ficam separados |
| Pulou um dos dois | vai ao próximo | o outro segue sozinho |
| A última série tem drop set | descansa depois | faz as quedas, troca de exercício e só então descansa |
| Primeiras 2 semanas do iniciante, ou a volta dele de uma pausa | sem dupla | sem dupla, como hoje |
| Treino em outro local, sem um dos dois | a dupla se desfaz | igual |

### As duas regras novas, que pedem o sim

| Regra | Nesta situação | Passa a ser | Por quê |
|---|---|---|---|
| **A. 1ª vez, separado** | a pessoa nunca fez um dos dois exercícios | naquele treino, um de cada vez; a dupla começa no seguinte | na 1ª vez ela vê o guia e acerta o peso, e trocar correndo atrapalha. O preço: esse treino passa do tempo |
| **B. "Em qual dos dois?"** | deu nota de dor, ou marcou um sinal que encerra só o exercício | a tela pergunta em qual foi; o que doeu segue a regra de hoje, e o outro continua sozinho | sem a pergunta, uma dor do supino, sentida já na puxada, ficaria anotada na puxada |

Na regra B, a pergunta vem **depois** do sintoma. Tontura, dor no peito e os outros sinais que encerram o treino continuam encerrando com um toque, sem pergunta. Quem fecha sem responder tem a dor anotada nos dois.

**Texto novo de segurança para aprovar:** "Em qual dos dois?"

## O que a evidência diz

- **Economiza tempo com ganho parecido de músculo e de força:** revisão com 19 estudos e 313 pessoas (`zhang2025`). Selo **moderada**, já em `regras.md`.
- **O preço:** a mesma revisão achou mais cansaço e mais dano muscular. Num estudo de 10 semanas com quatro exercícios em dupla, a força da puxada cresceu 5,2 kg a menos (`iversen2024`, lido no resumo).
- **As regras A e B** têm o selo **consenso**: são escolhas do projeto, sem estudo que as teste.
- **A carga e a meta não mudam.** Entre duas séries do mesmo exercício, o descanso dele fica maior que hoje, porque a série do outro entra no meio. Se o cansaço derrubar as repetições, a meta seguinte já parte do que foi feito.

## O que ficou de fora

| Ideia | Motivo |
|---|---|
| Cronômetro de 15 s para a troca | pressa sem ganho; os 15 s são só a conta do tempo |
| Guardar "sempre separado" | muda os dados guardados; volta se ele tocar em "Fazer separado" quase sempre |
| Registrar as duas séries numa tela só | dobra os números à vista e erra mais |
| Tirar as duplas do programa | o treino de 45 min do Bruno teria de perder séries para caber |

## Como saber se ajudou

A diferença entre o tempo previsto e o real nos dias com dupla. O app já guarda a hora de início e de fim.
