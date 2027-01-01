# O começo do app: abertura, saúde e cadastro (01/01/2027)

O Gustavo pediu para refazer por completo o início, as boas-vindas e a triagem, na estética do app, mas "algo mais diferente". Foram três versões do desenho:

1. Uma cor chapada por tela, em cartões. Recusada: "a estética me incomodou", em especial o cartão de baixo da primeira tela.
2. Do zero: um palco escuro, sem cartões, com a pessoa em 3D. Ele gostou do caminho e pediu acertos: tirar da abertura três textos (abaixo), voltar às condições de saúde em cartões, trocar o boneco do agachamento e esvaziar a tela dos minutos.
3. Com os acertos. Aprovada em 01/01/2027, junto com a saúde numa tela só.

![O começo do app no celular](feito-celular.png)

## O que mudou

| | Antes | Agora |
|---|---|---|
| Abertura | alto verde com o Boneco, o aviso e a linha dos dados | a pessoa na barra fixa, o título e "Começar"; aviso e privacidade nos termos, a um toque |
| Saúde | uma pergunta geral e, em "Sim, alguma (ou não tenho certeza)", outra tela para marcar | as 10 condições para marcar numa tela só, com "Não tem certeza? Marque." |
| Regiões e dor | lista de caixas | tocar na região do corpo, que se aproxima, e dar a nota |
| Tempo de treino | três perguntas que apareciam na mesma tela | uma por tela; o toque já leva à seguinte |
| Dias, minutos, prioridade | uma tela comprida | uma por tela: uma pessoa a mais por dia, um anel que enche, o corpo que acende |
| Lugar | desenhos pequenos | a pessoa no aparelho daquele lugar |
| Fim | corpo e lista dos dias | a tela inteira verde e uma frase: dias, tempo e prioridade do que foi montado |

Nenhuma regra de treino, pergunta de saúde, bloqueio ou formato de dado guardado mudou. Nenhum pacote novo.

## Textos de saúde e de privacidade

Saíram da abertura, a pedido do Gustavo: "O app orienta, não diagnostica", "o que o app não faz" e a linha dos dados no celular. Continuam nos termos, com o link logo abaixo do "Começar", e o aviso em "Entenda o treino", em Ajustes (`tests/e2e/abertura.spec.ts` confere).

Na saúde, mudou só o que ele aprovou: o botão "Sim, alguma (ou não tenho certeza)" virou "Não tem certeza? Marque.", e a pergunta inteira saiu de baixo de cada item e fica em "Ver as perguntas completas". O botão responde sempre o que está marcado: com uma condição marcada, "Não, nenhuma" some e dá lugar a "Continuar".

## Decisões

- **Folhas de quadros, e não o motor 3D.** O motor pesa 1,2 MB e viria antes da primeira pergunta. Cada cena é uma imagem com 15 a 24 quadros (`public/abertura/`), pedida perto da hora e fora da instalação do app. Somam 2,6 MB; a da abertura, 588 kB. Sem rede na primeira visita, o palco fica só com a luz, e tudo funciona.
- **Escuro no claro e no escuro.** O palco é do começo do app, não do tema do celular (`data-palco`, `src/features/app/palco.ts`). Quem já tem programa não o vê ao abrir, nem ao mudar uma escolha em Ajustes.
- **Dias e minutos seguem sozinhos** cerca de um segundo depois do toque, tempo de ver a cena mudar. No desenho havia um "Continuar" nos dois; sem ele, o cadastro tem 14 toques, e o limite é 15. Quem volta a uma pergunta respondida encontra o "Continuar".
- **Toque duplo.** Cada tela nova só aceita toque depois de meio segundo: o segundo toque cairia na resposta da pergunta seguinte.
- **Uma pergunta por endereço** (`?passo=`), para o "voltar" do celular valer.
- **Movimento.** A abertura tem um botão de pausa, e com "reduzir movimento" ligado no celular tudo fica parado.
- **A rotina em Ajustes** continua com todas as perguntas numa tela (`RotinaEmAjustes.tsx`): lá se muda uma escolha, não se responde um cadastro.
- **Zoom de 200%.** Em 206 px, o botão de baixo vai para o fim da página, porque preso ele cobria as respostas; as colunas de números passam de 5 ou 6 para 3.

## Como as imagens foram feitas

A mesma pessoa e os mesmos movimentos dos exercícios do app (`docs/animacao-3d.md`), fotografados com luz de palco, sem animação nova. Os quadros e os programas que os juntam ficam nos arquivos do projeto, fora do repositório, em `visual-13/fontes/`.

## Testes que mudaram

- Os caminhos do cadastro nos testes de tela seguem as telas novas. O texto que saiu da abertura é conferido nos termos e em "Entenda o treino".
- O limite de peso da abertura desceu de 243 para 175 kB (medido: 168), porque ela não baixa mais o motor do Boneco.
- Três testes do treino falhavam às vezes, por pressa do próprio teste: um lia a lista do treino ainda fechando; dois voltavam antes de o guia abrir. Agora esperam a folha sair da tela (24 de 24, com 4 em paralelo).
- O cadastro novo é mais longo, e quase todo teste de tela passa por ele. Fora dos testes do próprio cadastro, o caminho pula a entrada de cada tela (5 s a menos em cada um). O teste mais comprido, um treino inteiro, ganhou mais tempo, com a medida no comentário.

## Revisão por quem não escreveu o código (01/01/2027)

Seis achados, todos corrigidos, cada um com teste:

1. **Saúde.** A tela dos cuidados da pressão (e a da pausa) guardava uma cópia das respostas. Mudando uma resposta e usando o "voltar" do celular, a pessoa chegava de novo a ela e era liberada pelas respostas antigas. Agora as duas saem sempre do que está marcado na hora, e mudar uma resposta desmarca a liberação.
2. **Saúde.** Uma região aberta e sem nota sumia calada se outra já tivesse nota. Agora o "Continuar" espera a nota ou o "Voltar ao corpo".
3. Uma imagem que não baixasse era pedida de novo a cada quadro. Agora, uma vez a cada 10 segundos.
4. No iPhone, o aviso de instalar ficava por cima da pessoa. Agora vem depois da primeira tela, com o começo à vista.
5. "Seu treino está pronto" repetia o que foi pedido, mesmo quando o programa saía mais curto ou sem o grupo escolhido. Agora diz o que foi montado, com a mesma faixa de tempo da tela seguinte.
6. Com "reduzir movimento" ligado, o botão de pausa da abertura não fazia nada. Agora ele não aparece.
