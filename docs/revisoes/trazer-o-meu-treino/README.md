# Trazer o treino que a pessoa já faz

Pedido do Gustavo (01/01/2027): quem já tem um treino pode cadastrá-lo do jeito mais fácil (digitar, falar, colar, escolher na lista), e o app diz se está apropriado, o que falta e se está funcionando. No cartão do mesmo dia, ele escolheu **"Construir sem a foto"**, com base no [desenho clicável](https://claude.ai/artifact/E9VaeTZiAJLToint6jepBf).

## Estado
Feito no app em 01/01/2027: a leitura e os ajustes (`src/domain/treino-proprio/`), o programa montado do treino da pessoa, os dados guardados (versão 12), a regra `progressao.sinal-de-musculo` e as telas (`src/features/trazer/`). A foto da ficha ficou para depois.

![Contar, conferir, ver como está e treinar](telas-celular.png)

**O caminho.** No cadastro, quem já treina responde "Você já tem um treino?". Por Ajustes, "Já tenho um treino". A pessoa conta, confere o que o app entendeu, vê o que falta e usa como está ou com os ajustes que deixar ligados.

## Decisões
- **A leitura é por regras, sem IA.** Custo zero, nada sai do aparelho e a mesma frase dá sempre o mesmo treino. A voz é o microfone do teclado do celular: o app recebe só o texto.
- **Na dúvida, pergunta.** "Supino" sozinho volta com as opções; o nome desconhecido com série volta como pergunta; o exercício que o app não tem (pullover, prancha) fica anotado e fora da conta. Sem as séries, valem 3 até a pessoa confirmar.
- **Quem avalia é o avaliador do app** (`avaliador.gravidade`), com as regras do gerador. Este módulo não cria regra de treino: só procura, entre as mudanças que cabem nos tetos já existentes (`volume.sessao.teto`, `volume.semanal.teto-padrao`, séries por exercício e minutos), as que mais reduzem o que falta.
- **Os ajustes só põem, nunca tiram** um exercício ou uma série da pessoa. As trocas que o desenho mostrava em "Se quiser ir além" ficaram de fora: uma troca tira o que a pessoa escolheu, e pôr um movimento resolve o mesmo achado.
- **O treino feito N vezes por semana conta N vezes.**
- **Sem alerta de equipamento:** se ela já faz o exercício, ela tem onde fazer. O que o app acrescenta usa só o equipamento do lugar dela.

- **O programa sai do treino dela.** Os exercícios, a ordem e as séries são os dela; a reserva, o descanso e a hora de subir a carga são os do app. "Atualizar" o monta de novo e nunca o troca por um do gerador.
- **"3 de 10" vira 8 a 10,** para a carga ter por onde subir (`progressao.subir`). "8 a 12" fica como está.
- **Só sai do treino** o exercício que carrega uma região com dor acima de 5 e o que ela pediu para evitar (ele ou o aparelho dele), sempre com aviso. Com dor de 0 a 5, fica, com o lembrete de parar se passar de 5. Com a saúde pausando o programa, não há avaliação: aparece a pausa.
- **Sem a fase de aprendizado.** Quem já faz o treino não passa pelas 2 semanas leves do iniciante; a volta de uma pausa continua valendo.
- **Objetivo "ficar mais forte":** vale nos exercícios em que ela não disse as repetições.
- **"Está funcionando?" é uma pergunta, e a resposta não fica guardada.** A frase do peso subindo vem de um estudo só (Marques 2025: 39 homens, 15 semanas, coxa). É associação, e a regra diz isso em "Entenda o treino".
- **Nada se perde.** Trocar o treino dela por um novo guarda antes uma cópia no aparelho; "Voltar a como estava" traz o programa e o treino juntos.
- **Trocar "sempre" só no "Superior 2"** faz dele um treino à parte quando ela vai mudar o treino, para o "Superior 1" não mudar junto.
- **De 1 a 7 treinos por semana.** A rotina do app vai de 2 a 6; com o treino trazido, as contas da semana usam o número dela.
- **Peso da primeira visita.** Para caber nos limites sem subi-los, blocos raros da tela do programa e de Ajustes passaram para arquivos que só baixam quando aparecem.

## Revisão por quem não escreveu
Doze achados em 01/01/2027, todos consertados, com teste onde a regra é de conta ou de dados. Os dois graves: "4x0" gravava uma repetição zero, que deixava os dados ilegíveis na abertura seguinte; e "Não, monte um para mim", ao refazer o cadastro, apagava o treino trazido sem deixar cópia que o trouxesse de volta.

## Limites conhecidos
- O ditado e o uso num celular de verdade não foram testados.
- Os textos de teste são inventados. Falta provar com fichas e ditados de gente de verdade.
- Um nome desconhecido, sem série, no meio de um texto corrido não é notado; numa ficha em linhas, é.
- A lista de nomes está em `nomes.ts`. Cada nome novo entra ali, com um teste.
