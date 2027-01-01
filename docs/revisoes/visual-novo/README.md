# O visual novo, parte A: o treino (01/01/2027)

Primeira de três partes do visual "Ficha de treino", junto com a entrega 3 do plano único (lista do treino e troca). O Gustavo escolheu este caminho em 31/12/2026, depois de recusar quatro mudanças suaves e de achar cinco protótipos criativos, mas pouco práticos. O que ele pediu: entender em segundos qual é o exercício, quanto pegar e como mudar; uma cor por grupo muscular; peso sempre em quilo; botão sem sublinhado.

A parte B (semana, evolução, exercícios) e a C (cadastro e ajustes) estão no fim desta página. A abertura e o cadastro foram refeitos depois, em 01/01/2027: [o começo do app](../abertura/README.md).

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

## Revisão por quem não escreveu o código (01/01/2027)

Oito achados, todos consertados e, menos onde está dito, com teste (`tests/e2e/lista-do-treino.spec.ts` e `tests/unit/ajustes-do-treino.test.ts`).

| Achado | Conserto |
|---|---|
| Com a lista fora da ordem do programa, o lembrete de aquecer sumia | segue a ordem de hoje |
| A folha do peso ficava aberta por cima da orientação de "Senti algo" | as folhas da série se fecham no toque |
| Depois de uma troca no meio, a última série do treino não perguntava quantas sobraram | pergunta sempre que nada mais falta |
| A resposta dada em "Corrigir" deixava a série marcada como acerto do peso | a marca é refeita |
| O fim dizia "Faltou" de um exercício trocado, ou que o app mandou pular | só conta o que ficou mesmo sem fazer (o "mandou pular" sem teste próprio) |
| Desfazer uma troca de hoje podia pôr o mesmo exercício duas vezes | a troca repetida não vale |
| "Aparelho ocupado" podia abrir um exercício que já tinha saído | ele é pulado |
| Mudar só as repetições impedia a resposta de acertar o peso | só o peso mudado à mão fica |

Achados dos testes de tela na mesma rodada: voltar ao par pulado não refazia a dupla; com três séries feitas, "Fiz a série" saía da tela em 390 × 664; "Senti algo" quebrava a linha em 360 px na dupla.

## O que não foi testado

- Nenhum celular de verdade: as telas foram conferidas no Chromium, em tamanho de celular.

---

# Parte B: a semana, a evolução e os exercícios (01/01/2027)

![As telas da parte B no celular](feito-parte-b.png)

| | Antes | Agora |
|---|---|---|
| A sua semana | lista de barras por músculo | um corpo de frente e de costas que enche de cor a cada série, até a meta |
| Os dias | só os nomes dos treinos | um toque no dia mostra o que aquele treino trabalhou |
| Cada músculo | texto pequeno ao lado da barra | botão com os números ("Peito 4 de 6"); o toque diz o que isso dá e em que treino ele ainda entra |
| O que falta | uma frase em "Entenda o treino" | "Próximo: Corpo todo C", com os músculos que ele leva até a meta |
| Semanas anteriores | quadradinhos | até quatro corpos pequenos; o toque abre a semana |
| Evolução | só a lista | os quatro últimos treinos em degraus, na cor do músculo, com a lista embaixo |
| Exercícios | não havia | aba nova com os 171, busca sem acento, grupo muscular e "Como fazer" a um toque |

Nenhuma regra, conta, texto de saúde ou formato de dado mudou: os números são os de `acompanhamento.semana`, só arrumados por dia e por semana (`src/domain/acompanhamento/corpo.ts`).

## Decisões

- **Os números estão sempre escritos.** O corpo só repete em cor o que os botões dizem; quem usa leitor de tela ou não distingue cores não perde nada.
- **O corpo é um desenho guardado** (`corpo.json`, 10 kB), feito uma vez por `npx vite-node scripts/design/corpo-da-semana.ts` a partir do motor do app. Ele só chega quando a Semana abre, para o início continuar leve.
- **Semana passada se compara com a meta de hoje.** A meta da época não fica guardada.
- **O aviso de dor continua em primeiro lugar**, antes do corpo.
- **Os degraus usam o peso quando ele mudou e as repetições quando não mudou.** Carga máxima estimada continua fora.
- **A lista de exercícios só mostra.** Quem escolhe o treino é o gerador, e a troca continua na lista do treino. A volta do guia cai no mesmo lugar da lista.
- **Com zoom de 200%, a barra de baixo vira duas linhas e deixa de ficar presa:** quatro itens não cabem lado a lado em 206 px.

## Revisão por quem não escreveu o código (01/01/2027)

| Achado | Conserto |
|---|---|
| As setas do guia perdiam o "Voltar aos exercícios" | o caminho de volta vai junto |
| Nas máquinas de anilha, os degraus mostravam metade do peso da lista | o total, como no resto do app |
| "1 de 1 semanas com treino" na segunda-feira da segunda semana | a frase só aparece com duas semanas ou mais |
| Evolução aberta pelo treino voltava para a Semana depois do guia | a origem é devolvida |
| A aba Exercícios abria sempre no último ponto visitado | o lugar vale uma volta só |

# Parte C: o cadastro e os ajustes (01/01/2027)

![As telas da parte C no celular](feito-parte-c.png)

| | Antes | Agora |
|---|---|---|
| Boas-vindas | o Boneco no meio do texto | o alto verde com o Boneco; o aviso de segurança continua inteiro à vista, acima do "Começar" |
| Perguntas | formulário | a pergunta é o título, e os números são botões grandes |
| Equipamento | uma lista do que foi marcado e outra para marcar | uma grade só, com fotos; "Marcados" é o primeiro filtro, e o cartão marcado diz o detalhe ("1 a 12 kg") |
| Fim do cadastro | caía direto no programa | "Seu treino está pronto": o corpo que o programa trabalha e os dias |
| Meus dados | linhas iguais, uma embaixo da outra | "Ajustes": o plano em blocos que já mostram a escolha de hoje e abrem na pergunta certa |
| Algo a evitar | listas de nomes | "O que evitar": aparelhos e exercícios com desenho, e o marcado fica riscado |

Nenhuma regra, conta, pergunta de saúde ou formato de dado mudou. Nos textos de saúde e de privacidade, só o nome do lugar que eles citam ("Meus dados" virou "Ajustes").

## Decisões

- **"Ver o treino de hoje" é um toque a mais no cadastro.** O caminho todo tem 14 toques, e o limite é 15. O programa já está salvo quando a tela aparece.
- **"Não, nenhuma" continua no fim das perguntas de saúde**, para a pessoa passar por todas antes de responder.
- **"O que evitar" começa pelos exercícios do programa.** Os outros ficam em "Outros exercícios", fechados.
- **As cores e o estilo do Boneco ficam à vista em Ajustes**, sem abrir folha: são duas escolhas de um toque.
- **O objetivo desceu para depois da divisão**, porque o bloco "Divisão e foco" abre as duas perguntas juntas.

## Revisão por quem não escreveu o código (01/01/2027)

Seis achados, todos corrigidos:

1. Marcar o primeiro equipamento trocava a grade debaixo do dedo. Agora ela fica onde estava.
2. Com um treino aberto, "Seu treino está pronto" mostrava o programa antigo como se fosse o novo. Agora a pessoa cai na tela do programa, que avisa que a mudança espera o treino terminar.
3. "O que evitar" listava o exercício que a pessoa já tinha trocado para sempre, e escondia o que entrou no lugar.
4. Dois avisos do gerador ainda citavam a tela pelo nome antigo, "Algo a evitar".
5. O cartão do kettlebell dizia "4, 6, 8 e mais 2 kg", que parecia um peso de 2 kg. Agora diz "4, 6, 8 kg e mais 2".
6. Em "Marcados", um toque errado sumia com o equipamento. Ele agora fica ali, desmarcado, até trocar de filtro.
