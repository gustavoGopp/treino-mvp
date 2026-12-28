# Sessão de ideias, dezembro de 2026

Leitura de 10 minutos. Escrita em 28/12/2026. Nenhum código do app mudou. Trabalharam 17 agentes: 3 de pesquisa, 12 olhares separados (105 ideias) e 2 críticos, um para melhorar e um para derrubar.

**Como ler.** **[fato]** foi conferido no código, nos testes ou numa fonte. **[palpite]** ninguém testou. Esforço: P (pequeno), M (médio), G (grande). Todas custam R$ 0, menos onde está dito.

## A visão

O app diz o que buscar em cada série, conduz a dupla no ritmo certo e termina dizendo só o que mudou. A pessoa treina olhando pouco para o celular, vê que melhorou e não perde os dados. Não precisa de conta, de nuvem nossa nem de rede social.

## O que o dono respondeu (28/12/2026)

| Pergunta | Resposta |
|---|---|
| Para quem é | ele, a família e os amigos |
| O que faz largar | registrar dá trabalho; treino longo ou errado; não vê progresso; quase não usa ainda |
| O que vem primeiro | consertar a dor esquecida; depois, treino melhor |
| Gasto por mês | nada |
| Tempo da dupla | a tela conduz |
| Limites a rever | login e nuvem; app de loja ou relógio; nutrição, cardio, social |
| Quem junta os PRs | ele, sempre |

**O conflito.** Rever esses limites bate com o gasto zero e com o motivo de largar o app. A proposta:

| Limite | O que pesa | Proposta |
|---|---|---|
| Login e nuvem | cabe em planos grátis [fato], mas tira dado de saúde do aparelho e cria um serviço para manter | trocar por mandar a cópia para o Drive, o iCloud ou o WhatsApp da própria pessoa |
| App de loja e relógio | a loja cobra, e só ela dá contador na tela bloqueada do iPhone [fato] | manter fora enquanto o gasto for zero |
| Nutrição, cardio, social | nenhum resolve os quatro motivos de largar | manter fora; rever depois de 4 semanas de uso |

## As 10 melhores ideias

| # | Ideia | A cena | Esforço | Maior risco |
|---|---|---|---|---|
| 1 | **Meta do dia em números** | Você abre o supino e lê "Hoje: 10 kg. Busque 10, 10, 9. Última vez: 10, 9, 8" | M | a pessoa forçar a repetição; com dor, a meta some |
| 2 | **A tela conduz a dupla** | "Agora: tríceps. Depois: elevação lateral." Só descansa depois das duas | M | aparelho ocupado; por isso, "Fazer separado" |
| 3 | **O fim diz só o que mudou** | "Supino: 2 repetições a mais." Embaixo, só o que sobe; o resto numa linha | P | dia sem novidade; aí mostra só o que foi feito |
| 4 | **Carga que não sobe e volta** | Com halteres de 5 e 10 kg, o app diz quantas repetições faltam antes de tentar o 10 | P/M | muda uma regra de treino: pede exemplos e o sim |
| 5 | **Cópia no seu Drive, iCloud ou WhatsApp** | No fim do treino: "Faltam 12 treinos na sua última cópia. Guardar?" | P | o arquivo tem dado de saúde; a tela avisa |
| 6 | **Quatro semanas de uso, com três convidados** | Você treina e anota o que irritou; três pessoas fazem o primeiro treino na sua frente | sem código | ninguém anotar |
| 7 | **Preciso ir agora** | "Falta a remada: 2 séries, uns 4 min. Fazer e ir, ou ir agora?" | M | o treino curto virar o padrão |
| 8 | **Aparelho ocupado** | Você pula o supino; no fim, o app lembra: "Falta o supino. Fazer agora?" | P | atrapalhar a dupla |
| 9 | **Montar para os dias que você treina** | A oferta já existe, escondida na tela da semana [fato]; ela vai para o início | P | parecer cobrança |
| 10 | **Achar o aparelho** | Você mostra a tela ao instrutor: "Onde fica este aparelho?", com o nome grande | P | servir pouco para quem já conhece a academia |

**Como saber se ajudou.** 1 e 4: quantas vezes a carga volta logo depois de subir. 2 e 7: a diferença entre o tempo previsto e o real. 3: perguntar, no dia seguinte, o que muda no próximo treino. 5: abrir a cópia noutro celular. 6: 8 treinos em 28 dias. 8: exercícios pulados. 9: semanas completas. 10: se o convidado achou sozinho.

**Dois defeitos achados pelos críticos e conferidos [fato]:**
- A 1ª série abre com o número da **última** série do treino passado. Quem fez 10, 9, 8 começa vendo 8 (`Treino.tsx`, `RegistroSerie`).
- A regra que segura saltos grandes de peso tem um furo. Se a 1ª série passa 2 repetições do topo, outra regra (`progressao.carga-leve`) sobe a carga na hora, sem olhar o tamanho do salto. De 5 para 10 kg, basta um treino.

## As três melhores, desenhadas

São desenhos sobre a tela real, com pessoas e números fictícios. Nada disso está construído.

**1 e 3. A meta do dia e o fim do treino**

![Hoje, a meta do dia e o fim do treino](1-meta.png)

**2. A dupla.** A regra do app conta uns 15 segundos para trocar de exercício.

![Faça A, troque e faça B, descanse](2-dupla.png)

**5. A cópia**

![O pedido da cópia no fim do treino](3-copia.png)

## As três mais ousadas, com o menor teste

| Ideia | O menor teste | O que os críticos disseram |
|---|---|---|
| **Celular no chão ou voz no ouvido:** a tela, ou uma voz, conduz o treino inteiro | gravar um treino em áudio no próprio celular e usar duas vezes | voz é frágil no iPhone; a dupla com letras grandes já dá boa parte |
| **Dois amigos, um celular:** enquanto um faz, o outro descansa | treinar uma vez em dupla, anotando no papel | a carga de um pode virar sugestão do outro; muda os dados guardados |
| **Cofre com código:** cópia cifrada que volta com uma senha | perguntar a cinco pessoas se guardariam o código | perdeu o código, perdeu a cópia; tira dado do aparelho |

## O que tirar ou simplificar

- **A lista de "Manter"** no fim do treino: sai com a ideia 3.
- **"Mandar a minha semana" e "Pôr na agenda"** juntos no fim: ficar com um, depois de ver qual é usado.
- **O reconhecimento por foto:** está desligado e só funciona pagando. Proposta: tirar.
- **Novas animações e estilos do Boneco:** parar. São 171 exercícios.
- **O guia durante o treino:** duas abas em vez de quatro [palpite; ver com os convidados].
- **Os documentos:** a pasta de revisões tem 551 MB, quase toda de imagens antigas, e o README está desatualizado.

## As próximas entregas, em ordem

1. **Carga com motivo** (ideias 1, 3 e 4, e os dois defeitos). Aparece em todo exercício e responde a "não vejo progresso" e "treino errado".
2. **A dupla conduzida** (ideia 2). Faz o tempo prometido bater. Pesa menos do que parecia: só 15% dos dias medidos têm dupla, com uns 5 minutos a mais em média [fato].
3. **A cópia segura** (ideia 5). Precisa vir antes de alguém novo guardar treinos no app.
4. **Quatro semanas de uso, com três convidados** (ideia 6). Nada novo é construído nesse tempo, só conserto. Antes de convidar, falta o sim do dono: nenhum profissional revisou os textos de saúde.
5. **O dia que saiu do plano** (ideias 7, 8 e 9). Só se as quatro semanas mostrarem que faz falta.

O crítico mais duro deixou um aviso: "quase não uso" pode não ser falta de função. Os pedidos mais úteis até aqui, peso livre e corrigir série, vieram de treinar com o app.

## O que ficou de fora, e por quê

| Ideia | Motivo |
|---|---|
| A meta é o próprio botão de salvar | série não feita entraria como feita e subiria a carga; repetir já é 1 toque |
| Registrar o exercício inteiro de uma vez | o mesmo risco |
| Hora de sair, com cortes durante o treino | grande; o app já propõe ajustar o tempo depois de 3 treinos |
| Treino de estreia só para conhecer a academia | é regra nova, e o app já começa leve e abre o guia; volta se um convidado travar |
| Perguntar no dia seguinte se a dor passou | texto de saúde, que pede um profissional |
| Arquivo com ordens do fisioterapeuta | responsabilidade legal e risco de recado vencido |
| Testar dois exercícios por 6 semanas | com uma pessoa, não dá para concluir |
| Boneco que escurece com a semana | pode parecer medida de músculo ganho |
| Medalhas, sequência de dias e ranking | efeito pequeno que encolhe; sequência quebrada desanima |
| Academia pronta do amigo, por arquivo | boa, mas só quando houver dois no mesmo lugar |

## O que a pesquisa achou

Lido em 28/12/2026.

- **Concorrentes [fato].** O [Boostcamp](https://www.boostcamp.app/features/auto-progression) já mostra alvo e sobe a carga, no plano pago. O [Hevy](https://apps.apple.com/app/id1458862350) ganhou, entre agosto e dezembro, academia preenchida sozinha e aviso de estagnação. O [Strong](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577) mostra o descanso na tela bloqueada. No Brasil, [MFIT](https://apps.apple.com/BR/app/id1283273690) e Tecnofit dependem de um personal ou da academia; o [Smart Fit](https://apps.apple.com/BR/app/id1308265270) deixou montar o próprio treino em dezembro.
- **Reclamações [relato, amostra pequena].** Carga sugerida absurda e cobrança surpresa no [Fitbod](https://www.trustpilot.com/review/fitbod.me); treinos perdidos no Boostcamp em 2023.
- **Hábito.** Acompanhar o próprio progresso ajuda a cumprir metas ([Harkin 2016](https://doi.org/10.1037/bul0000025), 138 ensaios, d = 0,40; não é só treino; lido no resumo). Num estudo com 61 mil sócios de academia, um prêmio de centavos por voltar depois de faltar aumentou as idas em 27% durante o programa ([Milkman 2021](https://doi.org/10.1038/s41586-021-04128-4)); não prova que uma mensagem faz o mesmo. Escolher dia e hora teve efeito misto.
- **Dupla.** Economiza tempo com ganho de músculo parecido (moderada; já está em `regras.md`). Num estudo de 10 semanas, a força da puxada cresceu 5,2 kg menos ([Iversen 2024](https://doi.org/10.1519/JSC.0000000000004819), lido no resumo).
- **Web [fato].** No iPhone não há contador na tela bloqueada nem vibração. [Compartilhar arquivo](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) funciona, mas o formato `.json` precisa de teste no aparelho.
- **Código aberto.** [Liftosaur](https://github.com/astashov/liftosaur) e [wger](https://github.com/wger-project/wger) têm licença AGPL-3.0: dá para aprender com eles, e copiar código obrigaria a abrir o app. [free-exercise-db](https://github.com/yuhonas/free-exercise-db) é de domínio público, menos as imagens, de origem incerta.
- **IA.** Só paga por uso; a faixa grátis do [Gemini](https://aistudio.google.com/docs/pricing) usa o conteúdo para melhorar o produto, o que não serve para dado de saúde. Com gasto zero, fica de fora.

**Não deu para descobrir:** queixas no Reddit (não abriram); queixa de tempo que não bate nos concorrentes; se amigo de treino aumenta a adesão (não achamos meta-análise); se o app instalado no iPhone começa vazio.
