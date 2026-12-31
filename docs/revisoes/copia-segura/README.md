# A cópia segura

31/12/2026. É a 3ª entrega da ordem da sessão de ideias (`docs/revisoes/ideias-2026-12`, ideia 5). **O Gustavo escolheu "Compartilhar pelo celular" em 31/12/2026**, com o botão, a conferência antes de trazer e o texto do aviso à vista no pedido.

![No celular: o lembrete do início, o fim do treino, guardar e trazer](feito-celular.png)

![No computador: o fim do treino e trazer uma cópia](feito-computador.png)

As fotos são do app, com uma pessoa fictícia.

## O que muda

| | Antes | Depois |
|---|---|---|
| Fim do treino | nada sobre cópia | "Faltam 2 treinos na sua última cópia" e "Guardar uma cópia" |
| Guardar, no celular | baixa um arquivo no próprio celular | abre o compartilhar: Drive, iCloud, WhatsApp |
| Guardar, no computador | baixa um arquivo | igual |
| Trazer uma cópia | trocava tudo sem dizer o que vinha | "Cópia de 28/10/2026, com 3 treinos. Neste aparelho: 3 treinos." antes do botão |
| Desistir no meio | não existia | a data da última cópia não muda |

## Os caminhos comparados

| Caminho | Por que não |
|---|---|
| Ligar ao Google Drive | pede login do Google e o cadastro do app lá; a permissão vence e pede novo toque |
| Conta e nuvem do app | o dado de saúde da família e dos amigos ficaria com o Gustavo |

## Decisões

- **O arquivo mandado é um `.txt`**, com o mesmo conteúdo do `.json`: o `.json` não está na lista de tipos que o navegador compartilha ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), lido em 31/12/2026). "Trazer uma cópia" aceita os dois.
- **Só em aparelho de toque.** No computador, o arquivo baixado serve melhor.
- **"Guardar antes" e "Guardar uma cópia antes"** (ao trazer e ao apagar) continuam baixando: ali a cópia precisa existir com certeza antes do passo seguinte.
- **"Confira se ela chegou":** o navegador conta que a pessoa escolheu um destino, e não que o arquivo chegou.
- **Depois de trazer uma cópia**, a data da última cópia passa a ser a dela, porque o aparelho tem o que está nela.
- Treino encerrado por sinal de alerta não mostra a cópia: a tela fica só com a orientação de segurança.
- O formato dos dados guardados não muda (versão 10). O cartão do lembrete saiu do pacote inicial para caber no limite de peso, que não mudou.

## A revisão independente

Quem revisou não escreveu o código. Nenhum achado grave.

| O que falhava | Agora |
|---|---|
| Se o arquivo do lembrete não baixasse, o início virava tela de erro | o início abre sem o lembrete |
| Dava para importar antes de a tela mostrar o que a cópia trazia | o botão só acende depois |
| Cópia com data no futuro dizia "tem todos os treinos" e calava o lembrete | conta todos os treinos |
| Exportar os dados que o app não leu contava como cópia dos de hoje | não conta |
| O treino em andamento, que se perde ao trazer, não aparecia | "e 1 em andamento" |
| Desistir não dizia nada | "A cópia não foi mandada" |

O teste antigo do arquivo inválido mudou num passo: o erro agora aparece ao escolher o arquivo, e o botão continua apagado.

## O que falta

- **Testar num iPhone e num Android de verdade.** Os testes usam um compartilhar de mentira.
- **Os termos** (feito em 31/12/2026, com o sim do Gustavo, na entrega de segurança; versão 2) ganharam a frase: "A cópia só sai do aparelho quando você a manda, para onde você escolher. Quem mantém o app não a recebe."
