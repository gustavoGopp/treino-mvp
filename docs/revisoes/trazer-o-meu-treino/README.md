# Trazer o treino que a pessoa já faz

Pedido do Gustavo (01/01/2027): quem já tem um treino pode cadastrá-lo do jeito mais fácil (digitar, falar, colar, escolher na lista), e o app diz se está apropriado, o que falta e se está funcionando. No cartão do mesmo dia, ele escolheu **"Construir sem a foto"**, com base no [desenho clicável](https://claude.ai/artifact/E9VaeTZiAJLToint6jepBf).

## Estado
- **Parte 1, feita neste ramo:** a leitura do texto e a escolha dos ajustes, em `src/domain/treino-proprio/`, com testes. Nenhuma tela usa isto ainda e nada muda para quem usa o app.
- **Parte 2, depois que o código das telas e dos dados ficar livre:** guardar o treino trazido (dados guardados, já com o sim), a regra "peso subindo é um bom sinal" (um estudo, já com o sim), as telas e o teste de tela.

## Decisões
- **A leitura é por regras, sem IA.** Custo zero, nada sai do aparelho e a mesma frase dá sempre o mesmo treino. A voz é o microfone do teclado do celular: o app recebe só o texto.
- **Na dúvida, pergunta.** "Supino" sozinho volta com as opções; o nome desconhecido com série volta como pergunta; o exercício que o app não tem (pullover, prancha) fica anotado e fora da conta. Sem as séries, valem 3 até a pessoa confirmar.
- **Quem avalia é o avaliador do app** (`avaliador.gravidade`), com as regras do gerador. Este módulo não cria regra de treino: só procura, entre as mudanças que cabem nos tetos já existentes (`volume.sessao.teto`, `volume.semanal.teto-padrao`, séries por exercício e minutos), as que mais reduzem o que falta.
- **Os ajustes só põem, nunca tiram** um exercício ou uma série da pessoa. As trocas que o desenho mostrava em "Se quiser ir além" ficaram de fora: uma troca tira o que a pessoa escolheu, e pôr um movimento resolve o mesmo achado.
- **O treino feito N vezes por semana conta N vezes.**
- **Sem alerta de equipamento:** se ela já faz o exercício, ela tem onde fazer. O que o app acrescenta usa só o equipamento do lugar dela.

## Limites conhecidos
- Os textos de teste são inventados. Falta provar com fichas e ditados de gente de verdade.
- Um nome desconhecido, sem série, no meio de um texto corrido não é notado; numa ficha em linhas, é.
- A lista de nomes está em `nomes.ts`. Cada nome novo entra ali, com um teste.
