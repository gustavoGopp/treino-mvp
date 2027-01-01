# "Não tem nesta academia"

Pedido do Gustavo (01/01/2027): com o treino pronto, descobrir que uma máquina não existe e ter "um botão fácil de trocar ou marcar que não existe para já ajustar isso para todos os outros". No cartão do mesmo dia, ele escolheu **"Trocar só o que depende dela"** (a outra opção era montar o programa de novo).

## Como funciona
O botão fica na folha do exercício e em "Trocar", durante o treino. A pessoa vê o que muda em cada treino, toca em "Ajustar os treinos" e pode desfazer ali mesmo. Depois, "Meus locais" mostra o que foi marcado, e marcar o aparelho de novo no cadastro devolve os exercícios.

![A folha do exercício, o que muda, o programa e o treino depois](telas-celular.png)

## Decisões
- **Nenhuma regra de escolha nova.** O substituto sai de `local.treino-do-dia`, a regra que já trocava no segundo local (consenso). O que mudou é onde ela vale: no local do programa, só para as vagas que dependem do que a pessoa marcou.
- **A falta fica numa lista do local (`faltam`, versão 13 dos dados), à parte do cadastro.** Tirar o aparelho do cadastro faria o app oferecer um programa novo, que mudaria outros exercícios; e, no treino que a pessoa trouxe, o cadastro pode nunca ter tido o aparelho. Com a lista, o programa guardado, a semana e o histórico não mudam, e a troca é refeita na leitura.
- **Quando o programa é montado de novo** (mudança de rotina, por exemplo), o que falta sai do cadastro e a lista zera. No treino que a pessoa trouxe, a lista continua.
- **Vale só naquele local.**
- **Treino aberto:** troca o que ainda não começou. Exercício com série feita fica na lista; se foi nele que a pessoa tocou, o substituto entra depois.
- **Mais de um aparelho:** o supino com barra pergunta se falta a barra, o banco ou o rack. No multifuncional, falta a estação, não a torre.
- **Sem substituto,** a lista diz "sai, sem substituto aqui" antes de a pessoa confirmar.
- **Peso da primeira tela:** para caber nos limites sem subi-los, a tela "Programa pausado", o bloqueio do alerta, as palavras do resumo da semana e as ações que só o treino usa passaram para arquivos que baixam quando aparecem.

## Medida
Seis perfis inventados, academia completa, um aparelho por vez: 82 casos mudavam o treino, com 151 trocas, todas com substituto. Montar de novo tiraria também um exercício que não dependia do aparelho em 21 deles. No prédio típico, tirar os halteres deixa 16 vagas sem substituto.

## Revisão por quem não escreveu
Nenhum achado grave; quatro médios e cinco leves em 01/01/2027. Oito consertados, com teste nos de conta: um aparelho que a pessoa evita segurava o exercício que perdeu o dele; a folha dizia "continua" para o que tinha sido posto só hoje; a pergunta abria vazia num caso do treino trazido; a avaliação do treino trazido e os ajustes sugeriam o que falta; um segundo substituto entrava na mesma vaga; o "Desfazer" levava junto outras escolhas; e dois casos do multifuncional sem estação. O nono ficou: quando o substituto do dia já está na lista, o treino aberto usa outro, e a tela diz "só neste treino", o que é verdade.

## Limites conhecidos
- Não foi testado num celular de verdade.
- O substituto é o equivalente da vaga, sem repensar a semana: ele pode repetir um exercício de outro dia.
