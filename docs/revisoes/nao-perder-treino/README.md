# Não perder o treino

01/01/2027. O Gustavo contou que "perdeu, entre aspas" o treino dele numa atualização do app e pediu que esse risco entrasse na conta. O que ele viu na hora não se sabe, então a causa do caso dele não está provada.

![No celular: as boas-vindas que avisam, Ajustes, "Voltar a como estava" e depois de voltar](telas-celular.png)

![No computador: Ajustes e "Voltar a como estava"](telas-computador.png)

As fotos são do app, com uma pessoa fictícia.

## O que foi achado

- **A atualização, sozinha, não apagou nada no teste.** 500 cadastros fictícios, gravados por 100 versões antigas do código, abriram na versão de hoje com o programa e o histórico iguais.
- **"Atualizar" o programa jogava o de antes fora.** O "Desfazer" só valia enquanto a tela estava aberta.
- **O dado que o app não conseguia ler ia para uma reserva que nada relia.** Mesmo que uma versão seguinte soubesse ler, a pessoa continuava no app vazio.
- **Trazer uma cópia trocava tudo, sem volta.**

## O que muda

| | Antes | Depois |
|---|---|---|
| Programa trocado | o de antes se perdia ao sair da tela | os 3 últimos voltam por Ajustes |
| Versão nova do app | gravava por cima | guarda antes os dados como estavam |
| Trazer uma cópia | sem volta | "Desfazer a troca", e depois "Voltar a como estava" |
| App aberto vazio com treinos na reserva | nenhuma palavra | "Seus treinos de antes estão neste aparelho" |
| Sem espaço para guardar os dados de hoje | trocava assim mesmo | não troca, e diz o que fazer |

## Decisões

- **Tudo no próprio aparelho**, numa chave à parte. O formato dos dados guardados não muda (versão 11), e os termos continuam verdadeiros. "Apagar todos os dados" apaga as cópias também.
- **Até 3 cópias por motivo** (programa, troca, versão, dado ilegível), para um motivo não empurrar o outro. Sem espaço, sai primeiro a da versão, depois a do programa, depois a troca mais velha. A última troca e o dado ilegível ficam.
- **O programa de antes só volta se a saúde, o nível, o que evitar e o equipamento forem os mesmos.** Senão ele podia trazer um exercício que hoje está excluído. A tela diz por quê.
- **Saúde: vale a resposta mais cautelosa.** Entre a cópia e hoje não há como saber qual triagem é a mais nova. Um "sim" em qualquer uma fica, e a dor é a maior (`src/domain/triagem/juntar.ts`). Se o resultado não for o da cópia, o programa é montado de novo. O Gustavo aprovou a regra e a frase dela em 01/01/2027.
- **Treino encerrado por sinal de alerta nunca sai** ao voltar uma cópia.
- **Não protege de** celular perdido, app apagado nem navegador que limpa os dados. Para isso seguem "Guardar uma cópia" e, mais adiante, o "Entrar com Google".

## A revisão independente

Quem revisou não escreveu o código. Achou dois defeitos graves, e os dois foram consertados com teste: um arquivo antigo com "não" podia esconder um "sim" de saúde, e voltar uma cópia podia apagar o treino encerrado por alerta. Os outros seis também foram consertados (duas abas abertas, falta de espaço, vagas gastas com programas repetidos, rotina trocada, dado ilegível invisível, diário de formato antigo). Na segunda leitura, apareceu que "Apagar tudo" logo depois de uma troca trazia os dados de volta: consertado e testado.

**O que fica:** se o que mudou foram só os minutos por treino, o programa de antes volta, mas a tela segue oferecendo "Atualizar", porque os minutos antigos não estão guardados em lugar nenhum. E a falta de espaço foi testada com um banco simulado: no Chromium daqui não deu para limitar o espaço de verdade.
