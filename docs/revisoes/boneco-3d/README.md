# A pessoa em 3D no app (01/01/2027)

Entrega separada, em cima do visual novo do treino. Como funciona, licenças e como mexer: [`docs/animacao-3d.md`](../../animacao-3d.md).

![No celular](feito-celular.png)

## O que mudou

| | Antes | Agora |
|---|---|---|
| Série, "Como fazer" e guia | desenho do Boneco | pessoa em 3D, que gira com o dedo na tela ampliada |
| Ângulos | os que o desenho tinha | Diagonal, Lado, Frente e Costas |
| Músculos | formas pintadas no desenho | corpo inteiro por dentro, com o músculo do exercício aceso e com nome |
| Listas e troca | desenho feito na hora | imagem pronta do exercício |
| Estilo do Boneco | Manequim, Pessoa | 3D (padrão), Manequim, Pessoa |

Nada mudou nos dados guardados, nas regras de treino nem nos textos de segurança. Nos termos entrou só o crédito das licenças.

## Defeitos achados e consertados antes do PR

| Achado | Conserto |
|---|---|
| Em 58 exercícios a aba Erros mostrava o movimento certo: o texto e o motor dão ids diferentes ao mesmo erro | o erro é achado pelo título, com teste nos 171 |
| O movimento da abertura em T deitada virava texto dentro do JavaScript, e a política de segurança barraria | arquivos `.bin` ficam sempre à parte |
| Computador sem placa de vídeo recebia o 3D calculado no processador | a placa falsa é reconhecida pelo nome, e fica o desenho |
| O palco piscava ao trocar de tamanho | redesenha na mesma hora |
| Quatro demonstrações de erro saltavam de posição e duas davam um tranco | o salto virou movimento |

## Revisão por quem não escreveu o código

Nenhum achado grave. Quatro médios e cinco leves, todos consertados.

| Achado | Conserto |
|---|---|
| "Voltar à posição inicial" congelava o desenho no meio do movimento | redesenha quando o instante muda (com teste) |
| Se o sistema tirasse a placa de vídeo com o palco fora da tela, a volta mostrava um palco vazio | o palco perdido é esquecido na hora (com teste) |
| Rede parada deixava só a imagem, sem o desenho de reserva | prazo de 12 s (com teste) |
| Sem rede, o link da licença do three.js abria o app | a licença vai junto na instalação |
| O corpo baixado antes de o app se instalar não ficava guardado | o treino confere e guarda |
| Movimento reduzido ainda girava a câmera | troca de ângulo sem giro |
| A memória crescia a cada troca de tela | o que já foi montado é reaproveitado |
| Os termos mudaram e a versão não | versão 3 |

## O que não foi testado

- Nenhum celular de verdade: fluidez, bateria e aquecimento. A conferência foi no Chromium, em tamanho de celular, sem placa de vídeo.
- Safari do iPhone.
- A técnica é a do motor, que já estava no app; nenhum profissional a reviu nesta entrega.
