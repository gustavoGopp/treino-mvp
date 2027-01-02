# Entrar com Google

01/01/2027. O Gustavo pediu um login para usar o app em mais de um aparelho. Escolheu "Entrar com Google" e aprovou, no cartão, o texto da autorização e a data da última mudança de cada parte nos dados guardados.

![No celular: a abertura, Ajustes, a autorização e depois de entrar](telas-celular.png)

![No computador: as mesmas telas](telas-computador.png)

As fotos são do app, com uma pessoa fictícia e um Google simulado.

## Como funciona

- **Entrar:** a pessoa lê e aceita o texto, e o Google pede só a pasta do app no Drive. No iPhone com o app instalado, a volta do Google cairia no Safari, que não divide nada com o app; ali a entrada é por um código digitado na página do Google.
- **Por onde passam os dados:** do aparelho direto para o Google. A função `api/google.ts` só troca e renova a permissão. Ela guarda a permissão que dura cifrada num cookie que a página não lê, e nada no servidor.
- **Quando atualiza:** ao abrir, ao voltar ao app, quando a internet volta e 3 segundos depois de uma mudança. Com um treino aberto, espera ele terminar.

## Como dois aparelhos se juntam (`src/features/google/juntar.ts`)

| O quê | O que vale |
|---|---|
| Treinos terminados | ficam os dos dois; só sai o que a pessoa apagou |
| O mesmo treino corrigido | a que terminou mais tarde; empatadas, a correção mais nova |
| Cadastro, programa, locais | a mudança mais recente de cada parte |
| Saúde e "O que evitar", mudados depois de os aparelhos ficarem iguais | o novo |
| Saúde e "O que evitar" que discordam sem um ter visto o outro | o mais cauteloso (`domain/triagem/juntar.ts`; as duas listas somadas) |
| Programa montado para outra saúde ou outro "O que evitar" | é montado de novo |
| Treino aberto e jeito da tela | só do aparelho |

Cada parte ganhou a data da última mudança (`mudou`, versão 14; `storage/carimbo.ts`). O que mudou antes de haver datas perde para o que mudou depois.

## O que protege de perder treino

- Nada é trocado sem juntar antes, e a gravação recomeça se o outro aparelho gravou no meio.
- O Drive guarda como estava em cada um dos últimos 7 dias de uso, e dá para voltar a um deles.
- Dado de uma versão mais nova do app, ou que não abre, nunca é trocado.
- Treinos dos dois lados e nenhum em comum: o app pergunta se são da mesma pessoa.
- Antes do primeiro encontro, o aparelho guarda uma cópia de como estava.
- Com o "Desfazer" de uma troca na tela, nada vai ao Drive: um arquivo errado, desfeito na hora, não chega aos outros aparelhos.
- Outra aba com dados que esta não viu, ou dados que o app não conseguiu ler: nada vai nem vem.
- Quem refez o cadastro num aparelho novo, sem treinar, fica com o programa de quem já treinava; as respostas de saúde dadas ali contam.

## Ligar

O botão só existe na produção e com as quatro variáveis `GOOGLE_*` na Vercel (`.env.example`). O endereço de volta cadastrado no Google é `https://treino-mvp-sigma.vercel.app/api/google`. O cadastro precisa estar "Em produção" no Google: em teste, a permissão vence em 7 dias.

## O que falta ver com o Google de verdade

- Se a entrada pelo navegador e a por código abrem a mesma pasta do Drive. São dois clientes do mesmo cadastro, e o Google não diz isso por escrito.
- O iPhone com o app instalado.
- Dois aparelhos reais ao mesmo tempo.

## A revisão independente

Quem revisou não escreveu o código. Achou cinco defeitos graves, todos consertados, cada um com teste: o cadastro de um aparelho sem treino tomava o lugar do de quem já treinava; o "O que evitar" de um aparelho sumia; um treino encerrado por alerta podia perder para uma correção; um arquivo errado, mesmo desfeito, voltava do Drive; e começar um treino fazia o programa velho parecer novo. Os quatro médios (abas abertas, treino descartado que voltava, exercício novo lido por app antigo, dado local ilegível) e os quatro leves também foram consertados. Na segunda leitura apareceu mais um grave, criado por um dos consertos: ligar um aparelho novo apagava o que o antigo tinha mudado sem internet. Consertado e testado, com mais três menores.

**O que fica:** quem importa o arquivo errado e sai de Ajustes sem desfazer leva os treinos dele para todos os aparelhos. Quem cria um local em cada aparelho, os dois sem internet, fica só com a lista de locais mais recente. A outra continua nos dias guardados.
