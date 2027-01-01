# O treino não tropeça (31/12/2026 e 01/01/2027)

Segunda entrega do plano único. Junta os tropeços medidos na avaliação de fluidez e as cinco mudanças nos dados guardados que o Gustavo aprovou no cartão "Aprova mudar o que o app guarda dos seus treinos?" (31/12/2026, "Sim, as cinco").

## O que mudou nos dados (versão 11)

| | Antes | Agora |
|---|---|---|
| Máquina de torre | número da placa; 45 subia para 46, e com dor baixava para 38 | quilos da torre; 45 sobe para 50, e com dor desce para 40; qualquer peso se digita |
| Graviton | placa de contrapeso | quilos de ajuda, de 5 em 5 (mais peso = mais fácil) |
| "Quantas ainda conseguiria?" | obrigatória | pode ficar em branco, e aí o app mantém o peso |
| Troca de exercício | só naquele treino | "Trocar sempre" vale a partir do próximo treino, e um toque volta ao de antes |
| Duração do treino | até o toque em "Terminar" (um treino esquecido deu 2.880 min) | até a última série feita |
| App fechado no meio | perdia a série preenchida, o exercício aberto e o relógio | voltam os três |

- **Nenhum treino é apagado.** Na primeira vez, uma tela lista as máquinas anotadas e pergunta quais números já eram quilo. Nada vem marcado: o app não adivinha. As marcadas passam a valer como quilo; as outras ficam no histórico como placa e não geram sugestão. "Depois" deixa a pergunta para a próxima visita.
- **O passo de 5 kg é escolha do projeto**, não vem de estudo (`progressao.incremento.polia`, consenso).
- **Uma cópia feita depois desta versão não abre na versão antiga do app.** Uma cópia antiga abre na nova.
- A nota de dor ainda não salva continua só na memória da página, de propósito: é dado de saúde. As quedas do drop set ainda não salvas também não voltam.

![As telas novas no celular](feito-celular.png)

## O que mudou no uso

- A versão nova do app espera o treino acabar para entrar. Antes, ela trocava os arquivos no meio, e uma tela ainda não aberta caía em "Algo deu errado".
- Dois toques seguidos em "Pular" não marcam mais nada na tela que aparece embaixo do dedo.
- O "voltar" do celular fecha a folha aberta, em vez de sair do treino.
- No descanso, os três botões ficam sempre ali, "+15 s" sempre soma, a ação principal fica presa embaixo, e o som se liga e desliga na própria tela.
- No fim da lista, o app leva ao que ficou para trás ("Fazer o que faltou"). Antes, anunciava "exercício 7 de 6".
- "Terminei sem querer" reabre o treino por 15 minutos; a troca se desfaz com um toque.
- O Boneco tenta carregar de novo quando a internet volta.
- Saiu do cadastro a pergunta sobre o número e o peso das placas da polia dupla: nada mais a usa. As respostas já dadas ficam guardadas.

## Decisões técnicas

- As cargas antigas (`placa`, `contrapeso`) continuam no formato, só para o histórico. As novas são `pilha` e `ajuda`, em quilo.
- A conta do "salto grande" (`progressao.salto-grande`) não se aplica às máquinas: barraria o exemplo aprovado (45 para 50 é 11%).
- A redução vai ao múltiplo de 5 mais perto de 15% a menos, sempre abaixo. Em máquina leve, um passo passa de 20% (10 para 5).
- "Trocar sempre" é aplicada na leitura, e o programa guardado não muda. Só entra uma alternativa que o próprio programa oferece.
- O app não sabe o peso máximo da torre: quem já está no fim dela recebe a sugestão de mais 5 kg e precisa manter.

## Revisão por quem não escreveu o código (01/01/2027)

Dois achados graves, quatro médios e seis leves. Cada conserto que muda comportamento tem teste, menos onde está dito.

| Achado | Conserto |
|---|---|
| **Grave.** Na dupla, a dor anotada no outro exercício não baixava a carga que ele já tinha preenchida | a carga que volta preenchida também passa pela conta da dor: com nota de 3 ou mais, a série abre com a menor |
| **Grave.** Mudar uma troca "sempre" antiga com o treino aberto mudava esse treino | a linha antiga ganha a hora em que acabou, em vez de sumir; o treino aberto segue como começou, e ela sai quando o treino seguinte começa |
| A tela podia dizer "também nos próximos" sem o programa ter a alternativa | a tela confere o programa; "Trocar sempre" só aparece se fizer efeito |
| "Fazer o que faltou" mandava de volta a um exercício parado por segurança noutro treino | ele fica fora dessa busca |
| No topo da faixa com a resposta em branco, o app acabava dizendo "sem melhora" | diz o que falta: responder quantas ainda conseguiria |
| A vaga trocada mostrava o motivo, a dor e o tempo do exercício que saiu | são os do que entrou |
| Leves | quem teve dor na última vez com a placa lê "comece mais leve"; a correção não aceita placa 0 nem peso que arredonda para 0; a resposta pode voltar a ficar em branco; "subiu a carga" diz com o que compara; "Voltar ao de antes" não aparece se o programa novo já traz a alternativa (os dois últimos sem teste próprio) |

Fica como está, de propósito: "Errei a nota" não devolve o peso preenchido depois que a pessoa saiu da tela. Ele fica no menor, o lado seguro.

Achado dos testes de tela na mesma rodada: recarregar com uma folha aberta deixava um "voltar" que não fazia nada. O app tira esse passo ao abrir.

## O que não foi testado

- Nenhum celular de verdade: o "voltar", o app fechado pelo sistema e a troca de versão foram simulados no Chromium.
