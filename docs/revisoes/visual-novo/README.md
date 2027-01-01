# O visual novo, parte A: o treino (01/01/2027)

Primeira de três partes do visual "Ficha de treino", junto com a entrega 3 do plano único (lista do treino e troca). O Gustavo escolheu este caminho em 31/12/2026, depois de recusar quatro mudanças suaves e de achar cinco protótipos criativos, mas pouco práticos. O que ele pediu: entender em segundos qual é o exercício, quanto pegar e como mudar; uma cor por grupo muscular; peso sempre em quilo; botão sem sublinhado.

As partes B (semana, evolução, biblioteca) e C (cadastro e ajustes) vêm depois. Enquanto isso, essas telas já usam as letras e as cores novas, com a montagem de antes.

## O que mudou

| | Antes | Agora |
|---|---|---|
| Cor | uma cor de marca para tudo | uma por grupo muscular; vermelho só para dor, erro e apagar |
| Claro e escuro | o do celular | o do celular, ou a escolha da pessoa em "Meus dados", "Cores da tela" |
| Peso e repetições | lista do sistema e botões de mais e menos | dois números grandes; um toque abre todas as opções, e "Digitar outro peso" aceita qualquer valor |
| "Quantas ainda conseguiria?" | antes de registrar a série | no descanso, com tempo para pensar; acerta o peso da próxima |
| Lista do treino | "Anterior" e "Próximo" | "1 de 6" abre a lista inteira, e um toque leva a qualquer exercício |
| Antes de começar | só trocar o dia | trocar o exercício (só hoje ou sempre), fazer primeiro, não fazer hoje |
| Aparelho ocupado | pular e lembrar de voltar | vai para o fim da lista e continua contando como falta |
| Como fazer | toque no desenho, sem dizer | botão "Como fazer" sobre o desenho, na série, na lista e na troca |
| Descanso | três botões (−15 s, +15 s, Pular) | "Começar agora" e "+15 s"; o peso da próxima muda dali mesmo |

Os textos de saúde e segurança ("Senti algo", a parada anterior, os alertas) são os mesmos, palavra por palavra. O formato dos dados guardados também é o mesmo (versão 11). Nenhum pacote novo.

## Decisões técnicas

- **A cor nunca é o único sinal.** O nome do exercício ou do grupo está sempre junto.
- **As cores são fixas, calculadas antes.** O teste de contraste lê a cor de fundo pronta; misturar na hora esconderia um contraste ruim.
- **Os ajustes de hoje** ficam no aparelho, fora dos dados de treino, e valem um dia. O treino já começa com a lista mudada.
- **A dupla anda junta** em "Fazer primeiro" e em "Aparelho ocupado".
- **"−15 s" saiu:** "Começar agora" resolve o mesmo com um toque.
- **O Boneco é o mesmo.** O desenho fica num componente só (`PalcoTreino`), para a versão 3D entrar depois sem refazer a tela.
- **"Desfazer a última série" saiu do menu:** a série se desfaz por 5 segundos e, depois, se corrige ou se apaga tocando nela.

## O que não foi testado

- Nenhum celular de verdade: as telas foram conferidas no Chromium, em tamanho de celular.
