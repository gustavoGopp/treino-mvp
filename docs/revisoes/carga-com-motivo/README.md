# Carga com motivo: regras e telas antes do código

28/12/2026. O Gustavo escolheu esta entrega na sessão de ideias. **Ele aprovou tudo (a meta, as telas e as duas regras) no mesmo dia, e está construído**; as colunas "Hoje" abaixo são o app de antes. Pessoas e números fictícios. As duas regras novas (A e B) têm o selo **consenso**: são escolhas do projeto, testadas em simulação, e não conclusão de estudo.

## O que muda

1. **A meta do dia em números.** No lugar de "Hoje: mesma carga": "Hoje: 10 kg. Busque 10, 10, 8. Última vez: 10, 9, 8". É a regra que já existe (`progressao.manter`: buscar +1 repetição), agora com o número à vista. O primeiro desenho pedia +1 em cada série; ficou +1 no treino, como a regra manda.
2. **O número certo já preenchido.** Cada série abre com o que foi feito na mesma série da última vez, e não com a última série. A meta fica só no texto: preencher com ela registraria repetição que ninguém fez.
3. **Regra nova A: o peso seguinte precisa caber.** Vale para saltos acima de 10% em kg. O app só sugere o peso seguinte quando a conta estima que sai pelo menos o mínimo da faixa. A conta erra menos que a regra de hoje, mas ainda erra.
4. **Regra nova B: sobrar demais não impede de subir.** Hoje, quem para sempre com mais repetições sobrando do que a meta nunca recebe carga maior.
5. **O fim do treino com uma notícia.** Uma frase com a melhor mudança do dia, e a lista só com o que muda. "Manter" repetido sai.

## Os exemplos

Faixa de 6 a 10 repetições, parando com 1 ou 2 sobrando, quando não está dito outra coisa.

### Os casos comuns

| Nesta situação | Hoje o app diz | Passa a dizer |
|---|---|---|
| 10 kg: fez 10, 9, 8 | mesma carga | 10 kg. Busque 10, 10, 8 |
| 10 kg: fez 10, 10, 10 pela 1ª vez; há 11 kg | mesma carga | 10 kg. Repita 10, 10, 10 para ir a 11 kg |
| 10 kg: 10, 10, 10 duas vezes; há 11 kg | 11 kg | 11 kg. Busque 6 ou mais |
| 11 kg novos: a 1ª série saiu com 5 | 10 kg | 10 kg. 11 kg ainda pesou |
| Fez menos que da outra vez: 8, 7, 6 | mesma carga | 10 kg. Busque 9, 7, 6 |

### Regra A: o peso seguinte precisa caber

Os números valem para quem para com 1 sobrando.

| Nesta situação | Hoje | Passa a ser |
|---|---|---|
| 5 kg: fez 12, 10, 9; o próximo é 6 kg | 6 kg no treino seguinte | fica no 5 kg até fazer 14 na 1ª série |
| 10 kg: 11, 11, 11 duas vezes; o próximo é 12 kg | 12 kg | fica no 10 kg até fazer 14 na 1ª série |
| Kettlebell de 12 kg, faixa de 8 a 15; o próximo é 16 kg | 17 na 1ª série | 21 na 1ª série |
| Elevação lateral com 2 kg, faixa de 12 a 20; o próximo é 3 kg | 22 na 1ª série | 30 na 1ª série; daí, tenta 3 kg |
| 5 kg: fez 12, 11, 10; só há 5 e 10 kg | 10 kg no treino seguinte | "10 kg é um salto grande demais": fica no 5 kg, com mais repetições ou uma versão mais difícil |
| 10 kg: tentou 12 kg e pesou demais | espera 6 treinos | espera 6 treinos, e a tela diz "12 kg pesou há pouco" |
| A pessoa escolhe o peso maior por conta própria | aceita | aceita e segue dali |

**Ninguém fica esperando mais que 30 repetições.** Com 30 na 1ª série, o app sugere tentar, desde que o salto seja de até metade do peso ou de até 2 kg. De 5 para 10 kg ele nunca sugere sozinho: quem decide é a pessoa.

### Regra B: sobrou demais

| Nesta situação | Hoje | Passa a ser |
|---|---|---|
| 10 kg: fez 10, 10, 10 em dois treinos, com 3, 4 ou mais sobrando; há 11 kg | mesma carga, para sempre | 11 kg |
| 10 kg: fez 16, 16, 16, com 4 ou mais sobrando; há 11 kg | mesma carga, para sempre | 11 kg no treino seguinte |
| 10 kg: fez 8, 8, 8, com 4 ou mais sobrando | mesma carga | 10 kg. Busque 9, 8, 8 |
| Doeu 3 ou mais na última vez | não sobe | não sobe; a regra B também não vale no treino seguinte ao da dor |
| Volta de pausa, semana leve e primeiras semanas do iniciante, que pedem para sobrar mais | não sobe por isso | esses treinos não contam para a regra B |

### Os casos estranhos

| Nesta situação | O app faz isto |
|---|---|
| 1ª vez no exercício, ou máquina nova | sem meta: "1ª vez: comece leve", como hoje |
| Dor de 3 a 5 na última vez | sem meta: só a carga menor, como hoje |
| Parou por dor acima de 5 ou formigamento | o aviso de segurança; nenhuma meta |
| Volta depois de semanas parado; semana leve | só a carga; sem meta e sem comemorar |
| Fez 10, 9, 8 sem sobrar nada | "Repita 10, 9, 8, com 1 ou 2 sobrando" |
| Ficou abaixo do mínimo em 2 treinos seguidos | carga menor, como hoje: "Hoje: 9 kg. Busque 6 ou mais" |
| Muitos treinos sem melhora | o aviso de hoje, com as saídas; ele também vale para quem a regra A segura |
| Usou 10 kg na 1ª série e 8 kg nas outras | "Faça todas com 10 kg", sem número por série |
| Hoje são 4 séries, e antes foram 3 | meta nas 3 primeiras; a 4ª abre com o número da 3ª |
| Treino encurtado para 2 séries | mostra só as 2 primeiras |
| Trocou a carga na hora | a meta some, porque valia para a outra carga |
| Placa de máquina | a mesma meta; a regra A não vale, porque os kg da placa não são conhecidos |
| Peso do corpo e elástico | a meta segue a regra própria deles: 1ª série no topo e as outras até 2 abaixo. Quem fez 10, 9, 8 repete para subir de dificuldade |
| Não bateu a meta | nada acontece; a próxima meta parte do que foi feito |
| Nada melhorou no treino | o fim mostra só o que foi feito, sem frase de consolo |

## As telas

![Hoje, a meta normal e o peso seguinte longe](telas-treino.png)

![A carga subiu; o fim do treino hoje e o novo](telas-fim.png)

"Mandar a minha semana" e "Pôr na agenda" continuam, abaixo da lista.

Como ficou no app (pessoa fictícia; a meta de 3 ou 4 sobrando é a das primeiras semanas do iniciante):

![Feito: a meta, o peso seguinte longe, a carga que subiu e o fim do treino](feito-celular.png)

![No computador: o treino e o fim do treino](feito-computador.png)

## Antes e depois, medido

Simulação (`npm run auditoria:salto`, agora com a regra do próprio app. Ela reproduziu os números da proposta; depois, a revisão achou que o sorteio repetia cedo demais, e estes são os números com o sorteio corrigido, um pouco diferentes e com a mesma conclusão): 960 pessoas de mentira, 32 treinos cada, quatro modelos de corpo. Mede a regra, não prevê o ganho de ninguém.

**Quem para com 1 sobrando**

| O que | Hoje | Proposta |
|---|---:|---:|
| Vezes em que o app sugeriu subir | 1.870 | 977 |
| Dessas, o peso novo ficou pesado demais | 1.400 (75%) | 488 (50%) |
| Treinos em que o app segura quem já conseguiria o peso maior | 15% | 14% |
| Pessoas que não sobem nenhuma vez | 231 | 458 |
| Dessas, as que conseguiriam em algum treino | 107 | 118 |
| Toques para acertar as repetições, por série | 1,7 | 1,1 |

**Quem para no topo da faixa, com 4 ou mais sobrando**

| O que | Hoje | Proposta |
|---|---:|---:|
| Pessoas que não sobem nenhuma vez | 960 (todas) | 744 |
| Vezes em que o app sugeriu subir | 0 | 366 |
| Dessas, o peso novo ficou pesado demais | 0 | 128 (35%) |

**O que isso não resolve:**
- Metade das subidas com salto grande ainda falha na simulação; no kettlebell, 71%. O salto é grande mesmo.
- Mais gente passa os 32 treinos sem subir. Quase toda ela não aguentaria o peso seguinte: hoje, subia e voltava.
- Com só 5 e 10 kg, o app deixa de sugerir os 10 kg. Das 192 pessoas simuladas, 46 conseguiriam em algum momento e teriam de escolher sozinhas.
- Os casos simulados são os difíceis, com poucos pesos. Com saltos de até 10%, a regra A não muda nada.

A meta foi cumprida em 42% dos treinos simulados. É um alvo, e não uma obrigação.

**No uso real:** quantas vezes a carga volta logo depois de subir, contadas no histórico que o app já guarda.

## Os detalhes técnicos

- **Regra A (Epley):** repetições + reserva da 1ª série ≥ (peso novo ÷ peso atual) × (30 + mínimo da faixa + menor reserva) − 30. As condições de hoje (topo em 2 treinos, ou 2 acima do topo na 1ª série) continuam. Acima de 30 repetições vale a saída descrita acima.
- **Regra B:** a reserva informada acima da meta conta como a maior reserva pedida. Só isso.
- **Outras contas testadas:** a regra de hoje nos dois caminhos ("1 acima do topo em todas") e Brzycki. Numa rodada anterior da simulação, falharam cerca de três vezes mais que Epley.
- O formato dos dados guardados não muda. Nenhum texto de segurança muda.

## A revisão antes do sim

Um agente no papel de treinador, que não escreveu a proposta, tentou derrubá-la. Achou que a primeira versão da regra A prendia no mesmo peso quem precisava de mais de 30 repetições e que a regra B subia a carga logo depois de dor ou de pausa. As duas foram corrigidas aqui, junto com exemplos errados e números que faltavam. A versão corrigida foi medida de novo, sem uma segunda revisão.

## A revisão depois de construído (28/12/2026)

Outro agente, que não escreveu o código, tentou provar que ele estava errado, com cerca de 3,9 milhões de históricos sorteados. Cada achado virou um teste em `tests/unit/carga-com-motivo.test.ts` ou `tests/e2e/carga-com-motivo.spec.ts`.

| Achado | Como ficou |
|---|---|
| Depois de uma pausa, a meta sumia para sempre | some só enquanto o treino pede mais reserva |
| Com dor de 3 a 5 anotada na 1ª série, a tela ainda pedia "Busque 9 nesta série" | com dor de 3 ou mais, nada de meta |
| A regra B contava a sobra do próprio treino da dor, da semana leve, do treino encerrado por alerta e do 2º dia da volta de 14 a 20 dias | nenhum deles conta |
| "Repita 10, 10, 10 para ir a 9 kg", e quem fazia isso às vezes não subia | a promessa só aparece quando, feito aquilo, o app sobe mesmo |
| O fim do treino comemorava logo depois de dor, de parada ou de pausa, e ao voltar a um peso antigo | sem frase nesses casos |
| Treino encerrado por alerta mostrava carga maior para a próxima vez | a lista "Próxima vez" não aparece |
| Depois da semana leve, os números preenchidos eram os dela | são os do último treino normal |
| Segunda rodada: a dor anotada na semana leve era esquecida no fim dela, e a carga subia a partir da que doeu (já era assim antes) | parte da carga reduzida |
| Segunda rodada: na volta de uma pausa, o fim do treino dizia "sobe para 9 kg", e o treino seguinte não subia | diz a carga nova só se ela valer com a reserva normal |

**Duas escolhas feitas aqui:**
- Na última semana que pede mais reserva, a tela não promete a carga nova: na semana seguinte, aquela sobra não conta.
- Quem troca para um peso usado há meses recebe as repetições daquela época.
