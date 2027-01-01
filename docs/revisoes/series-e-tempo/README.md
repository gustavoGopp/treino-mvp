# As séries da volta e o tempo do treino

01/01/2027. O Gustavo estranhou ver quase tudo com 2 séries, às vezes 1, e um treino mais curto que o previsto. Ele viu o antes e o depois e aprovou os dois pontos em 01/01/2027.

![A volta leve, a proposta do tempo e o tempo ajustado, no celular](feito-celular.png)

As fotos são do app, com uma pessoa fictícia.

## De onde vinham as 2 séries e a 1 série

Da volta de pausa (`readaptacao.semana1`): 55% das séries, exercício por exercício. 3 e 4 viravam 2, e 2 virava 1. O programa completo, da 3ª semana em diante, não muda.

## O que mudou

| | Antes | Depois | Regra |
|---|---|---|---|
| Volta de pausa, intermediário e avançado | 2 séries viravam 1 | pelo menos 2 por exercício | `readaptacao.semana1`, `readaptacao.semana2` |
| Ajuste do tempo ao ritmo da pessoa | parava em −10% | vai até −40% | `tempo.calibracao` |
| Quem treina mais rápido | podia ganhar exercícios com o ajuste | só os minutos mudam | `tempo.calibracao` |
| Tempo antes de conhecer o ritmo | "cerca de 46 min" | "de 35 a 55 min" | `tempo.calibracao` |
| Semana leve da volta | "cerca de metade das séries nesta semana" | diz que é mais curta de propósito e quando acaba | `readaptacao.semana1` |
| Descanso bem menor que o pedido | nada | a proposta do tempo diz quanto | `tempo.calibracao` |

Bruno e Carla (personas fictícias), semana 1 da volta, séries por dia: Bruno de 16, 9, 15 e 11 para 18, 12, 18 e 16; Carla de 14, 13, 10, 9 e 15 para 18, 16, 14, 12 e 16. Os programas completos são idênticos: 720 combinações comparadas com a versão de antes, nenhuma diferente.

## O que os estudos dizem

- Mais de 1 série por exercício rende cerca de 40% mais efeito no crescimento do que 1 (`krieger2010`). De 2 a 3 contra 4 a 6, a diferença não foi clara.
- Nenhum estudo achado testa o mínimo de 2, nem as frações de 55% e 75%, na volta de uma pausa. O selo continua **consenso**.
- O iniciante fica como estava: com o mínimo de 2, a semana 1 dele iria a cerca de 85% do programa.
- O modelo de tempo deu 45 min (sem aquecimento nem margem) onde `schoenfeld2019b` mediu cerca de 40, e 46 onde `mohan2026` mediu 56. Por isso a faixa de ±20%, que é escolha do projeto.

## Decisões técnicas

- Com margem abaixo de 10%, o gerador monta o programa com a margem padrão e só refaz os minutos e os avisos que dizem minutos.
- O aceite grava os minutos novos na hora. O programa em dia continua em dia.
- Os dados guardados têm o mesmo formato; só o limite da margem mudou, de −0,1 para −0,4. Uma cópia com margem abaixo de −10% não abre numa versão antiga do app.
- O texto da fase guardado no programa não muda, para não pedir "Atualizar" a todo mundo. A tela o troca na hora de mostrar.
- Treino com menos de 40% do tempo previsto não conta: é quem anota todas as séries de uma vez.

## Revisão por quem não escreveu o código

Nada de segurança. Consertados:

| Achado | Conserto |
|---|---|
| O aviso "deve levar ~42 min" ficava com a tela mostrando 26 | os avisos com minutos acompanham a margem |
| Depois de 3 treinos, um número só, que o app já sabia errado | a faixa continua até o aceite, ou até 3 treinos confirmarem a estimativa |
| A proposta e o aceite discordavam com uma margem aceita e não aplicada | usam a mesma referência |
| "Mais curto de propósito" num dia que não encolhia | a frase só aparece se o dia tem menos séries |
| Quem anota tudo de uma vez fazia a tela reler o histórico inteiro | olha só os 20 treinos mais recentes |

Fica como está: quem já tinha aceitado uma margem entre −10% e 10% vê "Versão nova do programa", que pode ter menos séries; e um treino de volta feito antes desta mudança pode não contar para o ritmo.

## O que não foi testado

- Nenhum celular de verdade.
- O ritmo com treinos reais: falta uma cópia dos dados com a hora de cada série.
