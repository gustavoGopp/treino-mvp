# A segurança do treino

31/12/2026. É a entrega 1 do plano único. As nove mudanças foram mostradas ao Gustavo com antes e depois, e ele disse sim a todas em 31/12/2026. Os números e as regras novas são **consenso** (escolhas do projeto); nenhum profissional de saúde revisou os textos.

![Senti algo, a série mais leve, a nota corrigida e a volta leve, no celular](feito-celular.png)

As fotos são do app, com uma pessoa fictícia.

## O que mudou

| # | Antes | Depois | Regra |
|---|---|---|---|
| 1 | Com pressão alta controlada, a tela pedia "pelo menos 2 sobrando" e o treino pedia 0 a 1, às vezes com drop set | O treino pede sempre 2 a 3 sobrando, ou mais, sem drop set | `seguranca.triagem.pressao` |
| 2 | Na volta de uma pausa, 15 repetições com 0 sobrando davam "Carga certa" | "Pare antes na próxima: deixe 3 a 4 sobrando."; a carga fica, e o treino não conta para subir | `readaptacao.semana1` |
| 3 | Quem voltava num domingo pulava a semana mais leve na segunda | Cada semana da volta dura 7 dias e uma vez cada treino, ou 14 dias, o que vier primeiro | `readaptacao.durante-uso` |
| 4 | Com dor de 3 a 5, a próxima série vinha com a mesma carga; na placa 45, "reduzir" dava 44 | A próxima já vem mais leve (20 → 16 kg; placa 45 → 38), e a pessoa pode mudar | `seguranca.dor.escala` |
| 5 | Nota 8 e depois 2: "Pode seguir. Nota 2 guardada", com o exercício encerrado | "Vale a maior nota deste exercício hoje: 8." e "Errei a nota", por 15 minutos | `seguranca.dor.escala` |
| 6 | Quatro sinais do coração, abaixo da nota de dor | Um botão só, o primeiro da folha | `seguranca.alerta.cardiovascular` |
| 7 | Sair do exercício e voltar apagava a orientação da dor | Ela fica enquanto a pessoa está no exercício | `seguranca.dor.escala` |
| 8 | "Volta leve: cerca de metade das séries nesta semana." | O mesmo, com o motivo; aparece também no cartão "Bem-vindo de volta!" | `readaptacao.semana1` |
| 9 | Nada sobre depois do treino | "Depois do treino: urina escura, ou dor muscular muito forte com inchaço, pede atendimento médico logo." | `seguranca.alerta.depois-do-treino` (nova; `vangstad2026`) |

Antes das nove, dois consertos: a troca do mesmo treino não oferece mais o exercício encerrado hoje por segurança, e "Senti algo" cabe inteiro em 360 px com letra grande. Entrou também a frase da cópia nos termos de uso (versão 2), com o sim do Gustavo.

## Decisões técnicas

- **A pressão alta vale na leitura do programa** (`src/domain/gerador/pressao.ts`, `programaDe` em `src/storage/esquema.ts`). Quem já tem programa recebe o cuidado na hora, e os dados guardados não mudam. A série do drop set volta a ser duas normais, então as séries da semana são as mesmas; os minutos são estimados de novo.
- **A semana da volta conta do 1º treino dela.** Quem demora a começar a semana 2 não a perde; depois do 1º treino dela, o teto é de 14 dias. Vale para a pausa detectada no uso e para a dita no cadastro.
- **A volta de 14 a 20 dias** (1 repetição a mais de reserva) não ganhou o aviso "Pare antes": o exemplo aprovado é o das semanas leves, de 21 dias em diante.
- **"Errei a nota" tira a maior das notas dadas desde a última série** e deixa as outras: em 8 e depois 2, fica a 2; em 4 e depois 8, fica a 4. A janela mora só na memória da página, porque nota de dor é dado de saúde; recarregar a página a fecha.
- **A dor dita antes da 1ª série** passa para essa série. Como a carga dela já veio menor, a 2ª não cai de novo.
- **O app não ficou mais pesado para abrir.** As regras novas passavam 0,9 kB do limite do pacote inicial; o cartão de texto dos exercícios sem animação, que nenhum dos 171 usa hoje, foi para um arquivo à parte, e a abertura ficou 4,6 kB mais leve.
- **Com dor hoje, o acerto da carga não sobe** no mesmo exercício.

## A revisão independente

Quem revisou não escreveu o código. Nada grave. Consertados, cada um com um teste ou conferência na tela:

| O que falhava | Agora |
|---|---|
| Dar uma nota refazia a série e devolvia uma carga maior que a escolhida à mão | a nota só baixa a carga; o resto do que está preenchido fica |
| Parada por formigamento depois de uma nota 4: na volta ao exercício, a tela dizia "Reduza a carga" | continua mandando parar e procurar avaliação |
| Na dupla, a resposta de um exercício escondia a orientação do outro | aparecem as duas |
| Na dupla, a dor dita antes da 1ª série baixava a carga duas vezes | uma vez só |

Trocar o programa no meio da volta pode levar da semana 2 de volta à 1; é o lado mais leve e se resolve em 14 dias.

## O que ficou de fora

- Com pressão alta, quem para com 0 sobrando ainda lê "Carga certa", e o treino conta para subir: só a volta de pausa ganhou o "Pare antes". Estender pede o sim do Gustavo (`docs/backlog.md`).
- No contrapeso (barra fixa e mergulho com ajuda), a dor muda uma placa só, que pode ser menos de 10%.
- O quilo anotado onde o app espera placa: muda os dados guardados e pede o próprio sim (`docs/backlog.md`).
- Testar num celular de verdade.
