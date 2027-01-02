# Devlog

Diário do desenvolvimento em público. Uma entrada por marco.

---

## M0: Fundação (29/10/2026)

**O que mudou**
- Projeto criado com Vite + React + TypeScript, instalável como app (PWA), em pt-BR.
- Qualidade automática: lint, checagem de tipos, testes unitários (Vitest) e testes no navegador simulando um celular (Playwright). Tudo roda no CI a cada push.
- Teste de privacidade: o CI falha se qualquer dado pessoal, foto ou segredo for versionado.
- O guia de execução original (25 animações, 4 treinos) entrou em `referencia/` como ponto de partida. O QA dele continua passando: **0 falhas de IK** em todos os exercícios e erros.
- Plano do MVP aprovado em `docs/PLANO-MVP.md`, com regras do projeto em `CLAUDE.md` e licença "todos os direitos reservados".

**Decisões**
- **Vite em vez de Next.js.** O app roda inteiro no celular. O único serviço no servidor é enviar a foto para a IA, então montar páginas no servidor seria complexidade sem ganho.
- **Sem login no MVP.** Os dados ficam no aparelho (LGPD: dado de saúde é sensível), com exportação em JSON.
- **Etapa de pesquisa antes das regras (M0-R).** Antes de codar o gerador, cada regra de treino vai ser levantada com fonte e nível de evidência.

**No ar**
- Produção: https://treino-mvp-sigma.vercel.app (deploy automático a cada push na `main`, com pré-visualização em cada PR).
- CI verde na primeira rodada: https://github.com/gustavoGopp/treino-mvp/actions/runs/40935289634

**Imagens:** `img/m0-inicio.png` (o app vazio) e `img/m0-guia-original.png` (o guia que vai ser migrado).

**Rascunho de post para o LinkedIn**
> Comecei a construir em público um app de treino para quem treina com o que tem: academia de prédio, casa, academia pequena.
>
> A origem: mandei fotos da academia do meu prédio para o Claude, ele identificou os equipamentos, montou um programa de hipertrofia baseado em evidência e criou um guia animado de execução. Funcionou tão bem que virou projeto.
>
> Hoje foi o marco zero: projeto criado, testes automáticos e uma regra que me orgulha: o CI quebra se algum dado pessoal for parar no repositório.
>
> Duas decisões que valem para qualquer produto:
> 1. O treino sai de regras testáveis, não de texto livre de IA. A mesma entrada sempre gera o mesmo treino.
> 2. Antes de escrever as regras, vem uma etapa de pesquisa com fonte e nível de evidência em cada uma.
>
> Próximo passo: a pesquisa. Sigo contando por aqui.

---

## M0-R: Pesquisa (29/10/2026)

**O que mudou**
- `docs/pesquisa/` com 8 blocos (volume, intensidade, progressão, seleção, equipamento limitado, tempo, segurança, técnica), a tabela `regras.md` (77 regras com valor por nível, selo de evidência e fonte) e a bibliografia `fontes.md` (114 fontes).
- Um teste no CI garante que nenhuma regra fica sem selo ou fonte e que toda fonte citada está na bibliografia.
- Anexo de auditoria do programa de referência: o que se confirma, o que ajustar, o que muda. Nada é alterado sem aprovação.
- As divergências do guia foram resolvidas sem mexer nas animações: o texto do programa passa a seguir o guia na remada baixa (polia na altura do umbigo) e aceita as três pegadas na barra fixa.

**Decisões**
- **Selos honestos.** Das 77 regras, só 5 têm evidência robusta; 47 são consenso de treinadores. O app vai mostrar isso para quem usa, em vez de vender certeza.
- **Verificação pendente.** A rede desta sessão bloqueou PubMed e editoras, então as fontes foram conferidas por busca. 52 das 114 seguem marcadas "NÃO VERIFICADO" até a leitura do texto completo.
- **BFR fica fora**, porque pressupõe supervisão. Se aparecer sinal cardiovascular, o app encerra a sessão e orienta procurar o SAMU (192).

**Imagem:** não houve tela nova neste marco. O "visual" é a tabela de `docs/pesquisa/regras.md`.

**Rascunho de post para o LinkedIn**
> Antes de escrever uma linha do gerador de treino, fiz a pesquisa: 8 temas, 114 fontes e 77 regras, cada uma com um selo de evidência.
>
> A parte mais interessante foi descobrir o quanto a ciência *não* sabe:
> • Só 5 das 77 regras têm evidência robusta (volume semanal e proximidade da falha, por exemplo).
> • 47 são consenso de treinadores: progressão de carga, readaptação depois de uma pausa, deload.
> • Algumas "verdades de academia" não têm estudo nenhum, como a altura certa da polia numa remada.
>
> A decisão de produto: o app vai mostrar o selo de cada recomendação. Quem treina merece saber o que é ciência e o que é prática razoável.
>
> E quando a evidência é fraca, o app avisa em vez de inventar.

---

## M1: Motor de animação no app (29/10/2026)

**O que mudou**
- O motor do guia (um HTML de ~1.800 linhas) virou módulos TypeScript em `src/engine/`: matemática, esqueleto com IK, desenho, cena e **um arquivo por exercício** (26).
- Os textos dos exercícios (setup, execução, amplitude, respiração, cues, checklist, erros) saíram do código e foram para `src/conteudo/exercicios/*.json`, com validação em zod.
- Nova tela **`/guia/:id`** no app, com a mesma interface do guia: treinos, palco animado, fases e respiração, vistas, modos Técnica/Erros/Músculos/Trajetória, cues, checklist e detalhes.
- Três redes de segurança no CI:
  1. **Equivalência do motor:** 4.968 quadros (26 exercícios × vistas × modos × erros × 24 tempos) geram o mesmo SVG, caractere por caractere, que o guia original. O IK continua com 0 falhas.
  2. **Regressão visual:** o palco do app é comparado com o guia original (que serve de referência) em 208 situações, com **0 pixel de diferença**.
  3. **Conteúdo:** todo exercício animado tem texto, e todo erro animado tem título e descrição.

**Decisões**
- **Port mecânico, gerado por script** (`scripts/extrair-motor.mjs`), em vez de reescrever à mão. Reescrever é onde entram regressões; gerar por script deixa a mudança auditável e repetível.
- **A equivalência roda no Chromium, não no Node.** O Node usa outra versão do motor JavaScript, e algumas funções matemáticas diferem no último bit (15ª casa decimal). Isso mudava 9 quadros isolados. Testar no mesmo motor que gerou a linha de base elimina o falso alarme.
- **A remada baixa e a barra fixa ficam como estão nas animações**, conforme a pesquisa do M0-R. Só o texto do programa de referência muda, e isso fica para o M2.
- O temporizador de descanso volta no M5, junto com a tela de treino.

**Imagem:** `img/m1-guia.gif` (supino inclinado no app, modo Técnica).

**Rascunho de post para o LinkedIn**
> Migrar código sem quebrar nada: como tirei um motor de animação de um HTML de 1.800 linhas e coloquei num app, sem mudar um único pixel.
>
> 1. Antes de mexer, fotografei o original: 4.968 quadros, cada um guardado como uma "impressão digital" (hash).
> 2. Um script fez a migração mecânica. Ninguém reescreveu à mão, então não entrou nenhum "aproveitei e melhorei".
> 3. Um teste compara cada quadro novo com a impressão digital do original. Hoje o resultado é 4.968 de 4.968, e 0 pixel de diferença nas 208 telas comparadas.
>
> A surpresa: o mesmo código dava resultados diferentes no Node e no Chrome na 15ª casa decimal. O teste pegou isso no primeiro dia.
>
> Agora o guia animado é peça do app, e qualquer mudança futura na animação passa por essa rede de segurança.

---

## M2: O gerador de programa (29/10/2026)

**O que mudou**
- **Taxonomia de equipamentos** (25 itens) e **capacidades** derivadas do inventário. "Polia alta" vale tanto para a polia simples regulável quanto para a estação dupla. O app também calcula as cargas de halter possíveis com as anilhas disponíveis.
- **Biblioteca de 73 exercícios**, em dados validados. Os 25 que têm animação apontam para o guia; os outros aparecem como cartão de texto.
- **Regras:** `src/domain/regras/regras.json` é gerado direto de `docs/pesquisa/regras.md`, e um teste falha se os dois saírem de sincronia. Cada decisão do gerador guarda o id da regra que a justifica, com selo e fontes.
- **Gerador determinístico:** escolhe a divisão pelos dias, filtra por equipamento, nível e dor, escolhe os exercícios por padrão de movimento, distribui o volume (série indireta = meia série; teto por sessão), ordena, prescreve, corta para caber no tempo e monta a readaptação.
- **Triagem** no estilo do PAR-Q+ (qualquer "sim" bloqueia até a pessoa confirmar a liberação), escala de dor e sinais de alerta.
- **Progressão:** dupla progressão, incrementos (halter, placa de polia, escada de peso do corpo), salto grande, carga leve demais, estagnação e semana leve só sugerida.
- **Testes:**
  - 4 personas fictícias com snapshots;
  - 432 combinações de perfil × inventário testadas por propriedade (determinismo, equipamento, dor, complexidade, tempo, volume, porquê);
  - cobertura mínima de 90% no CI (hoje 99,8% das linhas).
- O programa de referência recebeu os ajustes aprovados da auditoria do M0-R.

**Resultado no caso real** (teste privado, fora do git): **25 de 25 exercícios** iguais ao programa montado à mão. A diferença de séries semanais por grupo ficou entre −2 e +2.

**Decisões**
- **Modelos de divisão como dados**, com preferências por vaga (ex.: "inclinado" na primeira vaga de peito). A escolha é auditável e fácil de testar.
- **Semana leve nunca automática**, como definido no escopo do MVP.
- **Ordem da sessão:** multiarticulares primeiro e, dentro de cada tipo, os grupos prioritários primeiro. Por isso, nos dias de pernas de quem prioriza superiores, a rosca vem antes da panturrilha. A pesquisa mostra que a ordem quase não muda a hipertrofia.
- **Tela `/dev/gerador`** para inspecionar o resultado. Ela só existe em desenvolvimento e não vai para o site publicado.

**Imagem:** `img/m2-gerador.png` (tela de inspeção: cada decisão com o seu selo de evidência).

**Rascunho de post para o LinkedIn**
> Quando o gerador de treino ficou pronto, rodei com o meu caso real: as fotos da academia do meu prédio e o meu perfil. Ele chegou nos mesmos 25 exercícios do programa que eu tinha montado à mão com o Claude, com diferença de no máximo 2 séries por grupo muscular.
>
> E sem usar IA para gerar o treino. São regras, dados e testes:
> • 73 exercícios, cada um com o equipamento que exige;
> • 77 regras, cada uma com um selo de evidência (só 5 são "robustas");
> • 432 combinações de perfil e equipamento testadas automaticamente: o mesmo pedido sempre gera o mesmo treino, ninguém recebe exercício para um equipamento que não tem, e ninguém com dor no joelho recebe exercício que carrega o joelho.
>
> Cada escolha no programa vem com o "porquê" e o selo da regra. A IA fica com o que ela faz melhor: reconhecer os equipamentos na foto.

---

## M2.1: Ajustes da revisão independente (30/10/2026)

Uma sessão separada, sem o contexto de quem escreveu o código, revisou três pontos do M2. Ela leu o código e a pesquisa, rodou os testes e fez experimentos próprios. O relatório está em `revisoes/2026-10-30-revisao-m2.md`. As quatro recomendações foram aprovadas e aplicadas:

1. **Ordem da sessão.** A ordem gerada estava boa, mas o texto da regra `ordem.sessao` descrevia outra. A regra agora diz o que o código faz: multiarticular → prioridade → modelo de divisão → core por último. Um teste de propriedade garante isso.
2. **Cortes de tempo que respeitam a prioridade.** Antes, a Ana (que prioriza pernas) recebia o mesmo volume com ou sem prioridade. Agora há um piso por músculo (prioritário: mínimo do nível; demais: 4, contando também a meia série indireta). Os cortes começam pelos não prioritários, e o passo "menos exercícios" voltou a funcionar. O app avisa, músculo por músculo, o que ficou abaixo da meta e se a causa é tempo ou equipamento. A panturrilha ganhou uma 2ª vaga nos modelos de 2 e 3 dias, e o aquecimento ficou mais realista. Resultado da Ana em quadríceps, posteriores, glúteos e panturrilha: de 6/6/6/4 para 8/6/7/6.
3. **Escolhas calculadas.** Quando o programa não atinge as metas ou não cabe no tempo, `opcoesDeAjuste` testa "+1 dia", "+15 min" e "um grupo prioritário a menos" e mostra só o que melhora. A tela fica para o M3.
4. **Regressão visual determinística.** O falso alarme vinha da rasterização do Chromium, que não é determinística. Agora ela roda num fio só, sem novas tentativas, com trace e artefato quando falha. Foram 78 de 78 testes em 3 rodadas locais (624 quadros), com 0 pixel de diferença.

A revisão também achou um defeito real: um corte de séries numa remada podia derrubar o deltoide posterior, que recebe volume indireto, abaixo do piso. Está corrigido e coberto por teste.

**Caso real** (teste privado): continua com 25/25 exercícios e diferença de ±2 séries por grupo.

---

## M3: Onboarding, inventário e programa (31/10/2026)

**O que mudou**
- **As primeiras telas de verdade.** A pessoa sai da primeira abertura com o programa pronto em 6 passos: boas-vindas e aviso, triagem, experiência, rotina, equipamento e restrições.
- **Triagem** com as 9 perguntas próprias do app. Qualquer "sim" pausa o programa automático e mostra o motivo; a pessoa só segue se confirmar que foi avaliada e liberada (o app guarda só a data, nada sobre o profissional). "Sim" apenas na pergunta osteoarticular pede as regiões e tira do programa os exercícios que as carregam.
- **Nível** calculado por uma função nova em `src/domain/nivel/` (tempo de treino contínuo, pausa e confiança na técnica). Na dúvida, para baixo; a pessoa pode baixar o nível, nunca subir.
- **Inventário por cartões com desenho** dos 25 itens, em 7 categorias, com os atributos que mudam a prescrição (faixa e passo dos halteres, anilhas, polia regulável, banco que declina, elásticos). Nada vem pré-preenchido. A foto ficou com o lugar reservado para o M4.
- **Tela do programa:** divisão, dias, séries × repetições, RIR, descanso, minutos estimados, fases, avisos de meta por músculo, alternativas, o "porquê" de cada decisão com o selo de evidência e o link para o guia animado (ou o cartão "animação em breve").
- **Ajustes calculados na tela.** Quando o programa fica abaixo da meta ou passa do tempo, a pessoa vê as opções ("4 treinos de 50 min", "3 treinos de 65 min"…) com o que cada uma resolve. Nenhuma vem pré-selecionada; escolher uma gera o programa de novo.
- **Dados no aparelho:** IndexedDB com esquema versionado, migração testada e pedido de armazenamento persistente. Exportação e importação em JSON, com validação; um arquivo inválido não altera nada.
- **Acessibilidade:** Lighthouse 100 em acessibilidade nas 8 telas (celular), alvos de toque de 44 px ou mais, foco visível, rótulos sempre visíveis e `prefers-reduced-motion`. Um token de cor novo para links resolveu o único problema de contraste sem mexer no guia (que continua com 0 pixel de diferença).

**Decisões (com pesquisa)**
As 8 perguntas do plano foram respondidas por pesquisa, não por preferência. O documento está em `pesquisa/09-decisoes-m3.md`. Duas recomendações mudaram:
- **Sem exemplo dentro do campo.** Testes da Nielsen Norman Group mostram que o placeholder some ao digitar e atrapalha; o exemplo virou texto de ajuda acima do campo.
- **Nenhum ajuste pré-selecionado.** Numa meta-análise com 58 estudos, a opção pré-marcada é escolhida bem mais vezes; pré-marcar seria decidir pela pessoa.

E um alerta registrado no backlog: a nossa triagem é mais rígida que o PAR-Q+ oficial, que faz perguntas de acompanhamento antes de encaminhar. Cerca de 28% dos adultos das capitais têm hipertensão diagnosticada (Vigitel 2023), e todos cairiam no bloqueio.

**Decisão do Gustavo:** todos os exercícios terão animação. A pesquisa apoia: numa meta-análise de 26 estudos, a animação ensinou movimento melhor que imagens paradas, com vantagem maior em tarefas motoras. Os 48 exercícios que faltam entram no próximo marco, em 4 lotes revisados.

**Defeitos que os testes pegaram antes de você ver**
- Depois de importar, o app dizia "há uma versão nova do seu programa" sem mudança nenhuma: o zod devolve as chaves em outra ordem. A comparação agora ignora a ordem.
- Ao recarregar, os formulários abriam vazios porque liam o estado antes do IndexedDB terminar. As telas agora só aparecem depois da carga.

**Ajustes depois da revisão do Gustavo (31/10)**
- **Pausa sem contar semanas.** "Há quantas semanas está sem treinar?" virou 4 opções de um toque (treinando, ~2 semanas, 3 semanas a 6 meses, mais de 6 meses), alinhadas aos limites de readaptação e de nível. Um teste garante o alinhamento.
- **Equipamento por desenho.** Os 25 itens viraram cartões com um desenho simples, para quem não sabe o nome do aparelho. Os detalhes são por toque: valores comuns de halter e manopla (com "Outro"), anilhas com contador de pares por peso, manoplas e elásticos com um toque.
- **Treino direto ao ponto.** A tela do programa abre no treino: abas por dia e um cartão por exercício com a imagem do guia (no modo músculos), séries × repetições em destaque e descanso. Tocar no cartão abre o guia animado. Ajustes viram uma faixa com "Ver opções"; avisos, porquês e volume ficam em "Sobre o programa".

**GIF:** `img/m3-jornada.gif` (a persona fictícia Ana, do zero ao programa).

**Rascunho de post para o LinkedIn**
> Até ontem, o app de treino que estou construindo em público tinha um "cérebro" (77 regras com fonte, 73 exercícios, 432 combinações testadas) e nenhuma tela. Hoje ele ganhou as primeiras telas: em 6 passos, a pessoa sai com um programa de hipertrofia montado só com o equipamento que tem.
>
> Antes de desenhar, pesquisei cada decisão de interface como pesquiso as de treino. Duas coisas mudaram por causa disso:
> • nenhum campo traz exemplo dentro dele, porque testes com usuários mostram que isso atrapalha mais do que ajuda;
> • quando o programa não cabe no tempo, o app mostra as opções ("4 treinos de 50 min" ou "3 de 65 min"), mas não marca nenhuma. A opção pré-marcada é escolhida muito mais vezes, e a decisão tem que ser de quem treina.
>
> Tudo fica no celular da pessoa. Sem login, sem servidor, com exportação em um arquivo.

---

## Animações novas: a primeira (01/11/2026)

- **Remada unilateral com halter apoiada no banco**, a primeira animação criada depois do guia original. Ela aparece nos 3 dias do programa da Ana. Tem ficha de técnica com fontes (`pesquisa/animacoes/remada-unilateral.md`), 2 vistas, 3 erros e 0 falhas de cinemática. O Gustavo aprovou.
- **Processo para as próximas 47** (`pesquisa/animacoes/README.md`): pesquisa → poses → verificação automática → folha de contatos (`node scripts/folha-animacao.mjs <id>`) → aprovação → linha de base.
- **Animações aprovadas ficam congeladas.** A regressão do motor ganhou uma linha de base para as animações novas (`tests/visual/linha-de-base/novas.json`). Uma animação no motor sem linha de base aprovada faz o CI falhar.

**Imagem:** `img/anim-remada-unilateral.png` (folha de contatos).

---

## M5: Treinar com o app (01/11/2026)

**O que mudou**
- **Treino do dia.** O programa abre no próximo treino da rotação (A → B → C), com o botão "Começar o treino". A tela mostra a prescrição da semana em que a pessoa está (na fase de aprendizado, menos séries e RIR 3–4).
- **Um exercício por vez**, com a imagem do guia, a meta (séries × repetições × RIR), o lembrete de aquecimento no primeiro multiarticular de cada região e o link "Ver como fazer".
- **Registro de cada série com um toque:** carga conforme o equipamento (só as cargas de halter que o inventário permite; placa na polia; degrau da escada no peso do corpo e no elástico), repetições com − e + e RIR em 5 botões. A série seguinte já vem com os valores da anterior.
- **Temporizador de descanso** portado do guia original: começa sozinho depois da série, com bipes, vibração, ±15 s e pedido de tela ligada. Conta pelo horário de término, então continua certo se o celular bloquear.
- **"Senti algo":** dor no peito, falta de ar, tontura ou batimento irregular encerram o treino e orientam ligar para o SAMU (192). Dor articular aguda, formigamento ou perda de força encerram o exercício e oferecem a alternativa. A nota de dor segue a escala de 0 a 10. O app não diagnostica.
- **Trocar exercício** (equipamento ocupado ou dor) vale só para aquela sessão, e o histórico guarda o que de fato foi feito.
- **Fim do treino:** resumo e, para cada exercício, a sugestão da próxima vez (subir, manter, reduzir, voltar ou estagnado), com o motivo e a regra. No treino seguinte, a carga sugerida aparece no topo.
- **Dados:** o histórico entra no estado salvo (esquema versão 2). Foi a primeira migração real (da versão 1 para a 2), com teste. O treino em andamento sobrevive a fechar o app.
- **Testes:** 219 unitários; 5 E2E novos (sessão completa, retomar treino, troca, dor > 5, dor no peito). Lighthouse com acessibilidade 100 nas telas do treino.

**Decisões (com pesquisa, em `pesquisa/10-decisoes-m5.md`)**
- Rotação em vez de dia fixo da semana: o que importa é o volume semanal e treinar cada músculo ~2x por semana, não o dia exato.
- A dica de RIR avisa que as pessoas costumam subestimar a reserva em ~1 repetição, mas o app não corrige o número sozinho.
- Na primeira sessão de cada exercício, o app não sugere carga. O peso inicial sugerido vai para o replanejamento depois do M4.

**GIF:** `img/m5-treino.gif` (a Ana registra duas séries, descansa e vê o resumo).

**Rascunho de post para o LinkedIn**
> O app de treino agora serve para treinar. Abro o treino do dia, vejo o exercício com a animação, marco carga, repetições e quantas ainda conseguiria fazer, e o descanso começa sozinho, com bipe e vibração.
>
> No fim, cada exercício recebe a sugestão da próxima vez: subir a carga, manter ou reduzir, sempre com o motivo e a regra. A regra principal é a dupla progressão: primeiro as repetições sobem; quando todas as séries chegam ao topo da faixa por 2 treinos seguidos, a carga sobe.
>
> E tem um botão "Senti algo". Dor no peito ou tontura encerram o treino e orientam ligar para o 192. Dor numa articulação encerra só aquele exercício e oferece uma alternativa. O app não diagnostica, mas também não deixa ninguém "treinar com dor 7".

---

## M4: Foto do equipamento (01/11/2026)

**O que mudou**
- **Reconhecer pela foto.** Na tela do equipamento, a pessoa digita o código de convite e escolhe até 5 fotos. O app mostra o que encontrou, com o motivo ("foto 1, no batente"), e a pessoa responde "Tenho" ou "Não tenho" para cada item. Só entra na lista o que ela confirmar; a lista por desenhos continua lá.
- **Privacidade no aparelho.** Antes de sair do celular, cada foto é reduzida para no máximo 1.568 px e regravada como um JPEG novo, o que descarta os metadados (câmera, data e GPS). Um teste monta uma foto com GPS e confere que o que chega ao servidor não tem esses dados.
- **Uma função no servidor** (`api/vision.ts`): confere o convite, o limite por aparelho e por IP e o tamanho das fotos; chama o Claude com saída estruturada (só os 25 ids da taxonomia são possíveis); valida a resposta de novo e devolve as sugestões. Não guarda nada, e o log não leva imagem. Se o modelo recusar, a API refaz o pedido em outro modelo; se mesmo assim falhar, o app volta para a lista.
- **Testes:** validação da resposta do modelo, regras do pedido (convite, limite, formato, erros), EXIF fora da foto, fluxo completo com a API simulada e a garantia de que a chave não aparece no código do navegador.
- **Eval pronto para rodar** (`npm run eval:visao`): mede recall, precisão, falsos positivos graves, custo e tempo dos modelos Haiku 5.5, Sonnet 5.5 e Opus 5.5 com as fotos e o gabarito de `privado/`.

**Decisões (em `pesquisa/11-decisoes-m4.md`)**
- 1.568 px no lado maior: menos tokens por foto e 5 fotos cabem no limite da função. Os modelos mais novos aceitam até 2.576 px; o eval pode medir se ajuda a ler os números dos halteres.
- Modelo padrão: Opus 5.5, trocável por variável de ambiente. Pelo plano, fica o mais barato que atingir recall ≥ 85% e precisão ≥ 90%; a escolha sai do eval.
- O limite diário fica na memória da função, o que basta para o beta fechado com convite. Antes de abrir o beta, ele vai para um contador compartilhado (anotado no backlog).

**Imagem:** `img/m4-foto.png` (sugestões da foto com "Tenho / Não tenho"; persona fictícia e API simulada).

**Para funcionar em produção (depende do Gustavo):** cadastrar `ANTHROPIC_API_KEY` e `CONVITES` na Vercel, definir o teto de gasto no console da Anthropic e rodar o eval com as fotos reais. Até lá, a foto responde "ainda não está configurado" e a lista funciona normalmente.

**Rascunho de post para o LinkedIn**
> Agora dá para tirar foto da academia e o app sugere os equipamentos. Mas ele só sugere: cada item aparece com o motivo ("foto 1, no batente") e a pessoa responde "tenho" ou "não tenho". Nada entra no treino sem confirmação.
>
> E a foto sai do celular sem a localização. Antes do envio, o app redesenha a imagem e grava um arquivo novo, o que apaga os dados de câmera, data e GPS. Escrevi um teste que monta uma foto com GPS e confere que o servidor nunca recebe essa informação.
>
> Próximo passo: medir o acerto com as fotos reais da academia e escolher o modelo mais barato que acerta pelo menos 85% dos equipamentos sem inventar o que não existe.

---

## Animações: lote 1 aprovado (01/11/2026)

O Gustavo aprovou mais 5 animações: **panturrilha no chão, abdominal no chão, rosca alternada, tríceps francês com halter e stiff unilateral**. Com a remada unilateral, são 6 animações novas, todas com 0 falhas de cinemática e congeladas na regressão visual (`tests/visual/linha-de-base/novas.json`). Agora a persona Ana tem animação em quase todos os exercícios do programa. As fichas com as fontes estão em `pesquisa/animacoes/`, e três estudos foram conferidos no PubMed (Maeo 2023, Kassiano 2023 e 2025).

---

## Replanejamento (01/11/2026)

Uma sessão de estudo, sem código novo, revisou o projeto inteiro. Ela usou o app como as personas fictícias, rodou os testes e o gerador e pesquisou cada ideia. O diagnóstico está em `planejamento/2026-11-diagnostico.md`. Os documentos intermediários foram depois consolidados:
- `2026-11-diagnostico.md`: o diagnóstico;
- as decisões, incorporadas ao `PLANO-MVP.md`;
- a avaliação de equipamentos, levada para `pesquisa-v2/03-universo-de-equipamentos.md`.

**O que o diagnóstico encontrou**
- A base técnica é sólida: 239 testes unitários, 21 testes no navegador e 99,8% das regras cobertas.
- **Três problemas que confundem quem treina** passavam em todos os testes:
  - marcar "ombro" na triagem tirava todos os exercícios de peito, costas e ombros;
  - o guia mostrava a prescrição do programa de referência, e não a da pessoa;
  - alguns textos diziam o contrário do app.
- **O app não percebe pausas durante o uso.** Depois de um mês parada, uma persona recebia mais séries e mais esforço, quando a regra de readaptação manda o contrário.
- **Numa academia completa, o gerador usa 32 dos 60 exercícios possíveis.** As máquinas ficam em 8%, e a cadeira extensora nunca entra, porque os modelos de cada dia copiam o programa de referência.

**Decisões do Gustavo**
- O público principal é ele mesmo. Família e amigos podem testar, mas o plano não depende disso.
- O sucesso passa a ser medido pelo uso dele e pelo acompanhamento do progresso no app: treinos feitos, séries por músculo, carga depois de faltar.
- O cadastro deve levar até 1 minuto para quem não tem condição de saúde nem dor, com um botão "academia completa".
- O boneco atual fica, e um boneco diferente será testado num exercício para comparar.
- A revisão por profissional de Educação Física e a triagem com perguntas de acompanhamento ficam de lado.
- Foto do corpo, biotipo, idade, peso e sexo no perfil: não agora.
- **Primeiro passo:** aproveitar melhor o equipamento disponível (marco R0), antes das correções (R1) e do acompanhamento (R2).

O `PLANO-MVP.md` recebeu os critérios (seção a) e os marcos (seção i) novos. Os antigos ficam no mesmo arquivo, para histórico.

**Atualização (01/11/2026, mais tarde).** O Gustavo pediu um passo atrás antes de qualquer código: refazer a base do programa com um estudo aprofundado, para todos e para ele, sem tomar como certo o programa pessoal de referência.
- **Novo marco P (pesquisa v2),** em `docs/pesquisa-v2/`.
- **O critério "repetir 80% do programa de referência" saiu.** Agora o critério é "só regras com selo e fonte, com revisão da montagem".
- **Novidade de método:** a rede desta sessão abre o PubMed, e os estudos passam a ter o resumo oficial lido.
- **Primeiros resultados:**
  - divisão dividida ou corpo todo dá o mesmo crescimento com o mesmo volume (meta-análises de 2019, 2024 e 2026), então a divisão vira uma escolha da pessoa entre opções equivalentes;
  - as regras numéricas do app foram confirmadas pela evidência mais recente (ACSM 2026, Pelland 2026), com 4 ajustes propostos;
  - foi montado um universo de cerca de 45 equipamentos.

---

## R0b: O gerador com a divisão escolhida e as vagas por função (01/11/2026)

**O que mudou**
- **A divisão é escolhida pela pessoa.** São 12 opções, de 2 a 6 dias, na ordem da pesquisa (`pesquisa-v2/01`). Na rotina, um passo opcional, "Como prefere dividir?", mostra quantas vezes cada músculo treina e quantos exercícios cabem por treino. A recomendada vem explicada e nada vem marcado; se a pessoa pular, vale a recomendada. A clássica (ABC, ABCD, ABCDE) só aparece quando as metas cabem em 1 treino por músculo, com o aviso de que faltar a um dia tira a semana daquele músculo. 6 dias passa a ser aceito.
- **Cada vaga pede uma função, não um aparelho.** Os modelos de dia viraram listas de funções (agachar, flexão de joelho, tríceps acima da cabeça…). A tabela 2.1 do T7 virou dado validado (`src/domain/gerador/funcoes.json`), em níveis: o 1º é a 1ª escolha, e máquina e peso livre valem o mesmo. Saiu o campo `ordem` da biblioteca, que era cópia do programa de referência. O desempate passou a ser, nesta ordem: estabilidade (só para iniciante), carga possível, variedade entre os dias e animação aprovada.
- **Extensora, tríceps acima da cabeça e panturrilha em pé entram sempre que houver equipamento.** A extensora, que nunca aparecia, agora entra 2 vezes por semana na academia completa.
- **Glúteo:** a ponte passou para o padrão novo "extensão de quadril", e entraram os padrões de abdução e adução e o músculo adutores (sem meta).
- **Tempo:**
  - o descanso dos multiarticulares caiu para 105 s em todos os níveis;
  - o número de exercícios por treino segue a tabela do T4 (45 min → 6, 60 → 8, 75 → 10);
  - a escada de cortes começa pelas técnicas que mantêm o volume: superséries, depois drop set na última série dos isoladores, que agora é prescrição e pode ser registrado no treino com as quedas de carga;
  - só depois vêm menos exercícios e menos séries, primeiro nos músculos não prioritários.
- **Avisos com o motivo verdadeiro:** "sem cadeira extensora…", "nenhum exercício possível com o seu equipamento", "com 50 min cabem cerca de 6 exercícios…", "a divisão treina este músculo 2x por semana…".
- **Semana leve:** só com sinal (estagnação, fadiga ou dor), sem o gatilho de tempo.
- **Regras:** `regras.md` ganhou 14 regras e teve 14 revistas, todas com selo e fonte. `fontes.md` ganhou 17 fontes, com o status novo "resumo-PubMed" (resumo oficial lido).
- **Estado salvo:** versão 3, com a divisão escolhida e a migração 2 → 3, que não inventa escolha. Os programas já salvos continuam válidos.
- **Testes:** 293 unitários (eram 239), entre eles:
  - as divisões;
  - a tabela de funções;
  - cada regra nova;
  - a escada de cortes testada direto ("um prioritário nunca perde séries antes de um não prioritário");
  - a varredura de 1.296 combinações;
  - as metas do R0.

  No navegador, há um teste novo de ponta a ponta para a escolha da divisão.

**O que mudou em cada persona** (o antes e o depois completo está na página "Diagnóstico do treino-mvp")
- **Ana:** continua corpo todo A/B/C, com cerca de 6 exercícios por treino. Ganha a ponte de glúteo 2x por semana, e a panturrilha vai de 6 para 8 séries. O agachar vira o búlgaro, que pesa mais por perna com halteres leves. Só o ombro posterior fica abaixo do mínimo, porque nenhum exercício dele é possível com halteres e banco reto.
- **Bruno:** Superior/Inferior 2x. Os braços saem do dia de pernas, e o superior fica com 12 séries por músculo. No tempo que o descanso economizou, coube mais exercício: os dias de superior chegam a 66–70 min. A barra fixa vira alternativa das puxadas na polia.
- **Carla:** Superior/Inferior + Empurrar/Puxar/Pernas. Entra a cadeira extensora 2x por semana, e quadríceps e posteriores vão de 12 e 8 para 14 séries. A panturrilha fica em 8 de 14, com aviso.
- **Diego:** continua corpo todo A/B/C, com 6 exercícios. Entra a ponte, e não há superséries nas 2 semanas de aprendizado.

**Metas do R0, medidas com o equipamento da Carla** (540 programas: 3 níveis × 12 divisões × 5 durações × 3 escolhas de prioridade)

| Meta | Hoje | Falta, para o R0c |
|---|---|---|
| 45 ou mais exercícios distintos | **39** de 60 possíveis | 6 exercícios; os 29 novos do R0c cobrem com folga |
| 0 equipamento sem exercício possível | 1: as **paralelas** (a esteira fica fora por decisão) | o mergulho |
| 2 ou mais alternativas de outro equipamento | 12 exercícios com menos | os pares em máquina: voador invertido, desenvolvimento, tríceps, panturrilha em pé, hip thrust e glúteo na máquina |
| aviso com o motivo verdadeiro | todo músculo abaixo da meta tem aviso com motivo | — |

As listas exatas ficam em `tests/unit/metas-r0.test.ts`, para o R0c zerar.

**Decisões do Gustavo (01/11/2026)** — os snapshots das 4 personas foram revistos e aprovados, e as 3 recomendações ficam:
1. Animação aprovada como desempate entre equivalentes **[opinião]**: fica.
2. Sem drop set nas semanas de RIR 3–4 (fase de aprendizado e 1ª semana depois de uma pausa) **[opinião]**: fica.
3. Barra fixa ou puxada na polia, quando há as duas: fica a regra atual (a polia ganha pelo critério "carga possível"; a barra fixa é alternativa).

**Imagem:** `img/r0b-divisao.png` (o passo "Como prefere dividir?").

**Rascunho de post para o LinkedIn**
> Corpo todo, ABC ou superior/inferior? Com o mesmo volume semanal, as meta-análises de 2019, 2024 e 2026 não acharam diferença de crescimento. Então o meu app de treino parou de escolher por você.
>
> Agora a pessoa diz quantos dias tem, e o app mostra as divisões que cabem, recomenda uma e explica o motivo, sem deixar nada marcado. Quem quer o ABC clássico pode escolher, com um aviso honesto: faltou ao dia de perna, ficou a semana sem perna.
>
> A outra mudança é mais funda. Cada vaga do treino deixou de pedir um aparelho ("supino com halteres") e passou a pedir uma função ("empurrar horizontal"). O equipamento só diz o que é possível. Máquina e peso livre valem o mesmo, porque os estudos dizem isso. Resultado: numa academia completa, a cadeira extensora, que nunca aparecia, entra 2 vezes por semana, porque é o que cresce a parte da coxa que o agachamento não pega.
>
> E quando o treino não cabe no tempo, o app primeiro junta exercícios em superséries e usa drop set, e só depois corta. Cada decisão tem um selo de evidência, e onde é opinião minha, está escrito "opinião".

## R0c: O catálogo ampliado (01/11/2026)

**O que mudou**
- **Equipamento:**
  - de 25 para 46 itens, por capacidade (pesquisa-v2/08, seção 1);
  - o multifuncional vale pelas estações que a pessoa marca (puxador, remada, extensora, flexora, voador, supino);
  - a polia simples passa a ser "no alto", "embaixo" ou "regulável", e a fixa deixou de ser inútil;
  - a tela pergunta só o que muda o programa: as estações, a altura da polia, os pesos do kettlebell, se o voador inverte e se o tríceps na máquina é acima da cabeça;
  - os 21 itens novos aparecem só com o nome, porque os desenhos ficam para depois.
- **Exercícios:**
  - entraram os 29 da pesquisa, todos sem animação. Cada um tem um **cartão de texto** tirado da ficha de técnica: montagem segura, posição, execução, amplitude, dicas, erros e como a carga sobe;
  - o agachamento livre virou "profundo";
  - os adutores entram como secundário dos agachamentos profundos e do afundo.
- **Vagas:**
  - a tabela de funções (2.1) está completa;
  - entram a panturrilha sentada e a adução como complementos, só com pernas ou glúteos como prioridade e se houver tempo;
  - a máquina de tríceps vale como "acima da cabeça" só quando o braço fica acima da cabeça.
- **Alternativas:** passaram a ser todas as da mesma função. Aparecem 3, e o resto fica em "ver mais".
- **Registro da carga, nos 5 tipos da pesquisa:**
  - placa nas máquinas com torre;
  - **kg de anilhas por lado** nas máquinas de anilha (leg press, hack, smith, panturrilha sentada), subindo o menor par (2 kg até a pessoa informar; opinião);
  - **contrapeso** no graviton, onde progredir é tirar placa. Sem placa para tirar, a sugestão é passar para a barra fixa ou o mergulho livre;
  - o kettlebell sobe pela lista de pesos.
- **Foto:** os 46 ids, a altura da polia, as estações e os pesos do kettlebell como atributos, e as 14 dicas para não confundir aparelhos (hack × leg press, voador × polia, smith × rack…).
- **Regras:** 7 novas e 2 revistas em `regras.md`, todas com selo e fonte; `fontes.md` ganhou 26 fontes.
- **Estado salvo:** versão 4. A polia simples regulável vira "regulável"; a fixa fica sem altura até a pessoa dizer, sem inventar.
- **Testes:** 331 unitários (eram 293) e 50 no navegador (eram 49). A meta de 45 exercícios e as outras metas do R0 agora passam no teste.

**Metas do R0, com a Carla** (que agora tem os 46 equipamentos; 540 programas)

| Meta | R0b | R0c |
|---|---|---|
| 45 ou mais exercícios distintos | 39 | **54** (de 102 possíveis) |
| Nenhum equipamento sem exercício possível | paralelas e esteira | **só a esteira** (decidido) |
| Todo exercício possível como vaga ou alternativa | faltava 1 | **todos** |
| 2 ou mais alternativas de outro equipamento | 12 com menos | **só a adução** (não há outro exercício de adutores) |
| Máquinas nas vagas | 17% | 31% |
| Vagas com animação aprovada | 64% | 55% |

**O que mudou em cada persona**
- **Ana, Bruno e Diego:** os mesmos exercícios, os mesmos minutos. Muda só a conta: os adutores aparecem no volume, sem meta. A Ana ganha um aviso: "sem panturrilha sentada na máquina, o complemento para o sóleo fica de fora", porque pernas é prioridade dela.
- **Carla:**
  - entram a adução (2x), a panturrilha sentada, o coice na máquina (no lugar da ponte), a rosca na máquina e o abdominal na máquina;
  - a panturrilha sobe de 8 para 12 séries (a meta é 14);
  - o dia de Pernas vai de 54 para 67 min.

**Imagens:** `img/r0c-equipamento.png` (o multifuncional e as estações) e `img/r0c-cartao.png` (o cartão de texto do hack).

**Decisões do Gustavo (01/11/2026)** — o marco foi aprovado, com os snapshots das 4 personas:
1. **Leg press:** o desempate fica como está, e o leg press segue nas alternativas. Entra uma funcionalidade nova, a **preferência** ("prefiro este" entre equivalentes), que vale nos próximos programas e nas trocas entre locais (marco R1b).
2. **Adução sem alternativa:** aprovada como exceção.
3. **Aviso da panturrilha sentada** para quem prioriza pernas sem a máquina: aprovado.

**Ideia nova do Gustavo, que virou o marco R1b:** cadastrar mais de um local (por exemplo, a academia do prédio e a do bairro) e fazer o treino de um no outro, com trocas inteligentes de aparelho e sem perder o progresso.

**Fica para depois:** os atalhos de cenário, a esteira fora da lista e a pergunta da menor anilha (R1); as animações dos exercícios novos (pela fila da seção 6); os desenhos dos 21 equipamentos; e a calibração por tipo de carga (R2).

**Rascunho de post para o LinkedIn**
> Meu app de treino sabia o que fazer com halteres e polia. Numa academia de verdade, metade dos aparelhos ficava sem uso: o hack, o voador, a cadeira abdutora, o graviton.
>
> Agora ele conhece 46 equipamentos e 102 exercícios. Ele trata o equipamento pelo que dá para fazer com ele: o multifuncional do condomínio vale pelas estações que você marca, e a polia de altura fixa finalmente serve para alguma coisa.
>
> Duas escolhas de que gosto. Exercício sem animação aprovada aparece como um cartão de texto, escrito a partir de uma ficha de técnica com fonte, nunca como um desenho improvisado. E cada aparelho diz como a carga sobe: no leg press você anota as anilhas por lado, porque ninguém sabe quanto pesa o trenó; no graviton, progredir é tirar placa, porque ali mais peso é mais ajuda.

## R1: Nada contradiz o programa, e o cadastro leva cerca de 1 minuto (01/11/2026)

**O que mudou**
- **Triagem** (regra de segurança aprovada pelo Gustavo antes do código):
  - um botão "Nenhuma se aplica a mim" marca "não" nas 9 perguntas; a pessoa ainda vê as perguntas e toca em "Continuar" (`seguranca.triagem.nenhuma`);
  - o "sim" na pergunta de osso e articulação deixa de tirar a região inteira. Ela pede a região e a **dor de hoje, de 0 a 10**, e segue a regra de dor que já existia (`seguranca.triagem.osteoarticular`, revista; `seguranca.dor.programa`, nova):
    - acima de 5, os exercícios que carregam a região saem;
    - de 3 a 5, no desempate, o app prefere os que poupam a região;
    - até 5, o exercício que carrega a região ganha um lembrete ("se doer acima de 5 numa série, pare e use a alternativa").
  - o resto da triagem não muda, e a proposta da seção 9 do T5 continua só registrada.
- **Dor num lugar só:** a dor saiu de "Restrições", que virou "O que evitar (opcional)", com um resumo da dor informada na triagem.
- **Aviso com o motivo verdadeiro:** "peito 0 de 12 séries, porque os exercícios que carregam o ombro ficaram de fora por causa da dor no ombro (7 hoje)". Antes, o aviso dizia "nenhum exercício possível com o seu equipamento". A vaga que a dor esvazia deixa de virar aviso de falta de equipamento e recebe um exercício possível de outro músculo do mesmo dia (`selecao.dia-sem-principal`, nova).
- **Teto semanal:** a distribuição das séries passou a conferir o teto de 20 séries em todos os músculos do exercício, e não só no músculo da vaga. O caso apareceu no teste de propriedade novo; nenhuma persona mudou por isso.
- **Minutos por toque:** 30, 45, 60, 75, 90 ou "Outro".
- **Equipamento:**
  - os 3 atalhos do T7 ("casa com halteres e elásticos", "condomínio com multifuncional", "academia completa"). Nenhum vem marcado; o toque marca o conjunto, sem desmarcar o que a pessoa já tinha, e os "às vezes tem" aparecem logo abaixo, desmarcados (`equipamento.atalhos`, nova). Os detalhes que mudam o programa continuam sendo perguntados;
  - a pergunta única "qual a menor anilha?", quando há leg press, hack, smith, panturrilha sentada, barra longa ou hexagonal. Ela é gravada em cada item; sem resposta, vale 2 kg (`equipamento.menor-anilha`, nova; opinião);
  - a esteira saiu da lista. A foto ainda a reconhece e diz que o cardio não entra no treino.
- **Guia com a prescrição da pessoa:** aberto pelo programa ou pelo treino, ele mostra a semana dela ("Semana 1: 2 × 8–12 cada lado · RIR 3–4 · descanso 1:45 · fase de aprendizado"), as abas do dia dela, "Voltar ao treino" e o checklist "Carga para RIR 3–4". Numa troca, vale a vaga com as repetições da alternativa. Sem contexto, é o catálogo, sem prescrição.
- **Textos de técnica:** saíram o campo `rx` e os outros campos da prescrição de referência (séries e descanso), o "RIR 1–2" fixo dos checklists, os "até 10 kg" e "1–10 kg" e a nota "o programa diz polia no ponto mais baixo".
- **Textos corrigidos:**
  - a privacidade nas boas-vindas e em "Meus dados" (a foto é enviada sem localização e não fica guardada);
  - "(em breve)" e "cerca de 5 minutos";
  - "última registrada" na volta de pausa (`readaptacao.semana1`, só o texto);
  - "mais repetições × 12", que virou "peso do corpo × 12";
  - o README.
- **Estado salvo, versão 5:** a dor fica só em `triagem.dores`. A migração não inventa nada:
  - a região antiga entra sem nota e continua excluída até a pessoa dar a nota;
  - a nota dada em "Restrições" vem junto;
  - a resposta da pergunta osteoarticular não muda.
- **Regras:** 5 novas e 2 revistas em `regras.md`, todas com selo e fonte.
- **Testes:**
  - 362 unitários (eram 331) e 53 no navegador (eram 50);
  - teste de propriedade do R1: as 4 personas, com dor acima de 5 em 1 ou 2 regiões, em cada divisão possível. Nenhum dia fica sem exercício principal, e todo grupo grande com 0 série tem o aviso com o motivo;
  - no navegador:
    - o cadastro sem condição sai com 0 caractere e 13 toques;
    - a Ana abre o búlgaro pelo treino e vê RIR 3–4;
    - a triagem pede a nota;
    - o atalho "academia completa";
  - uma busca no repositório barra "Nada é enviado para servidor", "(em breve)" e "última registrada".
- **Regressão visual do guia:** o teste fixa a altura do cabeçalho do exercício nas duas páginas (a original e a do app). A prescrição do cabeçalho agora é da pessoa, e, com outra altura de texto, o palco descia meio pixel. O SVG continua idêntico, caractere por caractere, e os 26 palcos, pixel a pixel.

**Medido (personas fictícias, Pixel 7 simulado)**

| | Antes | Depois |
|---|---|---|
| Toques da Ana até o programa (sem a tela de equipamento) | 28 | **13** |
| Caracteres digitados | 2 | **0** |
| Toques na tela de equipamento (Ana) | — | 6 |
| Lugares onde a dor é perguntada | 2 | **1** |
| Guia do búlgaro aberto pelo treino (Ana, semana 1) | "3 × 8–12 por perna · RIR 1–2 · 1,5 min" | "2 × 8–12 cada lado · RIR 3–4 · descanso 1:45" |

**Bruno com o ombro marcado** (caso novo; antes, qualquer nota dava o mesmo resultado)
- **Antes:** peito, costas e ombros com 0 série. O Superior A ficava só com a rosca alternada, e o aviso falava em falta de equipamento.
- **Dor 0 a 2 hoje:** o mesmo programa de quem não tem dor, com o lembrete nos 18 exercícios que usam o ombro.
- **Dor 3 a 5:** os mesmos grupos. Todo exercício de tronco dele usa o ombro, e o lembrete diz que nenhum equivalente poupa a região.
- **Dor 7:** os exercícios do ombro saem. O aviso diz o motivo verdadeiro e recomenda avaliação, e o Superior A ganha o tríceps na polia, que poupa o ombro.

**O que mudou em cada persona**
- **Ana:** passa de 50 para **45 min**, como na seção b do plano, porque 50 não é botão. Sai o crucifixo, 4 exercícios perdem 1 série e os treinos ficam com 42 a 43 min. Entra o aviso "abaixo da meta semanal por falta de tempo: quadríceps 6 de 8; posteriores da coxa 7 de 8". Com 50 min, o programa sai idêntico ao do R0c.
- **Bruno, Carla e Diego:** nenhuma mudança (os snapshots não mudaram).

**Imagens:** `img/r1-guia-antes-depois.png` (o guia do búlgaro antes e depois) e `img/r1-jornada.gif` (a jornada da Ana, do zero ao programa, sem digitar).

**Decisões do Gustavo (01/11/2026)**: o marco foi aprovado por inteiro e foi para a `main`.
1. **Ana com 45 min:** aprovada, com o snapshot revisto.
2. **`selecao.dia-sem-principal`:** aprovada.
3. **Regressão visual com o cabeçalho fixo nas duas páginas:** aprovada.

**Fica para o R1b:** vários locais com trocas inteligentes, a calibração da carga na 1ª série e o "prefiro este". Os atalhos e a menor anilha só mexem no formulário de um inventário, e a menor anilha fica em cada item, sem amarrar o app a um local só.

**Rascunho de post para o LinkedIn**
> Um "sim" honesto custava caro no meu app. Quem respondia que teve um problema no ombro no último ano perdia todo o treino de peito, costas e ombros, mesmo sem dor nenhuma hoje. E o aviso ainda culpava o equipamento.
>
> Agora a pergunta segue com outra: "e hoje, dói? de 0 a 10". Até 5, o programa continua, com um lembrete para parar se doer numa série. Acima de 5, os exercícios da região saem, e o app diz o motivo verdadeiro e recomenda avaliação.
>
> No mesmo pacote, o cadastro de quem não tem nenhuma condição caiu para 13 toques, sem digitar nada, e o guia passou a mostrar a prescrição da sua semana, não a de um programa de exemplo. Nada no app pode contradizer o seu programa.

## R1b: Vários locais, trocas explicadas e progresso que não se perde (01/11/2026)

**Pesquisa antes do código** (`pesquisa-v2/09-trocas-e-locais.md`, tema T9, aprovada pelo Gustavo):
- equivalentes crescem o músculo igual (máquina × peso livre; moderada, Haugen 2023 e Heidel 2022);
- a força é em parte específica do aparelho, e boa parte do ganho de carga no começo é coordenação (moderada; um estudo);
- não há conversão confiável de carga entre aparelhos: de −17% a +8% conforme o par (três estudos, um cada);
- a proteção contra a dor muscular passa de uma variação para outra (um estudo); sobre a carga, ninguém mediu;
- daí a regra: a troca leva a semana, a fase, a prescrição da vaga e o histórico; a carga do exercício novo recomeça pela calibração na 1ª série, e nunca se converte carga de um aparelho para outro.

**O que mudou**
- **Locais:** em "Meus locais", cada local tem um nome que a pessoa escolhe (chips "Prédio", "Academia", "Casa", "Trabalho" ou texto) e o seu equipamento, na mesma tela do cadastro, com os atalhos, a foto e a menor anilha. Um toque escolhe o local principal, para o qual o programa é montado.
- **Onde vou treinar hoje?** Com 2 locais ou mais, aparece antes de começar, com o último local usado já escolhido e todos à vista. A prévia mostra cada troca com o motivo ("Aqui não tem polia alta: puxada unilateral → barra fixa").
- **Treino do dia no local** (`local.treino-do-dia`, nova): cada vaga que não é possível ali troca pelo equivalente da mesma função, com o mesmo desempate do gerador (o código de escolha passou a ser um só, `contextoDeSelecao`). Séries, RIR e descanso da vaga ficam; as repetições são as do exercício que entrou. Sem equivalente, primeiro outro movimento do mesmo músculo, depois outro músculo do dia (`selecao.dia-sem-principal`); se nada for possível, a vaga sai com o motivo, e nenhum dia fica sem exercício principal. As alternativas do "pare e use a alternativa" são as do local.
- **Calibração na 1ª série** (`progressao.calibracao`, nova; os casos C1 a C7 do T6): em toda 1ª vez de um exercício, e na 1ª vez de uma máquina de placa, anilhas ou contrapeso num local. Série a série, nos 5 tipos de carga. A série de acerto fica no histórico, marcada como "acerto da carga", e fora da dupla progressão. O texto diz "Você já faz X; aqui é a 1ª vez", sem número do exercício antigo.
- **Progresso que não se perde** (`progressao.troca-equivalente`, nova): o histórico segue o exercício em qualquer local. Halteres, kettlebell, barra e peso do corpo continuam a progressão em qualquer local; se o local não tem o peso, vale o maior abaixo, com o aviso. Nas máquinas, cada local tem a sua carga (decisão do Gustavo).
- **"Prefiro este"** (`selecao.preferencia`, nova): nos detalhes do exercício e no "Trocar exercício", entre equivalentes do mesmo nível da função. Entra no desempate antes da animação e da ordem alfabética, vale no próximo programa (o aviso "Há uma versão nova do seu programa" oferece atualizar) e nas trocas de local, aparece no "porquê", e um toque desfaz. A dor acima de 5 tira o preferido igual.
- **Estado salvo, versão 6:** `locais`, `localPrincipalId`, `ultimoLocalId`, `preferidos`, o local de cada sessão e a marca de acerto nas séries. A migração 5 → 6 põe o inventário de antes no 1º local, "Meu local", sem tocar em atributo; não inventa principal, último local nem preferência. As sessões antigas contam como do 1º local. Exportação e importação continuam, e um arquivo da versão 5 entra já com o 1º local.
- **Regras:** 4 novas (`progressao.calibracao`, `progressao.troca-equivalente`, `local.treino-do-dia`, `selecao.preferencia`) e 2 revistas (`selecao.funcao-da-vaga`, `selecao.equivalencia`), todas com selo e fonte; `fontes.md` ganhou 12 fontes.
- **Testes:** 408 unitários (eram 362) e 55 no navegador (eram 53), entre eles:
  - C1 a C7 da calibração e os 5 tipos de carga;
  - o Bruno faz o Superior A no prédio e na academia do bairro, com as trocas explicadas, e o supino com halteres continua a progressão;
  - a Carla num local sem rack: sem preferência entra o hack, com "prefiro o leg press" entra o leg press;
  - propriedades: 4 personas × 6 locais × 2 semanas, nenhum exercício exige o que o local não tem e todo dia tem exercício principal; 8 treinos alternando locais, nenhum histórico é apagado nem misturado;
  - no navegador: o 2º local, a escolha de onde treinar, a troca com o motivo e a calibração no leg press.

**Snapshots**
- **Ana, Bruno, Carla e Diego, sem 2º local e sem preferência:** os 4 snapshots não mudaram. O programa sai idêntico, inclusive o hash.
- **Novo, Bruno na academia do bairro** (halteres de 2 a 30 kg, banco regulável, barra fixa, paralelas, leg press, extensora e flexora, sem polia):
  - Superior A: puxada unilateral → barra fixa; francês na polia → francês com halter; crucifixo na polia → com halteres; face pull → crucifixo inverso;
  - Inferior A e B: flexão de joelho na bola ou com elástico → cadeira flexora; panturrilha no step → no leg press; abdominal na polia → no chão;
  - Superior B: remada baixa → remada apoiada; puxada com barra reta → barra fixa; elevação lateral na polia → com halteres; rosca na polia → rosca inclinada; tríceps na corda → mergulho.
- **Novo, Carla com "prefiro o leg press":** no Inferior, o leg press entra no lugar do agachamento livre (4 × 8–15 em vez de 4 × 6–10). Os minutos não mudam; os adutores (sem meta) vão de 7,5 para 5,5 séries.

**O que mudou em cada persona**
- **Ana, Carla e Diego:** o programa é o mesmo. Muda o 1º treino de cada exercício: em vez de "escolha uma carga", vem a calibração.
- **Bruno:** igual no prédio. Na academia do bairro, o mesmo dia troca o que é de polia, com o motivo, e a carga dos halteres segue.

**Imagem:** `img/r1b-locais.png` (onde vou treinar hoje, a troca explicada e a calibração no leg press).

**Decisões do Gustavo (02/11/2026):** o marco foi aprovado por inteiro e foi para a `main`, com os 2 snapshots novos (o Bruno na academia do bairro e a Carla com "prefiro o leg press").

**Fica para o R2:** pausas detectadas sozinhas (e com elas a calibração na volta de mais de 26 semanas), "a sua semana", evolução por exercício e semana leve sugerida. No backlog: apagar um local e oferecer o que o local a mais permite.

**Rascunho de post para o LinkedIn**
> Eu treino em dois lugares: a academia do prédio e uma do bairro. Meu app de treino só conhecia um.
>
> Agora cada local tem o seu equipamento, e antes de começar eu escolho onde treino hoje, com um toque. O treino do dia se ajusta: "aqui não tem polia alta: puxada → barra fixa". As séries e o descanso ficam os mesmos.
>
> A parte difícil foi o progresso. Fui aos estudos: o músculo cresce igual na máquina e no peso livre, mas a carga não passa de um aparelho para o outro. No supino, os halteres levantaram 17% menos que a barra; a máquina, 8% mais. Então o app não inventa conta. Na 1ª vez num aparelho, ele pede uma carga fácil e acerta pela 1ª série: "ficou leve: na próxima, 12 kg por lado". O histórico segue o exercício, em qualquer lugar.
>
> E entrou o "prefiro este": entre exercícios equivalentes, eu escolho. A preferência nunca passa por cima da dor.

## R2: O app percebe a pausa, mostra a sua semana e a evolução (02/11/2026)

**Antes do código:** o plano das telas foi aprovado pelo Gustavo, com 4 decisões:
1. "A sua semana" fica numa faixa no topo do "Seu treino"; um toque abre a tela completa.
2. As séries de acerto da calibração contam na semana quando o RIR é 4 ou menos (`rir.serie-efetiva`); na evolução e no recorde, ficam fora.
3. Acima de 26 semanas, com ou sem o aceite de refazer o nível, a volta é a mesma: a calibração a partir da última carga −20%.
4. A semana leve aceita vale 7 dias a partir do toque; "Voltar ao normal" encerra antes.

**O que mudou**
- **Pausas detectadas sozinhas** (`readaptacao.durante-uso`, nova; `readaptacao.semana1` e `readaptacao.gatilho`, revistas):
  - a pausa é contada em dias, do fim do último treino até hoje, em qualquer local, no calendário do aparelho;
  - até 13 dias, nada muda. De 14 a 20, o 1º treino de cada dia tem 1 repetição a mais de reserva, com a mesma carga. Com 21 ou mais, começa um bloco novo, com a volta gradual: semana 1 com ~55% das séries e RIR 3–4, semana 2 com ~75% e RIR 2–3, semana 3 completa;
  - a carga da volta vem preenchida: −10% (21 a 56 dias), −15% (57 a 182) e, acima de 182, a calibração da 1ª série a partir de −20%, com a proposta "Quer refazer o nível? Leva 1 minuto" (nada marcado). Sempre para baixo no que o local de hoje tem; nas máquinas, a partir da última carga daquele local, e sem registro ali, a calibração;
  - a semana do programa conta as semanas com treino desde o início do bloco, e não o calendário. A fase de aprendizado da Ana passa a acabar depois de 2 semanas com treino;
  - a mensagem de volta é sem culpa: "Bem-vindo de volta! Faz 22 dias do último treino. Estas 2 semanas vão mais leves, para o corpo se readaptar sem dor. O músculo não some em 3 semanas.";
  - a fase "1ª sessão com RIR +1" do cadastro, que até aqui era só texto, passa a valer.
- **"A sua semana"** (`acompanhamento.semana` e `acompanhamento.mensagens`, novas): treinos feitos × planejados, de segunda a domingo e em qualquer local; séries efetivas por músculo (a indireta vale meia; o drop set, 2, como na meta), do exercício feito de verdade, contra a meta da semana (na volta, no aprendizado e na semana leve, o prescrito); 4 estados no tom do app, sem vermelho; "X das últimas 8 semanas com treino"; e as mensagens da seção 4.4 do T6. Depois de 3 de 4 semanas abaixo do planejado, a oferta de um programa com menos dias ("2 dias", "3 dias", "Manter 4"), que só muda com o toque.
- **Evolução por exercício** (`acompanhamento.evolucao`, nova): a melhor série de cada treino, com "subiu a carga" e "recorde"; a placa nas máquinas e o degrau no peso do corpo; nenhuma carga máxima estimada. A série de acerto aparece como "acerto da carga" e não vira recorde; a de amplitude encurtada também não. Nas máquinas, uma lista por local. Abre pela tela da semana e pelo cartão de cada exercício.
- **Semana leve só com sinal** (`deload.semana-leve`, revista): 2 exercícios estagnados, "pesado demais" em 2 dos últimos 3 treinos, ou dor de 3 a 5 no mesmo exercício em 2 treinos seguidos, com o aviso de dor e de avaliação, que aparece mesmo sem a sugestão. Não sugere nas 3 semanas depois de uma volta nem depois de uma semana leve. O texto diz "Para descansar, não para crescer". O toque "hoje foi: leve / normal / pesado demais" fica no fim do treino, opcional e sem nada marcado. As sessões da semana leve ficam fora da dupla progressão.
- **Tempo que se ajusta** (`tempo.calibracao`, nova): depois de 3 treinos com 80% das séries ou mais, se o tempo real ficar 5 min ou mais longe do previsto, o app pergunta "Ajustar a estimativa do tempo?". Com o "Ajustar", a margem pessoal substitui os 10%, e o aviso "Há uma versão nova do seu programa" oferece atualizar.
- **Estado salvo, versão 7:** o "hoje foi" e a marca de semana leve em cada sessão; a semana leve aceita; as respostas às ofertas ("Manter", "Agora não", "Não"); a margem pessoal do tempo. Todos opcionais; a migração 6 → 7 não inventa nada. Exportação e importação continuam, e um arquivo da versão 6 entra igual.
- **Regras:** 5 novas e 4 revistas em `regras.md`, todas com selo e fonte; 13 fontes novas em `fontes.md`, e Bickel 2011 e Spiering 2021 passam a resumo-PubMed. **Correção:** a `progressao.calibracao` (R1b) citava `nuzzo2024`, que em `fontes.md` é outro estudo do Nuzzo (dose mínima); ela passa a citar `nuzzo2024b` (repetições × % da carga máxima, 37792272).
- **Testes:** 480 unitários (eram 408) e 60 no navegador (eram 55):
  - os casos P1 a P9, W1 a W7, E1 a E4 e S1 a S5 do T6; o critério 6 fica coberto por P1, P3, W1 e W2;
  - com locais: a pausa conta o treino de qualquer local; o Bruno volta de 30 dias na academia do bairro, e a flexora parte da placa daquele local; a semana conta o treino de qualquer local, inclusive a troca de local e a alternativa;
  - propriedades: em 200 sequências de datas, a semana do programa nunca volta para trás dentro de um bloco; em 100, nenhuma pausa de até 13 dias muda a carga;
  - no navegador: a volta de 22 dias (mensagem e 9 kg), a de menos de 14 dias (nada muda), a sua semana pela faixa, a evolução do supino e a semana leve com o "hoje foi".

**Medido no T6 × agora:** o T6 media o Superior A do Bruno com 20 séries; com o programa de hoje (R0c e R1), ele tem 28. Na volta de 22 dias, a semana 1 fica com **16** séries, a semana 2 com **21** e a semana 3 com 28 (o T6 previa 12, 15 e 20, a mesma proporção).

**Snapshots**
- **Os 4 programas das personas não mudaram** (o gerador sai igual, inclusive sem margem pessoal).
- **Novos, o treino de cada persona na volta de 30 dias** (2 semanas de treino, 30 dias parado), antes e depois:

| Persona | Antes (sem o R2) | Depois |
|---|---|---|
| Ana | semana 6, programa completo (13 séries no Corpo todo A), RIR 2–3 e 1–2, a mesma carga | semana 1 da volta: 8 séries, RIR 3–4; halteres 10 → 9 kg; peso do corpo um degrau abaixo |
| Bruno, de volta na academia do bairro | semana 6: 28 séries no Superior A, RIR 1–2 e 0–1, a mesma carga | semana 1: 16 séries, RIR 3–4; halteres 10 → 8 kg (lá vão de 2 em 2 kg); flexora placa 8 → 7 (a do bairro); panturrilha no leg press 20 → 15 kg por lado (menor anilha de 5 kg); barra fixa, mergulho e francês com halter, nunca feitos, calibram na 1ª série |
| Carla | semana 6: 24 séries no Superior, a mesma carga | semana 1: 14 séries, RIR 3–4; halteres 10 → 8 kg (os dela vão de 2 em 2 kg); barra 40 → 35 kg; polias placa 8 → 7 |
| Diego | semana 6: 16 séries no Corpo todo A, a mesma carga | semana 1: 10 séries, RIR 3–4; elásticos e peso do corpo um degrau abaixo |

**O que mudou em cada persona**
- **Ana:** a fase de aprendizado acaba depois de 2 semanas com treino. Se ela some 10 dias depois da 1ª semana, volta na semana 2 (12 séries no Corpo todo A, RIR 3–4), e não na 3ª.
- **Bruno:** treina no prédio e na academia do bairro; voltando de 30 dias na academia do bairro, faz a volta gradual com a carga de cada máquina daquele local.
- **Carla:** com 3 de 5 treinos em 3 de 4 semanas, recebe a oferta de um programa de 3 ou 4 dias; com "pesado demais" em 2 dos últimos 3 treinos, a sugestão da semana leve.
- **Diego:** na volta, um degrau abaixo nos elásticos e no peso do corpo.

**Decisões do Gustavo (02/11/2026):** o marco foi aprovado por inteiro e foi para a `main`, com:
1. os 4 snapshots novos (a volta de 30 dias de cada persona);
2. nenhuma semana leve nova nas 3 semanas depois de uma semana leve;
3. na volta de uma pausa, a proposta do tempo espera o próximo treino;
4. a correção da fonte da `progressao.calibracao` (`nuzzo2024b`).

**Imagem:** `img/r2-acompanhamento.png` (a volta de 22 dias, a sua semana, a evolução do supino e a semana leve).

**Fica para o R3 (uso real):** o Gustavo treina 4 semanas com o app e vê, de verdade, a semana, as pausas e o tempo calibrado; o eval da foto com as fotos reais.

**Rascunho de post para o LinkedIn**
> Meu app de treino não percebia quando eu parava. Se eu sumisse um mês, ele me esperava na "semana 6", com o treino cheio e a mesma carga.
>
> Agora ele conta os dias desde o último treino. Até 13 dias, nada muda: a pesquisa mostra que duas semanas não tiram força. Com 3 semanas ou mais, ele me recebe com um "bem-vindo de volta", deixa as 2 semanas seguintes mais leves e já preenche a carga 10% abaixo da última vez. A semana do programa passou a contar as semanas em que eu treinei, e não o calendário.
>
> Entrou também "a sua semana": quantos treinos eu fiz, as séries de cada músculo contra a meta, e "6 das últimas 8 semanas com treino", nunca uma sequência que zera. Sem vermelho e sem "você falhou": acompanhar o próprio progresso ajuda a manter o hábito, culpa não.

## R4: O experimento do boneco, o mesmo movimento em 3 estilos (02/11/2026)

**Por quê:** no uso real (R3), o boneco do guia foi bem no geral, mas a vista de trás da puxada unilateral não se lia: o tronco virava um triângulo com triângulos menores, e não dava para separar corpo e músculo. O Gustavo pediu para comparar dois caminhos antes de mexer em tudo.

**Antes de desenhar (decisões do Gustavo):** músculo principal em vermelho e secundários em laranja, sólidos e sem transparência; caminho A com contorno e juntas marcadas, caminho B sem contorno; o músculo só no modo Músculos; na vista de trás da puxada, todos os músculos (grande dorsal e redondo maior; trapézio médio e inferior, romboides, deltoide posterior e bíceps).

**O que mudou**
- **Por que a vista de trás não se lia** (`docs/pesquisa/animacoes/r4-estilo-do-boneco.md`, seção 1): o tronco são dois polígonos que afinam para baixo; as escápulas são triângulos claros; coluna pontilhada, escápulas, seta e músculo se empilham em ~25 px no celular; o músculo é meio transparente; e a câmera inclui a torre inteira, então o corpo ocupa um quarto do palco.
- **Pesquisa curta**, com selo: realçar o essencial ajuda a aprender com imagens (Richter 2016, moderada); animação × imagem parada (Höffler 2007, moderada e contestada); boneco × vídeo real (Lucas 2019, um estudo: preferiram o vídeo, aprenderam igual). Ninguém comparou boneco com silhueta para musculação; silhueta neutra com cor só no alvo é consenso de design. A anatomia de cada músculo realçado tem origem e inserção, com as divergências entre fontes anotadas; o OpenStax não abriu na rede da sessão.
- **Dois estilos novos, como opção paralela do motor** (`src/engine/estilo/`): o mesmo esqueleto e as mesmas poses aprovadas, com outro desenho do corpo (tronco com forma de costas e de peito, membros com espessura) e músculos com forma anatômica simplificada, presos aos ossos. Um músculo só aparece se a face dele está virada para quem olha (de trás, o bíceps some). Com o estilo desligado, a saída é a de sempre, caractere por caractere.
- **Laboratório do boneco** (`/lab/boneco`): os 3 estilos animados, com troca de exercício, vista e modo, câmera lenta e os três juntos. Só existe em desenvolvimento e nas prévias da Vercel; no app publicado a rota não existe (teste no navegador).
- **Folhas de contatos** com `--estilo=a|b` (`scripts/folha-animacao.mjs`) e grades de comparação (`scripts/comparar-estilos.mjs`): início, meio e fim, nos modos Técnica e Músculos, no tamanho do celular e na miniatura do cartão.
- **Roteiro da revisão do especialista** (`docs/revisoes/r4-roteiro-especialista.md`): o que é o app, o que avaliar, o material, 7 perguntas e como devolver; e quem chamar (designer de ilustração didática ou profissional de Educação Física ou Fisioterapia).
- **Testes:** 485 unitários (eram 480; 5 novos provam que o estilo desligado não muda nada e que A e B não vazam estado para o estilo atual) e 62 no navegador (eram 61; o novo confere que o laboratório não aparece no app). As 31 animações aprovadas seguem com **0 pixel de diferença** e **IK = 0**; nenhuma linha de base foi tocada.

**Decisão do Gustavo (02/11/2026):** **seguir com o caminho A.**
- Qual explica melhor o movimento? **A.**
- Em qual dá para ver que músculo trabalha? **A.**
- Qual é mais agradável de ver? **B, com A um pouquinho atrás.**

**Estimativa para o R5 (levar o A às 31 animações e às que faltam)**
- **Antes:** a rodada com o especialista sobre o A, com o roteiro pronto. O que o B tem de mais agradável (a leveza, menos linhas) entra como pergunta para ele: por exemplo, um contorno mais fino no A.
- **O que falta desenhar:** as formas anatômicas dos outros músculos do app (peitoral, deltoides anterior e lateral, trapézio superior, tríceps, antebraço, posteriores da coxa, panturrilha, eretores, reto abdominal e oblíquos: 11 formas, com fonte); os modos Trajetória e Erros no estilo A (as figuras fantasma e a de erro); a vista de cima do tronco, que ainda sai estranha.
- **Esforço:** cerca de 5 a 7 dias de trabalho, mais as aprovações do Gustavo em 3 lotes de folhas de contatos.
- **Regressão visual:** o estilo atual continua no motor, e os testes de hoje (o guia original como oráculo, `motor.json` e `novas.json`) seguem provando que poses e cinemática não mudaram. O estilo A ganha uma **linha de base nova**, aprovada pelo Gustavo lote a lote, e o guia do app passa a ser comparado com ela. Nenhuma linha de base é atualizada só para o teste passar.
- **Ordem:** pela frequência nos programas das 4 personas (vagas e alternativas): panturrilha em pé, afundo, elevação lateral, flexão, remada unilateral, elevação com halteres, panturrilha no chão, supino reto, stiff e stiff unilateral no 1º lote; depois barra fixa, búlgaro, crucifixo na polia, abdominais, tríceps francês, puxada unilateral, remadas, desenvolvimento, face pull e roscas; o resto no 3º. As animações novas que faltam já nascem no estilo A.

**Face pull de cima:** o estilo A **não resolve sozinho**. O "triângulo comprido" é a corda (dois segmentos) somada ao cabo até a polia, e o rótulo "mãos abrem ao lado da cabeça" fica no topo do palco, onde a caixa da fase do app o cobre. Proposta para o R5, à parte: desenhar a corda e o cabo de forma mais leve e mover o rótulo para baixo, com linha de base nova da vista de cima.

**Imagem:** `img/r4-boneco.png` (os 3 estilos lado a lado, no modo Músculos, no fim do movimento: puxada de trás e de lado, e goblet de lado).

**Fica para o R5:** levar o A a todas as animações, depois do especialista; a correção do face pull.

**Rascunho de post para o LinkedIn**
> Meu app de treino tem um boneco animado que mostra como fazer cada exercício. De lado, ele funciona. De trás, numa puxada na polia, o tronco virava um triângulo cheio de triângulos menores, e ninguém entendia o que era corpo e o que era músculo.
>
> Antes de redesenhar 31 animações, fiz um experimento pequeno: o mesmo movimento, nas mesmas poses, em 3 estilos. O atual; um boneco melhorado, com braços e pernas com espessura, contorno e juntas marcadas; e uma silhueta lisa, sem contorno. Nos dois novos, o músculo tem forma de músculo e cor sólida: vermelho no principal, laranja nos secundários. E o músculo só aparece se estiver virado para quem olha: de trás, o bíceps some.
>
> A pesquisa ajuda pouco aqui: realçar o essencial ajuda a aprender com imagens, mas ninguém comparou boneco com silhueta para musculação. Então decidi olhando, no celular, lado a lado.
>
> O boneco melhorado explica melhor o movimento e mostra melhor o músculo. A silhueta é um pouco mais bonita. Fico com o boneco, e antes de levá-lo a todos os exercícios vou pedir a opinião de quem entende de ilustração ou de anatomia.
>
> E nenhuma das 31 animações aprovadas mudou um pixel no caminho.

### R4, continuação: o Boneco vira o padrão do app, em todos os exercícios (02/11/2026)

**Pedido do Gustavo:** o caminho A passa a ser o boneco oficial do app agora, com todos os exercícios, e os outros estilos ficam como opção nas configurações. Ele escolheu aprovar as folhas de uma vez e incluir a correção do face pull. Com isso, o "levar o A às animações" sai do R5 e entra aqui; a revisão do especialista passa a vir depois, e pode ainda pedir ajustes.

**O que mudou**
- **Os 32 exercícios do guia no Boneco**, nos 4 modos. No modo Erros, a figura que erra aparece em tons de vermelho e o certo continua como fantasma verde por cima; na Trajetória, as figuras de início e fim continuam em traço fino.
- **12 músculos novos** com forma anatômica simplificada e a origem e a inserção comentadas no código (`src/engine/estilo/musculos.ts`): peitoral (partes clavicular e esternocostal), deltoides anterior e lateral, trapézio superior, tríceps, antebraço, posteriores da coxa, panturrilha, eretores da espinha, reto do abdome e oblíquos. Os músculos de cada exercício vêm da mesma lista do estilo clássico; o grande dorsal ganha o redondo maior, e o trapézio médio ganha os romboides e o trapézio inferior, como na puxada aprovada no R4.
- **"Meus dados" → "Estilo do boneco":** Boneco (padrão), Clássico (o do guia original) e Silhueta (o caminho B). A escolha fica no aparelho (fora dos dados de treino e da exportação) e vale para o guia e as miniaturas.
- **Miniatura do cartão:** no Boneco, a vista em que o músculo principal ocupa mais espaço (no supino, de cima, porque de lado o braço cobre o peitoral).
- **Face pull de cima:** a corda e o cabo mais leves, e o rótulo "mãos abrem ao lado da cabeça" perto do cabo, fora da caixa da fase. O clássico fica como estava.
- **Testes:** 488 unitários; no navegador, o guia confere que o Boneco é o padrão e que a troca em "Meus dados" funciona. **Regressão visual:** o Clássico continua comparado com o guia original (0 pixel, IK = 0, `motor.json` e `novas.json` intocados); o Boneco ganhou a linha de base `tests/visual/linha-de-base/estilo-a.json`, gravada **depois da aprovação do Gustavo** (02/11/2026) a partir das 32 folhas de contatos (`node scripts/folha-animacao.mjs <id> --estilo=a`), todas com IK = 0.

**Decisão do Gustavo (02/11/2026):** as 32 folhas aprovadas; publicar no site.

**Depois da publicação (02/11/2026, pedido do Gustavo):** as prévias do "Estilo do boneco" em "Meus dados" ganharam a câmera fechada no corpo (`montarPrevia`); o guia não muda.

**Fica para depois:** a revisão do especialista sobre o Boneco (roteiro pronto) e o enquadramento da puxada unilateral.

## Auditoria do treino: o programa testado em 149.760 combinações (02/11/2026)

**Por quê.** Antes das sessões de anatomia e de design, o Gustavo pediu uma revisão independente da **qualidade do treino**: a base de exercícios, o programa que o gerador monta e a progressão, com evidência e com muitos casos. O R3 (uso real) segue em paralelo, noutra sessão e noutro branch.

**O que foi feito**
- **Teste de estresse reproduzível** (`npm run auditoria`; scripts em `scripts/auditoria/`): 13 cenários fictícios (os 3 atalhos, com e sem os "às vezes tem", os mínimos e as personas) × 3 níveis × 12 divisões de 2 a 6 dias × 8 durações de 20 a 150 min × 5 prioridades × 8 situações de dor = **149.760 programas** em ~2,5 min. Mede volume, equilíbrio, escolha, monotonia, tempo, segurança e o treino do dia num 2º local; guarda 3 exemplos de cada problema. Duas rodadas dão arquivos idênticos.
- **Praticante simulado:** 16 semanas seguindo a sugestão do app com os saltos reais de 15 equipamentos (o corpo é um modelo declarado no script).
- **Inventário dos exercícios e mapa da cobertura** (`revisoes/auditoria/inventario.md` e `cobertura.md`), com a frequência de cada exercício nos programas.
- **Relatório** `revisoes/auditoria-treino.md`: 12 achados por gravidade × frequência, cada um com exemplos, selo, proposta e esforço, e o que está bom. Seção nova na página "Diagnóstico do treino-mvp".

**O que estava bom:** nenhum exercício carregava uma região marcada com dor acima de 5; nenhum dia acima do tempo sem aviso; todo músculo abaixo da meta com aviso e motivo; nenhum dia só com abdominal; os textos dos guias e dos cartões coerentes com a biblioteca e com as regras de técnica.

**Decisões do Gustavo (02/11/2026), item a item:** entram agora os achados 1, 2 (lote 1), 3, 4, 6, 7, 9 (a partir da 3ª semana) e 10; vão para o backlog o 5 e o 8; o 11 é medido no export do R3.

**O que mudou no app** (um commit e um teste por correção)
1. **Articulações:** o cotovelo em 18 exercícios de empurrar e puxar e a lombar no pull-through. Com dor no cotovelo acima de 5, a remada, a puxada e a flexão saíam do lugar só no papel: ficavam no programa.
2. **Motivo verdadeiro no 2º local:** "o único equivalente possível aqui já está no treino de hoje", em vez de "nenhum exercício possível substitui".
3. **Treinos de até 4 exercícios:** os isoladores obrigatórios entram depois das vagas-base. Com 20 min, 48% dos programas zeravam costas ou posteriores na semana; agora 12% (só 2 dias × 3 exercícios), e 0% com 30 min. Regra `selecao.isolador-obrigatorio` revista.
4. **Progressão sem vaivém:** a carga leve sobe 2 degraus só com salto de até ~10%, e uma carga que pesou demais não volta a ser sugerida por 6 sessões. Regras `progressao.carga-leve` e `progressao.salto-grande` revistas. No simulador, as voltas caíram de 5 para 0 (halteres), de 6 para 0 (placas) e de 4 para 0 (graviton).
5. **Só carga que existe:** a barra sobe de 2 × a menor anilha (antes, sempre 2,5 kg); a panturrilha sem halteres registra por degrau (um "0 kg" antigo vale o 1º degrau); a Scott com halteres e o hip thrust no smith seguem o equipamento da versão possível.
6. **`rir.carga-baixa` aplicada:** multiarticular do iniciante com 15 repetições ou mais (ponte, agachamento sem carga, elásticos) fica com reserva 1–2 a partir da 3ª semana.
7. **Lote 1 de fichas e cartões:** ponte de glúteo (o exercício mais prescrito do teste), crucifixo com halteres, crucifixo inverso, cadeira extensora e flexora sentada.
8. **4 exercícios que só pedem halteres**, com ficha e cartão: remada curvada, crucifixo invertido curvado, ponte com halter e supino no chão. Só com halteres, costas e ombro posterior deixam de ficar zerados.

**Antes × depois:** sem guia, de 33% para 18% das prescrições; articulação faltando, de 128.531 ocorrências para 0; ombro posterior abaixo de 4 séries com halteres e banco reto, de 38% para 1%. Efeitos colaterais medidos e aprovados: o abdômen da Ana sai do dia B (4 → 0 séries, com aviso), e mais programas deixam um equivalente do mesmo nível sem uso.

**Snapshots** revistos e aprovados pelo Gustavo (02/11/2026): Ana (ponte com halter, ombro posterior 3 → 6, peito 4 → 6, costas 6 → 7,5, abdômen 4 → 0), Bruno (ponte com halter no Inferior B, nos 2 locais) e as voltas do R2 (barra da Carla 40 → 36 kg; Ana com 9 séries na semana 1).

**Testes:** 501 unitários (eram 488); `npm run check` passando; `npm run test:e2e` com os 64 testes passando (o da volta de 22 dias passou a esperar "9 de 14" séries no Corpo todo A da Ana, eram "8 de 13", pelo programa aprovado). As 32 animações e a linha de base do Boneco não mudaram.

**Fica para depois** (`backlog.md`): os 37 exercícios ainda sem guia, em lotes pela frequência; a 2ª vaga do músculo prioritário; a escada por exercício no peso do corpo e no elástico; a cascata no 2º local (achado novo); e, para a sessão do R3, medir o "estagnado" no export.

**Rascunho de post para o LinkedIn**
> Testei o meu app de treino em 149.760 combinações de pessoa, equipamento, dias, minutos e dor. Ele não "acha": cada programa sai de regras, então dá para rodar todos e contar.
>
> O que me deixou tranquilo: em nenhum caso o app passou um exercício que carrega uma articulação marcada com dor forte. O que me surpreendeu: com dor no cotovelo, a rosca saía, mas a remada ficava, porque o dado dizia que a remada não usa o cotovelo. Um campo esquecido numa planilha vira um treino errado em escala.
>
> Também apareceu um bug que nenhum teste de exemplo pegaria: com halteres de 2 em 2 kg, o app subia a carga, mandava voltar e subia de novo, sem fim. E o exercício mais prescrito de todos, a ponte de glúteo, não tinha nem animação nem texto de como fazer. Agora tem.

---

## Revisão de anatomia: os músculos de cada exercício em 3 lugares (02/11/2026)

**Por quê.** A 2ª das 3 sessões pedidas pelo Gustavo (auditoria do treino → **anatomia** → design). Os músculos de cada exercício aparecem em três lugares que precisam bater: a **biblioteca** (que conta o volume: o secundário vale meia série), o **texto** do guia e do cartão e o **desenho** do Boneco. A auditoria tinha conferido só a biblioteca × o texto.

**O que foi feito**
- **Tabela da anatomia gerada pelos dados** (`npm run auditoria:anatomia`, encadeada no `npm run auditoria`; `revisoes/anatomia/tabela.md`): os 69 exercícios com guia (31 animações e 38 cartões), com a biblioteca, o `target`, o `feel`, o desenho e marcas automáticas onde os três não batem; e toda a biblioteca por músculo. As regras de leitura ficam em `scripts/auditoria/anatomia-regras.ts`, usadas também pelo teste.
- **Contra as fontes:** os 9 pontos da auditoria e cada marca da tabela, com selo. 10 estudos com o resumo lido no PubMed (que voltou a abrir nesta sessão), 5 deles novos em `fontes.md`; EMG só como apoio.
- **Relatório** `revisoes/anatomia.md`: 13 achados por gravidade × frequência, o efeito de cada mudança simulado nas 4 personas antes da decisão, e uma seção nova na página "Diagnóstico do treino-mvp".

**O que estava bom:** todo músculo principal aparece no texto; os 38 cartões batem com a biblioteca; 48 dos 69 exercícios batiam nos três lugares; as costas no desenho (dorsal e meio das costas) batem com os textos; os isoladores com ensaio (extensora, flexora sentada, panturrilha em pé, tríceps acima da cabeça) estão marcados como os ensaios mediram.

**Decisões do Gustavo (02/11/2026), item a item:** entram os achados 1 a 7, 9, 10 e 13; o 8 fica como está (os músculos que só ajudam continuam no desenho, sem contar); o 12 (mergulho) também fica como está.

**O que mudou no app** (um commit e um teste por correção; `tests/unit/anatomia.test.ts`, 13 testes)
1. **Posteriores fora da ponte, do hip thrust e dos coices.** No único ensaio que mediu (hip thrust, Plotkin 2023), os posteriores quase não cresceram. A conta deixava o stiff com uma série a menos.
2. **"Costas" fora dos crucifixos invertidos** (fica no face pull): o cartão pede para não juntar as escápulas, que é o que faz o meio das costas trabalhar.
3. **Adutores em todo agachamento, no leg press e no terra hexagonal** (Kubo 2019, Plotkin 2023, Kinoshita 2026). Não muda treino nenhum (adutores não têm meta). E, de quebra, "prefiro o leg press" passou a manter o volume igual.
4. **O desenho do Boneco segue a biblioteca** em 6 animações, com as folhas aprovadas uma a uma: o glúteo em laranja no afundo, no búlgaro e no stiff unilateral; os adutores no afundo e no búlgaro; a lateral do ombro em laranja no desenvolvimento; e o trapézio fora das elevações laterais (o texto diz que senti-lo é sinal de erro).
5. **Textos:** o desenvolvimento ensina a frente do ombro como principal; o cartão da hiperextensão diz que a lombar segura a coluna; 7 guias passam a citar os secundários ("o bíceps e a parte de trás do ombro ajudam").
6. **A cópia `elevacao-lateral-b` saiu** do motor, do texto e das linhas de base: aparecia duas vezes no catálogo do guia.
7. **As 9 fichas novas** ganharam selo e fonte nos músculos.

**Antes × depois:** marcas a conferir na tabela, de 10 para 0; principal do desenho diferente da biblioteca, de 4 animações para 0; programas com posteriores acima do máximo, de 2.511 para 992; com costas acima do máximo, de 1.493 para 994. Efeito colateral medido: programas com posteriores **zerados**, de 324 para 1.692, todos no cenário "só peso do corpo", em que a biblioteca não tem exercício de posteriores e a ponte só disfarçava isso na conta. O programa é o mesmo, e o aviso aparece em todos os casos.

**Snapshots** revistos e aprovados pelo Gustavo (02/11/2026; `revisoes/anatomia/personas-antes-depois.md`): Ana (stiff unilateral 3 → 4, costas 7,5 → 6, aviso "posteriores 7 de 8"), Bruno (remada baixa 2 → 3), Carla (puxada e stiff 3 → 4), Diego (rosca com elástico 3 → 2).

**Testes:** 512 unitários (eram 501); `npm run check` passando; `npm run test:e2e` com 63 testes (eram 64: saiu o da cópia removida). A linha de base do Boneco mudou só no modo "músculos" das 6 animações aprovadas; o estilo clássico continua idêntico ao guia original.

**Na `main`** desde 02/11/2026, com o ok do Gustavo (o branch `revisao-anatomia` entrou sem commit de merge). O CI do push falhou por tempo, não por lógica: um teste de propriedades levou 5,3 s com a cobertura ligada, acima do limite de 5 s (já tinha acontecido numa rodada anterior). Esse bloco agora tem 30 s.

**Imagem:** `img/anatomia-afundo-frente.png` (afundo de frente, antes em cima e depois embaixo: a faixa laranja na parte de dentro da coxa da frente são os adutores).

**Fica para a sessão de design** (`prompts/sessao-design.md`): os adutores aparecem pequenos na vista de frente; diferenciar na legenda o músculo que "só ajuda" do secundário que conta; e decidir se o estilo clássico continua como opção, já que ele não recebeu estas correções.

**Rascunho de post para o LinkedIn**
> No meu app de treino, cada exercício diz quais músculos trabalha em três lugares: a planilha que conta o volume, o texto que ensina e o desenho animado. Escrevi um script que compara os três, e eles discordavam em 21 de 69 exercícios.
>
> O caso mais curioso: na elevação lateral, o desenho pintava o trapézio de laranja ("sinta aqui"), enquanto o texto dizia "se sentir o trapézio, você está fazendo errado".
>
> O mais importante: a planilha contava os posteriores da coxa na ponte de glúteo, o exercício mais prescrito do app. O único estudo que mediu isso achou que eles quase não crescem ali. Uma meia série a mais na conta, repetida em milhares de programas, vira um treino que parece completo sem ser.
>
> Tudo foi decidido item a item, com a fonte e o efeito nos treinos na mesa antes de mudar qualquer coisa.

---

## Revisão de design e reformulação visual (03/11/2026)

**Por quê.** A 3ª das 3 sessões pedidas pelo Gustavo (auditoria → anatomia → **design**). A 1ª rodada (`revisoes/design.md`) mediu cada tela e o Boneco. O Gustavo pediu então uma revisão mais funda, com muitas fontes, e uma reformulação visual desapegada da estética de antes, salvo o Boneco (`revisoes/design-v2.md`). O protótipo navegável ficou no canvas "treino-mvp · reformulação visual". O Gustavo aprovou tudo ("depois vou revisar") e escolheu, nos itens do Boneco: legenda com listras, o modo Músculos abrindo na melhor vista e o clássico fora do app.

**O que mudou no app** (branch `reformulacao-visual`, um commit por mudança)
- **Base visual:** uma letra só (Atkinson Hyperlegible Next, feita para não confundir I/l/1 e O/0); fundo claro e quente; uma cor só para tocar (azul, que não disputa com o vermelho e o laranja dos músculos); toques de 48 px ou mais; tema escuro com cinza bem escuro. O desenho do Boneco e o palco não mudaram (os tons que ele usa ficam redeclarados no palco).
- **Treino:** "Senti algo" sempre no topo; a sugestão de carga e o aquecimento dentro do cartão da série; "Série feita" grudado no pé da tela enquanto a série está à vista; o descanso num painel grande, com relógio de 72 px.
- **Guia:** todos os controles com 48 px (eram 24 a 31 abaixo de 44); as 3 dicas em letra grande; "Voltar ao treino" na cor do app; o modo Músculos abre na vista em que o músculo principal aparece mais (no afundo, de lado).
- **Exercício sem animação:** a miniatura diz "guia em texto" (ou "sem guia ainda"), não mais "animação em breve"; o cartão abre nas dicas e nos erros, com a montagem segura sempre à vista e o passo a passo recolhido.
- **Cadastro:** a triagem abre numa lista das 9 condições, com "Nenhuma vale para mim" e "Sim, alguma vale" no fim da lista (regra `seguranca.triagem.nenhuma` reescrita). Nível e rotina mostram uma pergunta por vez. O equipamento começa pelo lugar, e "academia completa" preenche valores típicos nos detalhes, só onde a pessoa não respondeu (regra `equipamento.atalhos`): halteres de 2 a 40 kg e polia regulável; nos "sim ou não", o lado conservador. A divisão saiu do cadastro e foi para "Meus dados". As restrições viraram o resumo "Tudo certo?", com "Algo a evitar?" opcional.
- **Navegação:** barra fixa embaixo (Treino, Semana, Meus dados) e "Começar" ao alcance do polegar.
- **O clássico saiu do app:** quem o usava passa ao Boneco. O motor continua com ele, e o teste de equivalência com o guia original continua no projeto `motor`. O teste `guia-visual.spec.ts`, que comparava o clássico dentro do app, saiu.

**Medido** (`scripts/design/capturas.spec.ts` e os testes novos em `tests/e2e/telas.spec.ts`)
- **Toque e contraste:** 0 área de toque abaixo de 44 px e 0 texto abaixo do contraste mínimo, em todas as telas, nos 2 temas e a 360 px (antes: o guia com 24 a 31 toques pequenos e 6 textos abaixo do mínimo).
- **"Série feita":** visível sem rolar nas 2 séries, a 412 e a 360 px (antes: começava a 98% e a 121% da altura da tela).
- **Cadastro:** até 13 toques e 0 caractere sem contar o equipamento (eram até 15). Com "academia completa", nenhum detalhe a mais para responder.

**Imagens:** `img/v2-triagem.png`, `img/v2-programa.png`, `img/v2-treino.png`, `img/v2-guia.png`, `img/v2-equipamento.png` (antes, depois no claro, depois no escuro).

**Testes:** 514 unitários (eram 512) e 47 no navegador, todos passando (`npm run check`, `npm run test:e2e`).

**Boneco: listras e polia perto do corpo** (branch `boneco-legenda`, a partir de `reformulacao-visual`)
- **Legenda A:** o músculo que só ajuda a firmar (em 15 animações) sai listrado de laranja, e a legenda do guia ganha 3 itens. Uma lista no motor, `SO_AJUDA`, travada por `tests/unit/legenda.test.ts` contra a biblioteca.
- **Polia perto do corpo:** no modo Músculos, a câmera fica perto do corpo quando ele ocupa menos de 70% do palco (11 animações).
- As 22 folhas foram **aprovadas pelo Gustavo em 03/11/2026**, e a linha de base `estilo-a.json` foi gravada de novo.

**O que ficou para depois**
- Os 21 ícones de equipamento que faltam (item 8).
- O fim do treino, a semana e a evolução ganharam o sistema visual novo, mas mantêm a disposição de antes. A versão do protótipo, com os três números grandes no fim, fica para a próxima rodada.
- Conferir se a letra tem algarismos de largura igual.
- Teste de verdade, com uma mão, na academia.

**Rascunho de post para o LinkedIn**
> Refiz a cara do meu app de treino, com uma regra só: o que a mão precisa tocar fica embaixo, ao alcance do polegar. O botão "série feita", o que mais se toca no app, começava fora da tela na primeira série. Agora ele fica grudado no pé da tela.
>
> Medi tudo por script: nenhuma área de toque menor que 44 px, nenhum texto com contraste baixo, nos temas claro e escuro, até num celular pequeno. Antes, a tela que ensina o exercício tinha 25 botões pequenos demais.
>
> O boneco animado ficou igual, porque estava bom. O que mudou foi tudo em volta dele.

**Na `main`** desde 03/11/2026, com o ok do Gustavo: os branches `revisao-design`, `reformulacao-visual` e `boneco-legenda` entraram sem commit de merge e foram publicados no site. Testes: 517 unitários e 47 no navegador.

## Equipamento mínimo: quem treina com o corpo, ou com um aparelho só (03/11/2026)

**Por quê.** O app precisa funcionar para quem tem menos que o Gustavo: quem treina no quarto, na sala, no hotel, sem nada ou com um aparelho só. A meta foi um programa tão bem fundamentado, seguro e guiado quanto o da academia, dentro do que a evidência permite, e dizer com clareza onde ela não permite.

**O que foi feito**
- **Mapa e estresse reproduzíveis** (`npm run auditoria`; `scripts/auditoria/minimo*.ts`): o inventário vazio, os 46 itens sozinhos e 5 pares de casa, 483.840 programas. Duas rodadas dão arquivos idênticos. Números em `revisoes/equipamento-minimo/`.
- **Pesquisa** (`pesquisa-v2/10-equipamento-minimo.md`): 7 perguntas, com selo, lacunas e buscas no PubMed. Três pesquisadores trabalharam em paralelo, e as fontes centrais foram relidas.
- **Relatório** (`revisoes/equipamento-minimo.md`): 10 achados e 6 perguntas para o Gustavo, com a evidência e o efeito medido.

**Decisões do Gustavo (03/11/2026):**
- o botão novo do cadastro se chama "Corpo livre";
- o app não sugere comprar nada: "se a pessoa marcou que não tem nada, ela não tem nada";
- mochila e galão não entram como carga, e a remada na mesa também não (decidida pela sessão, a pedido dele);
- todos os exercícios ganham animação;
- o aviso de limite do peso do corpo é sutil;
- os três problemas principais foram corrigidos.

**O que mudou no app** (um commit e um teste por correção)
1. **"Corpo livre"**, o 4º atalho do cadastro: o toque desmarca tudo e explica que o programa usa o chão, uma parede e uma cadeira.
2. **4 exercícios novos de peso do corpo**, com ficha e cartão: flexão com as mãos juntas, pike, flexão de joelho deslizante e nórdico. Sem nada, os posteriores da coxa iam de 0 para 6,7 séries por semana.
3. **O dia "Puxar" diz a verdade.** Sem nada para puxar, a divisão recomendada é a de corpo todo. Se a pessoa escolhe outra, o aviso diz "exercícios de outros músculos", e não mais "dos músculos do dia".
4. **Aviso da vaga sem compra:** "Sem algo para puxar: costas, bíceps e ombro de trás ficam sem exercício…".
5. **Escada própria por exercício**, guardada como dado. O elástico sobe pelas intensidades informadas. As faixas de repetições ficaram mais estreitas, e o degrau sobe com a 1ª série no topo. No fim da escada, aparece um aviso sutil. No simulador, os casos que não subiam em 16 semanas caíram de 30 para 12 de 52.
6. **O corte de tempo nunca zera um músculo**, e "dobrar o quadril" recorre à flexão de joelho.
7. **9 animações em revisão**, com folha de contatos e `ik=0`. Até a aprovação, cada uma aparece como cartão de texto.
8. **Personas Elisa** (sem nada) **e Fábio** (só barra fixa de porta), teste de propriedade do vazio e de cada item sozinho, e e2e do caminho "Corpo livre".

![O programa de quem não tem nada](img/equipamento-minimo-programa.png)

**Antes × depois** no relatório. Os efeitos colaterais, medidos: mais casos de peito, tríceps e glúteo acima do máximo do nível em quem não priorizou esses músculos, e mais repetição da flexão deslizante entre os dias.

**Testes:** 549 unitários (eram 501), `npm run check` passando, os e2e passando (o "Corpo livre" é novo; 2 foram ajustados ao programa novo da Ana). As 31 animações e a linha de base do Boneco não mudaram.

**Fica para depois** (`backlog.md`): kettlebell como halter, flexão na suspensão, o aviso de tempo que sobra, a lista "o que tem em casa", a flexão com as mãos fechadas para o punho, a remada na mesa e as animações do elástico.

**Rascunho de post para o LinkedIn**
> Perguntei ao meu app de treino o que ele faria por quem não tem equipamento nenhum. Testei em quase meio milhão de combinações: ninguém se machucava, mas costas, bíceps e a parte de trás da coxa ficavam zeradas. E havia um "dia de puxar" com panturrilha e abdominal, apresentado como se fosse dos músculos do dia.
>
> A pesquisa foi clara: sem algo para segurar e puxar, não existe exercício de costas, e nenhum estudo testou a mesa da cozinha ou a mochila cheia. Então o app passou a dizer isso com todas as letras, sem tentar vender nada. E ganhou 4 exercícios com evidência para o resto do corpo, como o nórdico, que cresce a parte de trás da coxa só com o peso do corpo.

---

## Catálogo completo, continuação: 14 animações prontas para aprovar, 5 peças novas e a conferência das 40 antigas (04/11/2026)

**Por quê.** O Gustavo pediu "a melhor recomendação e mais apropriada, e que todos os treinos tenham a animação". Depois dos 25 exercícios novos do catálogo, 83 dos 135 ainda apareciam como cartão de texto. Esta continuação fez as famílias novas (suspensão, bola e paralelas, caneleiras, mini-band e roda) chegarem à folha, montou a fila do resto e conferiu, uma a uma, as 40 animações antigas contra as fichas.

**O que foi feito**
- **5 peças novas no motor** (`src/engine/desenho.ts`), todas como funções novas, sem mexer em nenhuma animação aprovada: a fita de suspensão (âncora no alto, um trecho único e duas fitas até as mãos ou os pés), as paralelas, a caneleira (uma caixa presa acima do tornozelo), o laço da mini-band (feito com a peça do elástico) e a roda abdominal. E a forma clássica dos adutores, que a adução com caneleira tem como principal.
- **14 animações em revisão**, cada uma com folha de contatos, medidas (`scripts/medir-animacao.mjs`, que agora imprime o comprimento da fita por pose) e conferência escrita "o que a fonte pede × o que o boneco faz": remada, rosca, T, tríceps, flexão de joelho e búlgaro na suspensão; abdominal na bola, ponte com os pés na bola e elevação de joelhos nas paralelas; extensão de joelho, abdução e adução com caneleira; abdução com mini-band; roda abdominal. Os textos do guia dos 14 estão prontos. Nas quatro de pé na suspensão, o corpo gira sobre os calcanhares: a fita não estica, então o ângulo do tronco em cada fase sai da geometria, não da mão.
- **Conferência das 40 antigas** (`revisoes/catalogo/conferencia/antigas.md`): 38 batem com a ficha, dentro de 1–3 cm. Duas correções ficaram em revisão, com a folha antes × depois: a barra reta da rosca na polia "encolhia" 9 cm no meio da subida, e as mãos do pike, que deveriam ficar plantadas, subiam 5 cm. As 25 do guia original não tinham ficha e ganharam uma ficha curta cada.
- **Fila dos outros 69** (`revisoes/catalogo/fila.md`), por frequência medida e custo: 11 só com halter e banco rendem mais por unidade de custo (321 mil prescrições, nenhuma peça nova); as 13 máquinas de perna pedem a peça mais cara e cobrem 228 mil; os 12 do elástico (311 mil) esperam o R4.
- **Auditoria e mapa do catálogo regravados com os 135** (a versão de 110 ficou guardada): o "só kettlebell" caiu de 11 para 7 vagas vazias, a polia dupla de 7 para 4, a casa com os "às vezes tem" de 4 para 1.

![Uma pose de cada peça nova](img/catalogo-pecas-novas.png)

**Decisões do Gustavo (04/11/2026):** continuar na branch `claude/focused-shannon-7243on`; a mini-band sai agora e os 12 do elástico esperam o R4. **Esperando a decisão dele:** as 14 folhas (uma família por vez), as 2 correções, a ordem da fila e a ida para a `main`.

**Medido:** nenhuma das 14 animações muda o programa das 6 personas nem o do 2º local do Bruno (os exercícios novos são do nível 2 das suas vagas). O que muda é o guia: 14 cartões viram animação quando aprovadas.

**Testes:** `npm run check` passando (600 unitários); e2e e motor rodados no fim (as linhas de base das 52 aprovadas não mudaram); auditoria idêntica em duas rodadas.

**Fica para depois** (`backlog.md`): os 12 do elástico depois do R4; os 55 da fila em blocos; a seção do Diagnóstico, só pela conta certa; a opção (c) dos objetivos; as 17 fontes do `10` fora do `fontes.md`; as duas leituras do PubMed, que a rede da sessão bloqueou.

**Rascunho de post para o LinkedIn**
> Hoje o boneco do meu app de treino aprendeu a usar fita de suspensão, paralelas, caneleira, mini-band e roda abdominal. Catorze exercícios novos, cada um com a folha de contatos, as medidas em centímetros e uma tabela "o que a fonte pede × o que o boneco faz".
>
> O detalhe que mais me ensinou: a fita de suspensão não estica. Então, quando a pessoa puxa o corpo, ela não "chega" nas mãos; o corpo inteiro gira sobre os calcanhares e sobe. Deixar a geometria decidir o ângulo do tronco em cada fase, em vez de desenhar à mão, foi o que fez a animação parecer certa.
>
> E, antes de aprovar o que é novo, conferi as 40 animações antigas uma a uma. Trinta e oito batem com a ficha. Duas vão para a mesa: uma barra que encolhia 9 cm no meio da subida e um par de mãos que deveria ficar no chão e não ficava.

---

## Auditoria independente: 14 animações aprovadas, 4 exercícios novos, 2 correções do gerador e um piloto do modo Erros (04/11/2026)

**Por quê.** O Gustavo pediu uma auditoria por outro modelo, sem histórico no projeto: mapear o que existe, julgar a escolha dos exercícios, apontar o que falta, olhar a animação como um treinador olha o vídeo do aluno e **decidir e executar** as pendências do catálogo, em vez de deixá-las para ele. O relatório inteiro está em `revisoes/auditoria-fable.md`.

**O que foi feito**
- **As 14 animações em revisão foram aprovadas**, família a família (suspensão, bola e paralelas, caneleiras, mini-band e roda), pela conferência escrita e pela medida refeita (ik = 0 em todas; fita de comprimento fixo; mãos na largura da pegada). Nenhum programa de persona mudou. São 66 animações no app (eram 52).
- **As 2 correções antigas entraram** (as mãos plantadas do pike e a barra de largura fixa da rosca na polia). Decisão de produto: uma animação do guia original corrigida passa a ter linha de base própria, gravada do motor (`CORRIGIDAS` em `tests/motor/equivalencia.spec.ts`); as outras 24 continuam idênticas ao guia.
- **4 exercícios novos**, medidos numa cópia antes de entrar: abdução e adução deitado de lado sem carga, extensão de joelho com elástico e panturrilha sentada com halter. As vagas vazias somadas nos 55 cenários caíram de 431 para 313; a "casa com halteres e elásticos" foi de 4 para 0 vagas vazias.
- **2 correções do gerador**, achadas ao medir as entradas: o teto semanal de 20 séries não era conferido no preenchimento das vagas (no modelo de 6 dias, três vagas de glúteo somavam 21 já no mínimo); e um complemento do grupo prioritário tirava o único exercício direto de outro músculo (na Ana, a abdução tirava o crucifixo invertido do ombro posterior). Agora o único exercício direto de um músculo com meta vem antes dos complementos prioritários.
- **Folha-piloto do modo Erros** (`revisoes/auditoria-fable/erros-piloto.png`): o certo como figura cheia e só a parte errada em vermelho tracejado, com o nome do erro. Nenhuma linha de base mudou; a chave fica desligada até o Gustavo aprovar.
- O cartão do agachamento com barra (era o único exercício do programa da Carla sem guia nenhum), o script de aprovação corrigido e o backlog atualizado.

![Modo Erros: hoje × proposta](img/auditoria-fable-erros.png)

**Antes × depois nas personas:** a Ana não muda; o Bruno e o Diego ganham a extensão de joelho com elástico (vaga obrigatória da extensora); o Diego perde o face pull do dia B por falta de minutos; na academia do bairro, o Bruno passa a fazer a cadeira extensora. Snapshots regravados depois de registrados no relatório.

**O que o auditor discorda ou deixa como opção** (com a recomendação marcada no relatório): o texto do "porquê" do nível 2 ("entra a melhor possível" soa como "pior"); "prefiro este" só vale dentro do mesmo nível; o ombro posterior como secundário da barra fixa supinada; "estagnado" em 3 sessões (medir no R3 antes); o zod 4; e um R4 pequeno (erro sobre o certo, rótulos fora do corpo, vista pelo movimento) para destravar as 12 animações do elástico.

**Medido:** `npm run check` com 615 testes (eram 600); projeto `motor` passando com as linhas de base regravadas; auditoria completa regravada com os 139 exercícios (38,9% das prescrições do estresse ainda sem animação, eram 33,9%: as 4 entradas novas tapam vagas vazias e por isso são muito prescritas, 237 mil vezes; vão para o topo da fila), idêntica em duas rodadas.

**Rascunho de post para o LinkedIn**
> Pedi a um segundo modelo que auditasse o meu app de treino do zero: o que existe, se os exercícios escolhidos têm base, o que falta e se o boneco ensina bem. Ele podia discordar de tudo, desde que dissesse onde, por quê e com qual fonte.
>
> O achado que mais me ensinou veio de uma medição, não de uma opinião. Ao acrescentar dois exercícios sem carga para quem treina em casa, apareceu um limite que o gerador não conferia: num modelo de 6 dias, o mínimo de séries sozinho já passava do teto semanal do glúteo. O bug existia antes; ninguém tinha a combinação que o mostrava.
>
> E, nas animações, o veredito foi o que eu sentia: as poses estão certas, o que falta é o erro saltar aos olhos. A proposta veio com uma folha-piloto, lado a lado com o atual, antes de mudar qualquer coisa.

---

## R4: o erro sobre o certo, os rótulos fora do corpo, a vista pelo movimento e as 16 animações do elástico e da auditoria (05/11/2026)

**Por quê.** O retorno do Gustavo na folha do elástico (04/11): "precisa aprimorar ainda o boneco, em especial a visualização do treino e do erro". A auditoria propôs um R4 pequeno, de **cena** e não de corpo (o esqueleto, as poses e os músculos ficam como estão), com a folha-piloto do modo Erros; o Gustavo aprovou a direção em 05/11, e as 12 animações do elástico esperavam por isso. Prompt em `prompts/sessao-r4-boneco.md`; as folhas de decisão e os lotes em `revisoes/r4/`.

**O que mudou no Boneco** (três regras determinísticas, aplicadas por cima de todas as animações)
- **O erro sobre o certo.** No modo Erros, o certo é a figura cheia e só a parte do corpo que erra aparece em vermelho tracejado, com o nome do erro (o título do texto do guia, que a tela passa ao motor) ao lado da junta que mais se afasta. O modo abre no instante em que o certo e o errado mais se afastam (medido em 48 instantes do ciclo; antes, no começo, em que vários erros nem apareciam). O equipamento da pose errada também aparece, em vermelho translúcido. Erro em que o corpo não muda (o punho com o kettlebell, o elástico no pescoço): só o objeto errado em vermelho, com o nome na mão. Legenda nova: "execução correta" e "a parte que erra".
- **Rótulos fora do corpo.** O rótulo de técnica que cairia por cima do corpo em algum instante do ciclo vai para o lugar livre mais perto da âncora (dentro do palco, abaixo da caixa da fase, fora da silhueta, sem cruzar outro rótulo), com uma linha fina até o ponto; o deslocamento é fixo no ciclo, então o rótulo acompanha a âncora sem pular de lado; o rótulo largo quebra em duas linhas; quem já está fora não se move. Medido na largura do app: 58 das 172 linhas de rótulo se movem.
- **A vista que abre é a do maior movimento.** O modo Técnica abre na vista em que a trajetória da mão (ou do pé) é mais longa na tela, em fração da largura do palco; empate (menos de 15%) ou ruído (menos de 8% do palco) mantém a 1ª vista. Medido: mudam só os dois crucifixos na polia, o face pull, e os seus pares com elástico, todos para a vista de cima. A miniatura do cartão fica no modo Músculos (decisão do Gustavo).

![Antes × depois: o erro sobre o certo e os rótulos fora do corpo](img/r4-erro-sobre-o-certo.png)

**As 16 animações** (12 do elástico, 4 da auditoria), cada uma com folha, medida (ik = 0 em todas; a faixa do elástico afinando na fase em que o músculo encurta) e conferência escrita (`revisoes/elastico/`, `revisoes/catalogo/conferencia/`), aprovadas pelo Gustavo em 05/11. A pose nova é a de bruços (flexão de joelho); as outras partem das aprovadas mais parecidas. A âncora do elástico preso num ponto virou um **poste fino com anel** (de lado, a porta cobriria o corpo). São **82 animações no app** (eram 66); os 16 cartões viraram texto completo.

**Antes × depois nas personas:** só o Diego muda: no Corpo todo A, o agachamento com o peso do corpo dá lugar ao agachamento com elástico (equivalentes; o desempate pela animação aprovada). Bruno e Carla não mudam.

**Medido:** `npm run check` com 647 testes (eram 615); e2e com 46 testes; linhas de base regravadas (`estilo-a.json`: 82 animações, 15.624 quadros; `novas.json`: 58) e conferidas sem as variáveis; auditoria completa idêntica em duas rodadas, com 22,5% das prescrições do estresse sem animação (eram 38,9%).

**Decisões que ficaram registradas:** a Silhueta continua no modo Erros antigo; o estilo clássico não muda um byte (a regressão contra o guia original continua verde); o poste como âncora é escolha de desenho, confirmada pelo Gustavo.

**Fica para depois** (`backlog.md`): a câmera perto do corpo no modo Técnica, a vista de cima na adução deitada, a mão por cima do disco de frente, a sombra no chão, a miniatura pelo movimento; a fila dos 57 sem animação.

**Rascunho de post para o LinkedIn**
> O boneco do meu app de treino aprendeu a mostrar o erro de outro jeito. Antes, a figura errada aparecia inteira em vermelho, com o certo desenhado por cima em palitos verdes, e a pessoa tinha que procurar onde estava a diferença. Agora o certo é a figura, e só a parte que erra aparece em vermelho tracejado, com o nome do erro ao lado. O instante do quadro também é medido: o motor acha o momento do ciclo em que o certo e o errado mais se afastam.
>
> O detalhe que mais me ensinou: um rótulo de texto em cima do corpo atrapalha mais do que ajuda. A regra nova empurra o rótulo para o lugar livre mais perto, com uma linha fina até o ponto, e mantém o deslocamento fixo no ciclo inteiro, para ele não pular de lado quando a animação roda.
>
> Com isso, saíram as doze animações do elástico que esperavam na fila, cada uma com a folha de contatos, a medida em centímetros e a tabela "o que a fonte pede × o que o boneco faz". O elástico afina quando estica: dá para ver onde a tensão está.

---

## Qualidade dos treinos gerados: 911 mil programas, 9 pesquisas e o treino de 3 exercícios que virou 5 (05 e 06/11/2026)

**Por quê.** O Gustavo marcou opções aleatórias no cadastro, escolheu 60 minutos e nenhum equipamento, e recebeu um treino de 3 exercícios. Pelo que ele conhece, um treino tem 5 a 7. A pergunta valia para o app inteiro: o gerador está certo, quando está errado e o que mudar.

**O que foi feito.** Um estresse novo (`npm run auditoria:qualidade`): 911.625 programas, com os 55 cenários de equipamento, os 3 níveis, 2 a 6 dias, 30 a 90 min, 13 combinações de prioridade, dor leve e forte em cada região e exercício evitado, em 4 processos com junção determinística. `npm run auditoria:verificar` passou a conferir por hash que a auditoria inteira sai idêntica em duas rodadas. Nove pesquisas por grupamento, uma das combinações por dia e uma da prioridade, com 94 fontes novas conferidas no PubMed ou no Crossref (`docs/pesquisa-v2/13` a `15`). Cada opção para a vaga sem exercício virou um protótipo descartável medido na grade inteira, nas personas e no caso dele; ele aprovou as recomendações das decisões 1 a 7, que entraram uma por vez (`docs/revisoes/qualidade-treinos.md`, Parte F).

**O que se descobriu.** O caso dos 3 exercícios tinha duas origens: um exercício evitado num cenário sem opção (a flexão, o único empurrar sem equipamento) e 6 dias sem como puxar (dois dias de "Puxar" com 2 exercícios). "5 a 7 exercícios" é prática de treinadores; os ensaios usam de 2 a 8, e o ACSM de 2026 conta séries por músculo por semana. Um exercício só, com o volume certo, cresce o músculo inteiro; o 2º serve à região. A prioridade era "foco pequeno, mantendo os outros": 16% das séries com um grupo de foco.

**Medido** (grade de qualidade, antes → depois):

| | Antes | Depois |
|---|---:|---:|
| Dias com até 3 exercícios, 45 min ou mais (sem dor nem exercício evitado) | 16,5% | 6,6% |
| Idem, sem equipamento | 20% | 0% |
| Programas que usam menos de 70% dos minutos | 35% | 21,8% |
| Mediana do uso dos minutos com 60 min | 75% | 95% |
| Abdômen a zero na semana | 11,6% | 5,9% |
| Músculo acima de 20 séries; dia acima do tempo sem aviso | 0; 0 | 0; 0 |

**Antes × depois nas personas:** o Fábio (só barra fixa) ganha as duas pegadas da barra no mesmo dia (costas de 8 para 12 séries), o búlgaro e o nórdico de 6 a 10; a Ana ganha o supino no lugar do crucifixo no dia B e o abdominal protegido, que custou 2 séries do búlgaro; o Diego chega ao piso do ombro de trás; a Ana e a Carla recebem o aviso de focos que competem. O caso do Gustavo: 4, 4 e 6 exercícios (26 a 45 min) viram 5, 5 e 6 (51 a 58 min).

**Também:** `npm run check` com 670 testes (eram 647); 48 testes de ponta a ponta; as linhas de base visuais regravadas só nas duas puxadas que ganharam o ombro de trás; 7 regras novas e 14 revistas (141 no total).

**Fica para depois** (`backlog.md`, "Da qualidade dos treinos gerados"): a prioridade puxar frequência; o custo da proteção do abdômen em treinos de 30 min (40% com um dia acima do tempo, eram 26%); a repetição no Corpo todo 6x; a panturrilha no degrau; mais séries para todos quando sobra tempo, também na academia.

**Rascunho de post para o LinkedIn**
> Um treino de 60 minutos com 3 exercícios. Foi o que o meu app de treino gerou quando eu marquei "sem equipamento" no cadastro. Em vez de ajustar o caso, rodei o gerador 911 mil vezes, com todas as combinações de equipamento, dias, minutos, foco e dor, e medi exercício por dia, tempo usado e séries por músculo.
>
> O que eu aprendi: "um treino tem 5 a 7 exercícios" não vem de estudo. Os ensaios de hipertrofia usam de 2 a 8, e o que conta é o número de séries por músculo por semana. O app acertava nessa conta e errava na experiência: encurtava o treino em vez de usar o tempo que eu tinha dado.
>
> A mudança foi pequena e medida: quando falta o equipamento para um exercício, entra outro movimento do mesmo músculo, e o tempo que sobra vira série. Os dias com até 3 exercícios caíram de 20% para zero no treino sem equipamento. E ficou registrado o que piorou, para eu decidir depois.

## Próximos passos: o retrato medido, 7 frentes de pesquisa, a biblioteca ampliada e a ordem do R5 (06 e 07/11/2026)

**Por quê.** Com os marcos M0 a M5, R0 a R2 e o R4 feitos e o R3 (uso real) em andamento, o Gustavo pediu um retrato honesto do app e uma recomendação de onde investir: a qualidade e a variação dos treinos, as combinações por dia, a experiência de uso, uma opção para a pessoa montar o próprio treino com um avaliador, e o que mais faltasse. No meio da sessão, ele testou o app sem equipamento e com foco nos superiores, recebeu treinos curtos e genéricos, e pediu duas rodadas extras: "cansar os testes" de corpo livre e uma pesquisa ampla (internet, YouTube, fontes confiáveis) para dar opções a todas as combinações. Só documentos: nada do app mudou.

**O que foi feito.**
- **O retrato** (`revisoes/proximos-passos.md`, parte 1): 670 testes unitários e 48 de ponta a ponta passando; a auditoria completa com os mesmos arquivos da `main`; as 141 regras por selo (66% consenso); o catálogo por cenário; a grade de qualidade; o backlog por frente e estado; o que o redesign está mudando.
- **Cinco frentes em paralelo** (`revisoes/proximos-passos/a-qualidade.md` a `e-produto.md`): qualidade e variação; "monte o seu treino" e um avaliador (protótipo que achou 3 defeitos reais do gerador); fluxo e função (achou que **a nota de dor do "Senti algo" não fica guardada** e que **um treino vazio conta como feito**, os dois conferidos no código); progressão de longo prazo (4 defeitos de lógica num simulador de 24 e 52 semanas); e o que falta para abrir a família e amigos (o texto da foto, termos, uma tela de erro com "Exportar").
- **Rodada de corpo livre** (`f-corpo-livre.md`, `pesquisa-v2/16-corpo-livre-e-casa.md`): numa grade de 15.300 programas só sem equipamento, a semana com foco nos superiores tinha 1,9 exercício diferente de superiores; 3 pesquisadores acharam 7 exercícios novos que valem a pena.
- **Rodada da biblioteca ampliada** (`g-biblioteca-ampliada.md`, `pesquisa-v2/17-biblioteca-ampliada.md`): 5 frentes (programas de treinadores, YouTube, lacunas de equipamento, evidência, o que faz um treino agradável), uma **régua** de qualidade em dois níveis (defeitos que não podem piorar; notas que devem melhorar), 32 exercícios novos medidos em **108.900 programas** e **duas revisões cegas** por treinadores independentes simulados (que não sabiam qual semana era de qual versão).
- **Fontes:** de 331 para 507 em `pesquisa/fontes.md` (176 chaves novas e 7 atualizadas), cada PMID conferido no PubMed (autor, ano, título; retratados marcados). Sites que bloqueiam robôs não foram contornados.

**Medido** (biblioteca ampliada no protótipo, grade de 108.900 programas, os 36.300 sem dor):

| | Hoje | Proposta |
|---|---:|---:|
| Programas sem nenhum defeito | 73,4% | 83,8% |
| Defeitos que pioram | — | nenhum |
| O mesmo exercício em todos os dias, sem alternativa | 44,1% | 15,6% |
| Exercícios diferentes por semana | 12,9 | 15,8 |
| Sem equipamento: exercícios por dia | 4,9 | 5,4 |
| Dias com 3 ou mais cartões de texto (sem animação) | 8,4% | 74,9% (19,5% com os 5 animados) |
| Revisão cega: personas melhores / piores / iguais | — | 12 / 0 / 6 |

**Decidido em 07/11** (`proximos-passos.md`, parte 3; o Gustavo pediu que a sessão decidisse): os cartões de texto ficam até as 5 animações de corpo livre mais prescritas; o foco ganha um marco próprio; a ordem é **R5a** (o registro que não engana) → **R5-CL** (biblioteca ampliada) → **R5d** (o foco que aparece) → **R5-anim** (os 5 de corpo livre) → **R5b** (o avaliador) → **R5c** (abrir para família e amigos). O limiar de empurrar ÷ puxar é 1,5; "usar todo o tempo que sobra" ficou descartado. Uma sessão nova conduz os marcos a partir de `prompts/sessao-desenvolvimento.md`.

**Fica para depois** (`backlog.md`, "Da sessão de próximos passos"): o "monte o seu treino" do zero e a leitura de programa por IA; os gatilhos da semana leve pelo export do R3; a variação por blocos; as costas sem algo para puxar (sem saída honesta).

**Rascunho de post para o LinkedIn**
> Pedi a uma "equipe" de agentes de IA para responder uma pergunta simples sobre o meu app de treino: o que melhorar primeiro? A resposta mais útil não foi uma função nova. Foi achar duas coisas que enganavam sem ninguém perceber: a dor que a pessoa registrava no meio do treino não ficava guardada, e um treino aberto e fechado sem nenhuma série contava como feito.
>
> Depois, testando eu mesmo sem equipamento, recebi treinos curtos e genéricos. Em vez de ajustar o meu caso, o app foi testado em 108.900 combinações de equipamento, nível, dias, tempo e foco, com uma régua de qualidade em duas camadas: o que não pode piorar e o que deve melhorar. Com 32 exercícios novos (de flexão com os pés elevados a abertura com elástico), os programas sem nenhum defeito foram de 73% para 84%, e o mesmo exercício repetido todos os dias por falta de opção caiu de 44% para 16%.
>
> E dois revisores, sem saber qual semana era de qual versão, preferiram a nova em 12 de 18 casos e não preferiram a antiga em nenhum. O que eles ainda criticaram (o foco escolhido recebe pouco a mais que o resto) vira o próximo passo. Uma coisa não teve solução: treinar as costas sem nada para puxar. Nenhum estudo, treinador ou vídeo sério mostrou um jeito honesto, e o app continua dizendo isso.

---

## R5c: Abrir para família e amigos (07/11/2026)

**Por quê.** O Gustavo decidiu (06/11) abrir o app para família e amigos, não para o público. A frente E mediu o que faltava para outra pessoa usar sem ele por perto: três telas diziam que a foto "não fica guardada no servidor" sem dizer que ela vai para a Anthropic, nos EUA; um erro de tela deixava a página em branco, sem caminho até "Exportar"; não havia termos nem canal de problema; e "série", "repetição" e "carga" não eram explicados em lugar nenhum. O R5c veio antes dos outros marcos do R5 a pedido do Gustavo; ele não mexe no gerador, então não conflita com eles.

**O que mudou** (branch `claude/kind-cori-879ak9`, a partir da `main` `b92fa13`; o lote do redesign não está na `main`, então tudo é o mínimo funcional com os componentes de hoje, e as telas seguem como pedidos ao design, itens 11 a 17 de `revisoes/proximos-passos.md`)
- **A foto (P1).** As 3 telas usam o mesmo texto: a foto vai reduzida e sem a localização para a Anthropic, empresa dos EUA; o servidor do app não guarda; a Anthropic diz que apaga em até 30 dias, com exceções. Na tela da foto, uma **caixa de autorização** antes do 1º envio diz para onde a foto vai, por quanto tempo fica lá e que não treina modelos; o botão das fotos fica desligado até a pessoa marcar. A data fica só no aparelho, e "Retirar a autorização" (na foto e em Meus dados) a apaga. Regra nova `privacidade.foto` (consenso, norma).
- **Uma descoberta ao reler as fontes:** a página da Anthropic sobre servidores (15/06/2026) diz que o dado é **guardado nos EUA, mas pode ser processado também na Europa, na Ásia e na Austrália**; e um envio marcado como violação da política de uso pode ficar **até 2 anos**. As duas coisas entraram no texto (fonte nova `anthropic-servidores`). A retenção especial dos "Covered Models" só vale para quem tem retenção zero contratada, não para o app.
- **Tela de erro (P4).** Em volta de tudo, sem depender do resto do app: "Exportar meus dados" lê o armazenamento direto (mesmo um dado que o app não consegue mais ler), "Tentar de novo", "Avisar um problema" e a versão.
- **Não perder os dados (P3).** Meus dados mostra "Última cópia: hoje / há N dias / nenhuma cópia ainda"; diz quando o navegador **negou** guardar de forma permanente; o início lembra de exportar depois de 3 treinos sem cópia (e cópia com mais de 7 dias), abaixo de "Começar", com "Exportar agora" e "Agora não" (7 dias). No iPhone aberto no Safari, um aviso com os passos para instalar, até o "Entendi". Tudo no `localStorage`: o estado guardado **não mudou de versão**. Regras `dados.copia`, `dados.instalar-iphone`, `dados.persistente`.
- **Termos e canal (P2, P5).** A página `/termos` (rascunho para o advogado): o que o app faz e não faz, os dados no aparelho, a foto, o que Vercel, Google e Anthropic recebem, os direitos do art. 18 da LGPD (lido hoje) e como exercê-los no próprio app. Link nas boas-vindas, em Meus dados e na tela de erro. "Avisar um problema" leva a versão, o aparelho e a tela, e nunca o estado do app. O nome e o e-mail vêm de variáveis da Vercel (`VITE_RESPONSAVEL`, `VITE_CONTATO_EMAIL`): **nenhum dado pessoal no repositório**.
- **"Como ler o seu treino" (B2).** No programa, aberto até o 1º treino terminado: série, repetição, carga, descanso e RIR, cada um com o seu selo; no iniciante, a linha da fase de aprendizado. Regra nova `treino.leitura`.
- **Limite compartilhado (B1, feito depois do ok do Gustavo em 07/11).** O limite diário da foto (10 por aparelho, 40 por IP) passa a valer para todas as instâncias da função, num Redis do Upstash, com um comando por pedido e sem dependência nova. Basta criar o banco pelo Marketplace da Vercel (plano grátis), que cria as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN`; sem elas, vale o contador em memória, como antes. O script foi rodado num Redis local: os pedidos barrados não somam no IP.
- **Também:** o limite da foto confere o aparelho e o IP juntos (um pedido barrado pelo aparelho gastava a cota do IP); ícone do iPhone (`apple-touch-icon` de 180 px, gerado do `icon.svg` por `scripts/icone-iphone.mjs`; o lote 5 do redesign pode trocar o desenho); "Apagar tudo" apaga também o que fica no `localStorage`.

**Medido**

| | Antes | Depois |
|---|---:|---:|
| Telas com "não fica guardada no servidor" sem dizer para onde a foto vai | 3 | 0 (um teste falha se a frase voltar) |
| Tela de erro com saída até "Exportar" | 0 | 1, em volta de todas as telas |
| e2e: erro forçado → a saída aparece e o export baixa o arquivo com o programa | — | passa |
| e2e: a caixa da foto aparece antes do 1º envio, não depois, e volta ao retirar | — | passa |
| e2e: "Última cópia" em Meus dados (nenhuma → hoje, também depois de recarregar) | — | passa |
| Lighthouse de acessibilidade (boas-vindas, termos, programa, Meus dados, caixa da foto, tela de erro) | — | 100 nas 6 (meta ≥ 90) |
| Toque ≥ 44 px e contraste WCAG nas telas novas, tema claro e escuro | — | 0 falha |
| `npm run check` | 670 testes | 698 testes passando (um teste antigo do gerador, "todo músculo abaixo do limiar", leva 4,8 a 6 s nesta máquina e às vezes passa do limite de 5 s; já acontecia na `main`, antes do R5c) |
| `npm run test:e2e` | 48 | 55, todos passando |
| Regras | 141 | 146 (5 novas, todas consenso) |

**Imagem:** `img/r5c-abertura.png` (a caixa da foto, a tela de erro, a última cópia, o aviso do iPhone e "Como ler o seu treino").

**Sem revisão jurídica.** Os textos não são parecer jurídico. O Gustavo decidiu, em 08/11/2026, dispensar a revisão por um advogado para abrir a família e amigos; a página deixou de dizer "rascunho".

**Com o Gustavo, antes de mandar o link a qualquer pessoa** (preencha aqui):
- [x] **Teto de gasto confirmado pelo Gustavo em 08/11/2026** (console da Anthropic, Cobrança e pagamentos): saldo de **US$ 4,97** em créditos e **recarga automática desativada**, então a API para quando o saldo acaba. É um teto total, não mensal: para gastar mais, o Gustavo precisa comprar créditos. Com a foto desligada, nada é gasto. Pela estimativa da frente E (até ~US$ 0,14 por envio de 5 fotos no Opus 5.5), dá **~35 envios de 5 fotos por mês**, ou mais com menos fotos por envio [estimativa; o eval mede o valor real]. Com 30 pessoas e 2 envios cada (~US$ 8), o teto pode chegar antes do fim do mês: aí a API recusa, o app mostra "Não foi possível analisar as fotos agora. Use a lista." e a lista funciona igual.
- [x] **A foto fica desligada por enquanto** (decisão do Gustavo em 08/11/2026): o app abre para família e amigos sem o reconhecimento pela foto, até haver um convite por pessoa. Sem `VITE_FOTO=ligada` no build, a tela da foto some, o pacote nem tem a chamada à API, e as telas dizem "nada sai do aparelho". Os testes ligam a foto (`playwright.config.ts`).
- [ ] Depois: um código de convite por pessoa em `CONVITES` e `VITE_FOTO=ligada` na Vercel, para ligar a foto.
- [ ] *(Opcional)* `VITE_RESPONSAVEL` e `VITE_CONTATO_EMAIL` na Vercel. Sem eles, os termos dizem que o responsável é "quem te mandou o link do app" e o "Avisar um problema" mostra um texto para copiar e mandar a essa pessoa.
- [x] Revisão do advogado: **dispensada** pelo Gustavo (08/11/2026).
- [ ] Teste num iPhone: o aviso de instalar, o ícone e se o app instalado começa vazio.
- A triagem continua com as perguntas próprias, e a revisão por um CREF continua "de lado" (decisão de 01/11): **reavaliar antes de abrir o app a desconhecidos**, não para família e amigos.

**Fica para depois** (`backlog.md`, "Do R5c"): a letra do Google Fonts (sai com o lote 1 do redesign); a explicação do RIR no 1º toque em cada tela; medir o uso sem dado pessoal (só com decisão do Gustavo).

**Rascunho de post para o LinkedIn**
> Antes de mandar o meu app de treino para a família, reli uma frase que eu mesmo tinha aprovado: "a foto não fica guardada no servidor". Era verdade e era incompleta. O meu servidor não guarda, mas a foto vai para a empresa que faz o reconhecimento, nos EUA, que guarda por até 30 dias. Relendo os documentos dela, achei mais duas coisas: o dado pode ser processado em outros países, e um envio suspeito de abuso pode ficar até 2 anos.
>
> Agora o app diz isso antes do 1º envio, numa caixa que a pessoa marca (e pode desmarcar quando quiser). Quem não quer, usa a lista de equipamento, que faz o mesmo.
>
> Também descobri que, se uma tela desse erro, o app ficava em branco, sem caminho para salvar os dados. Como os dados moram só no celular, isso podia apagar meses de treino. Agora o erro mostra uma saída: exportar os dados, tentar de novo ou me avisar, sem nenhum dado de saúde na mensagem.
>
> Abrir para os amigos não foi uma função nova. Foi escrever, com fonte, o que o app faz com os dados de cada pessoa.

## R5-CL: a biblioteca ampliada, 32 exercícios novos e a régua na auditoria (07 e 08/11/2026)

**Por quê.** Em 06/11 o Gustavo testou o app sem equipamento, com foco nos superiores, e recebeu treinos curtos e genéricos. A sessão de próximos passos mediu, num protótipo descartável, 32 exercícios novos e duas proteções do gerador (`revisoes/proximos-passos/g-biblioteca-ampliada.md`). Este marco os põe no app, com a régua de qualidade como teste da auditoria. O R5a (o registro que não engana) ainda não foi feito; dele, entraram aqui só o ajuste de 30 min e o "descer um nível antes de repetir", que o protótipo já usava.

**O que mudou.**
- **A régua** (`scripts/auditoria/regua.ts`, também medida no estresse de `qualidade.ts`) e a **grade de 108.900 programas** (`npm run auditoria:regua`, ~1,5 min), com a linha de base da `main` gravada (`revisoes/qualidade/regua-linha-de-base.json`): a auditoria falha se algum defeito passar dela. As definições do protótipo se perderam com o rascunho; as de agora reproduzem todos os números publicados da `main`, menos o empurrar ÷ puxar (D1), que segue o limite escrito na tabela da régua (1,5) e por isso é mais rígido (6,1% na `main`, e não 0,9%).
- **O equilíbrio da coxa** (regra nova `volume.equilibrio-coxa`): nenhum corte de tempo tira quadríceps ÷ posteriores de 0,5–2 nem o único exercício direto de posteriores.
- **Com 30 min**, o abdômen ou a panturrilha protegidos ficam com 2 séries e, se o dia passar do tempo, sai um isolador do dia (`tempo.musculo-protegido`).
- **Os 32 exercícios**, em 4 lotes, cada um com a regra (`selecao.corpo-livre-ampliado`, `selecao.halteres-ampliado`, `selecao.elastico-ampliado`, `selecao.barra-negativa`, `selecao.item-sozinho-ampliado`), a ficha de técnica (`pesquisa/animacoes/`), o cartão de texto (`src/conteudo/exercicios/`), a escada quando é de peso do corpo, os testes e a grade. Todos aparecem como **cartão de texto** até a animação ser aprovada.
- **No último dia da semana**, entre equivalentes do mesmo nível, o exercício que já está em todos os outros dias fica por último; sem equivalente, a função desce um nível antes de repetir (`selecao.variacoes-equivalentes`).
- **Os avisos dizem o que o programa tem**: sem nada, o ombro de trás sai da lista "fica sem exercício" (a abertura em T está no programa); com a puxada de elástico, o aviso não diz mais que as costas treinam "só com remadas".

**Decisões técnicas desta sessão** (o Gustavo pediu para não decidir as técnicas; cada uma medida):
1. **As faixas de repetição** dos novos de peso do corpo e elástico seguem `reps.faixa.degrau` (a flexão com os pés elevados, 8–15, como a flexão; a abertura em T, 12–20, e não os 15–30 propostos). Com as faixas propostas, dois defeitos pioravam por 1 programa cada.
2. **O desenvolvimento em pé e a elevação lateral unilateral com halter** ficam num nível próprio, logo abaixo dos animados, como a elevação deitado (decisão 5 do relatório). No mesmo nível, eles tiravam o lugar do animado nos programas do Bruno e da Carla, que o aceite pede iguais. Medido: a grade fica igual ou melhor.
3. **A regra do último dia** (acima) entrou porque o lote de corpo livre fazia a hiperextensão ocupar os 6 dias de dois programas com outro exercício possível (o defeito B1). Ela leva o B1 de 0,3% a 0%.

**Medido** (grade de 108.900 programas, os 36.300 sem dor; `revisoes/qualidade/regua.md`):

| | `main` | R5-CL | protótipo (`g-biblioteca-ampliada.md`) |
|---|---:|---:|---:|
| Programas sem nenhum defeito | 71,4% | **83,9%** | — |
| Idem, sem contar o D1 (a medida comparável com o protótipo) | 73,6% | **84,6%** | 73,4% → 83,8% |
| Algum defeito pior que na `main` | — | **nenhum** (sem dor e com dor) | nenhum |
| Dia com menos de 3 exercícios ou sem multiarticular (A2) | 7,5% | 1,5% | 7,5% → 1,5% |
| Dia acima de 110% dos minutos (A3) | 9,8% | 7,0% | 9,8% → 7,3% |
| O mesmo exercício em todos os dias havendo opção (B1) | 0,3% | 0% | 0,3% → 0,3% |
| Foco abaixo da meta com tempo (C1) | 4,1% | 2,1% | 4,1% → 2,1% |
| Empurrar ÷ puxar acima de 1,5 (D1) | 6,1% | 1,2% | 0,9% → 0,9% (outra leitura) |
| Coxa desequilibrada (D3) | 1,6% | **0%** | 1,6% → 0% |
| O mesmo exercício em todos os dias sem alternativa (B2, nota) | 44,1% | **15,6%** | 44,1% → 15,6% |
| Exercícios por dia, média | 5,18 | 5,50 | 5,18 → 5,51 |
| Exercícios diferentes por semana | 12,9 | 15,6 | 12,9 → 15,8 |
| Sem nada: exercícios por dia; diferentes por semana | 4,91; 9,5 | **5,38; 12,9** | 5,38; 12,9 |
| Prescrições sem nenhuma alternativa | 49,1% | 26,9% | 54,3% → 28,4% (outra leitura) |
| Programas com um dia de 3 ou mais cartões de texto (G1, nota: **o custo**) | 8,4% | 73,1% | 8,4% → 74,9% |

**O caso do Gustavo** (fictício: intermediário, sem nada, 60 min, foco nos superiores):
- **3 dias, antes:** A (46 min) flexão, flexão com as mãos juntas, agachamento, flexão de joelho deslizante, abdominal; B (53 min) flexão, pike, búlgaro, nórdico, panturrilha no chão, abdominal; C (56 min) flexão, flexão com as mãos juntas, afundo, ponte, flexão de joelho deslizante, abdominal. 11 exercícios diferentes; ombro de trás 0.
- **3 dias, depois:** A (52 min) flexão, **flexão com os pés elevados**, agachamento, **extensão de tríceps com o peso do corpo**, flexão de joelho deslizante, abdominal; B (60 min) **flexão com os pés elevados**, pike, búlgaro, nórdico, **panturrilha no degrau**, **abertura em T**, **abdominal invertido**; C (56 min) flexão, flexão com as mãos juntas, afundo, ponte, flexão de joelho deslizante, abdominal. 15 exercícios diferentes; ombro de trás 4; peito 12; tríceps 12,5.
- **4 dias:** de 5, 5, 6 e 5 exercícios (36 a 52 min) para 6 em todos os dias (46 a 49 min); 11 → 15 exercícios diferentes; ombro de trás 0 → 8.
- **Igual nas duas versões:** costas e bíceps a 0, com o aviso; as pernas, que não são foco, com 11 a 12 séries. Isso é regra do gerador (o foco), não biblioteca: é o marco seguinte (R5d).

**As 6 personas:** Bruno e Carla **iguais**. Ana: o crucifixo invertido sentado no lugar do curvado (estável, para a iniciante), a panturrilha no degrau e a flexão num dos dias no lugar do supino (desce um nível antes de repetir); 13 → 15 exercícios diferentes. Diego: a panturrilha no degrau, a elevação lateral unilateral com elástico e a flexão com elástico num dos dias; 15 → 17. Elisa (30 min): 4, 4 e 3 → 4, 4 e 4 exercícios, com a abertura em T e a extensão de tríceps; 7 → 9. Fábio (só barra fixa): 4, 6, 4 e 6 → 5, 6, 5 e 6 exercícios (33 a 45 → 44 a 45 min), com a barra só na descida como 2ª puxada; 13 → 17. Os snapshots estão em `tests/unit/__snapshots__/` para a revisão.

**Também:** 683 testes unitários (eram 670); 148 regras (eram 141); 32 fichas de técnica e 32 cartões novos. Cinco dos 32 não entram em nenhum programa da grade e servem só de alternativa (o desenvolvimento em pé, as duas elevações laterais com halter, a remada unilateral com elástico e a caminhada lateral).

**Fica para depois** (`backlog.md`, "Do R5-CL"): a fila de animação, com os 5 de corpo livre primeiro (eles respondem pela maior parte dos cartões); o foco que muda a distribuição; o 1º degrau da escada pelo nível; a regressão da barra fixa para o iniciante.

**Rascunho de post para o LinkedIn**
> No meu app de treino, "sem equipamento" com foco nos superiores gerava 5 exercícios por dia, sempre os mesmos. Agora são 6 ou 7, com 15 exercícios diferentes na semana em vez de 11, e o ombro de trás deixou de ficar a zero.
>
> O que mudou não foi uma regra nova de treino. Foram 32 exercícios novos, cada um com a técnica escrita a partir de estudos e de vídeos de profissionais, e uma régua que mede 108.900 combinações de equipamento, nível, dias, tempo, foco e dor antes de cada mudança. A régua tem duas camadas: o que não pode piorar (defeitos com evidência) e o que deve melhorar (gosto e consenso). Os programas sem nenhum defeito foram de 71% para 84%, e o mesmo exercício repetido todos os dias por falta de opção, de 44% para 16%.
>
> O preço está medido: os exercícios novos ainda não têm o boneco animado, e aparecem como um cartão de texto. Animar os 5 mais usados devolve a animação à maioria dos treinos. E uma coisa continua sem solução honesta: as costas sem nada para puxar. O app diz isso, em vez de inventar.

## Redesign visual: o app inteiro refeito, tela por tela, com medida antes e depois (05 a 08/11/2026)

**Por quê.** O app já tinha passado por duas rodadas de design (03/11), que zeraram as falhas de toque e contraste, mas ainda era a estrutura antiga com uma pintura nova. O Gustavo pediu o melhor app possível para quem usa, sem compromisso com o visual de antes: estrutura, navegação, cor, letra e componentes podiam mudar. O que não podia mudar ficou escrito antes de começar:
- o Boneco e o motor;
- a evidência visível;
- a segurança à mão;
- a LGPD;
- o uso na academia;
- o domínio;
- poucas dependências;
- motivação sem culpa.

O plano, as decisões e as medidas estão em `docs/revisoes/redesign/` (`proposta.md`, `medidas.md`).

**Como foi feito.**
- **Fases 1 a 4, a proposta:**
  - **Pesquisa:** 5 agentes pesquisaram em paralelo (retenção, cadastro, treino ao vivo, organização, cor), e um 6º, o crítico, conferiu tudo sem ver a minha síntese.
  - **Protótipo:** um protótipo navegável nos 2 temas, com o Boneco real.
  - **Decisão:** uma tabela item a item. O Gustavo aprovou os 36 itens recomendados, escolheu a cor "Giz e grafite" e, depois do 1º lote, pediu **menos informação na tela**: a explicação e a fonte ficam a um toque, num "por quê?".
- **Fase 5, a implementação, em 6 lotes.** Cada lote teve medidas antes e depois e uma parada para ele olhar no celular:
  1. base visual;
  2. desempenho;
  3. treino e guia;
  4. início, fim e semana;
  5. cadastro;
  6. Meus dados, desenhos e ícone.

**O que mudou para quem usa**
- **Treino:**
  - "Senti algo" sempre à vista, no cabeçalho;
  - o descanso no alto, com a série seguinte inteira à vista;
  - "Desfazer" por 5 s depois de salvar;
  - o painel da série preso embaixo, com números legíveis de longe;
  - anterior, próximo, trocar e terminar no "⋯", e terminar pede confirmação;
  - a tela acesa o treino todo;
  - a sugestão do dia em 1 linha, com o motivo no "por quê?".
- **Guia:**
  - o palco no topo e a nota de segurança em todos os modos;
  - o motor do Boneco num Worker, sem travar a tela: a nota de desempenho do guia foi de 70 para 93 a 96.
- **Início:**
  - o cartão "Hoje" e um aviso por vez;
  - a volta depois de faltar vira o próprio cartão;
  - a lista com o nome e "4 × 8–12", e o resto numa folha;
  - "Começar o treino" sempre à vista.
- **Fim do treino:** primeiro "O que mudou hoje", com a semana, os recordes do dia e as cargas que sobem. A função nova `marcasDaSessao` e `marcasDaSemana`, aprovada pelo Gustavo, foi testada com o caso E1.
- **Semana e evolução:**
  - na semana, os seus números antes das sugestões, com a meta tracejada na barra de cada músculo;
  - na evolução, o resumo em 1 linha.
- **Cadastro:** de 6 para 5 telas.
  - A boas-vindas nova, "Treine onde estiver, com o que tiver", com os 4 lugares e o aviso inteiro antes do botão.
  - A saúde em uma pergunta, com a frase do PAR-Q+, as perguntas inteiras a um toque e a confirmação das não marcadas.
  - O objetivo e "algo a evitar" foram para Meus dados.
  - O equipamento começa pelo lugar e tem uma lista com busca, categorias e "tenho".
- **Meus dados:** 3 grupos de linhas, e "Apagar" confirmado num diálogo.
- **Desenhos e ícone:**
  - os **49 desenhos de equipamento refeitos em ilustração realista**, em 3 rodadas com o Gustavo; ficou "só o aparelho" nos cartões, porque o uso fica no vídeo do guia;
  - **o ícone do app novo**: o halter inclinado em Giz e grafite.

![Início antes × depois](img/redesign-lote-4-inicio-claro.png)
![Série e descanso antes × depois](img/redesign-lote-2-serie-e-descanso-claro.png)
![Boas-vindas e saúde antes × depois](img/redesign-lote-3-boas-vindas-e-saude-claro.png)
![Os 49 desenhos de equipamento](img/redesign-lote-5-desenhos-49-2.png)

**Medido** (Ana, Pixel 7; o detalhe por lote está em `revisoes/redesign/medidas.md`):

| Medida | Antes (06/11) | Depois (08/11) |
|---|---:|---:|
| Desempenho no Lighthouse, app instalado (6 rotas) | 59 a 71 | 93 a 100 |
| Bloqueio da tela, app instalado | 2,7 a 5,1 s | 0,02 a 0,33 s |
| Acessibilidade no Lighthouse | 93 a 100 | 100 em todas |
| JavaScript da 1ª tela, comprimido | 269 kB (o app inteiro) | 147 kB |
| Pedidos externos na 1ª visita | 3 (a letra) | 0 (a letra é servida pelo app) |
| Palavras à vista no início | 116 | 66 |
| Palavras à vista na série | 73 | 61 |
| Palavras à vista na boas-vindas | 177 | 74 |
| "Começar o treino" à vista sem rolar | não, em 8 de 10 estados | sim |
| Telas do cadastro | 6 | 5 |
| Toques do cadastro, sem o equipamento | 13 | 11 |
| Alturas de tela: equipamento com "academia completa" | 8,1 | 1,9 |
| Alturas de tela: Meus dados | 2,8 | 1,2 |
| Toque < 44 px, contraste baixo e rolagem de lado (342 telas) | 0 | 0 |
| Texto cortado e foco coberto, 7 tamanhos de tela (incluindo 320 px, zoom de 200% e letra a 125%) | 13 combinações pendentes | 0 pendentes |

Os testes passaram de 647 para 662 unitários e de 46 para 113 de ponta a ponta. `src/engine/` não mudou nenhum byte, e a linha de base do Boneco continua igual.

**O que não melhorou ou ficou para depois** (`backlog.md`):
- **Equipamento item por item:** o caminho da Ana por "Item por item" ficou 2 toques mais longo.
- **Desenhos que se confundem no tamanho pequeno:** supino × desenvolvimento, extensora × flexora, smith × rack.
- **"Quando você costuma treinar?"** (estado novo, versão 8) espera uma parada própria.
- **2 achados do domínio, para decisão do Gustavo:** a nota de dor do "Senti algo" não é gravada na série, e o passo de 2,5 kg da barra ignora a menor anilha.
- **Cronometragem:** a do cadastro no celular, feita pelo Gustavo, ainda não foi registrada.

**Rascunho de post para o LinkedIn**
> Refiz o meu app de treino inteiro em quatro dias, tela por tela, e a regra que mais mudou o resultado não foi de cor nem de letra: foi "uma tela, uma coisa principal". Depois do primeiro lote, eu mesmo achei que tinha informação demais. A fonte de cada regra continua a um toque, num "por quê?", mas sai da frente. O início caiu de 116 para 66 palavras, e o botão de começar o treino, que ficava fora da tela em 8 de 10 situações, agora está sempre à vista.
>
> O ganho que eu não esperava veio do desempenho. O app parecia leve, mas travava a tela por até 5 segundos num celular simulado mais lento: o motor que desenha o boneco rodava junto com a interface. Ele foi para um processo separado, e a nota de desempenho saiu de 59–71 para 93–100.
>
> E um aprendizado de produto: os desenhos dos aparelhos precisaram de três rodadas. O ícone bonito não basta se quem não conhece o leg press não reconhece o leg press. No fim, ficou a ilustração realista, só do aparelho, porque o vídeo do guia já mostra como usar.

## R5d: o foco que aparece (08/11/2026)

**Por quê.** As duas revisões cegas da biblioteca ampliada apontaram, nas duas versões do app, a mesma falha: o grupo escolhido como foco recebia quase o mesmo volume que o resto. Na régua, é a nota C2, "foco invisível": o prioritário não passava da mediana dos outros músculos em 28,8% dos programas sem dor. No caso que motivou a sessão (fictício: intermediário, sem nada, foco nos superiores, 60 min), as pernas, que não são foco, recebiam 11 a 12 séries por semana, tanto quanto o peito. O R5a ainda não foi feito; este marco partiu da `main` com o R5-CL.

**O que mudou para quem usa.**
- **O foco usa o tempo primeiro** (regra nova `volume.prioridade.foco-primeiro`): o tempo que sobra vai primeiro para o foco (até o máximo do nível, e enquanto as séries diretas dele estiverem abaixo da meta) e só depois para os outros, que ficam pelo menos 6 séries abaixo do foco, sem desequilibrar o ombro (empurrar ÷ puxar até 1,5) nem a coxa. Com foco, os isoladores de quem não é foco entram depois das vagas do foco.
- **O 2º exercício do foco** (`volume.prioridade.segundo-exercicio`): o músculo do foco que fica abaixo da meta ganha até 2 exercícios de outra função, num dia da mesma região (nunca panturrilha num dia de superiores), se couberem nos minutos.
- **A meta do foco do iniciante** vai de 8 para 10, e o texto diz por quê (decisão técnica abaixo).
- **O 1º degrau da escada pelo nível** (`progressao.degrau-inicial`): na 1ª vez de um exercício de peso do corpo ou elástico, o intermediário começa no degrau 1 e o avançado no 2. O estado guardado não muda (o degrau continua sendo um índice).
- **A barra só na descida antes da barra para o iniciante** (`selecao.barra-negativa-iniciante`) e, no último degrau dela, a sugestão de tentar a barra fixa (`progressao.negativa-para-barra`).
- **"Escolha até 2" no cadastro** (`volume.prioridade.ate-dois`), sem bloquear: "pernas" conta como 3 e "braços" como 2; com mais, uma nota diz que o foco se divide. Feito com os componentes de hoje; a tela é pedido ao design.
- **Os avisos de lacuna** já diziam o que o programa tem desde o R5-CL; ficou um teste de regressão (0 contradições numa varredura de 6.600 programas).

**Decisões técnicas desta sessão** (cada uma medida):
1. **A meta do foco do iniciante vai de 8 para 10** (item 7). O 8 era convenção (nenhuma fonte valida volumes por nível); 10 é o topo da faixa do iniciante (6–10); a dose-resposta "10 ou mais rendem mais que menos de 10" é robusta e inclui não treinados; e o começo leve do iniciante serve para passar pela fase de dano, não porque ele cresça com menos (`pesquisa-v2/06`), o que a fase de aprendizado já cobre. Com 8, o foco invisível do iniciante ficava em 21,9%; com 10, em 15,4%. O tempo que sobra sem foco e a fase de aprendizado não mudam (seguem com 8 e 3/4 das séries).
2. **O tempo que sobra, revisto depois da 1ª revisão cega.** A 1ª versão deixava os outros na meta e o foco parava na meta: os treinos de quem tem pouco equipamento encurtavam (só barra fixa: de 51–59 para 33–37 min em 60) e a revisão cega os achou piores. Medi três saídas: o foco até o máximo do nível, sozinho, não enche o tempo e piora o ombro (D1 +11); os outros até 2 abaixo do foco piora o ombro (D1 +27); **o foco primeiro e os outros até 6 abaixo**, com as travas do ombro e da coxa, não piora nenhum defeito e usa 91,3% dos minutos no dia mais longo (`main`: 92,0%).
3. **Uma salvaguarda de tempo:** se adiar os isoladores de quem não é foco deixar um dia acima de 110% dos minutos que a montagem de antes não deixava, vale a de antes (sem ela, o A3 subia em 7 programas).
4. **O protegido do foco com 30 min** (a panturrilha ou o abdômen que entra para não ficar a zero) não fica preso em 2 séries quando é foco: a trava existe para quem não é foco.
5. **A fonte `fukunaga2022`, citada no pedido para a barra, não entrou:** é sobre a abertura com elástico. As regras da barra usam as fontes já conferidas da `selecao.barra-negativa`.

**Medido** (grade de 108.900 programas, os 36.300 sem dor; `revisoes/qualidade/regua.md`):

| | `main` (R5-CL) | R5d |
|---|---:|---:|
| **C2 foco invisível** (sem dor) | 28,8% | **13,2%** |
| C2 entre os programas com foco: iniciante / intermediário / avançado | 38,5% / 29,7% / 26,7% | **15,4% / 13,8% / 14,2%** |
| C2 por foco: pernas / abdômen / superiores / peito | 72,8% / 55,1% / 29,7% / 14,8% | 44,2% / 21,6% / 14,3% / 0,3% |
| C1 foco abaixo da meta com tempo | 2,1% | **1,5%** |
| Programas sem nenhum defeito | 83,9% | **85,0%** |
| Algum defeito pior que na `main` (sem dor e com dor) | — | **nenhum** |
| A2 / A3 / A4 / D1 / E1 (sem dor) | 532 / 2.553 / 1.877 / 445 / 75 | 385 / 2.512 / 1.831 / 444 / 35 |
| Uso do dia mais longo (média) | 92,0% | 91,3% |
| Notas que pioram (o custo) | — | G1 73,1% → 74,1% (a negativa e os 2º exercícios ainda são cartão de texto), A1 9,6% → 10,0%, A5 12,9% → 13,3% |

O que resta do foco invisível está nos treinos de 30 min (31,3%) e no foco nas pernas (44,2%): três músculos com meta alta em pouco tempo, o caso honesto do "não cabe", que o aviso de focos que competem e a nota do "até 2" explicam.

**O caso do Gustavo** (fictício "Gael": intermediário, sem nada, 60 min, foco nos superiores):
- **3 dias, antes:** 52, 60 e 56 min; peito 12, tríceps 12,5; quadríceps 11, posteriores 12, glúteos 12,5.
- **3 dias, depois:** 60, 58 e 44 min, os mesmos exercícios; **peito 16, tríceps 15**; quadríceps 9, posteriores 9, glúteos 9,5.
- **4 dias:** peito e tríceps de 12 para 16; quadríceps e posteriores de 12 para 10.
- O aceite pedia as pernas "perto do piso" (6). Elas ficam em 9–10: a versão que as deixava em 6 encurtava os treinos e foi a mais criticada na revisão cega (decisão 2). O foco fica 6 séries acima delas.

**As 18 personas** (as 6 de sempre e as 12 de teste, recriadas como fictícias em `tests/personas/regua.ts`): nenhuma ganhou defeito. Mudam de forma visível: Gael (o foco sobe), Fábio e Igor (só barra fixa: costas 12 → 16 e os outros em 9–10), Otto (peito e ombros acima das pernas), Rui (iniciante só com barra fixa: a negativa nos 3 dias, no lugar da barra), Diego (a negativa no lugar da barra; peito 10), Murilo e Pietra (ponte com 3 a 4 séries, glúteos 13,5–15,5), Carla (a panturrilha sentada entra no Inferior e chega a 14). Iguais: Bruno, Elisa, Iara, Joana, Lia, Nara, Kaique (pernas com kettlebell em 45 min: o corte de tempo ainda tira séries do foco). Os snapshots estão em `tests/unit/__snapshots__/` para a revisão.

**Revisão cega** (3 rodadas, cada uma com um treinador simulado diferente, que só via as 36 semanas embaralhadas; é opinião, não evidência):

| | Rodada 1 (1ª versão) | Rodada 2 | Rodada 3 (versão final) |
|---|---|---|---|
| Eficiente (`main` → R5d) | 5,28 → 5,11 | 5,22 → **5,39** | 5,11 → **5,33** |
| Agradável | 5,28 → 5,06 | 5,22 → 5,11 | 5,22 → 5,17 |
| Adequada | 4,89 → 4,94 | 4,83 → **5,39** | 5,11 → **5,67** |
| Personas melhores / piores / iguais | 4 / 4 / 10 | 7 / 2 / 9 | **8 / 2 / 8** |

- A rodada 1 achou piores os treinos encurtados (decisão 2); a 2 achou o foco nos glúteos só com séries indiretas (Murilo e Pietra: a ponte em 2 séries), o que levou à regra das séries diretas; na 3, Murilo melhora e Pietra empata.
- **O aceite "nenhuma persona pior" não fechou ao pé da letra:** na rodada 3, Helena e Otto perdem 1 ponto numa das três notas; nas rodadas anteriores, Helena empatou nas duas e Otto melhorou nas duas. Nenhuma persona piorou em mais de uma rodada.
- **O que os três treinadores criticaram, nas duas versões, e não é deste marco:** nada de puxar improvisado sem equipamento (remada sob a mesa, toalha na porta); avançado sem carga com agachamento de 12–20 (o degrau inicial muda a 1ª vez, mas a semana mostra o exercício base); abdominal com 4 séries num dia só e elevação lateral no dia de pernas; drop sets e superséries para iniciante; halteres leves sem elevação lateral; a fita e a mini-band pouco usadas.

**Também:** 6 regras novas e 3 revistas (159 linhas em `regras.md`); `tests/unit/foco.test.ts` (as regras novas e os avisos) e os testes das escadas; a coluna "C2 (com foco)" nas tabelas da grade; o recado ao R3 (`prompts/recado-r3-r5d.md`).

**Fica para depois** (`backlog.md`, "Do R5d").

**Rascunho de post para o LinkedIn**
> No meu app de treino, escolher um grupo de foco quase não mudava nada: quem pedia foco nos braços e no peito sem equipamento recebia tantas séries de perna quanto de peito. Três treinadores simulados, que não sabiam qual versão era qual, apontaram isso.
>
> A correção não foi "mais treino". Foi uma ordem: o tempo livre vai primeiro para o foco, e só depois para o resto, que fica sempre bem abaixo. Num caso típico, o peito foi de 12 para 16 séries por semana e as pernas de 12 para 9, com o mesmo tempo de treino. Na grade de 108.900 combinações, o "foco que não aparece" caiu de 29% para 13% dos programas, sem piorar nenhum dos defeitos que o app mede.
>
> O que aprendi: a primeira versão deixava o resto "no mínimo" e sobrava tempo sem uso. A revisão cega achou pior. Medir com opinião de fora, além dos números, pegou um erro que a régua não via.

## R5a: o registro que não engana (08/11/2026)

**Por quê.** A sessão de próximos passos (06/11) percorreu o app como as 6 personas e simulou meses de uso com o código real. O que mais pesou não foi uma função nova, foi o que engana a pessoa sem ela perceber: a nota de dor do "Senti algo" não ficava guardada (0 de 6 personas), então a redução da carga com dor de 3 a 5 e o aviso da "dor que se repete" nunca disparavam; "Começar" e "Terminar" sem série contava como treino e pulava o dia (6 de 6); a calibração da carga não terminava quando o próximo peso era um salto grande; e quem recusava a semana leve a via de novo a cada treino. O redesign já estava na `main`, então este marco mexeu só na lógica, com o mínimo de tela; o resto vai como pedido ao design.

**O que mudou** (branch `claude/dazzling-mendel-lb069v`, a partir da `main` `849a7b5`; o estado guardado **continua na versão 7**)
- **A dor fica guardada.** A nota do "Senti algo" vai para a última série feita do exercício ou, sem série, para a próxima registrada; duas notas na mesma série guardam a maior. A série mostra "dor 4", e a próxima vez do exercício vem com "Ajustar" (reduzir a carga). A dor que se repete em 2 treinos passa a sugerir a semana leve e a recomendar avaliação, como a regra sempre disse (`seguranca.dor.escala`).
- **Treino sem série não conta** (regra nova `registro.treino-feito`). A rotação, a semana, a pausa e a semana leve contam só sessões com série. "Terminar" sem nenhuma série pergunta: "Descartar este treino" ou "Guardar mesmo assim". No fim do treino, "Registrei algo errado: apagar este treino", com confirmação. A função de corrigir uma série (`corrigirSerie`) ficou pronta para a tela que o design vai fazer.
- **A calibração tem fim** (`progressao.calibracao`). Depois de 3 séries de acerto sem cair perto do alvo, a carga com o resultado mais perto da faixa vira a de trabalho (no empate, a mais leve), com a frase "Fim da calibração". O caso medido pela frente D está no teste: halter de 4 kg dá 24, o de 5 kg dá 12, para um alvo de 17,5; fica o de 5 kg.
- **"Agora não" vale 7 dias** (`deload.semana-leve`). Só a data da recusa, que já era guardada; nenhum campo novo.
- **Fase de aprendizado protegida.** Nas semanas 1 e 2 do iniciante, nem "estagnado" (o app pede +1 repetição com a técnica firme) nem semana leve.
- **A estagnação conta o exercício feito.** Quem troca pela alternativa tem a estagnação contada na alternativa, e não na vaga que ninguém fez.
- **O script que lê um export** (`npm run ler-export -- caminho.json`): refaz, treino a treino, o que o app mostrou e imprime os tipos de sugestão, os "estagnados", as semanas leves, as calibrações longas, a dor e os treinos sem série. O teste usa um export fictício; um export real fica fora do git (`.gitignore` e um teste de privacidade novo).
- **Quatro ajustes do gerador**, cada um com a regra em `regras.md`, um teste que falha no código de antes e a grade:
  1. o teto de 10 séries por músculo numa sessão conta as séries indiretas (`volume.sessao.teto`);
  2. no Corpo todo A/B sem como dobrar o quadril, a ponte de glúteo entra (`selecao.gluteo`);
  3. um afundo por dia, havendo outra opção: o dia de pernas que tinha búlgaro + afundo para trás fica com búlgaro + goblet (`selecao.funcao-da-vaga`);
  4. no Corpo todo 6x sem nada, o pike entra nos dias A, C e E, e o ombro deixa de ficar a zero (`divisao.sem-puxar`).
  O ajuste de 30 min e o "descer um nível antes de repetir" já tinham entrado no R5-CL.
- **Duas decisões técnicas, medidas.** (a) A ponte que entra pela falta do stiff, na 1ª versão, fazia 855 programas com dor no joelho passarem do tempo nos dias de 30 e 45 min, e a régua pegou (o A3 com dor subiu acima da linha de base). Com 45 min ou menos, ela agora fica com 2 séries, como o abdômen e a panturrilha protegidos: o A3 com dor passa a cair (2.680 → 2.289). (b) A mesma ponte ocupa uma vaga no Corpo todo A/B, e o empurrar ÷ puxar (D1) passa de 1,5 em mais 22 programas sem dor e 16 com dor (1,2% → 1,3%), ainda abaixo da linha de base. Mantive, porque em troca 147 programas deixam de ter o foco abaixo da meta, 391 deixam de passar do tempo com dor e o glúteo ganha extensão de quadril em milhares de programas.
- **A faixa "Há uma versão nova do seu programa" do Bruno e da Carla era artefato do teste.** O estado semeado sem passar pelo esquema do app muda a ordem das chaves do inventário, e com ela o código de entrada do programa. Pelo esquema, nenhuma das 6 personas vê a faixa, e quem faz o cadastro pela tela também não, nem depois de recarregar (3 testes novos; a prova inversa, com o estado "cru" da Carla, mostra a faixa).

**Medido**

| | Antes | Depois |
|---|---:|---:|
| Nota de dor guardada na série (e2e, 6 personas) | 0 de 6 | **6 de 6**, com "Ajustar" na próxima vez |
| "Começar" + "Terminar" sem série mantém o dia (e2e, 6 personas) | 0 de 6 | **6 de 6**, com "Descartar" |
| Simulador, 48 corridas de 24 semanas: exercícios com mais de 3 sessões só em séries de acerto | 57 (até 17 sessões) | **0** (no máximo 1 sessão) |
| Simulador: vezes que a oferta recusada aparece numa semana | até 5 | **no máximo 1** |
| Simulador: ofertas recusadas em 24 semanas | 0 a 106 | 0 a 22 |
| Simulador: semana leve na fase de aprendizado | 0 | 0 (o simulador não reproduziu o caso da frente D; o teste novo cobre a regra) |
| Grade reduzida (5.850 programas): 30 min com um dia acima do tempo | 50,3% | **49,8%** |
| O mesmo exercício (fora o abdômen) em todos os dias, 3 dias ou mais | 5,6% | 5,6% (o R5-CL já tinha baixado de 29,6%) |
| Dias com mais de 10 séries de um músculo, contando as indiretas | 27 dias | **0** |
| Ponte possível e nenhuma extensão de quadril (nem stiff) na semana | 150 programas (2,6%) | **0** |
| Dias com 2 afundos | 810 (3,5%) | **0** |
| Sem nada, Corpo todo 6x: ombro lateral a zero | 87,7% | **24,6%** |
| Grade de 55 cenários (53.625 programas): mais de 10 séries numa sessão / 2 afundos | 238 / 1.215 dias | **0 / 0** |
| Idem: ponte possível e nenhuma extensão de quadril (nem stiff) | 9,9% (5.299) | **0,8%** (426: todos cortes de tempo de 30 a 60 min, em cenários de um item só) |
| Com dor 7 (ombro / joelho / lombar), 2 e 3 dias: ponte possível e nenhuma extensão de quadril | 27% / 27% / 40% | **0,3% / 0% / 4,3%** |
| A régua (108.900 programas): sem nenhum defeito, sem dor | 83,9% | **84,2%**, e nenhum defeito acima da linha de base |
| Régua: dia acima de 110% dos minutos, com dor (A3) | 2.680 | **2.289** |
| Régua: foco abaixo da meta com tempo (C1), sem dor | 779 | **632** |
| Régua: empurrar ÷ puxar acima de 1,5 (D1), sem dor / com dor | 445 / 349 | 467 / 365 (a troca medida, abaixo) |
| As 6 personas | — | **idênticas** (nenhum snapshot mudou) |

![Dor 4 guardada na série](img/r5a-dor-guardada.png)
![Para a próxima vez: Ajustar](img/r5a-proxima-ajustar.png)
![Terminar sem série: Descartar este treino](img/r5a-terminar-sem-serie.png)

(Ana, fictícia: a nota 4 na série 1 do búlgaro; no fim, "Ajustar · próxima: 5 kg", e não os 6 kg de hoje; e o "Terminar" sem nenhuma série.)

**O simulador** foi reconstruído no scratchpad a partir de `revisoes/proximos-passos/d-longo-prazo.md` ("Como reproduzir"): 4 personas (Ana, Bruno, Elisa, Carla) × 3 ritmos × com e sem ruído × aceita ou recusa a semana leve, 24 semanas, com as ações reais do app; só o corpo é modelo. Ele reproduz a ordem de grandeza da frente D (até 106 ofertas recusadas; 57 calibrações longas, contra 62 de 492 lá).

**Também:** 749 testes unitários (eram 726), 141 e2e (eram 133), 154 regras (eram 153: 1 nova, `registro.treino-feito`, e 9 revistas); `npm run check`, `npm run test:e2e` e `npm run auditoria:verificar` limpos (37 arquivos idênticos nas duas rodadas). Um teste lento do gerador, que já passava às vezes do limite de 5 s (devlog do R5c), ganhou 20 s; o gerador ficou tão rápido quanto antes.

**Pedidos à sessão de design** (já listados em `revisoes/proximos-passos.md`, 2.5, itens 1 a 6; o que existe hoje é o mínimo funcional com os componentes atuais):
1. a dor registrada na série: hoje, a linha "· dor 4" na lista de séries e a frase "Nota 4 guardada na série 1" no aviso;
2. o fim do treino com exercício interrompido: ainda não existe;
3. "Descartar este treino / Guardar mesmo assim": feito na folha "Terminar o treino agora?";
4. corrigir uma série ou apagar um treino na Semana e na Evolução: hoje só "apagar este treino" no fim do treino, logo depois de terminar; `corrigirSerie` espera a tela;
5. a semana leve recusada como uma linha discreta em "A sua semana": ainda não existe (a oferta só some por 7 dias);
6. o fim da calibração: hoje, a frase "Fim da calibração: 5 kg é a carga mais perto da sua faixa…" no lugar da linha "Calibração:".

**Fica para depois** (`backlog.md`, "Do R5a"): a nota de dor dada antes da 1ª série de um exercício que é encerrado (dor acima de 5) não tem série onde ficar; os 0,8% de programas que perdem a extensão de quadril no corte de tempo; os gatilhos numéricos da semana leve e do "estagnado", que esperam o export do R3.

**Junto com o R5d (09/11/2026).** Antes de ir para a `main`, o R5a foi juntado ao R5d (o foco), que tinha chegado lá primeiro e mexe no mesmo gerador. Três acertos, medidos na régua contra a `main` com o R5d:
- **O 2º exercício do foco também respeita o teto com indiretas e o "um afundo por dia"**: ele punha um afundo num dia que já tinha búlgaro.
- **A ponte que entra pela falta do stiff** só ganha série, nos treinos de até 45 min, enquanto o dia couber nos minutos; e não entra num dia que perdeu vaga de pernas para a dor, que já é refeito com o músculo mais abaixo da meta. Sem isso, ela tirava o lugar do 2º exercício do foco (um caso da régua: abdômen de foco caindo de 8 para 4 séries, e o glúteo com 2).
- **Um teste pesado do gerador** ganhou 20 s de limite, e a amostra do teste do R5a passou a ser gerada sem travar o processo do Vitest.
- **O Vitest deixa um núcleo livre** para o processo principal: na `main` com o R5d, 2 de 3 rodadas acusavam "Timeout calling onTaskUpdate" mesmo com todos os testes passando; assim, 5 de 5 limpas.
- **O pacote da tela do programa** passava 0,5 kB do orçamento de 220 kB; o texto das regras do R5a ficou mais curto (as medições ficam aqui), e ele fica em 219,8 kB. A folga acabou (backlog).
- Ao fim: 773 testes unitários e 141 e2e passando.

| Régua (108.900 programas) contra a `main` com o R5d | `main` | com o R5a |
|---|---:|---:|
| Sem nenhum defeito, sem dor / com dor | 85,0% / 74,1% | **85,1%** / 74,1% (12 programas a menos) |
| A3, dia acima de 110% dos minutos, sem dor / com dor | 2.512 / 2.535 | **2.506 / 2.532** |
| C1, foco abaixo da meta com tempo, sem dor / com dor | 529 / 963 | **466** / 980 |
| D1, empurrar ÷ puxar acima de 1,5, sem dor / com dor | 444 / 341 | 467 / 341 |
| E1 e os outros defeitos | iguais | iguais |
| Grade reduzida: teto com indiretas / 2 afundos / ponte sem extensão / ombro lateral a zero (6x) | 44 dias / 820 dias / 150 / 87,7% | **0 / 2 / 0 / 24,6%** |
| Grade reduzida: 30 min com um dia acima do tempo | 50,6% | 50,1% (a meta era ≤ 50%: ficou 0,1 ponto acima) |
| Com dor 7, 2 e 3 dias, ponte possível e nenhuma extensão de quadril (ombro / joelho / lombar) | 27% / 27% / 40% | **0,3%** / 27% / **4,3%** |

As personas continuam iguais às aprovadas no R5d.

**Rascunho de post para o LinkedIn**
> No meu app de treino, a pessoa podia dizer "senti dor 4 de 10" no meio de uma série. O app mostrava o conselho certo, reduzir a carga, e esquecia a nota. Na sessão seguinte, sugeria a mesma carga, como se nada tivesse acontecido. A regra de segurança existia, tinha fonte e tinha teste. Só nunca recebia o dado.
>
> Achei isso simulando meses de uso com o código real, persona por persona. Junto vieram outras três coisas que enganavam sem ninguém perceber: abrir e fechar o treino sem fazer nada contava como treino feito e pulava o dia; a calibração da carga nunca terminava quando o próximo halter era um salto grande; e quem dizia "agora não" para uma semana mais leve via a mesma oferta a cada treino, até 106 vezes em 6 meses.
>
> Nenhuma dessas correções é uma função nova. São o app fazendo o que já dizia que fazia. Agora a dor fica guardada e reduz a carga da próxima vez, o treino vazio pode ser descartado, a calibração para em 3 séries e o "agora não" vale uma semana.

## R5b: o avaliador e o porquê (09/11/2026)

**Por quê.** O Gustavo quer, mais adiante, que a pessoa que já treina possa montar o próprio programa e ouvir de um avaliador se algum músculo ou área deve ser ajustado. Antes do editor, faltava a régua: uma função que olhe qualquer programa, o gerado ou um digitado com exercícios da biblioteca, e diga o que um treinador diria, com a regra e o selo de cada ponto. A sessão de próximos passos tinha um protótipo descartável; este marco faz o avaliador de verdade, usa-o como régua do próprio gerador e resolve o que a frente C mediu nos textos: só 2 de 20 avisos diziam o que fazer, e 61% dos exercícios só tinham o "porquê" genérico.

**O que mudou** (branch `claude/lucid-maxwell-sr3ewo`, a partir da `main` `6d03ad3`, com o R5a; o estado guardado **continua na versão 7**, nada novo é guardado)
- **O avaliador** (`src/domain/avaliador/`, regra nova `avaliador.gravidade`): uma função pura que recebe o programa, o perfil e o equipamento e devolve o veredito, os achados e a tabela por músculo. Cada achado tem a regra, o selo, o fato e o próximo passo, e os iguais saem numa linha só ("7 exercícios com mais de 4 séries", e não 21 linhas). Ele confere, por músculo, as séries da semana contra a meta e o piso (a série indireta vale meia), o teto da sessão e da semana, a frequência e as funções que se complementam; os isoladores obrigatórios; o equilíbrio do ombro (empurrar ÷ puxar até 1,5, regra nova `avaliador.empurrar-puxar`) e da coxa (0,5 a 2); o tempo de cada dia; e a ordem.
- **Cinco gravidades.** Só a segurança bloqueia (a triagem sem liberação e o exercício que carrega uma região com dor acima de 5). Alerta forte, sem bloquear: equipamento que o local não tem, exercício que a pessoa pediu para evitar, complexidade acima do nível (regra nova `selecao.complexidade-nivel`: o filtro do gerador ganhou um `regraId`). O resto orienta: **ajustar** quando há como mudar nos mesmos dias e minutos (com a sugestão concreta: "suba 1 série em…", "acrescente…", "troque leg press por cadeira extensora no treino C"); **limite** quando o equipamento, a dor ou o tempo não deixam, e então o texto diz "não precisa fazer nada"; **informação** para o que não muda o resultado.
- **Ele mede pela tabela de funções, como o gerador.** As famílias de funções de cada músculo grande ficam em `src/domain/gerador/familias.ts`, usadas pelos dois.
- **O avaliador como régua do gerador.** Ele achou três coisas que o gerador fazia sem avisar, e o gerador passou a corrigir, depois dos cortes de tempo, sem passar dos minutos, dos tetos nem dos pisos: (1) o músculo grande com um movimento só, havendo outro (ex.: stiff em dois dias e nenhuma flexora na academia de 30 min): a vaga repetida troca pela família que falta, ou ela entra num dia da mesma região com lugar; (2) o isolador obrigatório que coube; (3) as séries de puxar, enquanto empurrar ÷ puxar passar de 1,5.
- **O porquê específico.** A 1ª linha do "Por que este exercício" diz a vaga, o músculo dela (e se é o seu foco), quantas séries da semana o exercício leva e por que ficou com a vaga: a opção de cima não é possível (e por quê: equipamento, dor, algo a evitar, nível), o critério do desempate em que ele ganhou do 2º colocado, ou que ele equivale aos outros.
- **Os avisos com o próximo passo** (`acompanhamento.mensagens`), inclusive "não precisa fazer nada" quando a causa é o equipamento (o app não sugere compra).
- **A semana com a meta do programa.** Quando o programa planeja menos que a meta do nível, a linha do músculo diz "o seu programa planeja 6 de 10: falta tempo".
- **"Como está o seu programa"** em "Sobre o programa", com os componentes de hoje: o resumo em 1 linha, os pontos a ajustar numa caixa de aviso, os limites numa lista. A tela própria é pedido ao design.
- **O texto das regras saiu do pacote inicial.** O pacote da tela do programa estava a 0,2 kB do limite (backlog do R5a) e o R5b somava ~6 kB. O app passa a levar só o selo de cada regra (1,6 kB); o texto e as fontes vêm quando a pessoa abre o selo.

**Decisões técnicas desta sessão** (cada uma medida)
1. **A flexão em duas vagas conta como 2 funções do peito quando não há banco inclinável, e como 1 quando há.** A regra é a da própria tabela de funções: a vaga só desce de nível quando o de cima não é possível. Então um exercício vale numa função no nível igual ou acima do melhor possível no equipamento (e sempre na sua função própria), e cada vaga conta. Sem o banco, a flexão (ou o supino reto) na vaga inclinada é o "2º empurrar" que a decisão do Gustavo de 06/11 escolheu antes do crucifixo (`selecao.peitoral-inclinado`); com o banco, o avaliador pede o inclinado. Contar pela posição em qualquer nível fazia o avaliador sugerir trocas sem sentido ("troque a flexão por supino no chão"); contar só a função própria contradizia a tabela (a remada vale como puxada quando não há barra nem polia alta). Medido: com qualquer nível, 615 programas da grade reduzida tinham "ajustar" de funções sem aviso; com a regra da tabela, 258, todos defeitos reais do gerador, que este marco corrige.
2. **A barra só na descida do iniciante vale como a barra fixa que ela substitui** (o Diego tinha "costas só com remada").
3. **A troca a partir do que sobra só tira de um músculo acima do máximo do nível ou da mesma função repetida no dia**, nunca do foco: sem isso, o avaliador sugeria trocar o único agachamento do dia pela extensora.
4. **A troca de exercício do gerador não muda o uso do tempo da semana** (o dia mais longo não cai abaixo de 85% dos minutos se antes não estava). Sem isso, um caso com dor no joelho ganhava o defeito E1 da régua (um ombro lateral com 1 série num dia que passava a ter tempo sobrando), e a linha de base do E1 com dor é 0.
5. **O teste do gerador guarda o programa de cada variação** (o gerador é determinístico): ele estava em 58 s, perto do limite em que o Vitest acusa "Timeout calling onTaskUpdate"; agora leva 19 s, e a suíte inteira 43 s (na `main`, 60 s).

**Medido**

| | Antes | Depois |
|---|---:|---:|
| Grade reduzida (5.850 programas: 6 cenários comuns, sem dor): "está bom" ou só "limite" | 59,8% "está bom" (protótipo, outra amostra) | **88,5%** |
| Grade reduzida: achados de segurança ou alerta | 0 | **0** |
| Grade reduzida: "ajustar" que o gerador não avisa | 17,4% (protótipo) / 5,4% (1ª versão deste avaliador) | **0** |
| Grade de qualidade inteira (911.625 programas, com dor e exercícios evitados): "está bom" ou só "limite" | — | **90,9%** (106 programas, 0,01%, com um "ajustar" sem aviso; backlog) |
| Régua (108.900 programas): empurrar ÷ puxar acima de 1,5 (D1), sem dor / com dor | 467 / 341 | **373 / 249** |
| Régua: dia com menos de 3 exercícios ou sem multiarticular (A2), sem dor / com dor | 385 / 14.995 | **359 / 14.978** |
| Régua: dia acima de 110% dos minutos (A3), sem dor / com dor | 2.506 / 2.532 | **2.458 / 2.505** |
| Régua: foco abaixo da meta com tempo (C1), com dor | 980 | **921** |
| Régua: algum defeito pior que na `main` | — | **nenhum** |
| Régua: sem nenhum defeito, sem dor / com dor | 30.890 / 53.774 | **31.023 / 53.932** |
| Régua: notas que pioram (o custo) | — | G1 26.882 → 26.952 sem dor (+70 dias com 3 cartões de texto); A5 22.875 → 22.966 com dor |
| Programas da grade reduzida que mudam | — | **4,9%** (86% deles de 30 min); as 6 personas **idênticas** |
| Avisos das 6 personas com o próximo passo | 2 de 20 (06/11) | **24 de 24** |
| Exercícios das 6 personas com o porquê específico | 39% | **140 de 140** |
| Os 4 programas publicados | os achados do protótipo | **os mesmos**, com a sugestão concreta (tabela abaixo) |
| Pacote da tela do programa / da boas-vindas (JS comprimido) | 219,8 / ~172 kB (limites 220 e 175) | **195,4 / 149,9 kB** |

**Os 4 programas publicados** (protocolos de ensaios, digitados com exercícios da biblioteca em `tests/unit/programas-publicados.ts`, com a fonte de cada um; avaliados com o equipamento da Carla, intermediário, 60 min, sem foco). Todos ficam em "ajustar", nenhum bloqueado:
- **Thomas e Burns 2016 (ABC):** 6 a 9 séries num exercício; tríceps 15 e bíceps 13,5 num dia só; abdômen 3; sem extensora; dias de ~70 min em 60; a ordem só informa.
- **Schoenfeld 2019, 3 séries:** quadríceps 27 (teto 20); posteriores, panturrilha e abdômen a zero; peito e glúteo com um movimento só; faltam o tríceps acima da cabeça e a panturrilha em pé; nenhum exercício direto para a parte de trás da coxa; costas 18 só informa. Aqui o passo é trocar, não acrescentar: "troque cadeira extensora por flexão de joelho na cadeira flexora".
- **Schoenfeld 2019, 5 séries:** 7 exercícios × 3 dias com 5 séries (uma linha só), quadríceps com 15 numa sessão, dias de ~95 min em 60.
- **Carneiro 2024 (5 dias, 1x por músculo):** 10 séries num exercício; peito, costas e quadríceps com um movimento só; sem extensora nem tríceps acima da cabeça.

**Um exemplo da saída** (Thomas e Burns 2016, como o teste imprime; na tela, cada linha tem o selo):
```
Dá para melhorar: 6 pontos a ajustar.
AJUSTAR [volume.series-por-exercicio · moderada] 7 exercícios com mais de 4 séries: supino reto com halteres (6), …
        → Acima de 4 séries, divida entre 2 exercícios diferentes ou entre 2 dias.
AJUSTAR [volume.sessao.teto · um estudo] Mais de 10 séries de um músculo no mesmo treino: A: tríceps 15 e B: bíceps 13,5.
        → Leve parte dessas séries para outro dia: acima de 10 no mesmo treino, as séries a mais rendem pouco.
AJUSTAR [volume.semanal.abdomen · consenso] Abaixo do mínimo que faz crescer: abdômen 3 de 4 séries por semana.
        → Suba 1 série em abdominal no chão (crunch), no treino B.
AJUSTAR [selecao.isolador-obrigatorio · moderada] Falta extensora: cobre a parte da frente da coxa que vai até o quadril…
        → Troque leg press por cadeira extensora no treino C (pernas).
AJUSTAR [tempo.corte · consenso] Mais longo que os 60 min: A ~70 min e C ~70 min.
        → Faça elevação lateral e tríceps na corda em sequência (bi-set) no treino A… Ou escolha mais minutos.
INFO    [ordem.sessao · moderada] Isolador antes de um exercício grande: C (pernas).
        → Não precisa fazer nada: a ordem quase não muda o crescimento; os grandes primeiro ganham mais força.
```
As saídas completas das 6 personas, dos 4 publicados e do Bruno com dor no ombro (bloqueado, 17 exercícios numa linha só) estão em `revisoes/r5b/textos.md`, com os avisos e o porquê de antes e de depois, para a revisão do Gustavo.

![Como está o seu programa (Ana, fictícia)](img/r5b-como-esta.png)
![O porquê específico do búlgaro da Ana](img/r5b-porque.png)

**Também:** 823 testes unitários (eram 773) e 141 e2e, todos passando; `npm run auditoria:verificar` limpo (39 arquivos idênticos nas duas rodadas); 163 regras (eram 160: `avaliador.gravidade`, `avaliador.empurrar-puxar` e `selecao.complexidade-nivel`, e 2 revistas: `selecao.exercicios-por-musculo`, com a decisão da flexão, e `selecao.isolador-obrigatorio`); `npm run auditoria:avaliador` (a grade reduzida, em `revisoes/qualidade/avaliador.md`) e a seção "O avaliador" na auditoria de qualidade, com os suspeitos `avaliador.*-sem-aviso`.

**Pedidos à sessão de design** (já listados em `revisoes/proximos-passos.md`, 2.5, itens 7 a 9; o que existe hoje é o mínimo funcional com os componentes atuais):
1. **"Como está o seu programa"**: hoje, em "Sobre o programa", o resumo em 1 linha, os pontos a ajustar em caixas de aviso e os limites numa lista, cada um com o selo. Falta a tela pedida: os achados agrupados por tipo com as superfícies "alerta", "aviso" e "informação", e a tabela por músculo recolhida (séries, meta, dias). O avaliador já devolve a tabela (`musculos`) e os minutos de cada dia.
2. **A folha do exercício começa pelo porquê específico**: hoje ele é a 1ª linha da lista "Por que este exercício"; os 4 genéricos seguem abaixo, sem recolher.
3. **A semana com a meta do programa**: hoje, a frase "· o seu programa planeja 6 de 10: falta tempo" ao lado do estado do músculo.

**Fica para depois** (`backlog.md`, "Do R5b").

**Rascunho de post para o LinkedIn**
> No meu app de treino, eu queria que a pessoa que já treina pudesse trazer o próprio programa e ouvir o que um treinador diria. Antes de fazer o editor, fiz a régua: uma função que olha qualquer programa e aponta, com a fonte e o nível de evidência de cada ponto, o que ajustar.
>
> Testei com quatro programas de estudos publicados. Ela apontou o que um treinador apontaria: 6 a 10 séries num exercício só, posteriores da coxa e panturrilha sem nenhuma série, treinos de 95 minutos para quem tem 60. E, em vez de só reclamar, diz o que fazer: "troque o leg press pela cadeira extensora no treino C".
>
> A surpresa foi usá-la no próprio app. Em 5.850 programas que o app monta, ela achou três coisas que ele fazia sem avisar, como um músculo grande treinado com um movimento só havendo outro. Corrigi o gerador, e hoje a régua diz "está bom" ou "é o limite do seu equipamento" em 88,5% deles, sem nenhum ponto de segurança. O resto, ela aponta e o app já avisa.

---

## R5-anim: os 5 exercícios de corpo livre ganham animação (10/11/2026)

**Por quê.** O R5-CL pôs 32 exercícios na biblioteca, todos como cartão de texto (exercício sem animação aprovada nunca ganha animação improvisada). Com isso, **74,2%** dos programas sem dor passaram a ter um dia com 3 ou mais exercícios sem animação. Cinco exercícios de corpo livre, que valem em quase todo cenário, respondiam pela maior parte.

**O que mudou**
- **5 animações novas, aprovadas pelo Gustavo folha a folha**, na ordem da frequência: panturrilha no degrau da escada, abdominal invertido, extensão de tríceps com o peso do corpo, abertura em T deitado de bruços e flexão com os pés elevados. Cada uma saiu de uma animação já aprovada (a panturrilha no step, o abdominal no chão, o tríceps na suspensão, a flexão de joelho com elástico e o T na suspensão, a flexão), com o mesmo corpo e o mesmo estilo A. O degrau, a bancada, o apoio dos pés, o colchonete e a toalha são caixas, a peça que já existia: nenhuma peça nova de cena.
- Cada folha veio com a conferência escrita "o que a fonte pede × o que o boneco faz (medido em cm) × confere?" e uma folha extra com cada erro em 6 instantes do ciclo, para ver o erro se mexendo (`revisoes/r5-anim/`).
- Duas vistas novas onde o movimento pede: a extensão de tríceps ganhou a vista de cima (o "abrir os cotovelos" só aparece de cima) e a abertura em T abre de frente (de lado, os braços apontam para a câmera).
- A folha de contatos (`scripts/folha-animacao.mjs`) passou a escrever o título de cada erro, tirado do texto do guia, como no app.
- O texto completo do guia (sensação, respiração, checklist, variações) substituiu o cartão dos 5, com os mesmos erros do cartão.

**Medido** (régua da G5, 108.900 programas, 36.300 sem dor; `revisoes/qualidade/regua.md`)
| | antes | depois |
|---|---|---|
| programas sem dor com um dia de 3 ou mais cartões (G1) | 74,2% | **17,4%** |
| o mesmo, só no corpo livre ("sem nada") | 82,1% | **0%** |
| cartões de texto por dia (média) | 1,95 | 0,79 |
| programas sem dor sem nenhum defeito | 85,5% | 85,5% |

O aceite pedia ≤ 20% (o protótipo de 07/11 mediu 19,5%). Nenhum defeito passou da linha de base. Com dor, o A3 (dia mais longo que o tempo) sobe de 2.505 para 2.537 programas (3,5%; a linha de base é 4,5%), porque o desempate pela animação troca alguns exercícios equivalentes.

**As 6 personas.** Só o **Fábio** muda: no Inferior B, a elevação de joelhos na barra dá lugar ao abdominal invertido (os dois são do mesmo nível e agora os dois têm animação; o empate cai na ordem do nome). Cartões que restam por dia: Elisa nenhum (tinha 1 e 2), Fábio 1 no Superior A e nenhum nos outros (tinha 3, 1, 2 e 1), Ana e Diego no máximo 1; Bruno e Carla seguem com os cartões de máquina e barra (o resto da fila).

**Sem mudar o que já estava aprovado.** As 82 animações anteriores continuam com os mesmos quadros nas duas linhas de base (`estilo-a.json` e `novas.json`: só as 5 novas entraram), 0 falha de cinemática em todas, e `node referencia/qa/check-motor.cjs check` limpo. O gerador não mudou.

**Testes que mudaram:** o snapshot do programa do Fábio (`tests/unit/__snapshots__/gerador.test.ts.snap`, a troca acima); a lista dos músculos que "só ajudam" (o abdômen na flexão com os pés elevados, como na flexão: `SO_AJUDA` no motor e `AJUDANTES` em `scripts/auditoria/anatomia-regras.ts`); as linhas de base do motor. Os testes de conteúdo (todo exercício animado tem texto e os mesmos erros) passaram a cobrir os 5. Nenhum teste e2e precisou mudar: os que abrem um exercício sem animação usam exercícios que seguem em cartão.

**Também:** `npm run check` limpo (828 testes unitários, eram 823); `npm run test:e2e` com os 141 passando; `npm run auditoria` regerou os relatórios (`revisoes/auditoria`, `anatomia`, `equipamento-minimo`, `qualidade`) com as 5 animadas.

![As 5 animações novas, no modo Técnica](img/r5-anim-5-animacoes.png)

As folhas completas, com os músculos, a trajetória e os erros: `revisoes/r5-anim/folhas/`.

**Fica para depois** (`backlog.md`, "Do R5-anim"): o resto da fila (84 exercícios ainda em cartão, os mais frequentes com 7% a 14% dos programas), o desempate entre equivalentes animados e os limites de desenho (o polegar, o boneco de bruços visto de frente).

**Rascunho de post para o LinkedIn**
> No meu app de treino, cada exercício tem um boneco animado que mostra a execução e os erros mais comuns. Quando acrescentei 32 exercícios novos, eles entraram só como texto, porque a regra do projeto é não pôr animação improvisada. O efeito: em 3 de cada 4 programas, algum dia tinha 3 ou mais exercícios sem o boneco.
>
> Medi quais eram os culpados. Cinco exercícios de corpo livre (panturrilha no degrau, abdominal invertido, tríceps com o peso do corpo, abertura em T deitado e flexão com os pés no sofá) apareciam em mais da metade dos programas. Animei esses cinco, um por vez, cada um com uma folha que compara o que a fonte pede com o que o boneco faz, em centímetros.
>
> Resultado: os programas com um dia de 3 ou mais exercícios sem animação caíram de 74% para 17%. Para quem treina sem nenhum equipamento, para zero. E nenhuma das 82 animações anteriores mudou um pixel: o teste visual garante.
>
> O que aprendi: antes de fazer mais, medir onde está o buraco. Cinco animações resolveram o que 32 teriam resolvido no papel.

---

## R5-anim, lote 2: ponte com halter, remada curvada e afundo para trás (10/11/2026)

**Por quê.** Depois dos 5 de corpo livre, os exercícios em cartão que mais aparecem são os de halter e banco. Os 3 primeiros da fila não pedem peça nova: a ponte de glúteo com halter (13,5% dos programas sem dor), a remada curvada com halteres (11,8%) e o afundo para trás com o peso do corpo (10,7%).

**O que mudou**
- **3 animações novas, aprovadas pelo Gustavo folha a folha**, cada uma a partir de uma aprovada:
  - **Ponte com halter:** sai da ponte com kettlebell, com o halter de través sobre o quadril e uma vista de cima para o erro "halter rolando".
  - **Remada curvada:** sai da remada sem banco, com os dois braços, e das pernas do stiff.
  - **Afundo para trás:** sai do afundo com o peso do corpo, mais o passo para trás.
- **Correção pedida pelo Gustavo:** na 1ª folha da ponte com halter, "o braço está estranho" (os cotovelos abertos e no ar). Agora os cotovelos ficam apoiados no chão, ao lado da cintura. A ponte com kettlebell, já aprovada, tem o mesmo braço; a correção dela ficou no backlog.
- **Texto completo do guia** dos 3, no lugar do cartão, com os mesmos erros.

**Medido** (régua, 36.300 programas sem dor)
| | depois dos 5 de corpo livre | depois do lote 2 |
|---|---|---|
| programas com um dia de 3 ou mais cartões (G1) | 17,4% | **14,1%** |
| cartões de texto por dia (média) | 0,79 | 0,68 |
| programas sem dor sem nenhum defeito | 85,5% | **85,9%** |

- **Defeitos:** nenhum passou da linha de base. Sem dor, o A3 (dia longo demais) caiu de 2.458 para 2.281 programas. Três subiram por poucos programas: C1 de 463 para 479, D1 de 373 para 379 e E1 de 35 para 38.
- **As animações anteriores** continuam com os mesmos quadros nas duas linhas de base, com 0 falha de cinemática.

**As personas** (trocas pelo desempate entre equivalentes animados, aceitas pelo Gustavo):
- **Ana, Corpo todo C:** a remada sem banco vira a remada curvada (43 → 41 min).
- **Fábio, Inferior A:** o búlgaro vira o afundo para trás, e o nórdico cai de 3 para 2 séries (posteriores: 10 → 9 por semana).
- Nos dois casos o desempate cai na ordem do nome; a regra fica para o marco do gerador (`backlog.md`, "Do R5-anim").

**Testes que mudaram:**
- **Registros dos programas da Ana e do Fábio:** as trocas acima.
- **O afundo para trás na lista de músculos do motor:** com os adutores, como o afundo aprovado.
- **4 testes no navegador que abriam a ponte com halter como "exercício sem animação":** o onboarding, a folha do exercício, o treino e os 7 cenários de acessibilidade do treino.
  - O onboarding passa a conferir 0 cartão no dia A e 1 no dia B (o crucifixo invertido sentado).
  - Os outros abrem a barra só na descida, que entra com uma barra fixa no equipamento da Ana dos testes e tem a montagem segura.
- **Resultado:** `npm run check` com 831 testes e os 141 e2e passando; `npm run auditoria` regerada.

![As 3 animações do lote 2, no modo Técnica](img/r5-anim-lote2.png)

**Rascunho de post para o LinkedIn**
> Mais três exercícios ganharam o boneco animado no meu app de treino: a ponte de glúteo com halter, a remada curvada e o afundo para trás. Com eles, os treinos com um dia de 3 ou mais exercícios só em texto caíram de 17% para 14%.
>
> O momento bom foi uma frase do dono do produto na revisão: "o braço está estranho". Estava mesmo: copiei o braço de outra animação, e nela os cotovelos ficavam no ar. Na ponte com halter, quem faz apoia os cotovelos no chão. Corrigi, e a frase virou um item na fila para a animação de origem.
>
> Animar também muda o treino: o app prefere o exercício que tem guia animado, e com mais animações alguns empates passaram a cair na ordem alfabética. Cada troca foi mostrada antes de entrar, e a regra de desempate entrou na fila do gerador.

## Auditoria geral do projeto (12/11/2026)

Uma leitura do projeto inteiro, em 6 frentes (gerador, sessão e armazenamento, telas, função da foto e configuração, motor e scripts, documentos), com correção do que era seguro corrigir. O que ficou para decidir está em `backlog.md`, "Da auditoria geral".

- **Dados que não se perdem.** Quando o app não conseguia ler o que estava guardado, abria vazio e o primeiro toque gravava por cima: o histórico sumia. Agora o dado antigo é guardado à parte antes do primeiro salvar, e Meus dados deixa exportá-lo.
- **Segurança no treino.** "Senti algo" tocado no guia voltava para o 1º exercício incompleto e podia interromper o exercício errado; agora volta ao que estava aberto. Refazer a triagem com um "sim" que bloqueia passa a pausar o programa mesmo se a pessoa sair da tela.
- **Carga que existe.** Com a barra de 20 kg, o app sugeria 16 kg na redução, na volta da pausa e na calibração. A barra vazia virou o piso.
- **Gerador.** O aviso de "sem exercício de puxar" nunca aparecia nas divisões clássicas (o dia chama "B: costas", com minúscula). Os desempates deixaram de depender do idioma do aparelho. Escolher um ajuste do programa não apaga mais o objetivo.
- **Função da foto.** Convites errados passam a contar por IP (20 por dia); corpo nulo responde 400; o teto de tokens subiu de 4.000 para 16.000, porque o raciocínio do modelo conta nele.
- **Privacidade.** Dois e-mails pessoais e o nome do empregador saíram de 17 documentos, e o teste de privacidade passou a procurar e-mails.
- **Casa arrumada.** Os dois scripts do port do M1, que hoje apagariam as animações novas, só rodam com `--forcar`; cabeçalhos de segurança na Vercel; `.env.example` completo; README com o estado real.
- **Resultado:** `npm run check` com 837 testes e os 145 e2e passando.

## Correções da auditoria geral (12/11/2026)

A sessão que corrigiu, do mais grave ao menos grave, o que a auditoria geral tinha achado e deixado em aberto. Regra de trabalho: reproduzir com um teste que falha, corrigir a causa, um commit por ponto. O que não foi feito está em `backlog.md`, "Da auditoria geral", com o motivo.

![O aviso de erro ao salvar, no meio do treino, com o botão de exportar](img/correcoes-erro-ao-salvar.png)

**Antes de começar.** A linha de base não bateu: 837 testes unitários, mas 144 de 145 e2e. O teste da triagem refeita falhava na suíte inteira e passava sozinho. A causa era do app, não do teste: a gravação no IndexedDB é assíncrona, e quem recarregava a página logo depois do toque perdia a última mudança (o "sim" que pausa o programa). O estado agora vai, de forma síncrona, para um diário no `localStorage` antes da gravação, e a carga seguinte recupera o que ficou nele.

**Dados e segurança.**
- O erro ao salvar aparece no treino, no programa, no resumo, em Meus dados e na boas-vindas, com o botão de exportar ali mesmo; "Série N salva" vira "anotada, mas não salva". Uma gravação recusada não trava mais as seguintes.
- A nota de dor dada antes da 1ª série fica no exercício (`dorSemSerie`), passa para a 1ª série registrada e, se a dor encerra o exercício antes, vale na sugestão da próxima sessão e no aviso de 2 treinos seguidos. De quebra, a nota pendente sobrevive à ida ao guia.
- Com um treino aberto, o programa não é gerado de novo: a mudança do cadastro fica guardada e a tela oferece "Atualizar" depois.
- Um id de exercício que saia da biblioteca não deixa mais o estado ilegível: o renomeado troca para o novo, o registro do desconhecido fica guardado na própria sessão, e um teste do repositório falha se um id publicado sair sem entrar em `IDS_ANTIGOS`.
- O estado foi para a **versão 8**, com migração e um estado real da 7 no teste. Ela cobre os campos que tinham entrado sem versão, os inventários de halteres com mínimo acima do máximo, passo fora do limite ou manoplas sem anilha (acertados antes de o esquema recusar) e a margem pessoal de tempo, que passa a ficar no programa.
- Foto: a cota volta quando o modelo falha; a soma das fotos cabe nos 4,5 MB de corpo da Vercel; a chamada ao modelo tem 50 s e a função, 60 s; o limite que cai para a memória vai para o log; cada tipo de erro tem a mensagem dele, em português.
- Content-Security-Policy no `vercel.json`, sem `unsafe-inline` nem `unsafe-eval`. A prévia local passou a servir os mesmos cabeçalhos, então a suíte e2e inteira roda sob a política.

**Regras do treino.**
- "Subir" confere a carga em todas as séries: série mais leve que a 1ª não conta como topo (decisão desta sessão; consenso, sem estudo novo).
- Os minutos do dia são estimados de novo quando uma fase muda as séries, com a margem do programa.
- Sem exercício possível em dia nenhum, o gerador não devolve mais um programa "ok" com dias vazios e o texto "só o abdominal é possível": devolve o motivo e o próximo passo, e a tela não oferece treino.
- A oferta de menos dias não conta a semana sem treino como "1 vez por semana". "Suba dois degraus" só quando existem dois. "Reduza a carga" só quando há carga menor (placa 1, halter mais leve, 1º degrau).
- A panturrilha no chão foi alinhada à fonte (`nakamura2025`): subir com as duas pernas e descer em 3 s com uma só, nos dados, no porquê e no cartão. A animação aprovada ainda mostra as duas pernas na descida: o cartão avisa, e a decisão está no backlog.
- Uma definição só de empurrar e puxar (pelo padrão do movimento), de região do músculo, do limite do dia, do `POR_ID` e da razão da coxa; um formatador de carga só; `regras.json` e `selos.json` validados com zod; os números dos textos saem das constantes; um teste do repositório barra relógio, sorteio e idioma em `src/domain/`.
- Os 20 exercícios que apareciam como "Sem guia ainda" ganharam cartão de texto e ficha de técnica (consenso, `nsca2021` não verificado, como nas outras fichas; nenhum estudo novo citado). A auditoria de base passou de 20 para 0 exercício sem guia.

**A régua, antes e depois (108.900 programas).** Nenhum defeito passa da linha de base. D1 (empurrar ÷ puxar) 379 → 314 sem dor e 248 → 190 com dor; C1 479 → 437; A3 (dia acima de 110% dos minutos) 2.281 → 2.309, porque a panturrilha no chão passou a contar o tempo das duas pernas; sem nenhum defeito 85,9% → 86,1%. Na grade de 911.625 programas, o suspeito "ajuste sem aviso" foi de 106 para 210 (0,02%): o avaliador agora enxerga a flexão fechada como empurrar, e nesses casos o gerador não aplica nem avisa (backlog).

**Tela.** O descanso sobrevive à ida ao guia e a um recarregar; o áudio é fechado ao sair; os bipes não tocam depois de zero. Ids próprios nos controles de carga do drop set e nos desenhos das miniaturas. A folha recebe as regras de `.app`, deixa inerte a folha de baixo e devolve o foco a quem abriu. A importação que falha não fica guardada (e, como o Chromium guarda a falha por conta própria, na 2ª falha o app oferece recarregar). Os termos citam só o que existe em Meus dados. Saíram 28 regras de CSS sem uso.

**Repositório.** `PLANO-MVP.md` e o README da pesquisa v2 com o estado real dos marcos; as 27 fontes citadas na pesquisa v2 que faltavam em `fontes.md` (25 conferidas na API oficial do PubMed, 2 marcadas como não verificadas, e um teste que exige toda chave citada); CI uma vez por mudança e sem permissão de escrita; `vite-node`, `tsx` e `playwright` declarados; `scripts/` inteiro no lint e no typecheck; saíram 67 arquivos de `scripts/design`, 27 imagens sem referência e os dois arquivos do kit inicial (ficaram os geradores dos desenhos do equipamento e dos ícones). O `@ts-nocheck` saiu de `desenho.ts`, `cena.ts` e `estilo/`, com tipos de verdade e a regressão do motor sem diferença.

**Não se reproduziu:** o PMID "cortado" de Currier 2026 no documento 01 (tem 8 dígitos, 41843416, e confere no PubMed).

**Não foi feito, por decisão:** reescrever o histórico do git; subir zod, react-router e vitest de versão maior (os 20 alertas do `npm audit` continuam; `npm audit fix` sem `--force` não tira nenhum).

**Resultado:** `npm run check` com 896 testes (eram 837), 157 e2e (eram 145, com 1 falhando) e `npm run auditoria` passando.

**Rascunho de post para o LinkedIn**

> Passei um dia inteiro corrigindo o que uma auditoria do meu próprio app tinha achado. O que mais me marcou não foi nenhum erro grande.
>
> Foi um teste que falhava só de vez em quando. Parecia teste ruim. Era o app: se você respondesse "sim" a uma pergunta de saúde e fechasse a aba no mesmo segundo, a resposta se perdia, e o programa de treino seguia como se nada tivesse mudado.
>
> Outras coisas do mesmo tipo: o app dizia "série salva" mesmo quando o aparelho recusava a gravação. Mandava "reduzir a carga" de quem já estava no halter mais leve. Sugeria subir o peso para quem tinha feito duas séries com menos carga.
>
> Nenhuma delas quebra a tela. Todas fazem o app dizer uma coisa que não é verdade. Num app que orienta treino, isso é o defeito mais caro.
>
> A regra que usei: primeiro um teste que mostra o erro, depois a correção. Foram 59 testes de regra e 12 de tela a mais, e a lista do que eu não corrigi fica escrita, com o motivo.


## Treino para todos, etapa 1: pesquisa, retrato medido e proposta (12 e 13/11/2026)

O Gustavo pediu levar o treino recomendado ao nível mais alto possível, para qualquer pessoa que o app possa atender, e não só para ele. Esta etapa só pesquisa, mede e propõe: **nada em `src/domain/` mudou**, e o app gera os mesmos programas de antes. Tudo está em `docs/revisoes/treino-para-todos/`; a parada é para a decisão dele (`proposta.md`, seção 10).

**A pesquisa.** Nove temas novos em `docs/pesquisa-v2/` (18 a 26), começando pelo que os 17 anteriores não respondiam: volume pelo tempo e pelo nível; carga, falha e descanso; escolha, ordem e fadiga; progressão em meses; as pessoas diferentes e o que o cadastro não pergunta; dor, pressão alta e gestação; os outros objetivos e a adesão; como treinadores montam e o que os aplicativos fazem. 114 fontes novas em `fontes.md` e 116 relidas. Dois verificadores independentes conferiram 23 afirmações centrais na fonte, sem ver as conclusões: 16 confirmadas, 7 em parte, e as correções entraram no texto (tema 26).

**O retrato.** A régua virou os "20 cuidados" de um bom treinador (`scripts/auditoria/cuidados.ts`), medidos em 680.625 programas fictícios (55 cenários de equipamento × 3 níveis × 2 a 6 dias × 5 durações × 11 focos × 15 situações de dor), em duas contas: a grade e a ponderada pelas combinações mais prováveis (os pesos são estimativa). O que apareceu:
- sem foco, o nível e o tempo quase não mudam o treino: ~6 séries por músculo; 1 em cada 4 programas com o dia típico abaixo de 70% do tempo pedido (ponderada); um avançado com academia completa e 5 dias de 90 min recebe dias de 26 a 46 min;
- quem tem 30 min é o pior grupo: 9 em cada 100 programas sem nenhum defeito (ponderada);
- com dor forte no cotovelo, no quadril ou no ombro, 1 em cada 3 programas tem um dia de menos de 3 exercícios;
- entre exercícios equivalentes, a escolha cai na animação (8 em cada 10 programas) e no alfabeto (9 em cada 10);
- com dor forte no joelho, 43 em cada 100 programas ainda prescrevem um exercício ajoelhado (a biblioteca não dizia que eles carregam o joelho);
- o aviso de "três sessões sem melhora" aparece em 24 a 41 de cada 48 sessões do praticante simulado.

**A proposta, medida num protótipo** (`scripts/auditoria/prototipo/`, uma cópia do gerador, idêntica ao app com tudo desligado):

| | Hoje | Proposta |
|---|---:|---:|
| Programas sem nenhum defeito da régua oficial (ponderada) | 79,0% | 96,2% |
| Idem, na grade | 80,3% | 89,8% |
| O pior grupo (dor forte no cotovelo) | 50,0% | 71,9% |
| Dia típico abaixo de 70% do tempo, sem aviso (ponderada) | 15,2% | 0,0% |
| Dia de 5 exercícios ou mais com 2 séries em todos (ponderada) | 21,8% | 11,3% |
| Revisão cega, 2ª rodada: eficiente · adequada · agradável | 5,5 · 5,8 · 5,3 | 6,0 · 6,4 · 5,8 |

As três mudanças que mais pesam: o tempo que sobra vira série em todos os dias, até o alvo do nível (reabre o E-c descartado em 07/11, agora com a régua, os pesos e a revisão cega); o desempate entre exercícios passa pelo exercício de referência e de dois lados antes da animação e do alfabeto; com dor forte, a semana é montada em corpo todo quando um dia ficaria quase vazio. Três ideias foram medidas e recusadas (limite de 6 exercícios para o iniciante com os dias de hoje; proibir o bi-set de exercícios grandes ao iniciante; trocar o agachamento comum por um de uma perna para quem é forte e não tem carga).

**A revisão cega.** 18 pessoas fictícias, hoje × proposta, 36 páginas embaralhadas, 3 revisores no papel de treinadores, duas rodadas. A 1ª derrubou a 1ª versão da proposta para quem tem 4 focos (122 séries por semana) e apontou o exercício ajoelhado com dor no joelho; a 2ª, depois dos ajustes: 9 pessoas com nota melhor, 8 iguais, 1 pior (0,3 ponto numa nota). É opinião de treinador simulado, não evidência.

**As doze pessoas.** `docs/revisoes/treino-para-todos/exemplos/`: as 6 personas do projeto e 6 novas (`tests/personas/todos.ts`: 67 anos começando, só elásticos, 2 dias de 30 min, avançada sem equipamento, dor no joelho, ficar mais forte), cada uma com a semana de hoje ao lado da proposta, o que mudou e por quê, e o que os revisores disseram.

**O que a proposta não resolve:** 30 minutos continua o pior grupo; quem é forte e não tem equipamento recebe quase a mesma semana; sem nada para puxar, costas e bíceps continuam a zero; o iniciante continua com duplas de exercícios. E o protótipo ainda tem pioras de 0,1 a 0,6 ponto em dois defeitos de equilíbrio em alguns grupos: o critério de pronto da etapa 2 (nenhum defeito pior em nenhum grupo) ainda não fecha.

**Rascunho de post.** "Medi 680 mil programas de treino que o meu app pode gerar, para gente fictícia do iniciante ao avançado, da academia completa à sala de casa. O defeito mais comum não era um exercício errado: era o app dar o mesmo treino curto a quem tinha 30 e a quem tinha 90 minutos. Antes de mexer, a proposta passou por uma revisão cega, e a 1ª versão dela piorou o treino de quem tinha 4 focos. Voltei, corrigi, medi de novo."

## Treino para todos, etapa 2, pacote 1: o treino usa o tempo que sobra (13/11/2026)

O Gustavo disse sim à decisão 1 da proposta. Este pacote está **no ramo da sessão, não na `main`**, parado para a revisão dele. O relatório completo, com o antes e o depois, é `docs/revisoes/treino-para-todos/pacote-1.md`; a régua por grupo, `qa.md`.

**O que mudou.** `tempo.sobra-series` ganhou um 2º passo: com o programa já montado, cortado e completado, o tempo que ainda sobra vira série em todos os dias, e não só nos que tinham vaga vazia por falta de equipamento. Os exercícios são os de antes; só as séries sobem. Sem foco, cada músculo sobe até o alvo do nível; com 1 ou 2 grupos de foco, o foco primeiro; com 3 ou mais, o foco fica na meta. Para o iniciante, só os exercícios grandes ganham série, e até 3. Quando o tempo ainda sobra, o app avisa a duração real. Nenhuma tela mudou (por isso não há imagem): mudam os números do programa e três textos do "por que este programa".

**Em pessoas.** A Marina (intermediária, academia completa, 4 dias de 60 min, sem foco) recebia dias de 37 a 46 min com 2 séries de quase tudo, 60 séries na semana; recebe dias de 58 a 60 min, 83 séries, com os mesmos 26 exercícios. O Leandro (iniciante, 3 dias de 60 min) ganha uma série em 4 exercícios grandes e fica com dias de 54 a 57 min. O Bruno e a Carla ganham uma série cada. Oito das doze pessoas dos exemplos ficam iguais.

**Medido em 680.625 programas fictícios:**

| | Antes (main) | Agora (ramo) |
|---|---:|---:|
| Programas sem nenhum defeito na régua oficial (ponderada) | 79,0% | 94,4% |
| Idem, na grade | 80,3% | 83,6% |
| Dia típico abaixo de 70% do tempo, sem aviso (ponderada) | 15,2% | 0,0% |
| Dia de 5 exercícios ou mais com 2 séries em todos (ponderada) | 21,8% | 15,1% |
| Séries por músculo por semana (média ponderada) | 7,3 | 7,8 |
| O pior grupo (dor forte no cotovelo), na grade | 50,0% | 50,0% |

Nenhum dos 9 defeitos da régua sobe em nenhum grupo nem em nenhum recorte. O pior grupo e os treinos de 30 min não mudam (são dos pacotes seguintes). Para o iniciante, o ganho na régua vem quase todo do aviso novo, e não do tempo usado.

**O que a medida mudou na regra.** A 1ª versão (a do protótipo da etapa 1) punha as séries no meio da montagem e, em treinos de 30 min, tirava o lugar de exercícios; a versão que entrou age no fim. E a 1ª versão dava séries ao iniciante em tudo, até encher a hora: na revisão cega, o Leandro piorou em duas rodadas seguidas. Numa 3ª rodada, com cinco iniciantes e três versões de cada, "só os exercícios grandes, até 3 séries" não baixou a nota de nenhum; "tudo até encher" baixou a de 2. Entrou a primeira; a segunda fica registrada no backlog como medida e recusada.

**A revisão cega** (três revisores simulados, três rodadas, 65 páginas; opinião, não evidência): com as 18 pessoas de sempre, as médias foram de 5,5 · 5,6 · 5,2 para 5,8 · 5,8 · 5,4 (eficiente · adequada · agradável). A Marina sobe 5,3 e 3,3 pontos na soma das três notas, nas duas rodadas; o avançado de 5 dias de 90 min, 7,0 e 9,3.

**Registros de teste.** Cinco registros mudaram (uma série a mais no Bruno e na Carla). Foram mostrados ao Gustavo e regravados com o ok dele em 13/11; `npm run check` passa inteiro (937 testes) e os 157 testes de ponta a ponta também.

**Rascunho de post.** "A primeira mudança do 'treino para todos' entrou no ramo: o app deixa de dar 2 séries de tudo a quem tem uma hora e academia completa. Parece simples (sobrou tempo, mais séries), mas a medida mudou a regra duas vezes. Primeiro, as séries a mais estavam tomando o lugar de exercícios em treinos curtos; passaram a entrar só no fim. Depois, três treinadores simulados, sem saber qual versão liam, baixaram a nota do iniciante que ganhou séries em tudo: 8 exercícios com 3 ou 4 séries, no limite da hora, é demais para quem está aprendendo. Para ele, a série a mais agora vai só para os exercícios grandes. Regra que não melhora a medida não entra, mesmo quando parece certa."

## Treino para todos, etapa 2, pacote 0: com dor forte no joelho, ninguém ajoelha (14/11/2026)

O Gustavo aprovou o pacote 1 (regravou-se com o ok dele o que mudava nos registros de teste) e escolheu o pacote 0 como o seguinte. Este pacote está **no ramo da sessão, não na `main`**, parado para a revisão dele. Relatório: `docs/revisoes/treino-para-todos/pacote-0.md`; régua por grupo: `qa.md`.

**O que mudou.** Com dor acima de 5 no joelho, o app tirava o agachamento e o leg press e ainda mandava ajoelhar na puxada e no abdominal da polia. Duas regras: (1) o exercício cuja posição de base apoia o peso do corpo no joelho passa a carregar o joelho na biblioteca (8 exercícios, achados lendo os textos de execução do próprio app; a proposta falava de 3); (2) a vaga de um exercício grande que a dor esvazia recebe, no próprio lugar, outro exercício grande do mesmo músculo (a puxada ajoelhado vira uma remada), em vez de sumir. Nenhuma tela mudou.

**Em pessoas.** O Leandro (iniciante, academia completa, 3 dias de 60 min, dor 7 no joelho) recebia a puxada unilateral ajoelhado, a puxada ajoelhado com barra reta, o coice na máquina e o abdominal ajoelhado na polia; passa a receber a puxada sentado no puxador, o hip thrust e o abdominal no banco declinado, com as mesmas séries por músculo. As outras onze pessoas dos exemplos não mudam.

**Medido em 680.625 programas fictícios** (o "antes" é o gerador da `main`, medido com a régua de agora):

| | Antes (main) | Agora (ramo) |
|---|---:|---:|
| Com dor 7 no joelho: programas com um exercício de joelho apoiado (grade) | 7.773 de 45.375 | 0 |
| Idem, na conta ponderada | 47 em cada 100 | 0 |
| Com dor 7 no joelho: programas sem nenhum defeito (ponderada) | 49,8% | 95,8% |
| Todos os programas sem nenhum defeito (ponderada) | 78,1% | 94,4% |

Nos totais nenhum defeito sobe, e em nenhum grupo sobe mais de 0,05 ponto; na contagem bruta, 28 pares de grupo e defeito sobem de 1 a 8 programas (a lista de exercícios encolheu e alguns programas cruzam um limite). Com a segunda regra, entre os programas com dor marcada, os que têm um dia fraco caem 139 e os que empurram muito mais do que puxam, 15.

**O que a medida mudou na regra.** A primeira versão da troca valia para qualquer vaga: com dor no ombro, o tríceps entrava com 4 séries e estourava os treinos de 30 min (de 626 para 793 programas). Ficou só para a vaga de exercício grande, e só por outro exercício grande.

**A revisão cega** (12 pessoas com dor, a `main` e a versão de agora, 24 páginas, três revisores simulados): médias de 5,2 · 5,9 · 5,2 para 6,0 · 6,2 · 5,5; nove sobem, uma fica igual e **duas caem** (−1,0 e −0,7): as duas em que a puxada ajoelhada era o único puxar vertical possível (só elásticos; só a estação de polia dupla), que ficam só com remadas. É a troca entre segurança e variedade; o remédio é uma versão sentada dessas puxadas, pedida à animação.

**Conferências.** `npm run check` limpo (945 testes); nenhum registro de teste mudou.

**Rascunho de post.** "Dois revisores apontaram: com dor forte no joelho, o app tirava o agachamento e mandava a pessoa ajoelhar para fazer a puxada. O dado estava errado na biblioteca, e não era só nos três exercícios que eles viram: lendo o texto de execução dos 171, achei oito em que a posição de base apoia o joelho. A correção custou alguma coisa, e está escrito quanto: quem só tem elásticos e marca dor forte no joelho fica sem a puxada, só com remadas, até existir a versão sentada. Segurança não se troca por variedade."

## Treino para todos, etapa 2, pacote 3: a dor que não desmonta a semana (15/11/2026)

O Gustavo aprovou o pacote 0 (manter a regra do joelho mesmo para quem só tem puxada ajoelhada; a lista de 8 exercícios) e escolheu o pacote 3. Este pacote está **no ramo da sessão, não na `main`**, parado para a revisão dele. Relatório: `docs/revisoes/treino-para-todos/pacote-3.md`; régua por grupo: `qa.md`.

**O que mudou.** Quatro regras, uma por vez: (1) com dor acima de 5, se um dia da divisão recomendada fica com menos de 3 exercícios ou sem exercício grande, a semana sai na outra divisão oferecida (quase sempre corpo todo), e o app diz por quê; (2) o mesmo exercício nunca em todos os dias, em todo caminho da escolha; (3) com 30 min, abdômen e panturrilha vão para dias diferentes; (4) os dois exercícios de uma dupla ficam juntos na lista. Nenhuma tela mudou.

**Em pessoas.** O intermediário de academia com dor 7 no cotovelo, 4 dias de 60 min, recebia dias de 20, 36, 22 e 44 min (dois deles com três exercícios pequenos); recebe dias de 44, 58, 55 e 59 min, em corpo todo, com 81 séries em vez de 46. A avançada com halteres e dor no ombro tinha um dia de 3 minutos e outro de 8; passam a 31 e 34. O Jonas (2 dias de 30 min) tem o 1º dia de 38 min reduzido a 34.

**Medido em 680.625 programas fictícios:**

| | Antes (main) | Depois do pacote 0 | Agora |
|---|---:|---:|---:|
| Programas sem nenhum defeito (grade) | 79,4% | 83,6% | 90,6% |
| Idem (ponderada) | 78,1% | 94,4% | 96,4% |
| O pior grupo até aqui, dor 7 no cotovelo (grade) | 50,0% | 50,0% | 75,0% |
| Programas com um dia de menos de 3 exercícios ou sem exercício grande | 71.999 | 71.860 | 29.159 |
| Programas com o mesmo exercício em todos os dias, havendo outro | 2.646 | 2.646 | 0 |

Em relação ao pacote 0, um único par de grupo e defeito sobe, em 1 programa. É a primeira vez que o pior grupo melhora, e ele deixa de ser o pior (agora são os treinos de 30 min, com 72,9%). Os números já incluem a 5ª regra do pacote: com 6 dias, a semana remontada pode usar o Corpo todo 6x (decisão do Gustavo em 15/11, depois de ver a medida: mais 12 mil programas sem dia fraco).

**O que a medida mudou.** A 1ª versão da regra da dor trocava a divisão sempre que diminuía os dias fracos: 301 de 35 mil programas ganhavam um músculo sem nenhuma série. A que entrou só troca quando a divisão nova não custa outra coisa. Três regras de dupla pedidas pelos revisores foram medidas e ficaram de fora, porque põem treinos curtos acima do tempo.

**A revisão cega** (14 pessoas, 28 páginas, três revisores simulados): médias de 5,1 · 5,3 · 4,9 para 5,9 · 5,7 · 5,4; nove sobem, quatro iguais, uma cai (−3,3). A que cai não é mexida por este pacote: as mesmas duas páginas tinham tido +0,3 na revisão do pacote 0. É um aviso sobre o pacote 1 (dia cheio até o limite), anotado no backlog para medir uma folga.

**Registros de teste.** Dois registros da Ana mudaram (só a ordem dos exercícios); foram mostrados ao Gustavo e regravados com o ok dele em 15/11. `npm run check` passa inteiro (953 testes) e os 157 testes de ponta a ponta também.

**Rascunho de post.** "O pior caso do meu app de treino era quem marcava dor forte no cotovelo: metade dos programas saía com defeito, com dias de 20 minutos e três exercícios pequenos. A correção parecia óbvia (juntar tudo em treinos de corpo todo), e a primeira versão melhorou esse número e piorou outro: 301 pessoas fictícias ficaram com um músculo sem nenhuma série. A regra que entrou só troca a divisão quando a troca não custa nada. E os dois painéis de treinadores simulados deram +0,3 e −3,3 às mesmas duas páginas: nota de revisor é opinião, e a medida é que decide."

## Sessão "treino para todos", etapa 2, pacote 2 (15/11/2026): a escolha entre exercícios equivalentes

**O que mudou (no ramo `claude/nifty-albattani-mltt95`, não na `main`).** Entre exercícios que servem para a mesma vaga, o app deixou de decidir pela ordem alfabética. Quatro regras, uma por vez: (1) no empate total, vale a ordem de referência da lista da função, que virou dado curado (a puxada pela frente antes da puxada com barra reta; o afundo antes do búlgaro; o abdominal no chão antes do da bola); (2) em máquina, polia e barra, o exercício de dois lados vem antes do de um lado só (a puxada pela frente no lugar da puxada unilateral ajoelhado; o hip thrust no lugar do coice na máquina); com halter e kettlebell nada muda, e a regra nunca age contra uma região com dor leve nem contra o "prefiro este"; (3) regra nova, `selecao.lombar-no-dia`: depois de um exercício que carrega a lombar sem apoio, entra o apoiado, havendo opção do mesmo nível; (4) nem o empurrar do foco sobe uma série se levar empurrar ÷ puxar acima de 1,5.

**Medido em 680.625 programas (pacote 3 → pacote 2).** Régua sem defeito: 90,6% → 90,7% na grade e 96,4% → 96,8% na ponderada. Dias acima de 110% do tempo: 24.312 → 23.465. Empurrar ÷ puxar acima de 1,5: 3.491 → 3.340. Exercício escolhido pela ordem alfabética: 73,4% → 0% dos programas. Três exercícios ou mais no dia que carregam a lombar sem apoio: 4,0% → 0,7%. O que piora: o foco abaixo da meta "com tempo" sobe 44 programas (os dias ficaram mais curtos e a régua passou a contar o tempo), e quem treina 2 dias tem 65 programas a mais com empurrar ÷ puxar acima de 1,5.

**O que a revisão cega mudou.** Na 1ª rodada, duas das doze pessoas pioraram com a regra dos dois lados: a pessoa com dor leve na lombar e o avançado com halteres de até 20 kg. A regra foi estreitada e a revisão refeita: as três notas médias sobem, seis pessoas sobem, quatro ficam iguais e duas caem 0,3.

**O custo no guia.** Os exercícios de referência que entram são cartão de texto: os cartões por dia vão de 1,92 para 2,04 (ponderada). O pedido à animação foi atualizado: puxada pela frente (51% dos programas) e hip thrust (45%) em 1º e 2º.

**Imagem.** Sem imagem: nada mudou nas telas nem no motor de animação.

**Rascunho de post.** "Quando dois exercícios servem para a mesma coisa, qual o app escolhe? Até ontem, o que tinha animação e, no empate, o primeiro do alfabeto. Resultado: na academia completa, a primeira puxada do programa era uma puxada de um braço só, ajoelhado na polia. Agora a ordem é a que um treinador usaria: o exercício mais comum primeiro, os dois lados antes de um lado só quando a carga é à vontade. Medi em 680 mil programas e passei por três revisores às cegas; a primeira versão piorava a vida de quem tem dor leve na lombar, e foi corrigida antes de entrar."

## Sessão "treino para todos", etapa 2, pacote 4 (16/11/2026): o corte de tempo revisto e o iniciante

**O que mudou (no ramo `claude/nifty-albattani-mltt95`, não na `main`).** Três regras, uma por vez. (1) Quando o dia não cabe no tempo, antes de qualquer dupla ou corte, o exercício de um lado só dá lugar ao equivalente de dois lados (a panturrilha de um pé pela de dois; o stiff de um lado pelo de dois): nenhuma série sai da semana. (2) A dupla de dois exercícios que carregam a lombar (stiff com remada curvada) virou o último recurso do corte, em vez da primeira saída. (3) O iniciante repete o exercício que já está na semana quando a função se repete (a mesma puxada nos dois dias), nunca em todos os dias; e só se isso não custar tempo, dia fraco nem equilíbrio.

**Medido em 680.625 programas (pacote 2 → pacote 4).** Régua sem defeito: 90,7% → 91,0% na grade e 96,8% → 97,1% na ponderada. Dias acima de 110% do tempo: 23.465 → 22.399. Dias fracos: 29.089 → 28.380. Empurrar ÷ puxar acima de 1,5: 3.340 → 3.090. Iniciantes com mais de 12 exercícios diferentes na semana: 19,3% → 12,7% dos programas (grade). Os cartões de texto por dia caem de 2,04 para 1,94 (ponderada). O que piora: 31 pares grupo × defeito sobem de 1 a 15 programas; 187 descem.

**A revisão cega, com franqueza.** Em doze pessoas, uma sobe 5 pontos (o dia de pernas sem a pilha de drop sets), oito ficam iguais e três caem de 0,3 a 0,7: são as pessoas em que agiram a regra do iniciante e a da dupla de lombar. Os revisores veem a regra 1; as outras duas melhoram o que a régua conta, mas eles não as premiaram. Ficaram como decisão do Gustavo.

**O que não entrou.** O limite de 6 exercícios por treino para o iniciante: testado com oito iniciantes, a nota de eficiência caiu (o tempo sobra para quem tem 75 ou 90 min ou treina 4 a 5 dias). Ajuda só o iniciante de 3 dias de 60 min; fica para um teste próprio.

**Imagem.** Sem imagem: nada mudou nas telas nem no motor de animação.

**Rascunho de post.** "Quando o treino não cabe no tempo, o app tinha duas saídas: juntar exercícios em dupla ou cortar séries. Agora tem uma antes dessas: trocar o exercício de um lado só pelo de dois lados, que leva metade do tempo e rende o mesmo. Em 680 mil programas, mil deixaram de passar do tempo sem perder uma série. Também testei limitar o iniciante a 6 exercícios por treino, que era o pedido nº 1 dos revisores: na revisão às cegas a nota caiu, porque o tempo sobrava. Não entrou."

## Sessão "treino para todos", etapa 2, pacote 5 (16/11/2026): o aviso de "sem melhora"

**O que mudou (no ramo `claude/nifty-albattani-mltt95`, não na `main`).** O aviso de "sem melhora" deixou de contar 3 sessões paradas para todo mundo: agora são 4 para o iniciante, 8 para o intermediário e 16 para o avançado. As sessões passam a ser comparadas pelas séries que têm em comum (o exercício com 3 séries num dia e 2 no outro fazia o aviso piscar). Para a regra saber o nível, o programa guardado passou a registrá-lo: é a versão 9 dos dados, com uma migração que só grava o nível quando o programa foi gerado com o cadastro de agora.

**Medido no simulador de meses (48 sessões de um exercício, 15 casos).** O aviso aparecia em 24 sessões para o iniciante, 36 para o intermediário e 41 para o avançado; agora, em 17 nos três. A carga sobe as mesmas vezes. Os números 4, 8 e 16 são escolha do projeto, sem estudo que os defina.

**O custo.** Quem está parado de verdade demora mais para ouvir (um avançado, até 16 semanas num exercício feito 1 vez por semana), e a semana leve por estagnação é sugerida mais tarde (o Bruno: fim da 4ª semana, em vez da 2ª).

**Imagem.** Sem imagem: nada mudou nas telas nem no motor de animação.

**Rascunho de post.** "O app avisava 'três sessões sem melhora' para todo mundo. Para um iniciante, três sessões paradas dizem alguma coisa. Para quem treina há anos, o ganho de uma sessão para a outra é pequeno demais para aparecer: no simulador, um avançado no ritmo normal lia o aviso em 41 de 48 treinos. Agora a paciência do app cresce com o nível: 4, 8 e 16 sessões. Esses números são aposta minha, e está escrito assim na regra."


## Sessão "treino para todos", fechamento da etapa 2 (17/11/2026)

**O que mudou (no ramo `claude/nifty-albattani-mltt95`, não na `main`).** A etapa 2 está fechada no ramo: os pacotes 0 a 5 e, no último dia, uma correção de segurança. Na revisão cega final, os três revisores apontaram o agachamento com a barra nas costas para quem marcou dor forte no ombro; o defeito já existia na `main` (o dado do exercício não marcava o ombro). Com o ok do Gustavo, o agachamento livre com barra e o do Smith passaram a marcar o ombro, com um teste que confere o texto do exercício contra a marca.

**Medido na população (680.625 programas fictícios), da `main` de antes ao ramo de agora.** Programas sem nenhum defeito da régua: de 79,4% para 91,0% (cada combinação uma vez) e de 78,1% para 97,1% (com os pesos, que são estimativa). "Tempo sobrando sem aviso", "o mesmo exercício em todos os dias" e "exercício em região com dor forte" foram a zero; "dia fraco" caiu de 71.999 para 28.380 programas. O pior grupo era o da dor forte no cotovelo (50,0% sem defeito); agora é o dos treinos de 30 minutos (73,8%).

**Revisão cega final (18 pessoas fictícias, 3 revisores simulados).** Notas médias de 5,43 · 5,85 · 5,15 para 5,91 · 6,31 · 5,52. Nove pessoas melhoram, oito ficam iguais, uma cai 0,3 ponto em uma nota (o Bruno). A marca do ombro, numa mini-rodada: "adequada" de 3,7 para 5,0.

**O que não fecha por inteiro.** 27 pares "grupo × defeito" acima da `main` na contagem bruta (o maior, 28 programas de 45.375); o Bruno com 0,3 ponto a menos em eficiência; e 4 programas (de 45.375 com dor forte no ombro) que ganham um dia longo demais com a marca do ombro: pessoas que só têm o Smith e passam a receber o treino de quem não tem equipamento. Em troca, 1.925 programas deixam de pôr a barra nas costas de quem tem dor forte no ombro.

**A `main`.** Andou 280 commits (o frontend novo). O ensaio da junção deu 4 conflitos e mostrou que os testes de tela novos citam o búlgaro em 21 lugares. A junção fica para depois da decisão do Gustavo, em dois passos: trazer a `main` para o ramo e rodar tudo; só então juntar.

**Imagem.** Sem imagem: nada mudou nas telas nem no motor de animação. As doze pessoas, com a semana de antes ao lado da de agora, estão em `docs/revisoes/treino-para-todos/exemplos-finais/`.

**Rascunho de post.** "Passei cinco dias fazendo o app montar um treino melhor para qualquer pessoa, não só para mim. A regra da casa: melhorar um perfil piorando outro não é melhoria. Medi 680 mil programas de pessoas inventadas antes e depois de cada mudança, e pedi a treinadores simulados que dessem nota sem saber qual versão estavam lendo. O que mais rendeu não foi nada esperto: o app deixava minutos sobrando no treino, e agora usa. O que eu não consegui resolver também está escrito: quem treina em casa sem equipamento continua sem exercício para as costas, e o iniciante ainda recebe exercícios em dupla para caber no tempo. No último dia, os revisores acharam um erro que estava lá desde o começo: agachamento com a barra nas costas para quem marcou dor forte no ombro. Corrigido no mesmo dia, com teste."

## Sessão "treino para todos": a `main` dentro do ramo e o ramo na `main` (17/11/2026)

**O que mudou (no ramo `claude/nifty-albattani-mltt95`; a `main` não foi tocada).** Com o ok do Gustavo, a `main` foi trazida para dentro do ramo da sessão, em três junções no mesmo dia, porque ela andava enquanto o trabalho era feito: o frontend e a animação novos (280 commits), a sessão de textos (45) e o bloqueio depois do sinal de alerta do coração (2). Nove conflitos ao todo, resolvidos sem perder nada de nenhum lado.

**O que apareceu.** A sessão de textos passou a exigir uma frase em linguagem simples para cada regra. Faltavam as das 2 regras novas da etapa 2, e 11 frases ainda diziam o que a regra dizia antes (por exemplo, "3 treinos seguidos" sem melhora, quando agora são 4, 8 ou 16). As 13 estão em `docs/revisoes/treino-para-todos/frases-das-regras.md`, antes e depois, para revisão. Nos testes de tela reescritos pela sessão de textos, ficou a estrutura da `main` com o exercício deste ramo (o goblet no lugar do búlgaro). A correção do zoom de 200% (15/11) deixou de ser necessária: o estilo novo resolve o caso de outro jeito.

**Conferido no estado juntado.** `check` limpo (1.033 testes), testes de tela limpos (180), as duas conferências novas da `main` passam, a auditoria em duas rodadas fecha limpa (39 arquivos idênticos, nenhum relatório mudou) e a medida da população (680.625 programas) é idêntica à do fechamento, byte a byte: as junções não mudam nenhum programa.

**A junção na `main`.** No mesmo dia, com o ok do Gustavo, o ramo foi juntado na `main`, sem forçar: um commit de junção cujo conteúdo é idêntico ao do ramo verificado. Os dados guardados passam da versão 8 para a 9 na primeira abertura do app.

**Imagem.** Sem imagem: as telas e o motor são os da `main`.

**Rascunho de post.** Sem post: é trabalho de bastidor.

## O limite de 6 exercícios do iniciante (18/11/2026)

**O que mudou (na `main` desde 18/11/2026, com o ok do Gustavo; a verificação do GitHub passou).** Quem está começando e treina 3 dias de até 60 minutos passa a ter até 6 exercícios por treino, e não os 8 que cabem em 60 minutos. Um exercício do foco, o abdômen ou a panturrilha podem ser o 7º. O limite só vale se não custar outra coisa (um dia longo demais, um dia fraco, empurrar muito mais que puxar, um músculo sem série ou com menos de 4). Com o limite, o lugar que a dor esvaziou vai primeiro para o músculo do foco que está abaixo da meta, e o porquê do programa diz o limite. Regra nova em `docs/pesquisa/regras.md` (`tempo.exercicios-do-iniciante`), com selo de consenso de treinadores.

**Como chegou aqui.** O teste de 17/11 mostrou que os revisores preferem o limite, mas um defeito da régua piorava. Hoje, três consertos no protótipo: o primeiro (o foco em peito com dor forte no cotovelo) e o terceiro (o texto) resolveram; o segundo (os músculos pequenos com tempo sobrando) não tem saída por séries, e três versões foram medidas e recusadas. Com os consertos, nenhum defeito da régua piora em nenhum grupo. O Gustavo decidiu aceitar o custo que sobra.

**Medido em 680.625 programas fictícios.** Nenhum par "grupo × defeito" pior que antes; 12 melhores. Os 20 cuidados, sem nenhum defeito: de 57,5% para 55,9% (conta com os pesos). O custo está nos músculos pequenos: em cerca de 1 de cada 7 iniciantes de 3 × 60, a panturrilha, o ombro de trás ou o ombro lateral ficam com um exercício só na semana, e com 4 séries. Na revisão cega de 8 iniciantes de 3 × 60, 7 receberam notas maiores e nenhum menor.

**Imagem.** Sem imagem: nada mudou nas telas.

**Rascunho de post.** "Ontem a minha régua barrou uma mudança que os treinadores simulados preferiam. Hoje fui atrás do porquê. O defeito estava num caso só: quem queria peito e tinha dor forte no cotovelo perdia o último crucifixo da semana. Consertei esse caso, e a régua passou. Sobrou um custo que não dá para consertar sem desfazer a ideia: com 6 exercícios por treino, a panturrilha e o ombro às vezes ficam com um exercício só. Escrevi o custo na regra e decidi pagar. Menos exercícios, mais bem aprendidos, é o que quem começa precisa."

## Sessão "treino para todos": encerramento (17/11/2026)

**O que mudou.** A etapa 2 está na `main`. Depois da junção, a verificação automática do GitHub falhou duas vezes, e as duas foram consertadas com o ok do Gustavo: um teste antigo do gerador estourava os 5 segundos com a medida de cobertura ligada (com dor forte, cada programa passou a levar cerca de 4 milésimos de segundo; antes eram 3), e no guia do goblet com zoom de 200% a palavra "subida" não cabia na barra de tempo (uma linha de estilo para telas de até 279 px). No fim, a verificação ficou verde.

**O teste que faltava.** O limite de 6 exercícios por treino para o iniciante de 3 dias de até 60 minutos foi medido sozinho, como o Gustavo tinha pedido. Os revisores preferem a semana com o limite: em oito iniciantes, as notas médias sobem de 5,9 · 6,8 · 5,6 para 6,4 · 7,1 · 6,3, e nenhuma pessoa piora na soma. Mas um defeito da régua piora (o foco abaixo da meta aparece em 30 programas a mais), e pela regra da sessão isso basta para não entrar. Fica como a primeira proposta para a próxima sessão, com os três consertos anotados.

**As frases das regras.** O Gustavo aprovou as 13 frases em linguagem simples que a etapa 2 criou ou mudou. Duas delas recuperaram os limites que tinham perdido para caber em 80 palavras.

**A lição.** Antes de mandar qualquer coisa para a `main`, rodar o que a verificação automática roda (com a cobertura ligada e os testes de tela), e não só o `check`.

**Imagem.** Sem imagem: nada mudou nas telas além de uma letra menor na barra de tempo em tela muito estreita.

**Rascunho de post.** "Fechei a sessão com um resultado que eu não esperava. Testei dar ao iniciante menos exercícios por treino: 6 em vez de 8. Os treinadores simulados gostaram mais em sete de oito casos. A minha régua de defeitos disse não: em 30 programas, quem queria peito ficou abaixo da meta. Eu tinha combinado no começo que nenhuma mudança entra se piorar um defeito para alguém, então não entrou. Ficou escrito o que falta consertar. Gostar mais não é o mesmo que estar pronto."

## Frontend novo: o app refeito na direção "Placar" (12 e 13/11/2026)

**Por quê.** O redesign de 05 a 08/11 arrumou a estrutura das telas, mas o app ainda não tinha acabamento de aplicativo profissional: 528 espaços, alturas e cantos fora de uma escala, emojis no lugar de ícones, caixa dentro de caixa, três cores disputando com o Boneco. O Gustavo pediu o frontend refeito por completo, em duas etapas: primeiro pesquisa e direção, depois a reconstrução.

**Etapa 1: pesquisa e direção (12/11).**
- 277 referências em 15 temas (`docs/revisoes/frontend-novo/referencias.md`), o diagnóstico do app de então, com capturas (`diagnostico.md`), e 3 direções em protótipo navegável com o Boneco real (`prototipos/`): "Giz", "Placar" e "Ficha".
- O Gustavo escolheu a **B, "Placar"**, pediu para aprofundá-la e aprovou a versão de 8 telas (B2) como referência (`proposta.md`, seção 10).

**Etapa 2: a reconstrução (12 e 13/11).**
- **O sistema antes das telas.** Uma escala só de espaço (4, 8, 16, 24, 32, 48, 64, sem o 12), alturas de 48, 56 e 64 em `rem`, cantos de 8 e 16, 8 tamanhos de letra. O comando novo `npm run conferir:tokens` falha se aparecer um valor fora da escala no CSS ou um estilo embutido nas telas; a única exceção é o desenho do Boneco. De 528 valores fora da escala para 0.
- **Preto e branco.** A interface não tem cor de destaque: o que está escolhido e a ação principal ficam invertidos (preto no claro, branco no escuro). A única cor é o vermelho da segurança ("Senti algo", o aviso de dor, a triagem que pausa o programa, "Apagar todos os dados"). As cores do Boneco não disputam com nada.
- **Letra e ícones servidos pelo app.** A letra passou da Atkinson (34 kB) para a Geist (29 kB, licença OFL); 34 ícones da família Lucide (licença ISC) no lugar dos emojis e das setas de texto. Nenhum pedido a outro servidor.
- **O treino.** O Boneco animado entrou na tela da série, com os 4 modos (Técnica, Erros, Músculos, Trajetória). Carga e repetições são os maiores elementos; o botão "Série feita" fica preso embaixo. O descanso toma a tela, com o relógio de até 128 px, e a tela inteira inverte quando o tempo acaba. A tela do treino cabe em 844 px sem rolar nos 6 exercícios da persona Ana (antes, de 844 a 1.176 px).
- **As outras telas.** O início abre com o treino de hoje e os números dele; o fim do treino abre com o placar (séries, minutos, exercícios); os avisos de "Sobre o programa" viraram lista; o guia perdeu os emojis e ganhou o "por quê?" na prescrição; cadastro, locais, Meus dados, termos e tela de erro entraram no mesmo padrão.
- **O ícone do app** acompanha: o mesmo halter inclinado, agora em fundo preto.

**Revisão independente.** Um revisor no modelo mais capaz recebeu só o código, as capturas e as regras, sem a minha conclusão, e achou 32 defeitos no treino e no guia. O mais grave: em celular pequeno, o bloco do registro cobria o Boneco pela metade. A tela passou a ter altura fixa: o guia ocupa o que sobra e, se o espaço aperta, larga a legenda, depois as abas e, por fim, o palco inteiro (nunca um Boneco cortado). Outros achados corrigidos: um toque duplo em "Série feita" podia gravar a série seguinte; a seta do cabeçalho parecia "exercício anterior" e saía do treino (virou um X); o botão desligado não dizia o que faltava; "Senti algo" não dizia quais opções encerram o treino e quais encerram só o exercício; ir ao guia no descanso sumia com o relógio. 22 corrigidos, 5 em parte, 5 no backlog (`revisao-bloco-2.md`, `qa.md`).

**Dois defeitos que os testes acharam.** Com "movimento reduzido" ligado, o toque num botão de valor escapava do campo. E a falha ao baixar um único arquivo de texto derrubava a tela do treino: o treino agora baixa só o texto do exercício da vez e avisa se falhar.

**O que não mudou.** O motor do Boneco, o domínio, o estado guardado, as regras de treino, os textos técnicos, os selos e as fontes: `git diff origin/main -- src/engine src/domain` vazio. Nenhum teste foi apagado ou pulado.

![O treino, antes e depois](revisoes/frontend-novo/capturas/antes-depois/3-treino.png)

![O início, antes e depois](revisoes/frontend-novo/capturas/antes-depois/2-inicio.png)

As outras 4 folhas (cadastro, guia, fim e semana, Meus dados e locais) estão em `docs/revisoes/frontend-novo/capturas/antes-depois/`.

**Medidas, antes e depois.**

| Medida | Antes | Depois |
|---|---|---|
| Valores fora da escala (`conferir:tokens`) | 528 | 0 |
| JavaScript da 1ª tela (limite 175 kB) | 154,4 kB | 156,4 kB |
| JavaScript de quem volta ao programa (limite 220 kB) | 202,8 kB | 204,9 kB |
| CSS comprimido | 12,2 kB | 13,8 kB |
| Letra | 34,0 kB | 29,4 kB |
| Pedidos a outros servidores | 0 | 0 |
| Altura da tela do treino em 390 × 844 (6 exercícios da Ana) | 844 a 1.020 px; descanso 1.176 | 844 px em todos |
| Lighthouse, desempenho: início · programa · guia · semana · Meus dados (varia alguns pontos por rodada) | 98 · 96 · 83 · 99 · 95 | 98 · 98 · 85 · 100 · 94 |
| Lighthouse, acessibilidade (as mesmas telas) | 100 · 100 · 100 · 100 · 96 | 97 · 97 · 100 · 100 · 96 (uma linha da lista meio coberta pela barra presa; ver `qa.md`) |

**Resultado:** `npm run check` com 896 testes, 157 e2e (155 de celular e 2 do motor) e `npm run conferir:tokens` sem exceção além do Boneco.

**2ª rodada de revisão (13/11).** A pedido do Gustavo, mais dois revisores independentes olharam o resto do app (início, fim, semana e evolução; cadastro, Meus dados, locais, termos e erro). 85 achados, nenhum que bloqueie e nenhuma função perdida: 37 corrigidos, 18 em parte e 30 no backlog. O que mudou de mais visível: a prescrição ("3 × 8–12") voltou a ter destaque no início; "Fechar" fica preso no alto das folhas; a boas-vindas tem o "Começar" preso embaixo em qualquer celular; "Rotina e divisão" aberta por Meus dados virou uma tela de edição, sem a moldura do cadastro; "Apagar tudo" é o único bloco vermelho de Meus dados; no fim de um treino encerrado por segurança, o SAMU é um botão de ligar; a semana não repete "ainda não treinou" em 10 linhas.

**Uma decisão tomada (13/11).** O revisor notou que a opção escolhida e a ação principal tinham a mesma cara: numa tela do cadastro com 4 respostas marcadas, "Continuar" era só mais um bloco preto. O Gustavo viu as duas versões lado a lado (`revisoes/frontend-novo/capturas/decisao-escolhido/`) e escolheu o meio-termo: no cadastro e no equipamento, o escolhido virou contorno; no treino, nas abas do início e no guia, continua um bloco, para ser lido de longe.

**Fica para decidir** (`backlog.md`, "Do frontend novo"): 3 decisões que os revisores deixaram para o Gustavo (`qa.md`, seção 6.2), os pontos que sobraram dos 3 pareceres e os 12 pedidos ao domínio (`pedidos-ao-dominio.md`).

**Rascunho de post para o LinkedIn**

> Refiz a interface inteira do meu app de treino. A parte que mais me ensinou não foi desenhar.
>
> Foi pedir a um revisor que olhasse o resultado sem ouvir a minha opinião antes. Ele recebeu o código, as capturas de tela e as regras. Achou 32 defeitos em duas telas que eu considerava prontas.
>
> O pior: em celular pequeno, o bloco de registrar a série cobria o boneco animado pela metade. Eu tinha conferido em três tamanhos de tela e não vi, porque nos meus três cabia.
>
> Outros dois eu só entendi quando li: um toque duplo em "Série feita" gravava a série seguinte sem ninguém pedir, porque o botão novo aparecia no lugar exato do antigo. E a seta de "voltar" ficava colada no "1 de 6", parecia "exercício anterior" e tirava a pessoa do treino.
>
> Três coisas que levo:
> 1. Quem fez a tela não é quem deve aprová-la.
> 2. Regra de espaçamento só vale com conferência automática. Eram 528 valores fora da escala; hoje um comando falha se aparecer o primeiro.
> 3. Tirar cor dá mais trabalho que pôr. A interface ficou preta e branca; a única cor é o vermelho do botão "Senti algo".

## Menos texto corrido: uma linha na tela, o resto a um toque (13/11/2026)

**Por quê.** Com o frontend novo no ar, o Gustavo olhou o app inteiro e achou texto corrido demais: muita explicação na tela, da abertura ao fim. Pediu um estudo com referências de aplicativos antes de mexer.

**O estudo.** Medi o texto de 41 telas com a persona Ana. O treino já era enxuto (de 15 a 73 palavras por tela); o peso estava fora dele: "Sobre o programa" com 829 palavras, os termos com 793, o início com 256 antes do 1º treino, Meus dados com 216. Ao todo, 55 blocos de texto corrido com 25 palavras ou mais e 63 selos de evidência à vista. Duas pesquisas (86 fontes abertas; guias de redação e 20 aplicativos) apontaram na mesma direção: as pessoas leem uma parte pequena do texto de uma tela, o essencial vem primeiro, o detalhe fica a um toque com um rótulo que diz o que há dentro, e o que é de segurança não se esconde. O estudo está em `revisoes/frontend-novo/textos/estudo-dos-textos.md`, com os limites escritos (os estudos de leitura são de computador; nenhum app de treino pesquisado mostra nível de evidência).

**O que mudou.** Em 11 telas, uma linha diz o essencial e um toque abre o resto, com o nível de evidência e a fonte dentro. Nenhuma frase de regra, selo ou fonte foi reescrita: o que saiu da tela foi inteiro para o que abre.
- Boas-vindas: "O app orienta, não diagnostica. Sentiu dor, tontura ou mal-estar? Pare e procure avaliação.", com o aviso inteiro em "o que o app não faz".
- Saúde: uma linha antes das 9 condições e "por que perguntamos".
- Rotina: "Escolha até 2." e "por quê?" no lugar de 3 linhas com 2 selos.
- Início: "Como ler o seu treino" fechado. Folha do exercício: "Por que este exercício (5 motivos)" abre no lugar.
- "Sobre o programa": o resumo, a fase e o que pede ajuste à vista; limites, avisos, fases, porquês e a tabela, cada um a um toque.
- Fim do treino, semana, Meus dados e Meus locais: a frase explicativa virou um toque ("o que conta", "Como ler este quadro", "o que sai daqui", "e nos outros?").

![Início, folha do exercício, Sobre o programa, fim e semana: antes e depois](revisoes/frontend-novo/textos/exemplo-2-inicio-fim-semana.png)

| Medida (41 telas) | Antes | Depois |
|---|---|---|
| Palavras à vista, somadas | 6.311 | 5.019 |
| Blocos de texto corrido com 25 palavras ou mais | 55 | 30 |
| Selos à vista | 63 | 16 |
| "Sobre o programa" | 829 | 104 |
| Início, antes do 1º treino | 256 | 105 |
| Folha do exercício | 196 | 93 |

**Três decisões anteriores mudaram, com o sim do Gustavo:** o aviso da abertura deixou de aparecer inteiro; "Como ler o seu treino" não abre mais sozinho até o 1º treino; e 47 selos saíram da linha e ficaram a um toque.

**O que continua longo:** os termos, a folha da foto, o guia e as frases que vêm das regras (avisos e porquês), que só mudaram de lugar. Encurtá-las pede reescrevê-las, numa sessão própria.

**Resultado:** `npm run check` com 896 testes e 157 e2e passando.

**Rascunho de post para o LinkedIn**

> Contei as palavras do meu app. Tinha tela com 829.
>
> Eu achava que explicar tudo era respeito por quem usa: cada regra de treino com o motivo, o nível de evidência e a fonte, ali na tela. O resultado era uma parede de texto que ninguém ia ler.
>
> A pesquisa confirmou o incômodo: as pessoas leem uma parte pequena do que está numa tela. Explicar tudo à vista é quase o mesmo que não explicar.
>
> A regra que adotei: uma linha diz o essencial, e um toque abre o resto. O toque tem nome ("o que sai daqui", "por que perguntamos"), não "saiba mais".
>
> A tela de 829 palavras ficou com 104. Nada foi apagado: cada motivo e cada fonte continuam a um toque.
>
> Duas coisas eu não escondi: o que a pessoa precisa para decidir, e o aviso de segurança. Esse ficou mais curto e com a ação dentro: "Sentiu dor ou tontura? Pare e procure avaliação."

**Mais uma decisão dos revisores, tomada em 13/11.** No fim do treino, a ação principal passou a ser "Voltar ao início", presa embaixo; "Ver a sua semana" virou o botão secundário. O revisor tinha notado que o botão principal levava a uma tela que repetia o "1 de 3" que a pessoa acabara de ler. O Gustavo escolheu entre três opções lado a lado (`revisoes/frontend-novo/capturas/decisoes/2-fim-do-treino.png`).

## Animação nova: as 90 animações do guia refeitas num motor com corpo de verdade (13 a 16/11/2026)

**Por quê.** O guia de hoje desenha o Boneco em duas dimensões, com as juntas postas à mão em cada vista. Funcionou para chegar a 90 animações, mas o desenho não tinha volume, a mão e o pé eram formas soltas, cada vista era um desenho à parte e o equipamento era um esquema. O Gustavo escolheu um desenho novo do Boneco em 13/11 (cinza, com os grupos musculares) e pediu as animações refeitas nele, sem perder nenhuma correção já feita.

**O que mudou.** As 90 animações existem agora num motor novo (`src/engine/novo/`), ao lado do de hoje:
- **Um corpo só, em três dimensões**, com as medidas de uma pessoa real (homem, 175,8 cm, tabela ANSUR II). A pose é calculada uma vez e desenhada de qualquer lado: de lado, de frente, de trás, de cima e de três quartos.
- **Cada movimento sai de uma ficha** com números, selo de evidência e fonte (`dados/movimentos/`), e não de poses desenhadas a olho. O ritual de cada animação: reler as correções já feitas, preencher a ficha, fazer as poses, passar na conferência automática, escrever "o que a fonte pede × o que o boneco faz (medido) × confere?" e pôr a folha ao lado da de hoje.
- **Uma conferência automática** mede cada animação quadro a quadro: os ossos não esticam, nenhuma junta passa da amplitude das tabelas (CDC, AAOS), o pé não sai do chão, o corpo não atravessa o banco, o centro de massa fica sobre os pés, o cabo fica reto, o elástico não estica além do que o fabricante diz, o ciclo fecha sem tranco, e o músculo realçado é o do conteúdo. As 90 passam sem nenhuma falha (241 avisos, todos listados).
- **O equipamento é desenhado com medidas de fabricante**: 29 objetos na tabela (banco, halter, kettlebell, polia, barra fixa, fita de suspensão, bola, elásticos, mini band e outros) e 21 peças de cena novas.
- **No app**, as 90 são desenhadas pelo motor novo, nos dois palcos e na miniatura, e o motor de antes saiu (16/11). A troca é no Worker do Boneco; das telas, só mudaram a folha "Estilo do Boneco" de Meus dados e a legenda do guia.
- **Dois desenhos do mesmo corpo**: o cinza, que é o padrão, e o cor de pele, que a pessoa escolhe em Meus dados. O Boneco de antes e a Silhueta saíram; quem tinha um deles guardado passa ao cinza.

![O guia de hoje e o motor novo, no mesmo ponto do movimento](revisoes/animacao-nova/antes-e-depois.png)

**Como foi aprovado.** O Gustavo fechou o corpo em 15/11 e aprovou as sete primeiras animações uma a uma, na folha. Depois pediu para delegar: "a gente pode delegar vários subagentes para fazer todos de uma vez e depois você só me manda [as que] você achar que tem mais chance de eu não gostar". As famílias foram feitas em paralelo, até quatro por vez; eu conferi cada uma quadro a quadro e levei a ele as de maior risco. No meio, ele avisou que a qualidade tinha caído ("o fato de eu ter delegado fazer todos juntos não quer dizer que a gente pode diminuir a qualidade"), e dali em diante defeito visível passou a ser consertado antes de a animação contar como pronta; várias voltaram para correção.

| Estado das 90 | Quantas |
|---|---|
| Aprovadas pelo Gustavo na folha | 7 |
| Aprovadas pelo Gustavo vendo os quadros grandes | 16 |
| Aprovadas por delegação (conferidas por mim, não vistas por ele) | 66 |
| Ajustada duas vezes a pedido dele e aprovada sem ele ver de novo (abdução com mini band) | 1 |

Em 16/11 ele fechou: "Não quero olhar mais nenhuma, pode ligar a opção, tirar o motor de hoje, e fazer o resto necessário".

**As medidas.**

| Medida | Hoje | Motor novo |
|---|---|---|
| Animações que passam na conferência automática sem falha | (não havia) | 90 de 90 |
| Tempo para desenhar um quadro, celular lento simulado (mediana das 90, modo Técnica) | 5,1 ms | 14,9 ms na primeira volta; 3,9 ms depois |
| Tempo até o primeiro desenho ao abrir um exercício, no computador (mediana; pior caso) | (imediato) | 63 ms; 445 ms |
| Peso do motor, compactado | 48 kB, com as 90 | cerca de 70 kB, mais de 3 a 8 kB de cada exercício aberto (o exercício e o que vem calculado para ele) |
| O que a tela do programa baixa na 1ª visita | 209 kB | 275 kB |
| O que o app instalado guarda | (não medido antes) | 668 arquivos, 3,8 MB (4,1 MB enquanto os dois motores conviveram) |
| Testes | 896 e 157 e2e | 904 e 161 e2e |

O celular lento é o Chromium com a CPU 4 vezes mais lenta; nada foi medido num aparelho de verdade. O motor novo pesa mais que o de antes: a tela do programa, que desenha as miniaturas, passou a baixar 66 kB a mais na primeira visita, e o limite do teste de peso subiu de 220 para 285 kB.

**Um defeito que só os testes do app mostraram.** Com as animações ligadas, dois testes do guia falharam: o título não aparecia em 5 segundos. O motor novo, ao abrir um exercício, calculava o ciclo inteiro para enquadrar e pôr os rótulos e, em 19 animações, refazia uma conta de tentativa e erro com centenas ou milhares de poses (onde a bacia assenta no banco inclinado, por exemplo). O primeiro desenho levava 0,3 s na mediana e até 7 s no pior caso, no computador. Como esses números são sempre os mesmos, passaram a vir calculados de antemão (`scripts/animacao-nova/preparo.mjs`), e um teste confere que o guardado é igual ao calculado. A linha de base nova (6.457 quadros das 89 animações aprovadas) não mudou em nada com isso. No caminho apareceu que o arco do ângulo do banco inclinado saía tracejado no app: usava um estilo embutido, que a política de segurança barra.

**O que não ficou bom** (o resto está no backlog, "Da animação nova"):
- O erro "Quicar embaixo", da panturrilha no degrau, não foi desenhado: é erro de ritmo, e o motor novo ainda não muda o tempo das fases por erro.
- Seis animações têm a primeira volta pesada (de 12 a 27 ms por pose no computador).
- 67 animações o Gustavo não viu depois de prontas. Não houve revisor independente animação por animação.
- 6 medidas do corpo e 42 dos objetos seguem provisórias, sem fonte lida.
- O cor de pele entrou com as escolhas da proposta (um tom de pele só, o secundário num tom claro do vermelho), sem ele olhar uma a uma.
- O código do motor de antes continua no repositório, fora do app, porque a auditoria de anatomia e os cartões de equipamento ainda o usam.

**Decisões que mudaram no caminho, com o sim do Gustavo:** o trapézio passou a subir até a base do crânio; a puxada abre de três quartos, de trás; a extensão de tríceps no chão ficou com os braços acima da cabeça, como a ficha pede; a panturrilha no chão sobe com as duas pernas e desce com uma; a rosca alternada e a rosca inclinada usam um halter de 10 lb, para ele caber junto do corpo.

**Resultado:** `npm run check` com 904 testes, `npm run test:e2e` com 161, `npm run conferir:animacao` sem falha nas 90. `src/domain/`, `src/storage/`, `api/` e as personas não mudaram. Nada foi para a `main`.

**Rascunho de post para o LinkedIn**

> Refiz as 90 animações do meu app de treino. A parte difícil foi provar que estavam certas.
>
> O guia antigo era um boneco em duas dimensões, com cada pose desenhada à mão. Bonito o bastante, mas eu não tinha como saber se o joelho dobrava além do que um joelho dobra.
>
> O novo tem um corpo só, em três dimensões, com medidas de gente de verdade. E cada animação passa por uma conferência automática antes de entrar: osso não estica, junta não passa da amplitude das tabelas, pé não sai do chão, o elástico não estica mais do que o fabricante diz.
>
> Três coisas que aprendi:
>
> 1. Delegar em lote derruba a qualidade se ninguém olhar quadro a quadro. Quem usa o app percebeu antes de mim.
> 2. "Passou em todos os testes do motor" não é "funciona no app". Com tudo ligado, um exercício levava 7 segundos para aparecer. Os números que causavam a espera nunca mudam; hoje vêm calculados de antemão.
> 3. O que eu não consegui fazer está escrito: um erro de ritmo sem desenho, medidas ainda sem fonte, e 66 animações que o dono do produto não viu uma a uma.

## Bem menos texto: fica o número e a ação, a explicação mora num lugar só (16 e 17/11/2026)

**Por quê.** Depois da sessão de 13/11 ("uma linha na tela, o resto a um toque"), o Gustavo olhou o app de novo e pediu um corte maciço. A pergunta para cada palavra passou a ser "isto precisa existir?". No meio da sessão, vendo os primeiros cortes, ele foi mais longe: "quero bem menos que isso, ainda acho que tem muita margem para diminuir, que podem parecer necessárias, como a explicação do projeto, mas que não são".

**O inventário.** Um roteiro percorre o app inteiro com as personas fictícias, nos dois temas, e conta as palavras de cada tela: 458 telas e 66.352 palavras no começo (`revisoes/textos/inventario/`). Cada texto ganhou um dono (o arquivo de onde vem) e uma função (rótulo, instrução, estado, justificativa, definição, segurança, privacidade). Três pesquisas em páginas públicas deram a régua (`revisoes/textos/pesquisa/`): telas quase sem texto, ícone e imagem no lugar da palavra, e rótulo, título e ajuda.

**A mudança de princípio.** Até aqui, toda regra e todo texto técnico mostravam o nível de evidência e a fonte ao lado. Com o sim do Gustavo às duas perguntas, isso mudou:
- A explicação, o selo de evidência e o "por quê?" saíram de todas as telas e moram na página **"Entenda o treino"** (Meus dados), em 7 blocos fechados: como ler o treino; o seu programa; os exercícios (por que cada um e a próxima carga); a sua semana e as pausas; por que o app pergunta e sugere; segurança; todas as regras e as fontes. Um teste confere que as 163 regras estão lá, cada uma com o texto, o nível e as fontes. O `CLAUDE.md` foi reescrito para dizer isso.
- No guia, a segurança à vista é uma frase com os sinais e a ação ("Dor forte ou em pontada, formigamento ou perda de força? Pare e procure avaliação."). O texto inteiro está em "Entenda o treino" e nos termos.

**O que mudou, fluxo por fluxo** (cada um aprovado pelo Gustavo em imagem, do app rodando; as folhas estão em `revisoes/textos/folhas/` e o registro, em `revisoes/textos/proposta.md`)
- **Estilo do Boneco:** dois bonecos para tocar, com um nome cada ("Manequim" e "Pessoa").
- **Cadastro:** títulos de uma palavra, opções só com o número, o "×" no lugar de "tirar".
- **Início:** abas só com o nome do dia, uma linha de aviso com "Ajustar", a folha do exercício com a prescrição, "Ver como fazer" e "Alternativas (N)".
- **Treino:** "Série feita", sem o "por quê?" e sem o selo.
- **Guia:** as 3 dicas, "Conferir (N)" e os blocos fechados.
- **Fim do treino e semana:** o número, os quadradinhos e as barras; as ofertas ("Semana leve?", "Um programa com menos dias?") com uma frase e os botões; a lista de evolução num bloco fechado.
- **Meus dados e Meus locais:** a 2ª linha só fica quando mostra o que está escolhido; "Editar", "Tornar principal", "Novo local".
- **Avisos e tela de erro:** a frase encurta; o que a pessoa precisa saber para não perder os dados e o botão ficam.
- **Termos e foto:** os termos e a caixa de consentimento ficaram inteiros (opção A); só a frase de instrução da foto encurtou.

![Início, folha do exercício, fim do treino e Meus locais: antes e depois](revisoes/textos/antes-e-depois.png)

![A série e o guia, do começo do dia até agora](revisoes/textos/folhas/5d-aplicado-treino-e-guia.png)

| Tela (persona Ana, tema claro) | Antes | Depois |
|---|---|---|
| Guia (modo Técnica) | 295 | 60 |
| Semana com a oferta de menos dias | 329 | 114 |
| Semana completa | 293 | 111 |
| Fim do treino com recorde | 180 | 97 |
| Meus dados | 144 | 99 |
| Experiência respondida | 121 | 78 |
| Rotina respondida | 108 | 60 |
| Início | 105 | 78 |
| Folha do exercício | 93 | 22 |
| Tela de erro | 76 | 35 |
| Série do treino | 67 | 60 |
| Meus locais | 38 | 17 |
| Folha da foto, antes de autorizar | 194 | 179 |
| Termos | 792 | 792 |

| Fluxo (as 414 telas que existem nas duas medições) | Antes | Depois | Mudança |
|---|---|---|---|
| Guia | 14.535 | 5.980 | −59% |
| Fim do treino e semana | 5.055 | 3.380 | −33% |
| Avisos e erros | 2.399 | 1.834 | −24% |
| Meus dados e Meus locais | 6.284 | 4.914 | −22% |
| Cadastro | 7.727 | 6.100 | −21% |
| Início | 13.426 | 11.400 | −15% |
| Treino | 4.587 | 4.185 | −9% |
| Termos e foto | 3.627 | 3.314 | −9% |
| **Tudo** | 57.640 | 41.107 | −29% |

Contando tudo o que cada medição colheu: 458 telas e 66.352 palavras antes; 424 telas e 44.017 depois (as folhas de "por quê?" e de selo não existem mais). Os blocos de 15 palavras ou mais foram de 724 para 391, e os selos à vista, de 393 para 199: os que restam estão em "Entenda o treino", nos termos e na folha de privacidade "o que sai daqui". A conta do início ainda carrega o texto que foi para "Entenda o treino": as telas antigas "Sobre o programa" e "Como ler" são medidas lá, com o mesmo nome, para a comparação casar. A tabela completa, tela por tela, está em `revisoes/textos/depois/comparacao.md`.

**O que não se perdeu.**
- Segurança: a triagem, o "Senti algo", os sinais de alerta, o aviso de dor que se repete e o "Treino encerrado por segurança" com o SAMU 192 não mudaram.
- Privacidade: "o que sai daqui", o aviso de que o navegador pode apagar os dados, os termos e a caixa de consentimento da foto ficaram inteiros.
- Regras: nenhuma mudou. Em `src/domain/` só encurtaram 3 frases (a oferta de menos dias, a nota do foco e a resposta "Sim" do nível).
- Acessibilidade: onde o texto saiu da vista, o nome acessível ficou (o título "O que mudou hoje", a contagem das últimas semanas, "Tirar <item>").

**Decisões anteriores que mudaram, com o sim do Gustavo:** o nível de evidência e a fonte deixaram de aparecer ao lado de cada coisa (princípio do `CLAUDE.md`); a segurança do guia ficou com uma frase à vista; "Ver a sua semana" saiu do fim do treino (a linha da semana virou o toque); a frase da semana e "Como ler este quadro" saíram da tela da semana.

**Um conserto no caminho.** O teste do cartão de texto que não baixou falhava de vez em quando na rodada completa: depois de "Recarregar o app", dava só 5 segundos para o app inteiro voltar. Agora ele espera o recarregamento terminar; o que ele confere não mudou.

**Resultado:** `npm run check` com 904 testes, `npm run test:e2e` com 177 e os tokens, tudo passando; a medição, com 60 roteiros e nenhuma falha.

**Rascunho de post para o LinkedIn**

> Cortei 29% das palavras do meu app. O que saiu foi, quase tudo, explicação.
>
> O app monta um treino de força com base em evidência. Eu fazia questão de mostrar, ao lado de cada regra, o motivo, o nível de evidência e a fonte. Parecia respeito por quem usa.
>
> Até eu olhar para a tela do guia de um exercício: 295 palavras. Ninguém lê 295 palavras entre uma série e outra.
>
> A pergunta que mudou tudo foi simples: "isto precisa existir aqui?". Quase sempre a resposta era "precisa existir, mas não aqui".
>
> Então a explicação ganhou um endereço só: uma página chamada "Entenda o treino", com o porquê de cada coisa e as 163 regras com as fontes. Nada foi apagado. Um teste automático confere que toda regra continua lá.
>
> Nas telas ficou o número e a ação. O guia caiu para 60 palavras. A tela da semana, de 293 para 111.
>
> Três coisas eu não cortei: o aviso de segurança (ficou mais curto, com a ação dentro), o que o app faz com os dados e o texto do consentimento da foto. Texto de consentimento não se resume: a pessoa autoriza o que leu.
>
> O que aprendi: explicar tudo em todo lugar é um jeito de não escolher o que importa em cada tela.

## As regras em linguagem simples (17/11/2026)

**Por quê.** A página "Entenda o treino" reuniu as 163 regras do app, mas mostrava o texto delas como foi escrito para quem desenvolve: em 91 havia siglas de etapa, nomes de arquivo e datas de decisão, e em muitas o texto era só um título, porque o que a regra faz estava num campo que a tela não mostrava. O Gustavo pediu as frases em linguagem simples.

**Como foi feito.** Cada regra ganhou um título curto e uma frase para quem treina, tirados só do texto e dos valores dela (`src/conteudo/frases-das-regras.json`). Quatro redatores escreveram, com um guia de estilo; quatro revisores independentes conferiram cada frase contra a regra e, nas dúvidas, contra o código. A revisão trouxe 61 correções: 6 por erro de sentido, 34 por algo essencial que tinha ficado de fora e 21 de linguagem. Um teste novo confere que toda regra tem a sua frase, que nenhuma traz jargão interno e que nenhum número aparece numa frase sem estar na regra dela.

![Quatro regras abertas, antes e depois](revisoes/textos/folhas/10c-regras-abertas.png)

**O que não mudou de tamanho.** O texto do catálogo foi de 8.140 para cerca de 8.700 palavras: não ficou mais curto, ficou legível e completo. A frase típica tem 45 palavras; as de segurança e de privacidade são as mais longas, porque ali nada podia sair.

**O que a revisão achou nas próprias regras, e foi arrumado** (com o ok do Gustavo). Escrever o que cada regra faz em palavras simples mostrou onde a regra e o app não diziam a mesma coisa:
- A regra de reduzir a carga falava em 5 a 10% com dor; o app sempre reduziu 10 a 20%, pela regra da nota de dor. A regra agora remete a ela.
- Os sinais que pedem atendimento urgente por compressão dos nervos no fim da coluna (cauda equina) estavam na regra, em jargão médico, e em nenhuma tela. A regra ganhou palavras simples, e o "Senti algo" ganhou o sinal "Dormência entre as pernas ou descontrole da urina ou das fezes", que encerra o treino e diz "procure um pronto-socorro agora".
- Quatro acertos menores: o descanso mínimo (60 s ou mais), a conta do lote de elástico (8, não 9), o que o mínimo semanal faz, e duas regras que passaram a dizer que ainda não estão no app.

![O "Senti algo" com o sinal novo](revisoes/textos/folhas/11-senti-algo.png)

**O bloqueio que a regra pedia e o app não fazia.** A regra dos sinais do coração dizia que o app bloqueia novos treinos até a pessoa confirmar a avaliação; o app só orientava. Agora, depois de um treino encerrado por um desses sinais, o início mostra "Treino pausado por segurança", sem o botão de começar, até a pessoa marcar "Confirmo que fui avaliado e liberado por um médico". É o mesmo molde da triagem, e a data da confirmação fica só no aparelho.

![Do treino encerrado ao início liberado](revisoes/textos/folhas/12-bloqueio-depois-do-alerta.png)

**Resultado:** `npm run check` com 915 testes e `npm run test:e2e` com 179, tudo passando.

**Rascunho de post para o LinkedIn**

> Reescrevi as 163 regras do meu app em linguagem simples. O que eu não esperava: a tradução achou erros.
>
> As regras estavam escritas para quem desenvolve: siglas, nomes de arquivo, datas de decisão. Pedi uma frase para cada uma, do jeito que eu explicaria a alguém na academia.
>
> Quem escreve não revisa: outros revisores conferiram cada frase contra a regra. Vieram 61 correções.
>
> E, ao dizer com clareza o que cada regra faz, apareceu onde a regra e o app não diziam a mesma coisa. Uma regra falava em reduzir 5 a 10% da carga com dor; o app sempre reduziu 10 a 20%. Um sinal de alerta que pede pronto-socorro estava descrito num termo médico, e não aparecia em tela nenhuma.
>
> Texto difícil esconde erro. Enquanto a regra estava em jargão, ninguém lia; quando virou uma frase simples, bastou ler.

## Verificação permanente (19/11/2026)

**O pedido.** O Gustavo pediu para avaliar dois textos da Anthropic (o artigo sobre como a equipe do Claude Code verifica o próprio trabalho e a página do Code Mode) e aplicar no projeto, de forma permanente, o que fizesse sentido. A avaliação inteira está em `verificacao/README.md`.

**O veredito.** O artigo faz sentido, e o projeto já fazia boa parte (testes de tela, de propriedade e diferenciais; gabaritos que só mudam com o ok do Gustavo). O que faltava era transformar as lições que estavam no backlog em coisas que rodam sozinhas: as duas falhas de 13 e 17/11 vieram de "passou aqui, quebrou no GitHub". O Code Mode fica de fora: não funciona nas sessões na nuvem, onde o projeto é feito, e é experimental.

**O que mudou** (decidido pela sessão):
- **`npm run verificar`:** um comando só, que o GitHub também chama. Roda lint, tipos, unitários com cobertura e telas, do mais barato ao mais caro. Um teste falha se os dois voltarem a ser diferentes.
- **O roteiro `verificar`** (`.claude/skills/verificar/SKILL.md`): o passo a passo que o Claude segue antes de dizer "pronto", inclusive abrir as telas mudadas no app de verdade.
- **A lista de conferência pelo diff** (`verificacao/lista.md`): 12 itens, cada um com o gatilho, a conferência e a falha que o criou.
- **Três ganchos** (`.claude/settings.json`): ao parar, o `check` roda sozinho se a sessão mudou código (3 rodadas e para); antes de enviar, o portão confere se o conteúdo passou pelo `verificar` (por enquanto só observa e avisa); regravar um gabarito pede confirmação na tela.
- **`CLAUDE.md`** ganhou a seção "Verificação".

**O que a verificação achou no primeiro dia.** Rodando os testes de tela para medir o tempo, um teste falhou no código da `main`. Repetido sozinho, falhava 1 vez em 5. Pela regra nova, teste que falha às vezes é defeito a investigar, não azar: a causa era do app. Ao tocar "Tentar de novo" no cartão de texto que não baixou, o botão "Recarregar o app" piscava por um instante antes da nova tentativa terminar. O teste via o botão e esperava uma recarga que não vinha. O conserto foi de uma linha, e o teste passou 15 de 15 vezes.

| | Antes | Depois |
|---|---|---|
| O que roda antes de enviar | `npm run check` (sem cobertura, sem telas) | `npm run verificar`, igual ao GitHub |
| Lições de falhas passadas | no backlog, dependendo de alguém lembrar | `verificacao/lista.md`, lida pelo roteiro a cada mudança |
| Regravar gabarito | regra escrita | regra escrita e confirmação na tela |
| Teste do cartão de texto | falhava 1 vez em 5 | 15 de 15 |

**Imagem.** Sem imagem: nada mudou nas telas (o botão que piscava durava um instante).

**Na `main` (19/11/2026, com o ok do Gustavo).** Junção sem forçar (`b55a98b`; a mensagem dela diz 20/11 por engano). A verificação do GitHub rodou pela primeira vez com o comando novo e passou: o passo é um só, `npm run verificar`, e terminou com "tudo passou" (lint 10 s, tipos 17 s, unitários com cobertura 134 s, telas 551 s; 13 min no total, como antes). Lá a cobertura leva o dobro do tempo daqui (134 contra 68 s), o que confirma a lição de 17/11: medir os limites de tempo com a cobertura ligada.

**Rascunho de post.** "Li como a equipe do Claude Code confere o trabalho que a IA faz. A ideia central: ninguém lê mais cada linha; a confiança vem de a IA provar que está certo antes de dizer 'pronto'. No meu app, as falhas que escaparam tinham a mesma cara: passou no meu computador, quebrou no servidor. A lição ficava anotada, e uma lição anotada depende de alguém lembrar. Agora o comando que eu rodo é o mesmo do servidor, e cada falha passada virou um item que dispara sozinho quando o arquivo dela muda. No primeiro dia, a verificação achou um teste que falhava 1 vez em 5. Não era azar: era um botão que piscava na tela por um instante."

## As 81 animações restantes, as auditorias e o pintor novo (17 a 20/11/2026)

**Por quê.** Depois das 90 animações refeitas no motor novo, 81 dos 171 exercícios da biblioteca continuavam aparecendo no guia como um cartão de texto: quem tem uma cadeira flexora, um leg press ou uma barra com anilhas lia como fazer, mas não via. O Gustavo pediu em 17/11: "quero que você faça agora um prompt para fazer animação de todos os treinos restantes que faltam". O pedido (`prompts/sessao-animacoes-restantes.md`) manteve o padrão das 90: o mesmo motor, cada movimento numa ficha com números e fonte, a conferência automática quadro a quadro e o mesmo modo de aprovação ("pode continuar assim", 17/11).

**O que mudou.**

- **As 81 animações, em três fases e 11 lotes** (`revisoes/animacoes-restantes/plano.md`). **Fase A** (42), com peças que o motor já desenhava: halteres no banco, elástico e mini band, halteres e kettlebell em pé, sentado ou deitado, polia, pendurado. **Fase B** (10), com barra. **Fase C** (29), com máquina ou banco novo, começando pela cadeira flexora, a mais prescrita das 81. Saíram núcleos novos, como o de quatro apoios, e o estado de cada uma está em `revisoes/animacao-nova/andamento.md`, a partir de "As animações restantes".
- **As peças novas, 28, cada uma com a sua folha** (`revisoes/animacoes-restantes/pecas/`): a barra longa com anilhas e presilhas (medidas da IWF e da IPF), o suporte de agachamento, o smith, a barra W e a barra hexagonal, e as máquinas e bancos (cadeira flexora e extensora, mesa flexora, abdutora e adutora, leg press 45°, hack, puxador, estação de remada, remada articulada, supino e desenvolvimento na máquina, voador, graviton, rosca, tríceps e abdominal na máquina, panturrilha em pé e sentada, glúteo na máquina, banco romano, banco Scott, banco declinado, tornozeleira de polia), mais a caixa para subir na barra. Cada peça parte do cartão de equipamento do app, com as medidas de fabricante lidas em páginas públicas. A máquina funciona: o braço gira no eixo, a pilha sobe quando o cabo é puxado, o banco regula. O que nenhuma ficha dá (a altura do assento, o eixo, o braço) vem do corpo (o eixo da cadeira alinhado ao joelho, por exemplo), com o selo `desenho` e o motivo. A barra e a cadeira flexora foram mostradas ao Gustavo antes de qualquer outra (a Parte B do pedido); depois, só as que fugiam do padrão.
- **O texto do guia de 77 das 81** (`revisoes/animacoes-restantes/textos/`): onde sentir, a respiração, a lista de conferência, as variações e os rótulos, tirados da ficha da técnica e do cartão, com a fonte. A respiração segue a das 90, com a fonte que a base já tinha (MacDougall 1985). Um script confere que os campos do cartão ficaram iguais e que os erros batem, na ordem, com os da animação (`scripts/animacao-nova/conferir-textos-restantes.ts`). Faltam 4 do lote C3, animados depois que o texto do lote foi escrito.
- **Duas auditorias, com olhos novos.** Em 18/11 o Gustavo achou, na rosca Scott, o braço de longe fora da almofada na vista de três quartos, que a conferência automática e a conferência quadro a quadro tinham deixado passar ("tome cuidado com as proporções e detalhes"). A rosca Scott voltou, e duas auditorias mediram de novo o que já estava aprovado, nos dois lados do corpo: a da fase C (29 animações; `revisoes/animacao-nova/auditoria-fase-c.md`) e a das fases A e B (47 animações; `auditoria-fases-a-b.md`: 8 graves e 10 médios). Todas passavam na conferência com 0 falha. Quase tudo era **ordem de pintura** (uma peça pintada por cima de uma parte do corpo que está na frente dela: o rolo da cadeira flexora, o colchonete dos coices, a barra da remada), **a cabeça que some vista de cima**, ou **o cabo atravessando o corpo** nas poses de erro. As 24 animações com achado grave ou médio saíram da aprovação, foram corrigidas e reaprovadas, cada uma com uma regra nova que falha se o defeito voltar. O guia dos agentes ganhou a lição (`como-fazer-uma-animacao.md`, seção 10): toda regra de contato mede os dois lados do corpo e as bordas do apoio.
- **A conferência automática de pintura, fios e pesos** (19/11; `revisoes/animacao-nova/conferencia-de-pintura.md`). O método das auditorias virou três checagens que rodam em todas as animações, em cada vista e em cada erro: a peça pintada por cima do corpo que está na frente dela (ou o contrário), o cabo, a corda ou o elástico dentro do corpo, e o peso rígido dentro do corpo. Antes de valer, ela achou sozinha os três casos já conhecidos (a rosca Scott, a cadeira flexora e o mergulho no graviton, nos commits de antes das correções). Nas 90 antigas um achado é aviso; nas novas, falha.
- **As correções nas animações antigas**, todas aprovadas pelo Gustavo nas imagens de antes e depois (`revisoes/animacao-nova/correcao-das-antigas/`): **a cabeça vista de cima** em 11 (ela some dentro da silhueta dos ombros, porque o contorno do Boneco é um só; agora ganha o contorno próprio na vista em que sumia); **a mão de apoio** que entrava na coxa nas remadas sem banco com halter e com kettlebell; **o peso dentro do corpo** em 10 (6 antigas e 4 novas), achado depois que o Gustavo viu o halter "puxando pra dentro do próprio corpo" no fim da remada sem banco; e **as três remadas**, em que a carga agora termina ao lado do quadril e é pintada no lugar.
- **O pintor por pares** (`revisoes/animacao-nova/estudo-do-pintor.md`). O motor pintava cada peça inteira por uma profundidade só, e cada erro de ordem era consertado no exercício, um por um. O pintor novo olha cada par (uma parte do Boneco, uma peça) que se cruza na tela, mede qual dos dois está mesmo na frente e, onde a ordem única não serve, pinta de novo só o pedaço que devia ficar por cima; o desenho de cada peça e do corpo não muda. No estudo, a área pintada errada nas 171 caiu de 41.458 para 1.266 cm² (−97%). O Gustavo decidiu "pode seguir com o pintor novo em etapas". **Etapa 1:** o custo a mais do pintor, contra o de hoje, caiu de 2,3 para 1,6 vez na mediana (de 13,5 para 3,8 vezes na pior animação), e ele foi medido no celular simulado; ele é baixado à parte, só no dia que tem uma animação em que está ligado. **Etapa 2:** ligado animação por animação, cada uma com a folha de antes e depois. **Lote 1** (5 animações: 17.143 cm² e 360 achados → 0) e **lote 2** (12: 8.557 → 241 cm²; depois do conserto do recorte do rolo, a mesa flexora foi a 0), aprovados por ele. **O que falta:** os lotes 3 a 6 (53 animações), o `voador` (que só entra com um ajuste do pintor que muda um pouco três animações já aprovadas), 18 animações em que o pintor acrescenta um achado pequeno na linha de contato e precisam de conserto uma a uma, 4 que não ganham nada com ele, e o celular de entrada, onde a primeira volta das máquinas engasga.

![A barra longa com anilhas: o cartão de hoje e a peça nova, no tamanho do cartão e ampliada, com as medidas](revisoes/animacoes-restantes/pecas/folha-barra.png)

![A cadeira flexora, a primeira máquina: a alavanca gira no eixo, as placas sobem](revisoes/animacoes-restantes/pecas/folha-cadeira-flexora.png)

![O leg press 45°](revisoes/animacoes-restantes/pecas/folha-leg-press.png)

![O smith, com a guia a 7°](revisoes/animacoes-restantes/pecas/folha-smith.png)

![O voador, que serve também ao voador invertido](revisoes/animacoes-restantes/pecas/folha-voador.png)

![Agachamento com barra no suporte aberto](revisoes/animacao-nova/quadros/agachamento-barra.png)

![Leg press](revisoes/animacao-nova/quadros/leg-press.png)

![Puxada pela frente no puxador](revisoes/animacao-nova/quadros/puxada-frente.png)

![A rosca Scott de três quartos, depois da correção: os dois braços na almofada](revisoes/animacoes-restantes/pecas/rosca-scott-tres-quartos.png)

![Remada unilateral sem banco: antes e depois da correção de 19/11](revisoes/animacao-nova/correcao-das-antigas/remada-unilateral-sem-banco-halter.png)

![Elevação lateral vista de cima: a cabeça antes e depois](revisoes/animacao-nova/correcao-das-antigas/elevacao-lateral.png)

![O pintor por pares, lote 1: o pior quadro de cada animação, hoje, por pares e o que muda](revisoes/animacao-nova/pintor-por-pares/lote-1-resumo.png)

**Como foi aprovado.** Como nas 90: quem integra conferiu cada animação quadro a quadro, consertou o que estava errado e levou ao Gustavo só as de maior risco, uma por vez, com imagem. A contagem sai de `src/engine/novo/aprovados.ts` (`APROVADOS`, `ESPERAM_A_LIGACAO` e `EM_REVISAO`) e do andamento.

| Estado das 81 | Quantas |
|---|---|
| Aprovadas pelo Gustavo vendo os quadros | 9 |
| Aprovadas por delegação (conferidas por quem integra, com a frase dele de 15/11) | 70 |
| Aprovadas pelo Gustavo em 21/11, depois do fechamento, nas folhas de escolha (`coice-maquina`: "pode ficar com a de quatro apoios e redesenhar o cartão"; `panturrilha-leg-press`: "pode aprovar a só na perna") | 2 |
| **Das 79 aprovadas até 20/11, desaprovadas e reaprovadas depois** | **25** |
| ↳ pela auditoria da fase C (18/11), todas reaprovadas por delegação | 6 |
| ↳ pela auditoria das fases A e B (19/11): 17 reaprovadas por delegação e a remada com barra, que manteve a decisão dele | 18 |
| ↳ pelo próprio Gustavo (a rosca Scott, 18/11), reaprovada por ele | 1 |

As frases das 9 aprovadas por ele: a rosca Scott no banco inclinado, "pode aprovar a rosca scott assim" (17/11); a barra só na descida, "pode aprovar a barra negativa assim" (18/11); o agachamento, o supino e o desenvolvimento com barra, "aprovo", à pergunta "Aprovo assim ou prefere a gaiola?" (o suporte aberto, 18/11); o terra romeno, a remada e o hip thrust com barra, "pode ser pequena" (a anilha de 5 kg, 18/11); e a rosca Scott corrigida, "aprovo" (18/11).

Fora das 81, ele aprovou nas imagens de antes e depois: as 11 da cabeça ("pode aprovar as 11 da cabeça"), as três remadas ("pode aprovar as três remadas"), as 10 do peso fora do corpo ("pode aprovar as 10"), o erro do halter escorregando na panturrilha sentada ("pode mudar o erro, como diz o cartão"), os dois lotes do pintor ("pode aprovar as 5", "pode aprovar as 11") e a mesa flexora com o recorte do rolo corrigido ("Aprovo a mesa", 20/11). E três decisões de rumo: "liga por fase" (17/11), "pode seguir com a sua recomendação" (esperar a sessão do desempate antes de ligar a fase A, 18/11) e "pode subir o limite para 290 kB ou até mais se precisar" (19/11).

**As medidas.**

| Medida | No começo da sessão (16 e 17/11) | Hoje (20/11) |
|---|---|---|
| Animações no motor | 90 | 171 |
| Animações que passam na conferência automática sem falha | 90 de 90 | 124 de 171: as 90 antigas e 34 das 81 novas |
| O que a tela do programa baixa na 1ª visita (`tests/e2e/orcamento.spec.ts`, rodado hoje) | 275 kB, limite 285 | 288,1 kB em 41 arquivos, limite 290 |
| Tempo para montar um quadro no computador, mediana das 171 (do estudo do pintor, etapa 1) | 2,46 ms | 3,85 ms com o pintor por pares; o pior, 7,1 ms |
| A primeira volta com o pintor, celular médio simulado (CPU 4×) | (sem pintor) | sem engasgo; o pior, o `supino-polia`, com 7 quadros até 23 ms atrasados |
| A primeira volta com o pintor, celular de entrada simulado (CPU 6×) | (sem pintor) | engasga nas máquinas: a `mesa-flexora` com 94 de 132 quadros atrasados, até 430 ms |
| Tempo até o primeiro quadro das 81 novas, no computador (mediana; pior caso) | (não havia) | 61 ms; 372 ms (`abducao-deitado-mini-band`) |
| O mesmo, com a CPU 4× mais lenta | (não havia) | 226 ms; 1,6 s (`abducao-deitado-mini-band`) |
| O mesmo nas 90 antigas, medido hoje do mesmo jeito: computador; CPU 4× | 63 ms; 445 ms (16/11) | 82 ms e 387 ms; 316 ms e 1,5 s (as duas vezes, `abducao-caneleira`) |
| Testes unitários (`npm run check`) | 915 | 931 |

**Como medi o tempo até o primeiro quadro.** O script que deu os números de 16/11 não ficou no repositório; por isso escrevi um (`scripts/animacao-nova/tempo-ate-o-primeiro-quadro.mjs`) e medi as 171 do mesmo jeito. Ele faz o que o Worker do Boneco faz quando o guia abre um exercício: a ficha e o primeiro quadro (a primeira vista, modo Técnica, cinza, tema claro, no começo do ciclo), com o que vem calculado de antemão e, nas animações em que ele está ligado, o pintor por pares. Cada medida é numa página nova do Chromium dos testes (o motor sem nada guardado), três por animação, e vale a mediana de cada uma. Fica de fora o que vem antes no app: baixar e ler o arquivo do exercício. A máquina (4 núcleos) estava dividida com outras sessões, com carga de 3 a 6; os números variam de uma medida para a outra. Das 81, 16 passam de 100 ms no computador; com a CPU 4× mais lenta, 23 passam de 300 ms e 10 de 500 ms. A miniatura do cartão, medida do mesmo jeito: 43 ms na mediana e 182 ms no pior caso (`crucifixo-inverso`) no computador; 171 ms e 636 ms com a CPU 4×. As mais lentas são as que medem a pele contra o chão ou o banco a cada pose (a abdução deitada com mini band usa o mesmo núcleo da abdução com caneleira, uma das seis de primeira volta pesada desde 16/11).

O celular é sempre o Chromium com a CPU limitada; nada foi medido num aparelho de verdade.

**O que mudou nos treinos gerados: nada, ainda.** As 81 estão aprovadas, mas fora do app: nenhuma ganhou o `animacaoId` na biblioteca (`src/domain/biblioteca/exercicios.json` não mudou na sessão), e por isso o gerador e as personas estão como estavam. O motivo, decidido pelo Gustavo em 18/11: o último critério de desempate do gerador é "o que o guia já mostra animado"; com todas animadas, ele deixa de separar alguém, e quem decide passa a ser a ordem alfabética do nome interno, que nunca foi escolhida por evidência. A fase A só entra depois de uma sessão do gerador que defina essa ordem com fonte (`prompts/sessao-desempate-do-gerador.md`). O efeito, medido em 17/11 numa amostra de 3.751 programas do teste de estresse (1 em 40) e nas personas, ligando lote a lote (`revisoes/animacoes-restantes/efeito-no-treino.json`; o gerador não mudou desde então):
- **Programas da amostra que mudam:** 15,7% com o lote A1, 80,4% com a fase A inteira, 80,9% com a B e 82,5% com as 81. Em 519 deles só muda a ordem dos exercícios.
- **As maiores trocas, com as 81:** o goblet vira o agachamento com 2 halteres (331 programas), o búlgaro também (309), a ponte de glúteo vira o coice com elástico (153), a rosca martelo vira a rosca concentrada (118), o búlgaro vira o afundo para trás (98). Todas pela ordem alfabética.
- **Nas personas:** a Ana passaria a fazer o agachamento com 2 halteres no lugar do búlgaro; o Diego, a remada curvada com elástico no lugar da sentada e o coice com elástico no lugar da ponte de glúteo; o Bruno, cinco trocas (entre elas o crucifixo inverso no banco inclinado no lugar do face pull e o tríceps com barra reta no lugar do tríceps na corda); a Carla, que tem academia completa, oito (supino na máquina, puxada no puxador, remada articulada, desenvolvimento com barra, entre outras). A Elisa e o Fábio não mudam.

**O que não ficou bom.**
- **A conferência automática sai com falha em 45 das 81 novas**, todas de pintura (`node scripts/animacao-nova/conferir.mjs`, rodado hoje). Eram 47, com 4 de fio e 2 de peso dentro do corpo: as seis foram corrigidas no fim do dia (a barra do agachamento no smith encosta nas costas sem afundar; o elástico do coice sai de baixo da mão; nos supinos na polia, a mão gira o estribo para o lado do cabo; nos dois tríceps, o cotovelo dobra no fim do erro de jogar o tronco, e a barra e os pegadores não entram mais nas coxas), conferidas nas folhas de antes e depois (`revisoes/animacao-nova/correcao-das-antigas/*-fio-ou-peso.png`) e reaprovadas por delegação. Desde 21/11, as 45 estão aprovadas (o coice na máquina, a última, foi aprovado pelo Gustavo). Quando foram aprovadas, a checagem de pintura não existia; as auditorias acharam e mandaram corrigir os graves e os médios, mas o que sobra (de 1,5 a 177 cm² no pior achado de cada uma; o maior, o `voador`) ficou para o pintor por pares e para o conserto uma a uma. O critério de pronto pedia a conferência sem falha em todas: não está cumprido, e `npm run conferir:animacao` sai com erro. Nas 90 antigas não há falha; 38 têm aviso de pintura, fio ou peso (eram 49 em 19/11).
- **O laço do coice com elástico ainda passa perto da sola do pé** (até 3,6 cm). A conferência de fios aceita, porque não conta o pé, mas a regra própria dos cabos nos erros ficou desligada nesse exercício.
- **19 erros sem desenho**, um em cada uma de 19 das 81: 13 de ritmo ("Quicar a barra", "Soltar a volta", "Embalar") e 6 sem consequência visível ("Parar longe da falha", "Esquecer a trava"). O guia mostra o movimento certo com o texto do erro. A proposta de um ritmo próprio por erro não foi feita.
- **O que a auditoria pegou e a conferência quadro a quadro não.** 25 das 79 aprovadas tiveram de ser desaprovadas: delegar com conferência a olho deixou passar defeitos de pintura e de lado de longe que o Gustavo e as auditorias acharam. A conferência nova mede isso, mas tem pontos cegos: a tolerância de contato de 1 cm apaga o que acontece onde a pele encosta na peça, e a beira de um furo (0,5 cm) não conta.
- **Peças que não são a do cartão de equipamento**: a máquina de tríceps (o cartão é a de mergulho sentado), a de glúteo (em pé no cartão, de quatro apoios na animação), as de supino, desenvolvimento e remada articulada (de anilha no cartão, de pilha na peça), a barra hexagonal e o suporte (gaiola no cartão). Quem marca uma máquina pode ver outra no guia.
- **Medidas de desenho:** a altura do assento, o eixo e o braço da maioria das máquinas não estão em ficha nenhuma e vêm do corpo; a almofada do banco romano ficou 5,4 cm abaixo do mínimo da ficha, para a barriga do corpo da tabela caber; a barra reta da polia, de 20 polegadas, é curta para a puxada.
- **O tempo:** a primeira volta das máquinas com o pintor engasga no celular de entrada simulado, e algumas animações levam mais de 1 s até o primeiro quadro com a CPU 4× mais lenta. A folga do orçamento é de 1,9 kB, e a ligação das fases traz peças novas para o dia.
- **Um teste do motor** (`tests/unit/motor-novo-ponte.test.ts`, o que confere o que vem calculado de antemão) passou do limite de 5 s na rodada completa, com a máquina carregada por outras sessões; sozinho, passa. O de privacidade já fazia isso.
- **Nada foi ligado ao app.** As 81 esperam a sessão do desempate; até lá, quem usa o app continua vendo o cartão de texto nesses exercícios.

O resto está no backlog, "Das animações restantes", e os pedidos ao conteúdo, num arquivo só (`revisoes/animacoes-restantes/pedidos-ao-conteudo.md`).

**Resultado (rodado parte por parte no fim do dia 20/11):** `npm run check` com 931 testes, todos passando; `npm run test:e2e` com 179 testes, todos passando, entre eles o orçamento (288,1 kB de 290) e a linha de base do motor novo, regravada só nas seis correções de fio ou peso; `npm run auditoria` inteira, com os relatórios idênticos aos guardados (o gerador não mudou); `npm run conferir:animacao` com falha em 45 das novas, todas de pintura. `src/storage/`, `api/`, as personas e a biblioteca não mudaram na sessão. Nada foi para a `main`.

**Depois do fechamento (21/11).** O Gustavo decidiu as duas que esperavam por ele, cada uma numa folha com as duas opções: o coice na máquina fica com a máquina de quatro apoios, e o cartão de equipamento da máquina de glúteo foi redesenhado igual a ela (`revisoes/animacoes-restantes/coice-maquina-as-duas.png` e `cartao-gluteo-maquina.png`); a panturrilha no leg press fica com o quadro só na perna (`panturrilha-leg-press-as-duas.png`). Com isso as 81 estão aprovadas e a lista de revisão (`EM_REVISAO`) ficou vazia. A linha de base do motor novo ganhou as duas.

Depois, com "pode seguir assim" e "pode aprovar esse e todos os restantes", o resto da lista de decisões, sempre pela recomendação:
- **O ajuste do pintor por animação** (`AJUSTE_DO_PINTOR`, em `pintor-ligado.ts`): vale só no `voador` e na `hiperextensao`, que entraram no pintor novo (folhas `revisoes/animacao-nova/pintor-por-pares/ajuste-antes-e-depois.png` e `voador-de-frente.png`). As três aprovadas do lote 1 em que o ajuste mudava o desenho ficaram como estavam; na linha de base, só as duas mudaram. O `voador`, que tinha a maior área pintada errada das 81 (1.864 cm²), passa na conferência; a conferência das 81 cai para 44 com falha.
- **Os textos dos cartões** (`pedidos-ao-conteudo.md`, seção 1): as travas do supino no smith logo abaixo do ponto mais baixo (a regra `seguranca.montagem`), as travas nas anilhas do supino com barra, as travas da remada invertida no smith, o "pise com o pé" fora dos três elásticos que não ficam sob o pé e os pés do afundo para trás na largura do quadril. O texto do guia acompanhou.
- **Os 13 desenhos de equipamento** que mostravam outra máquina, refeitos com as medidas das peças do motor novo (`revisoes/animacoes-restantes/cartoes-bracos-e-peito.png` e `cartoes-pernas-rack-e-barra.png`, mais o glúteo). Pequenos, os de torre alta (cadeiras, mesa, panturrilha em pé) leem pior que antes, porque a torre tem a altura real; os cinco de pilha pesam de 30 a 38 kB cada (eram de 17 a 26).
- **Ficam como estão:** o celular de entrada (sem o plano B até alguém reclamar). **Ficam para a sessão do gerador:** os músculos secundários que a ficha propõe e a biblioteca não tem. **Backlog:** a máquina de tríceps de mergulho sentado como segundo equipamento.

**Verificação de 21/11:** `npm run check` com 932 testes, todos passando; `npm run test:e2e` com 178 de 179, e o que falhou (o cartão de texto que não baixou, no celular, por tempo) passa sozinho, com a máquina sem carga. Nada foi para a `main`.

**Na `main` (22/11/2026, com o ok do Gustavo: "pode juntar à main").** A `main` tinha 392 commits de outras sessões (a verificação permanente, a sessão de desenvolvimento 2); a junção teve conflito só no devlog e no backlog, resolvido mantendo as duas seções. Antes de enviar, `npm run verificar` passou inteiro na junção (lint, tipos, unitários com cobertura e as 180 telas, em 10 min; o teste do cartão de texto, consertado na `main`, passou), e a tela do cadastro com os desenhos novos de equipamento foi olhada no app (412 px e 206 px com a margem: sem erro no console e sem rolar para o lado). As 81 animações continuam fora do app, à espera da sessão do desempate.

**Rascunho de post para o LinkedIn**

> Terminei as animações do meu app de treino: os 171 exercícios agora têm o boneco que mostra como fazer. E nenhuma das 81 novas está no app ainda.
>
> O motivo é o que eu mais aprendi nesta etapa. O gerador de treino, quando dois exercícios empatam, prefere o que tem animação. Com tudo animado, o desempate passa a ser a ordem alfabética. Ligar as animações trocaria o búlgaro pelo agachamento com halteres em centenas de treinos, por causa de uma letra. Antes de ligar, essa escolha vai ser feita com evidência.
>
> Para chegar até aqui foram 28 aparelhos desenhados com a medida do fabricante: barra, smith, leg press, cadeira flexora. Máquina que funciona: o braço gira no eixo, a pilha de pesos sobe.
>
> E duas lições:
>
> 1. A conferência automática passava tudo. O dono do produto olhou uma imagem e achou um braço fora do apoio. Duas auditorias depois, 24 animações tinham voltado para correção. Hoje a conferência mede o que ela não via.
> 2. Em vez de consertar cada desenho errado à mão, mudei a forma de decidir o que fica na frente. A área pintada errada caiu 97% no estudo. Está entrando aos poucos, com aprovação animação por animação.
>
> O que ainda não ficou bom está escrito, como sempre: 45 animações com falha na conferência nova, e o celular mais simples, em que a primeira volta das máquinas engasga.


## A porta: o programa sai na hora, em qualquer lugar (21 e 22/11/2026)

**De onde veio.** É o lote M1 das melhorias da análise crítica (`revisoes/analise-critica/relatorio.md`, principal 1; as decisões do Gustavo estão em `revisoes/analise-critica/decisoes-e-plano.md`). A análise mediu que um desconhecido que treina no prédio ou em casa precisava de 21 ou 24 toques para ver o programa, contra 13 na academia completa, porque o app pedia um inventário (halter mais pesado, manoplas, anilhas) depois do toque em "Gerar meu programa". O Gustavo decidiu, em 19/11: **"programa na hora"**. Isso revoga a decisão de 03/11, "os detalhes que mudam o programa continuam sendo perguntados".

**O que mudou para quem usa**

1. **"Condomínio" e "Casa" geram o programa na hora,** com um kit típico, como a "Academia completa" já fazia. O atalho de casa passa a supor halteres comuns, não de montar.
2. **O programa diz que supôs,** numa linha: "Montado para um kit típico de casa. Ajustar". Ela fica até o primeiro treino, ou até a pessoa ajustar o equipamento.
3. **O palpite errado se corrige no treino.** Na lista de cargas dos halteres entrou "Meus pesos são outros…": o app pergunta uma vez qual é o halter mais pesado, e a lista se ajusta ali mesmo.
4. **Entrou "Nunca treinei"** na pergunta de experiência. Quem escolhe não responde a pergunta da pausa nem a da técnica, e entra na fase de aprendizado. Antes, a pessoa marcava "parei há mais de 6 meses" e recebia o programa de quem volta de uma pausa: exercícios com 1 série e um texto sobre "a carga que você usava antes da pausa".
5. **A abertura diz o que a pessoa recebe e mostra o Boneco se mexendo,** ao lado do título. O aviso de segurança continua com o mesmo texto e inteiro à vista.
6. **Os erros da tela de equipamento** só aparecem no campo que a pessoa mexeu, ou cuja folha tentou fechar, e somem na hora em que ela corrige. Antes, o toque em "Gerar meu programa" pintava de vermelho campos que ela ainda não tinha visto. "Anilhas e manoplas" virou "Halteres de montar", e a folha explica o que é manopla.

![A abertura, antes e depois](revisoes/melhorias/m1/abertura-antes-e-depois.png)

![Casa, depois do toque em "Gerar meu programa": antes e depois](revisoes/melhorias/m1/casa-antes-e-depois.png)

![A correção dos halteres na hora de anotar a carga](revisoes/melhorias/m1/seus-halteres.png)

**O antes e o depois, medidos** (`node scripts/design/medir-porta.mjs`, no build de produção, tela de 412 × 839)

| Da abertura ao programa | Antes | Depois |
|---|---|---|
| Academia completa | 13 toques | 13 |
| Condomínio | 13 toques e parava em "Há 4 detalhes para completar" (21 até o fim, pela análise) | 13 |
| Casa | 13 toques e parava em "Há 4 detalhes para completar" (24 até o fim, pela análise) | 13 |
| Corpo livre | 13 | 13 |
| Com "Nunca treinei" | não existia | 11, nos quatro |
| Caracteres digitados | 0 | 0 |

O teste automático conferia "até 11 toques" pulando a tela de equipamento. Agora conta essa tela, nos quatro atalhos, com a meta de 15 (`tests/e2e/onboarding.spec.ts`), e o critério 1 do `PLANO-MVP.md` foi reescrito do mesmo jeito.

**A qualidade dos programas, antes e depois** (as duas réguas do projeto, com os cenários "casa" e "condomínio" já usando o kit novo; o gerador não mudou)

| | Antes | Depois |
|---|---|---|
| Programas sem dor e sem nenhum defeito (36.300) | 33.532 (92,4%) | 33.532 (92,4%) |
| Programas com dor e sem nenhum defeito (72.600) | 66.338 | 66.335 |
| Dias com 3 ou mais exercícios sem animação | 4.370 (12,0%) | 4.610 (12,7%) |
| Na grade grande (911.625 programas), os 11 tipos de suspeito | | de −6 a +13 programas cada |

Em palavras: o kit mais leve não cria defeito de montagem. O que piora um pouco é a parcela de dias com 3 ou mais exercícios **sem animação** nos atalhos: com halteres mais leves, o gerador escolhe mais vezes exercícios que ainda estão em cartão de texto. É o problema que o lote M2 ataca (ligar as animações que já estão aprovadas). As réguas regravadas estão em `revisoes/qualidade/` (`grade` e `regua`); a linha de base (`regua-linha-de-base.json`) e os snapshots das personas não mudaram.

**Decisões técnicas da sessão, com o motivo** (o Gustavo pediu para não decidir estas)

- **Os valores do kit: o lado conservador, e são opinião.** Casa: halteres de 2 a 10 kg, de 2 em 2, e 3 elásticos. Condomínio: halteres de 2 a 12 kg, de 2 em 2, e banco que não declina. Não há fonte sobre o que as pessoas têm (`pesquisa-v2/08`, seção 3, já dizia). Escolhi menos carga porque o erro para baixo custa pouco: o app monta o treino para pesos leves, e ele funciona também com pesos maiores. O erro para cima montaria um treino que depende de um peso que a pessoa não tem. A regra `equipamento.atalhos` foi reescrita (selo "consenso", como antes) e aparece em "Entenda o treino".
- **A auditoria passou a medir o kit do próprio atalho** (`scripts/auditoria/cenarios.ts`): antes, os cenários "casa" e "condomínio" usavam valores fictícios próprios (halteres de montar até 18 kg; halteres até 20 kg). Agora medem o inventário que a pessoa recebe ao tocar.
- **Nada novo no estado guardado.** "É kit típico?" sai da comparação do equipamento do local com o kit do atalho (`kitTipicoDe`), sem campo novo: a versão do estado continua a 9 e ninguém precisa guardar cópia antes desta mudança.
- **"Meus pesos são outros" pergunta só o mais pesado.** A lista passa a terminar exatamente no peso dito, com o mesmo passo (com o kit de casa e a resposta "5 kg", fica 3 e 5 kg). Para dizer peso por peso, continua "Meus locais". A correção vale só para halteres fixos: é a única lista que pode ter vindo de um palpite.
- **"Nunca treinei" também pula a pergunta da técnica.** Quem nunca treinou não tem técnica em que confiar; o app grava "não", que é o lado de baixo da regra. Um teste varre 200 programas (5 lugares, 2 a 6 dias, 30 a 90 min, com e sem foco): nenhum exercício com 1 série, em nenhuma das três primeiras semanas.
- **Boneco animado, e não parado, na abertura.** Medido: o pacote que a tela espera para aparecer continua em 162,5 kB; o motor do Boneco (77 kB) chega por fora, depois que a tela já apareceu. O "Começar" fica visível em 98 ms, como antes, e o Boneco aparece em 188 ms (376 ms num processador 4 vezes mais lento). Um Boneco parado desenhado pelo mesmo motor pesaria os mesmos 77 kB, então o parado não economizava nada. É o mesmo motor que a tela do programa pede um minuto depois. O teste do peso (`tests/e2e/orcamento.spec.ts`) guardava "o motor fica fora da abertura": passou a guardar "o pacote inicial abaixo de 175 kB e o total abaixo de 250", com essa medida no comentário.
- **O Boneco ao lado do título, sem as legendas miúdas.** Na primeira tentativa, o Boneco em cima e a frase nova empurravam o aviso de segurança para trás do botão nas telas pequenas (antes do lote, o aviso ficava inteiro à vista em todas). Como o Boneco é alto e estreito, foi para o lado do título e não gasta altura. Em celular baixo ele encolhe; no mais baixo (320 × 568) ele sai e o motor nem é baixado. Seis testes de tela, de 320 × 568 a 412 × 839, conferem que o aviso está inteiro acima do "Começar".
- **Não toquei em `src/engine/novo/`** nem no campo `animacaoId`: a abertura só usa o motor, pelo mesmo caminho do treino.

**Decisões do Gustavo na revisão (22/11/2026)**

1. **A frase da abertura:** ficou a mais curta, "Um programa de musculação para o seu equipamento, com um boneco que mostra cada movimento." (a imagem acima já é com ela).
2. **O cadastro não pergunta mais os pesos das anilhas da academia.** Nas palavras dele: "não precisa perguntar quais pesos de anilha a academia da pessoa tem e deixar preencher de maneira livre". A pergunta "Qual a menor anilha?" saiu do cadastro (era a única que restava depois do toque em "Academia completa") e continua em "Meus locais", para quem quiser. E, no treino, onde a carga não vem de uma lista (anilhas por lado, barra), **tocar no número abre um campo para digitar qualquer valor**; o menos e o mais continuam para o ajuste de um toque.

   ![A carga por anilha: o número é tocável e aceita qualquer valor](revisoes/melhorias/m1/carga-digitada.png)

   Um reparo ao motivo, para ficar registrado: o app não sugere carga na 1ª vez ("comece leve"), mas sugere a partir da 2ª, e a menor anilha é o passo dessas sugestões. Sem a pergunta, o passo é de 2 kg por lado, o padrão de sempre (a pergunta já era opcional). Quem tem anilhas de 1 kg vê sugestões de 2 em 2 e anota o que usou de verdade, digitando. A regra `equipamento.menor-anilha` foi reescrita assim.

3. **"Cara de IA".** Na mesma revisão, o Gustavo achou o app com frases e quadrinhos demais e pediu pesquisa e critério. Saiu um levantamento de 17 telas, uma régua permanente (`.claude/skills/cara-humana/`) e a primeira mudança: as máquinas de anilha mostram e pedem **o total das anilhas**, não mais "por lado". Depois, com o ok dele, quatro cortes: os quadradinhos que repetiam "série 1 de 2" e "1 de 3", os traços sob a meta, o "· excêntrica" do rótulo da fase, a caixa "guia em texto" do descanso, a frase "Com aquecimento e descansos." e o lembrete do aquecimento repetido (fica só no 1º exercício). A tela do treino foi de 95 para 83 palavras. Ele também deu o ok aos dois gabaritos regravados. Está em `revisoes/melhorias/cara-humana/README.md`, com as imagens de antes e depois.

   ![O treino, antes e depois dos cortes](revisoes/melhorias/cara-humana/treino-antes-e-depois.png)

4. **A tela do treino "mais o personagem".** Ele pediu um estudo da proporção e que o toque no Boneco já abrisse a animação, com a velocidade e o ângulo. Medido em sete tamanhos de celular: o registro leva de 61% a 95% da altura, o Boneco ficava com 13% a 18%, e a 390 × 664 ele sumia e deixava um vazio. Agora um toque no Boneco abre o guia grande por cima do treino (o Boneco com cerca de um terço da tela), com "Lento", os ângulos, as quatro abas e a pausa; e o vazio acabou. É a primeira parte do lote M2, adiantada. Das duas ideias do estudo, ele escolheu a B: **na 1ª vez de cada exercício, o guia grande abre sozinho**, com o botão "Entendi" (um toque a mais, uma vez por exercício novo). O estudo está em `revisoes/melhorias/m2/estudo-da-tela-do-treino.md`.

   ![O toque no Boneco abre o guia grande](revisoes/melhorias/m2/toque-amplia.png)

5. **A `main` nova entrou no ramo** (22/11): a sessão das animações foi para a `main`, e o ramo deste lote já a traz.

6. **Os textos do kit** ("Montado para um kit típico de casa. Ajustar" e "Meus pesos são outros…"): ficam como estão (22/11).

**Na `main` (22/11/2026, com o ok do Gustavo: "pode levar tudo para a main").** Junção sem forçar (`8fe2414`), com o lote M1, a régua de cara humana, o total das anilhas, a 1ª parte do M2 (o Boneco ampliado e a 1ª vez) e os documentos da análise crítica. O conteúdo passou pelo `npm run verificar` antes de ir: 1.080 testes unitários e 201 de tela. A versão do estado guardado não mudou: ninguém precisa guardar cópia antes de atualizar.

**Verificação.** `npm run verificar`: tudo passou no fechamento e de novo depois das decisões de 22/11 (os números da última rodada estão no relato da sessão). Telas olhadas no app de verdade, também a 206 × 420: nada passa da margem, nenhum erro no console. Nenhuma pessoa e nenhum celular de verdade usaram a versão nova.

**Rascunho de post.** "Meu app de treino prometia 'treine onde estiver, com o que tiver'. Aí uma análise contou os toques: 13 para quem treina numa academia completa, 24 para quem treina em casa, porque o app pedia um inventário de anilhas antes de mostrar qualquer coisa. Quem mais precisava da promessa era quem mais esperava. Agora o app chuta um kit típico, mostra o programa em 13 toques para todo mundo, diz que chutou, e deixa corrigir na hora de anotar a primeira carga, que é quando a pessoa está diante dos pesos e sabe responder. O teste que media os toques pulava justamente a tela que emperrava. O que não é medido não é cobrado."


## Nada se perde no meio do caminho (22/11/2026)

**De onde veio.** É o pacote D2 de `prompts/sessao-desenvolvimento-2.md`, o segundo item da fila das melhorias: o que ficou aberto nas revisões do frontend novo e que podia fazer a pessoa perder dados ou se perder no treino. A saída da triagem para quem ainda não foi avaliado ficou para o lote M6, como combinado.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Trazer uma cópia | Substituía tudo, sem oferecer guardar o que havia | Oferece "Guardar antes os dados de hoje"; sem arquivo escolhido, o botão não age |
| Apagar todos os dados | Três saídas (Voltar, Cancelar, Apagar); depois, nenhuma palavra | Duas saídas; "Guardar uma cópia antes" é um botão; a abertura diz "Dados apagados deste aparelho." |
| Apagar um local | Não havia como | "Apagar", com confirmação, em todo local que não é o principal. Os treinos feitos nele ficam no histórico |
| O guia que não baixa | A tela de erro do app inteiro, no meio do treino | "O guia não carregou agora", com "Voltar ao treino" e "Tentar de novo" |
| A nota de dor no "Senti algo" | Abaixo da dobra: a 390 × 844 era preciso rolar | No topo da folha, inteira a 390 × 844 e a 320 × 640 |
| Um sinal de alerta tocado sem querer | Encerrava o treino e travava o seguinte, sem volta | Encerra do mesmo jeito; na tela do encerramento, por 15 minutos, "Toquei sem querer. Voltar ao treino" |
| Gerar o programa de novo | Um toque, sem volta | Um toque, e a mensagem oferece "Desfazer" |
| Leitor de tela e teclado | Depois de salvar a série, o foco caía no corpo da página; o "Série feita" apagado saía da ordem do foco; o guia abria sem foco | O foco vai para o descanso; o botão apagado continua alcançável e diz o que falta; o guia põe o foco no nome do exercício |

![O "Senti algo", antes e depois](revisoes/melhorias/d2/senti-algo-antes-e-depois.png)

**Decisões do Gustavo (22/11), uma por vez**

1. **A ordem do "Senti algo":** a nota de dor primeiro, os sinais que encerram em seguida, com os mesmos textos ("pode ficar assim, nota primeiro").
2. **Encerrar por um sinal de alerta:** a saída C. Continua com um toque, a orientação de segurança aparece primeiro, e o toque errado se desfaz na tela do encerramento, com o texto "Toquei sem querer. Voltar ao treino".
3. **Gerar o programa de novo:** a saída B, "Desfazer" depois, sem pergunta antes.

**Decisões técnicas da sessão, com o motivo**

- **Nada mudou no formato dos dados guardados** (a versão continua a 9). O "Desfazer" do programa fica na memória da tela e vale enquanto a pessoa está nela; guardá-lo de vez pediria uma versão nova. A volta do alerta reabre o treino que estava no fim do histórico, sem campo novo.
- **Os 15 minutos da volta do alerta são opinião do projeto,** sem fonte: tempo para perceber o toque errado, curto o bastante para não virar um jeito de apagar um encerramento de verdade no dia seguinte. A regra `seguranca.alerta.cardiovascular` registra a saída.
- **O que não se apaga:** o único local, o principal, o local para o qual o programa foi montado e o de um treino aberto. Assim o programa continua válido depois de qualquer apagar.
- **O guia ganhou um limite próprio** em vez de baixar os textos um a um. O pedaço do guia traz os textos de todos os exercícios; reparti-lo mexeria em `src/conteudo/` inteiro. A falha continua possível, mas não derruba mais o app, e a tela do treino não depende desse pedaço.
- **O "Série feita" apagado** usa o aviso de "apagado" para leitores de tela em vez de sair da ordem do foco; o teste de contraste passou a tratar esse botão como o apagado comum (a regra de contraste não se aplica a controle inativo).
- **O peso:** a tela do programa passou do limite na primeira rodada (290,3 kB, limite de 290). O reconhecimento do kit típico saiu do formulário do cadastro para o domínio, e a tela ficou em 287,0 kB.

**Verificação.** Um teste de tela para cada item do aceite (`tests/e2e/d2.spec.ts`, 11 testes) e testes de regra para apagar um local e para a volta do alerta. O resultado do `npm run verificar` da última rodada está no relato da sessão.

**Rascunho de post.** "Fiz a faxina dos lugares em que meu app de treino podia apagar coisa sem avisar. Trazer um backup substituía tudo sem oferecer guardar o que havia. Apagar os dados não dizia que tinha apagado. Um toque errado em 'tontura' encerrava o treino e travava o seguinte até a pessoa jurar que tinha ido ao médico. Nenhum desses era um defeito de programação: cada um funcionava como foi escrito. O defeito era não ter volta. A regra que ficou: toda ação que destrói alguma coisa oferece guardar antes ou desfazer depois, e a que protege a pessoa (o aviso de segurança) aparece primeiro."

**GitHub.** A verificação do GitHub na `main` passou para a junção do D2 (rodada 519, 22/11/2026).

## O guia chega: todo exercício com o Boneco (22/11/2026)

**De onde veio.** É o resto do lote M2 da análise crítica. As 81 animações que a sessão das animações deixou aprovadas na `main` ainda não estavam ligadas aos exercícios: quem recebia um deles via um cartão de texto.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Exercícios com o Boneco | 90 de 171 | 171 de 171 |
| Dias de treino com algum exercício só em texto (régua, 36.300 programas) | 12,7% dos programas tinham algum | nenhum |
| Montagem segura (travas, rack, ancoragem) | aberta no cartão de texto, no lugar do Boneco | uma linha na tela da série, a um toque; a nota inteira logo abaixo do Boneco no guia ampliado (que abre sozinho na 1ª vez), no guia completo e na folha do exercício no programa |

Imagens: `revisoes/melhorias/m2/montagem-na-serie.png` e `revisoes/melhorias/m2/montagem-no-guia-ampliado.png`.

**O que muda nos programas.** O desempate entre exercícios equivalentes não mudou (decisão do Gustavo: fica como está). Como "ter animação" era o penúltimo critério, e agora todos têm, a escolha cai na ordem de referência da função em mais casos: 29,6% de uma amostra de 3.751 programas trocam algum exercício. Nas personas: Ana, Diego, Elisa e Fábio não mudam; o Bruno troca o crucifixo invertido na polia pelo crucifixo inverso com halteres e o face pull muda de dia; a Carla troca vários (stiff por terra romeno com barra, desenvolvimento com kettlebell pela máquina, panturrilha no degrau pela máquina e pelo leg press, face pull pelo voador invertido, entre outros). Gabaritos regravados com o ok do Gustavo.

**A régua ficou igual.** Programas sem defeito: 33.532 → 33.528 de 36.300. O defeito "dia acima de 110% do tempo" tem 2 casos a mais numa metade da grade e 3 a menos na outra. Um deles é a persona Íris: um dia de 50 min em 45 (o limite é 49,5). Está anotado no teste, com a medida, e no backlog.

**Decisões técnicas da sessão, com o motivo**

- **A nota de montagem não fica aberta na tela da série.** Aberta, ela tomava o lugar do Boneco (17 px de altura a 412 × 839, medido). Ficou uma linha de um toque ("Montagem segura: veja antes da série") que abre o guia ampliado, com a nota logo abaixo do desenho, antes do "Entendi".
- **O texto "carga" dos 81 guias não aparece em tela nenhuma.** Ele explicava como anotar a carga, o que a tela da série já faz; e 6 deles ainda dizem "de cada lado", que o lote M1 trocou pelo total. Fica nos dados, fora do app.
- **O cartão de texto continua no código,** sem nenhum exercício que o use: é a saída para o exercício que vier sem animação aprovada (princípio do projeto). O teste de tela do cartão que não baixava saiu, por não ter mais em que rodar.
- **A conferência de anatomia do desenho** (`tests/unit/anatomia.test.ts`) lê o motor de antes, que só tem as 90 primeiras animações. Ficou valendo para essas 90; nas 81 novas, quem confere é `npm run conferir:animacao`. Levar a conferência para o motor novo está no D4.
- **O peso:** a tela do programa foi a 289,4 kB (limite de 290) com a nota junto; a nota passou a baixar só quando a folha do exercício a pede, e a tela ficou em 287,8 kB.
- **Exemplo do corte de tempo (degrau 1b):** o exemplo medido do teste era o da academia completa, que agora já cabe sem a troca; passou a ser o da casa com halteres, banco e elásticos (30, 34 e 33 min → 30, 33 e 33).

**O resto do lote M2, no mesmo dia**

- **O descanso como hora de aprender.** No descanso, o Boneco do "a seguir" virou um toque: abre o movimento grande (com "Lento", ângulos e as quatro abas), e o relógio segue correndo por baixo. Em celular alto (780 px ou mais) ele ficou maior (de 80 para 120 px de largura). O relógio, os botões e a ordem da tela não mudaram. Imagens: `revisoes/melhorias/m2/descanso-antes.png`, `descanso-depois.png` e `descanso-guia-ampliado.png`.
- **A cabeça descoberta ganhou teste de tela** nos cinco tamanhos do aceite (320 × 568 a 412 × 839): nenhum traço do desenho encosta no rótulo da fase, ao longo de uma volta do movimento.
- **Juntar os três palcos num componente só ficou para o D4** (decisão técnica): não muda nada para quem usa e mexe em três telas já conferidas.

**GitHub.** A junção da ligação das 81 animações (`794c0f1f`) foi para a `main` com o ok do Gustavo em 22/11/2026.

**Verificação.** O resultado do `npm run verificar` da última rodada está no relato da sessão.

**Rascunho de post.** "Meu app de treino tinha 171 exercícios e só 90 com o boneco animado. Os outros 81 apareciam em texto. Hoje os 171 têm o boneco. O curioso foi o efeito colateral: o app preferia, no empate, o exercício que tinha animação. Com todos animados, quase um terço dos programas trocou algum exercício, e a régua de qualidade não se mexeu."

## A primeira sessão fala a língua de quem começa, e o app diz o que faz (22/11/2026)

**De onde veio.** O lote M3 da análise crítica e o pacote D1 de `prompts/sessao-desenvolvimento-2.md`, feitos juntos porque os dois mexem no acerto da carga.

**O que mudou para quem usa (M3)**

| | Antes | Depois |
|---|---|---|
| Fez 8 repetições sobrando 3, na faixa de 8 a 15 sobrando 3 ou 4 | "Ficou pesada": a carga caía | a carga fica (decisão do Gustavo, saída A) |
| Exercícios das personas em que o mínimo da faixa com a reserva pedida derrubava a carga | 235 de 246 | 0 |
| Lista do programa | 3 × 8–15 | 3 séries de 8 a 15 |
| Folha do exercício | RIR 3–4 | Pare com 3 ou 4 sobrando |
| Série feita | 4 kg × 8 · RIR 3 · acerto da carga | 4 kg × 8 · sobrando 3 · acertando o peso |
| Fim do treino | Calibrar | Acertar o peso |
| Começo leve do iniciante e volta de pausa | menos séries, sem explicação | "Começo leve: menos séries nas 2 primeiras semanas." |
| Tela da semana | mantendo, crescendo | dá para manter, dá para crescer (proposta à espera do ok do Gustavo) |

Imagens em `revisoes/melhorias/m3/`. A sigla RIR ficou só em "Entenda o treino".

**O que a conferência achou (D1).** Sete conferentes independentes compararam as 166 regras com o código e com a frase de "Entenda o treino": 93 batem, 53 com o código divergindo, 12 com a frase divergindo e 8 fora do app. A sessão conferiu os 73 apontamentos: 7 consertos no código com teste, 4 textos do app acertados à regra, as regras e as frases que ficaram para trás acertadas, 15 para o pacote D3 e 6 para a decisão do Gustavo. A tabela está em `revisoes/regras-x-codigo.md`.

**Os consertos, em palavras simples**
- Na barra, o "+" e o "−" andavam de 2,5 em 2,5 kg, e não no passo das anilhas do local.
- Uma série leve com dor 4 ainda ganhava "Ficou leve: suba a carga".
- A semana leve podia ser sugerida já na 1ª semana de quem declarou a pausa no cadastro.
- No objetivo "ficar mais forte", um exercício trocado no corte de tempo perdia as 5 a 8 repetições (60 de 288 programas da grade; agora nenhum).
- "Mantendo" aparecia com meia série.

**Decisões técnicas da sessão, com o motivo**
- **"Perto do alvo" é a faixa que a tela mostra, nunca mais estreita que o alvo ± 2.** Fora dela, a conta continua mirando o meio.
- **Regra que o app deixou de cumprir por decisão posterior do Gustavo** (por exemplo, os motivos que saíram das telas em 16/11) teve o texto acertado, e não o código.
- **O que muda programas ficou para o D3,** que mede personas e régua antes e depois; nada disso foi mexido aqui.

**GitHub.** A `main` ficou vermelha duas vezes neste dia, por testes e não pelo app: a rodada 521 (um teste de tela abria o app antes de a gravação de preparo fechar; consertado) e a 522 (um teste de regra do motor passou de 5 s numa máquina 2,5 vezes mais lenta; ganhou o limite de 30 s, com a medida). A rodada 520, da ligação das 81 animações, passou. Com os dois consertos de teste na `main`, a rodada 523 passou: a `main` voltou ao verde.

**Verificação.** O resultado do `npm run verificar` da última rodada está no relato da sessão.

**Rascunho de post.** "Pedi a sete revisores independentes que comparassem as 166 regras do meu app de treino com o código. 93 batiam. Nas outras, quase sempre era o texto que tinha ficado para trás, mas sete eram defeito de verdade: o app mandava subir a carga numa série com dor, por exemplo. O mais curioso foi o que os usuários já tinham sentido: a tela pedia de 8 a 15 repetições, e quem fazia 8 via a carga cair."

## A triagem deixa de barrar quem tem pressão alta controlada (22/11/2026)

**De onde veio.** O lote M6 da análise crítica: qualquer "sim" pausava o programa, e a pausa abria com uma caixinha. Quem tem pressão alta controlada, que é comum depois dos 50, batia num muro por responder a verdade. Fora da `main`, no ramo `claude/m6-a-triagem`, à espera do ok do Gustavo.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Pressão alta controlada, com remédio, sem restrição do médico | 5 toques e para em "Vamos pausar o programa automático" | 8 toques e segue, com 4 cuidados à vista |
| A pergunta | "Problema no coração ou pressão alta" | duas: "Problema no coração" e "Pressão alta" |
| Quem marca pressão alta | nada era perguntado | "A sua pressão está controlada?", "Algum médico pediu para você evitar ou limitar exercício?" e, com remédio, "O remédio é só o da pressão?" |
| "Não sei", não controlada, restrição do médico, ou outro "sim" junto | pausa | pausa |
| Cada um dos outros "sim" | pausa | pausa |
| As mesmas perguntas na tela | 3 vezes | 2 (saiu a folha "Você não marcou estas") |
| Quem ainda não foi avaliado | marcar a caixinha ou mudar as respostas | "Vou procurar avaliação e volto depois": as respostas ficam guardadas, e a volta cai na pausa |

Imagens do antes e do depois em `revisoes/melhorias/m6/`.

**O que precisa ficar dito.** Nenhum profissional de saúde revisou a regra nem os textos. A regra `seguranca.triagem.pressao` entrou com o selo "consenso" e três fontes (a declaração da AHA de 2023, a diretriz brasileira de hipertensão de 2020 e o PAR-Q+ 2025, cujo texto não é copiado). O app não diagnostica. O programa em si não muda: os cuidados são orientação.

**Decisões técnicas da sessão, com o motivo**
- **O estado guardado foi para a versão 10** (ok do Gustavo em 22/11): um app antigo recusa o dado novo, em vez de jogar fora o "sim" da pressão e liberar o programa.
- **O "sim" da pressão fica fora das 9 respostas guardadas.** Quem não tem pressão alta fica com o cadastro idêntico: nenhum programa muda e ninguém vê "Versão nova do programa".
- **O "sim" antigo em "coração ou pressão alta" segue como coração.** O dado não diz qual dos dois era. A liberação por caixinha de quem já a tinha continua valendo.
- **Pressão controlada mais qualquer outro "sim" pausa,** inclusive dor em osso e articulação.
- O resto está em `revisoes/melhorias/m6/README.md`.

**Antes de ir para a `main`.** O Gustavo lê os textos de segurança (estão numa tabela só, no registro do lote) e guarda uma cópia dos dados em "Meus dados": a versão 10 não volta atrás.

**Verificação.** O resultado do `npm run verificar` da última rodada está no relato da sessão. As telas foram vistas num navegador de teste, não num celular.

**Rascunho de post.** "Meu app de treino perguntava: 'você tem problema no coração ou pressão alta?'. Quem respondia a verdade era barrado, e quem marcava uma caixinha passava. Separei as duas perguntas. Agora quem tem pressão alta responde se ela está controlada e se o médico limitou exercício. Se está tudo certo, treina, com quatro cuidados na tela. Não sou da área de saúde, e o app diz isso."

## Pacote D4: mais leve e sem o motor antigo (22 e 23/11/2026)

**De onde veio.** O último pacote da sessão de desenvolvimento 2: apagar o motor do Boneco que o app não usa desde 16/11, baixar o peso que ele deixou e tirar o engasgo da primeira volta de algumas animações. Feito em paralelo com o D3 (ok do Gustavo em 22/11), no ramo `claude/d4-mais-leve`, fora da `main`, à espera do ok dele. O registro completo, com as medidas, está em `revisoes/melhorias/d4/README.md`.

**O que mudou para quem usa.** Na tela, nada. O app baixa menos; o guia abre mesmo se o texto de outro exercício não baixar; e as três abduções deitadas deixam de engasgar na primeira volta.

| | Antes | Depois |
|---|---|---|
| Código que a boas-vindas baixa (kB comprimidos) | 246,2 | 237,5 |
| A tela do programa, para quem volta | 289,1 | 274,5 |
| O guia, ao abrir um exercício | 457,0, em 191 arquivos | 253,7, em 21 |
| O que a instalação guarda | 6.487 KiB | 5.185 KiB |
| Primeira volta das abduções deitadas (computador) | 1,3 s, 27 ms por pose | 0,14 a 0,24 s, até 2,2 ms por pose |
| O motor de antes no repositório | 105 arquivos e 3 linhas de base (2,6 MB) | nada; o ramo tem 49.589 linhas a menos |

Os limites do teste de peso desceram com a medida: o pacote inicial de 175 para 163 kB, a boas-vindas de 250 para 242, o programa de 290 para 279, e o guia ganhou o seu (260 kB, até 30 arquivos).

**A margem de 206 px virou teste.** No zoom de 200%, nada pode entrar na margem da página. O teste achou o "Fechar" das folhas empurrado para fora por títulos com palavra longa (no goblet, 55,6 px: o "Fechar" sai cortado) e o cartão "Pessoa" do estilo do Boneco apertado. Como esta rodada não mexe na tela, os casos de hoje ficaram como conhecidos no teste, com o máximo medido; o conserto é decisão do Gustavo.

![O "Fechar" das folhas e o cartão "Pessoa" a 206 px](revisoes/melhorias/d4/margem-206.png)

**Decisões técnicas da sessão, com o motivo**
- **As três linhas de base de antes saíram num commit só delas** (`ef3a193`): apagar gabarito pede o ok do Gustavo, e assim ele pode ser desfeito sozinho.
- **Os textos de fonte saem do pacote no build, não dos arquivos:** a conferência e os testes continuam lendo as fichas inteiras, e um teste compara o motor inteiro com o enxuto nas 171 animações.
- **Só as abduções deitadas ganharam a conta guardada:** nas outras quatro da lista de 16/11 a conta pesada muda a cada ponto do ciclo, e guardar o quadro inteiro mudaria o desenho entre os pontos guardados.
- **A margem com casos conhecidos**, em vez de consertar as telas nesta rodada.

**Decisões para o Gustavo.** Apagar as três linhas de base antigas; o "Fechar" das folhas e o estilo do Boneco a 200% de zoom (as opções estão no registro).

**Verificação.** `npm run check`, a regressão do motor (3 testes, sem diferença) e o `npm run conferir:animacao` (relatório idêntico ao guardado) rodaram aqui. O projeto "celular" dos testes de tela não rodou nesta rodada; os cenários de zoom de 200% com a margem rodaram por um roteiro fora do git, numa prévia na porta 4311. O `npm run verificar` fica para antes da junção.

**Rascunho de post.** "Apaguei quase 50 mil linhas do meu app de treino sem mudar nada na tela. Era o motor antigo do boneco que mostra os exercícios, aposentado desde que o novo ficou pronto, e os gabaritos dele. De carona, o app ficou mais leve: abrir o guia de um exercício baixava o texto de todos os 171; agora baixa só o dele, e o peso caiu de 457 para 254 kB. E um teste novo achou um defeito que ninguém tinha visto: com o zoom do celular no máximo, o botão de fechar de algumas janelas sai da tela."

## Os ajustes do treino que já têm medida: o pacote D3 (23/11/2026)

**De onde veio.** Três defeitos do programa medidos na sessão "treino para todos" e deixados para depois (`backlog.md`, pacote 5 e fechamento da etapa 2). Fora da `main`, no ramo `claude/d3-ajustes-do-treino`, à espera do ok do Gustavo. O pacote D4 corre ao mesmo tempo, noutra cópia. O registro inteiro está em `revisoes/melhorias/d3/README.md`.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Um exercício empacado | "Sem melhora" em todo treino, depois que empacava (17 de 48 treinos no simulador) | O aviso sai uma vez e só volta depois de outra janela parada: 8,4, 3,7 e 1,9 de 48 (iniciante, intermediário, avançado). O texto é o mesmo |
| Quem escolhe 3 grupos de foco ou mais (o Bruno: 4 grupos de cima, 4 × 70 min) | Pernas com 8 séries, o dia de pernas com 39 min | Pernas com 9, glúteos com 9, panturrilha com 8; o dia com 47 min. O foco não muda |
| Pernas sem equipamento, dor forte no ombro, 2 dias de 45 min | O dia mais longo com 51 a 54 min | 48 min (o mesmo treino, com menos séries) |

**Antes e depois medidos** (contra a `main`, a mesma régua e a mesma biblioteca)

| Medida | `main` | O ramo |
|---|---:|---:|
| População (680.625): programas sem nenhum defeito da régua, grade · ponderada | 91,0% · 97,1% | 92,6% · 98,2% |
| População: dia mais longo acima de 110% dos minutos | 22.415 | 10.064 |
| População: pares "grupo × defeito da régua" que sobem | | 0 (225 descem) |
| Grade de qualidade (911.625): dia acima de 110% | 35.365 | 15.817 |
| Grade de qualidade: suspeitos que sobem | | nenhum |
| Grade da régua (108.900): sem dor, sem defeito | 92,4% | 95,2% |
| Personas que mudam | | 2 de 12 (o Bruno e a Carla, item 2) |
| Revisão cega (12 pessoas fictícias, 6 revisores simulados) | | 4 melhoram de 0,7 a 1,3 ponto, 1 sobe 0,3, 7 iguais, nenhuma piora |

O que piora, e foi aceito: a nota "o foco não passa da mediana dos outros" em 100 programas (o degrau tira séries do foco para o dia caber); "o mesmo músculo com 3 séries diretas em dias seguidos" em 445 (as pernas do Bruno); e o cuidado "músculo abaixo da faixa com tempo sobrando" em 3 grupos (14 programas), que, conferido um a um, marca músculos que já estavam abaixo da faixa e não perdem série: o dia longo encurta e o dia típico cai abaixo de 85%.

**Decidido pela sessão, com o motivo e a medida**
- **Os ajustes que mudam programas ficam fora das comparações entre divisões e montagens.** O gerador escolhe como na `main` e só depois refaz o programa escolhido com eles. A 1ª versão do último degrau (já enviada, `57d3a86`) e a do item 2 (`2e38abb`) entravam nas comparações e trocavam a divisão de alguns casos com dor: 23 pares "grupo × defeito" subiam na população, e o dia fraco subia na grade de qualidade. A regra do pacote é que nenhum defeito piora; o conserto está em commit próprio, sem reescrever o que foi enviado.
- **Com folga na semana, o degrau não corta o foco abaixo do mínimo do nível** [opinião]: ali sobra tempo nos outros dias. Custa cerca de 860 programas que ficam com o dia longo (10.064 em vez de 9.200), entre eles a pessoa t5 da revisão cega, que a 1ª versão melhorava trocando a divisão. Está no backlog.
- **A revisão cega teve uma 2ª rodada,** com três revisores novos sem o repositório, porque a página de uma pessoa mudou depois da 1ª.
- **Os snapshots do Bruno e da Carla foram regravados** (`a277445`), com o motivo medido no commit; as outras 10 personas ficam iguais. O Gustavo vê o antes e o depois antes da junção.

**Para o Gustavo decidir.** A frase do aviso de "sem melhora" não mudou; o que muda é quando ela aparece. A frase nova de "Entenda o treino" para a regra: "O aviso aparece uma vez e só volta depois de outros tantos treinos parados."

**O que ficou de fora.** Os 15 itens que a conferência regra por regra deixou para o D3 não foram feitos; ficam como estão no backlog, com o critério do D3. Os apontamentos dos revisores também estão lá ("Do pacote D3").

**Verificação.** `npm run check` limpo (1.154 testes); `npm run test:cobertura` limpo, sem teste perto do limite de tempo; a auditoria inteira duas vezes (`npm run auditoria:verificar`): 39 arquivos idênticos nas duas rodadas, e a grade da régua dentro da linha de base. Os relatórios regenerados estão num commit próprio; como as cópias da `main` eram de antes dos consertos do D1, a diferença deles traz também esses consertos. `npm run verificar` e os testes de tela não rodaram nesta rodada (o outro pacote usava a máquina); nenhuma tela mudou.

**Rascunho de post.** "O meu app de treino tinha três defeitos medidos e guardados para depois. Corrigi os três, e a medida achou um quarto: a minha própria correção. Para o dia de pernas caber nos 45 minutos, o app passava a cortar séries; mas o corte entrava na hora de escolher a divisão da semana e, em uns poucos casos, trocava a divisão e criava um dia fraco. A regra do projeto é que nenhum defeito piora, nem em 1 programa de 680 mil. A correção ficou assim: o app escolhe a semana como antes e só depois ajusta as séries."

## Um motivo para voltar: feito no ramo, à espera das decisões do Gustavo (22/11/2026)

**De onde veio.** O lote M5 da análise crítica: nada trazia a pessoa de volta na primeira e na segunda semana. Feito no ramo `claude/m5-um-motivo-para-voltar`, a pedido do Gustavo, com o M4 ainda à espera do teste nos aparelhos. **Nada disto está na `main`.** O registro completo está em `revisoes/melhorias/m5/README.md`.

## O descanso avisa: feito nos ramos, à espera do teste nos aparelhos (22/11/2026)

**De onde veio.** O lote M4 da análise crítica. **Nada disto está na `main`:** o passo 1 está no ramo `claude/m4-o-descanso-avisa` (PR 5, rascunho) e o passo 2 no ramo `claude/m4-passo-2-aviso`. O lote só fecha com a tabela medida num Android e num iPhone, os quatro textos decididos pelo Gustavo e o ok dele. O registro completo, com as fontes conferidas e as decisões técnicas, está em `revisoes/melhorias/m4/README.md`.

**O que muda para quem usa**

| | Antes | Depois |
|---|---|---|
| Fim do treino | "A sua semana · 1 de 3" | "1º treino da semana. Faltam 2." e, com recorde, "Você subiu a carga em 2 exercícios e bateu 1 recorde." |
| Quem volta depois de alguns dias | nada, até os 14 dias | "Bom te ver de novo. Faz 9 dias do último treino, e a carga é a mesma." |
| Tela da semana | abria com a tabela de músculos | abre pelos treinos e pelas semanas com treino; a tabela foi para uma gaveta |
| O próximo treino | nada | "Quando é o próximo?" cria um compromisso na agenda do celular |
| Mostrar a semana | nada | "Mandar a minha semana": uma imagem só com a frequência, pelo compartilhar do celular |

![O fim do treino, depois](revisoes/melhorias/m5/fim-depois.png)
![O cartão da semana](revisoes/melhorias/m5/cartao-da-semana.png)

**Decisões técnicas, com o motivo**
- **A recepção conta a partir de 2 dias além do intervalo da rotina** (6 dias com 2 treinos por semana, 5 com 3, 4 com 4 ou mais), e não a partir de 3 para todos: com 3 treinos por semana, 3 dias é o intervalo de sempre.
- **"Semana seguida" só no cartão, e só da 2ª em diante.** No app continua "X das últimas 8 semanas com treino", que não zera.
- **Sem servidor:** o compromisso é um arquivo de calendário, e o cartão é desenhado no aparelho.

**À espera do Gustavo:** os textos do fim do treino e da recepção, o desenho do cartão, os textos da agenda e a frase do `CLAUDE.md` sobre recursos sociais. **Sem medida em aparelho:** o arquivo da agenda no iPhone e o compartilhar de verdade.

**Rascunho de post.** Fica para o fechamento do lote.

| Som no fim do descanso | três bipes gerados pelo site, que o iPhone cala no silencioso | os mesmos três bipes num arquivo de som, que o iPhone não cala (a confirmar no aparelho) |
| Hora do fim | não aparecia | "Descanso até 17:28" |
| Quem sai do app ou bloqueia a tela no descanso | não era avisado | recebe "Hora da próxima série", se ligou o aviso |
| O que sai do aparelho | só a foto, se usada | também, para quem liga o aviso e só ao sair do app no descanso: o endereço de aviso do celular e o tempo que falta |

![A tela do descanso com a hora do fim](revisoes/melhorias/m4/descanso-ate.png)
![O pedido de aviso](revisoes/melhorias/m4/pedido-de-aviso.png)

**Feito pelo Gustavo em 22/11:** as três chaves na Vercel e a proteção por login dos endereços de teste desligada. Conferido no endereço de teste: a fila gratuita aceita marcar e desfazer.

**O que escapou e virou item da lista.** A função do servidor quebrava ao iniciar na Vercel (o jeito de importar a biblioteca `web-push`), com tipos, testes e `npm run verificar` passando. Apareceu numa chamada ao endereço de teste. Agora há um teste que carrega cada função no Node, como a Vercel (item 15 de `verificacao/lista.md`).

**O que ninguém mediu ainda.** Se o som novo toca num iPhone; se ele para a música de quem treina de fone; se o aviso chega com som e vibração em cada celular. É a tabela do README.

**Rascunho de post.** Fica para o fechamento do lote, com a tabela medida.


## O descanso avisa, um motivo para voltar, e o fim da fila (23/11/2026)

**De onde veio.** Os lotes M4 e M5 da análise crítica estavam feitos desde 22/11, fora da `main`, à espera de nove decisões de texto e do ok. Em 23/11 o Gustavo pediu: "quero encerrar por completo o que falta para finalizarmos essa versão inicial, faça tudo que falta". As decisões foram aplicadas como estavam propostas (a lista está no fechamento de `revisoes/melhorias/m4/README.md` e de `m5/README.md`; ele pode vetar qualquer uma).

## Os 15 itens da conferência regra por regra que ficaram para o D3 (23/11/2026)

O Gustavo pediu, em 23/11, para "fazer tudo que falta" para fechar a versão inicial. Esta rodada pegou os 15 apontamentos do gerador que a conferência regra por regra (pacote D1) deixou para o D3, com o critério do D3: reproduzir o exemplo do conferente, escrever a regra antes do código, prender o defeito num teste, consertar e medir antes e depois (as personas, a grade da régua e a população de 680.625 programas, cada item ligado e desligado). Nenhum par "grupo × defeito da régua" pode piorar, nem em 1 programa. No ramo `claude/d3-conferencia`, fora da `main`, à espera da verificação completa e do ok do Gustavo. O registro inteiro, item por item, está em `revisoes/melhorias/d3-conferencia/README.md`.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Fim do descanso | três bipes gerados pela página (calados pelo silencioso do iPhone) | um som de arquivo, e a hora do fim na tela ("Descanso até 17:28") |
| Sair do app no descanso | nada avisava | aviso do celular, se a pessoa ligar ("Avisar"; desligado até as chaves estarem na Vercel) |
| Fim do treino | "A sua semana · 1 de 3" | "1º treino da semana. Faltam 2." e o que melhorou |
| Quem volta depois de alguns dias | nada antes de 14 dias | "Bom te ver de novo. Faz 9 dias do último treino, e a carga é a mesma." |
| Tela da semana | abria com a tabela de séries | abre pelas semanas com treino; a tabela foi para uma gaveta |
| Próximo treino | nada | "Pôr na agenda" (compromisso com lembrete, sem servidor) |
| Mostrar a semana | nada | "Mandar a minha semana": uma imagem só com a frequência |
| Letra em 200% | o "Fechar" de algumas folhas e o cartão "Pessoa" passavam da tela | ficam dentro |

**A privacidade mudou de letra.** Com o aviso ligado, o endereço de aviso do celular e o tempo que falta vão ao servidor e a uma fila da Upstash (EUA), só até o aviso sair. Nada de treino nem de saúde. A regra `privacidade.aviso-descanso`, os termos, a frase curta de "Meus dados" e o `CLAUDE.md` dizem isso.

**O que não dá para conferir daqui.** Se o som e o aviso chegam num celular de verdade, e se a agenda e o compartilhar abrem no iPhone. O passo a passo está em `roteiro-gente-de-verdade.md`, junto com o teste das cinco pessoas.

**Verificação.** O resultado do `npm run verificar` da junção está no relato da sessão.

**Rascunho de post.** "Meu app de treino avisava o fim do descanso com três bipes que o iPhone calava no silencioso. Agora é um som de arquivo, a tela diz a hora do fim, e quem sai do app pode receber um aviso do celular. E o fim do treino virou uma frase: '2º treino da semana. Falta 1.'"

| Sem banco inclinável, 5 ou 6 dias de 30 min | O dia de Empurrar saía com crucifixo, elevação e tríceps, sem supino nem flexão | O dia tem o supino (ou a flexão), quando isso não custa tempo nem um dia fraco |
| Iniciante que diz "parei há umas 2 semanas" | Só 1 repetição de reserva a mais na 1ª vez de cada dia; programa completo e superséries desde a semana 1 | A fase de aprendizado: 2 semanas com mais reserva, 3/4 das séries, sem supersérie |
| Iniciante que volta de 3 semanas ou mais parado | Supersérie já nas semanas 1 e 2 da volta | Supersérie só a partir da 3ª semana |
| Quem disse no cadastro "parei há umas 2 semanas" e troca a rotina meses depois | 1 repetição de reserva a mais em todos os dias novos | Nada: o +1 vale na 1ª volta pelo programa |
| Sem nada para puxar (só o banco, por exemplo), na tela da rotina | "Recomendada" numa divisão que o programa não usa; com 6 dias, o aviso mandava escolher uma opção que a tela não tem | A etiqueta na mesma divisão do programa; com 6 dias, o aviso manda tocar em "Deixar o app escolher" |

**Os 15, em resumo**

| Ficou | Itens |
|---|---|
| Entraram | 1 (o 2º empurrar, na 3ª tentativa), 13 (a fase de aprendizado), 14 (o +1 da pausa), 15 (a etiqueta da rotina), e metade do 12 (a supersérie do iniciante na volta) |
| Reduzido pelo item 1 | 6 (o aviso que culpa a dor por um dia fraco que já existia: 81 → 39) |
| Tentados, medidos e saíram | 2 (tríceps acima da cabeça com 30 min), 4 (a polia como estável), 5 (a panturrilha no chão), 7 (a adução por último), 8 (o foco abaixo do mínimo no corte), 10 (a coxa na distribuição), 11 (a trava do iniciante nos dias com vaga vazia) |
| Decisão do Gustavo | 3 (2 exercícios de tríceps: duas regras dizem coisas diferentes), 9 (o máximo de séries do nível: limite de verdade ou só o alvo do tempo que sobra) |

Cada item que saiu resolvia o caso apontado, mas piorava algum defeito em algum grupo de programas: o tríceps punha o dia acima do tempo em 208 programas; o corte que poupa o foco, em 1.390; a panturrilha e a coxa deixavam o foco abaixo da meta com tempo sobrando; a adução fazia subir algum defeito em 12 grupos, de 1 a 3 programas cada; a polia, dois cuidados do retrato (+10 e +6), sem melhorar nenhuma medida. A regra de cada um registra a medida.

**Antes e depois medidos** (o ramo contra a `main`, a mesma régua e a mesma biblioteca)

| Medida | `main` | O ramo |
|---|---:|---:|
| População (680.625): programas sem nenhum defeito da régua, grade · ponderada | 92,6% · 98,18% | 93,1% · 98,48% |
| População: dia com menos de 3 exercícios ou sem multiarticular | 28.394 | 24.858 |
| População: dia mais longo acima de 110% dos minutos | 10.064 | 10.056 |
| População: pares "grupo × defeito da régua" que sobem | | 0 (82 descem) |
| Grade da régua com a divisão escolhida (39.600): dia fraco | 4.950 | 4.656 |
| Grade de qualidade (911.625): dia fraco · suspeitos que sobem | 40.427 · | 36.290 · nenhum |
| Grade da régua (108.900): sem dor, sem defeito | 95,2% | 96,1% |
| Personas que mudam | | nenhuma das 12 |

O que piora, e foi aceito: a nota "o foco não passa da mediana dos outros" em 4 programas, e o cuidado "músculo abaixo da faixa com tempo sobrando" em 27 (55 pares grupo × cuidado, de 1 a 30 programas cada): é a troca de divisão pela dor que deixa de acontecer quando o dia de Empurrar deixa de ser fraco. Não foi conferido caso a caso.

**Decidido pela sessão, com o motivo e a medida**
- **O 2º empurrar só vale se não custar, e a comparação é no programa pronto.** A 1ª versão tirava o dia fraco de 3.555 programas, mas punha o dia acima de 110% em 28 a mais: o dia de Empurrar que deixa de ser fraco também deixa de pedir a troca de divisão pela dor, e a divisão de corpo todo, a de antes, era a que cabia no tempo. Uma trava na montagem não pegou o caso (34 a mais); a comparação no programa pronto pegou (nenhum grupo pior).
- **O iniciante com pausa de 2 semanas recebe a fase de aprendizado** [opinião]: das duas proteções, é a mais cautelosa. Com 3 semanas ou mais, segue a readaptação, mais leve na semana 1.
- **Os itens que saíram foram revertidos em commits próprios,** com a medida na mensagem e na regra; os que foram medidos antes do commit (2, 8, 10) estão só no registro.

**Textos de tela novos:** na rotina, quando nada puxa, "Por que é a recomendada: sem exercício de puxar no seu equipamento, os dias de puxar das outras ficariam com outros músculos."; no aviso de 6 dias, "Para trocar, toque em “Deixar o app escolher” na rotina."; e a frase de `divisao.sem-puxar` em "Entenda o treino".

**Verificação.** O agente foi parado no meio da 2ª rodada da auditoria (23/11/2026, a pedido do Gustavo); a medida acima é a da 1ª rodada, conferida contra a `main` pela sessão principal. A junção passou pelo `npm run verificar` antes de ir à `main`.

**Rascunho de post.** "Peguei 15 defeitos que uma conferência apontou no gerador de treinos e tentei consertar todos. Entraram quatro e meio. Os outros consertavam o caso apontado e estragavam outros: pôr o tríceps em todo programa de 30 minutos deixava 208 treinos acima do tempo; poupar o foco no corte deixava 1.390. O que mais ensinou foi o que entrou: botar o supino de volta no dia de empurrar parecia óbvio, mas, em 28 casos, desfazia uma troca de divisão que fazia o treino caber. Agora o app só aceita a correção quando ela não custa nada."

## Peso livre (26/11/2026)

**De onde veio.** Pedido do Gustavo: "não quero que ele trave em um limite ou pule números; tem treinos que faço com 9, que não aparece, e com 35, que passa do limite".

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Halteres "de 2 a 30, de 2 em 2" | só os pesos da lista | a lista e "Outro peso…", que aceita qualquer valor (9, 35, 22,5) |
| Peso registrado fora da lista | a sugestão o arredondava para a lista | conta como peso que a pessoa tem, naquele exercício e naquele local |
| Menos e mais depois de digitar | — | andam a partir do valor digitado (de 9, o menos vai para 8) |
| Máquina com placas | o mais parava no número de placas guardado | sem trava |

**Decisão técnica.** Sem versão nova do estado guardado: o peso digitado fica na própria série, e a lista é montada somando a do equipamento com os pesos já registrados (regra `progressao.incremento.halteres`). Um peso registrado na academia não aparece em casa.

**Não dá para conferir daqui:** se o teclado do iPhone deixa digitar vírgula nesse campo (o navegador de teste só aceita ponto).

## Corrigir uma série marcada errado (26/11/2026)

**De onde veio.** Pedido do Gustavo: "várias vezes marquei errado e não consegui corrigir". Antes, só dava para desfazer a última série (por 5 s, ou em "Mais opções"), e depois do treino só dava para apagar o treino inteiro.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Durante o treino | só a última série, e só desfazer | qualquer série de "Séries feitas" abre "Corrigir a Nª série": carga, repetições e quantas sobraram, ou "Apagar esta série" (com confirmação) |
| Depois do treino | só apagar o último treino inteiro | na evolução do exercício (Semana → o exercício), cada treino abre as séries daquele dia, cada uma com "Corrigir" |
| Sugestão da próxima série | — | sai do valor corrigido |

A nota de dor, as quedas do drop set e a marca de "acertando o peso" ficam na série corrigida; ao apagar uma série, a nota de dor dela passa para a série que fica. Sem versão nova do estado guardado. Regra: `registro.treino-feito`.

## A dor não se perde de um treino para o outro (28/12/2026)

**De onde veio.** Uma conferência do app inteiro com pessoas fictícias. O app parava o exercício na hora certa e esquecia no treino seguinte. Com dor acima de 5, a tela mostrava "Hoje: mesma carga" (a regra já mandava indicar a alternativa). Com formigamento, pontada ou estalo, que não têm nota, a dupla progressão seguia como se nada tivesse acontecido: podia subir a carga, e o fim do treino comemorava "Você subiu a carga".

**O que mudou para quem usa**

| Situação | Antes | Depois |
|---|---|---|
| Dor acima de 5 no treino passado | "Hoje: mesma carga" | o aviso, "Ver alternativas" e "Estou sem sintoma: fazer mais leve" |
| Formigamento, pontada ou estalo no treino passado | mesma carga, ou mais | igual ao de cima |
| Sem sintoma e quer voltar | — | carga 10 a 20% menor (8 kg depois de 10 kg), que não sobe no mesmo treino |
| Não há carga menor | "mesma carga" | "Não há carga menor aqui: encurte a amplitude ou desacelere." |
| Fim do treino em que parou | "Você subiu a carga", quando era o caso | o exercício não ganha marca, e a próxima vez diz "Trocar" |
| Fez de novo sem parar | — | o aviso acaba |

![O exercício no treino seguinte: antes, depois e a volta mais leve](revisoes/dor-no-treino-seguinte/celular.png)

**Decisões.** O texto do aviso foi aprovado pelo Gustavo em 28/12/2026. Sem versão nova do estado guardado: o app já guardava que o exercício tinha sido encerrado, só não lia. A parada vale em qualquer local, mesmo na máquina, em que a carga é de cada local. Regras: `seguranca.dor.escala` e `seguranca.alerta.musculoesqueletico` (consenso).

**A revisão independente achou mais dois defeitos graves** (quem revisou não escreveu o código), consertados aqui com um teste cada: trocar pela alternativa antes da 1ª série apagava a parada, e a carga da volta partia da 1ª série, e não daquela em que doeu. Na segunda rodada, ela achou que a carga ainda podia voltar à da parada em três casos: dor numa série e sinal noutra mais leve, exercício repetido no mesmo treino e fim da calibração. Também vieram dela: uma nota baixa sem fazer série não encerra o aviso; com o exercício repetido no mesmo treino, vale a parada; na volta de uma pausa longa, vale a carga mais leve das duas regras; o sinal de dormência entre as pernas marca o exercício; e um treino só com uma parada é guardado, em vez de oferecer o descarte.

**Aprovado pelo Gustavo em 28/12/2026:** os dois textos novos. "Hoje, pule este exercício.", no lugar de "Hoje, use a alternativa.", quando não há alternativa possível; e "Hoje a carga não sobe. Mantenha.", na volta depois de uma parada.

**Por que os testes não pegaram.** Havia teste da regra (a função devolvia "interromper") e da parada, mas nenhum abria o treino seguinte. Virou o item 17 da lista de verificação.

## Carga com motivo (28/12/2026)

**De onde veio.** O Gustavo escolheu esta entrega na sessão de ideias e aprovou os exemplos, as telas e as duas regras antes do código (`revisoes/carga-com-motivo`). A tela dizia "Hoje: mesma carga" quase todo dia, sem dizer o que buscar, e o app subia a carga cedo demais quando o peso seguinte estava longe.

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Fez 10, 9, 8 com 10 kg | "Hoje: mesma carga" | "Hoje: 10 kg. Busque 10, 10, 8." e "Última vez: 10, 9, 8." |
| O número já preenchido | o da última série do treino passado, em todas | o da mesma série na última vez |
| O peso seguinte está longe (5 para 6 kg) | subia com 12 na 1ª série | sobe com 14, e a tela diz quantas faltam |
| Para sempre com 3, 4 ou mais sobrando | a carga nunca subia | sobe, menos depois de dor, na volta de pausa e nas semanas que pedem mais reserva |
| Fim do treino | uma lista de recordes e "Manter" em cada exercício | uma frase com a melhor mudança do dia, e a lista só com o que muda |

![A meta, o peso seguinte longe, a carga que subiu e o fim do treino](revisoes/carga-com-motivo/feito-celular.png)

**Medido** (simulação com 960 pessoas de mentira, 32 treinos cada; `npm run auditoria:salto`): entre quem para com 1 sobrando, as sugestões que saíram pesadas demais caem de 1.400 para 488. O preço: mais gente passa os 32 treinos sem subir (231 para 458), quase toda sem força para o peso seguinte. Metade das subidas com salto grande ainda falha.

**Decisões**
- Regra A, o peso seguinte precisa caber (`progressao.salto-grande`), e regra B, sobrar demais não impede de subir (`progressao.subir`, `progressao.carga-leve`): consenso, escolhas do projeto testadas em simulação.
- A meta fica só no texto. Preencher com ela registraria repetição que ninguém fez.
- Um exercício com dor de 3 ou mais não vira notícia no fim do treino, mesmo que a carga tenha subido.
- Um treino encerrado por um sinal de alerta não mostra carga para a próxima vez.
- Sem versão nova do estado guardado: tudo sai do histórico que já existia. O programa gerado não muda.

**A revisão independente achou três defeitos graves**, consertados com um teste cada: a meta sumia para sempre depois de uma pausa, a tela pedia mais repetições com dor anotada no mesmo treino, e a regra B contava treinos que não podia (dor, semana leve, alerta, volta de pausa). Também veio dela o teste que faz o que a tela promete, em 6.000 históricos sorteados, e confere se a carga sobe mesmo. Na segunda rodada, ela achou um quarto, que já existia antes: a dor anotada na semana leve era esquecida no fim dela, e a carga subia. A lista inteira está em `revisoes/carga-com-motivo`.

**Peso do app.** O código da meta e da notícia fica fora do pacote inicial: a primeira versão passava do limite por 0,6 kB (`tests/e2e/orcamento.spec.ts`), e os limites não mudaram.

## A dupla conduzida (31/12/2026)

**De onde veio.** Quando o treino não cabe no tempo, o programa junta dois exercícios: faz um, faz o outro, descansa. A tela não conduzia isso e mandava descansar depois de cada série. Entre 14.482 programas de pessoas fictícias, 39% das pessoas têm dupla em algum dia, e 32% desses dias passavam mais de 10% do tempo pedido. O Gustavo aprovou as telas, os exemplos e as duas regras antes do código (`revisoes/dupla-conduzida`).

**O que mudou para quem usa**

| | Antes | Depois |
|---|---|---|
| Salvou a 1ª série do 1º | descanso inteiro | o 2º exercício já na tela, sem descanso |
| Fechou a rodada | — | um descanso, e "rodada 2 de 3" |
| Um tem mais séries | — | as que sobram vão sozinhas |
| Aparelho ocupado | — | "Fazer separado", só neste treino |
| Nunca fez um dos dois | — | hoje, um de cada vez |
| Dor no meio da dupla | anotada no exercício aberto | "Em qual dos dois?" |
| Lista do programa | "bi-set", escondido na folha | os dois juntos: "Dupla · faça os dois e descanse" |

![A dupla no celular](revisoes/dupla-conduzida/feito-celular.png)

**Decisões**
- Regras `tempo.superserie.primeira-vez` e `seguranca.dor.dupla`: consenso, escolhas do projeto, sem estudo que as teste. `tempo.superserie` continua com o selo moderada.
- A pergunta "Em qual dos dois?" vem depois do sintoma. O que encerra o treino encerra com um toque.
- Quem fecha a pergunta sem responder, ou sai do app, tem a dor anotada nos dois: ela é guardada no toque, e a resposta tira do outro.
- O programa gerado e o formato dos dados guardados não mudam. O que foi separado ou pulado vale só enquanto a aba do treino está aberta.
- O tempo a menos é estimado pelo modelo do app, e não cronometrado. O preço da dupla é mais cansaço (`zhang2025`).

**A revisão independente achou um defeito grave:** quem saía da tela com a pergunta "Em qual dos dois?" aberta perdia a dor, e o treino seguinte pedia mais repetições. Achou também que "Desfazer a última série" podia tirar a série errada e que, com os dois encerrados, só um ganhava a oferta de alternativa. Todos foram consertados com um teste cada. Em 60.000 treinos sorteados, ela não achou laço, queda nem exercício escondido. A segunda rodada, com outro revisor, não achou nada grave; o achado médio foi o toque duplo no sintoma, que respondia a pergunta sozinho.

## A cópia segura (31/12/2026)

**De onde veio.** Os treinos moram só no aparelho, e a cópia era um arquivo baixado no mesmo aparelho: perdeu o celular, perdeu os dois. O Gustavo escolheu o caminho sem conta e sem gasto (`revisoes/copia-segura`).

**O que mudou para quem usa.** No fim do treino, em "Meus dados" e no lembrete do início, "Guardar uma cópia" abre o compartilhar do celular, e a pessoa manda o arquivo para o próprio Drive, iCloud ou WhatsApp. Ao trazer uma cópia, a tela mostra a data e quantos treinos ela tem antes de trocar os dados.

![A cópia no celular](revisoes/copia-segura/feito-celular.png)

**Decisões.** O arquivo mandado é um `.txt`, porque o navegador não compartilha `.json`. A data da última cópia só muda se a cópia saiu. O formato dos dados guardados não muda.

**A revisão independente** não achou nada grave; os quatro achados médios foram consertados. Falta testar num iPhone e num Android de verdade.

**Rascunho de post.** "Meu app de treino não tem login nem nuvem. Aí veio a pergunta: e se o celular sumir? A resposta foi usar o que a pessoa já tem: no fim do treino, um toque manda a cópia para o Drive ou o WhatsApp dela. Nenhum servidor meu vê o arquivo."

## A segurança do treino (31/12/2026)

**De onde veio.** As avaliações de 31/12 acharam cinco lugares em que o app dizia uma coisa e fazia outra: pedia esforço moderado a quem tem pressão alta e prescrevia série até a falha; dizia que a nota de dor corrigida valia, e não valia. O Gustavo aprovou as nove mudanças com antes e depois (`revisoes/seguranca-do-treino`).

**O que mudou para quem usa.** Com dor de 3 a 5, a próxima série já vem mais leve. A nota errada se desfaz. Os sinais do coração são um botão só, no topo de "Senti algo". Quem volta de uma pausa não pula mais a semana leve. Com pressão alta controlada, o treino nunca pede menos de 2 sobrando.

![A segurança no celular](revisoes/seguranca-do-treino/feito-celular.png)

**Decisões.** O cuidado da pressão alta vale na leitura do programa, sem mudar o que está guardado. As regras novas são consenso, e nenhum profissional de saúde revisou os textos.

**Rascunho de post.** "Meu app de treino pedia para anotar a dor e, na série seguinte, sugeria a mesma carga. Agora ele já abre com menos peso. Regra de segurança que mora só num aviso não é regra."

## O treino não tropeça (01/01/2027)

**De onde veio.** A avaliação de fluidez mediu 14 tropeços durante o treino, e o histórico mostrava máquinas anotadas em quilo num campo que pedia o número da placa. O Gustavo aprovou as cinco mudanças nos dados guardados (`revisoes/nao-tropeca`).

**O que mudou para quem usa.** As máquinas passam a ser em quilo, de 5 em 5. "Quantas ainda conseguiria?" pode ficar em branco. Dá para trocar um exercício para sempre. O treino acaba na última série, e não no toque em "Terminar". Se o app fecha no meio, voltam a série preenchida, o exercício aberto e o relógio. O "voltar" do celular fecha a folha em vez de sair do treino.

![As telas novas no celular](revisoes/nao-tropeca/feito-celular.png)

**Decisões.** Nenhum treino antigo muda sem a pessoa dizer quais números eram quilo. O passo de 5 kg é escolha do projeto, sem estudo. A versão nova do app entra só fora do treino, e espera a tela assentar: pedida na hora, a troca falhava em 1 de cada 5 testes.

**Rascunho de post.** "O campo pedia o número da placa. A pessoa anotava quilo. Com dor, o app baixava de 45 para 44 e achava que tinha ajudado. O defeito não estava na conta, estava na pergunta."


---

## O visual novo, parte A: o treino (01/01/2027)

**De onde veio.** O Gustavo recusou quatro mudanças suaves de visual e achou cinco protótipos criativos, mas pouco práticos. O sexto, a "Ficha de treino", foi aprovado depois de cinco versões. Esta parte leva ao app o início, a série, o descanso, a dupla e o fim (`revisoes/visual-novo`).

**O que mudou para quem usa.** Cada grupo muscular tem uma cor. O peso e as repetições são dois números grandes, e um toque abre todas as opções. "Quantas ainda conseguiria?" passou para o descanso. Antes de começar, dá para trocar um exercício, fazer primeiro ou não fazer hoje. No treino, a lista inteira fica a um toque, e o aparelho ocupado vai para o fim dela. Dá para escolher cores claras ou escuras.

![As telas do treino no celular](revisoes/visual-novo/feito-celular.png)

**Decisões.** Os textos de saúde não mudaram uma palavra, nem o formato dos dados. A cor nunca é o único sinal. O Boneco continua o mesmo, num componente fácil de trocar pela versão 3D.

**Rascunho de post.** "Mostrei cinco visuais criativos. Nota dez, e nenhum servia para quem está com o halter na mão. O que foi para o app responde a três perguntas: qual exercício, quanto pegar, como mudar."

---

## A pessoa em 3D (01/01/2027)

**De onde veio.** O Gustavo não queria mais animação no estilo antigo e pediu a melhor versão possível. Depois de três protótipos, escolheu a pessoa em 3D com o músculo aceso, e os 171 exercícios passaram por seis revisores e uma conferência por medida (`animacao-3d.md`, `revisoes/boneco-3d`).

**O que mudou para quem usa.** A série, o guia e as listas mostram uma pessoa em 3D, que gira com o dedo. Em "Músculos", o corpo aparece por dentro, com o músculo do exercício aceso. Quem preferir o Boneco escolhe em "Meus dados".

![A pessoa em 3D no celular](revisoes/boneco-3d/feito-celular.png)

**Decisões.** O movimento continua saindo do motor de regras: o 3D só o veste. Tudo é calculado antes, e o celular só mistura posições vizinhas. Onde o 3D não roda, fica o desenho de antes.

**Rascunho de post.** "Troquei o boneco do meu app por uma pessoa em 3D. O teste mais simples foi o que mais ajudou: em 58 exercícios, a aba de erros mostrava o movimento certo. Bonito e errado passa fácil pelo olho; por um teste, não."

---

## O visual novo, parte B: a semana e o progresso (01/01/2027)

**De onde veio.** Segunda parte da "Ficha de treino". O Gustavo achou sem graça a semana que só empilhava barras, e aprovou o corpo que enche de cor (`revisoes/visual-novo`).

**O que mudou para quem usa.** A semana é um corpo de frente e de costas: cada série enche o músculo, até a meta. Um toque no dia ou no músculo explica o que foi feito e o que falta. A evolução mostra os últimos treinos em degraus. A aba "Exercícios" reúne os 171, com busca.

![A semana, a evolução e os exercícios no celular](revisoes/visual-novo/feito-parte-b.png)

**Decisões.** Nenhuma conta mudou: é o mesmo número de séries, desenhado. Os números continuam escritos, porque cor sozinha não informa todo mundo.

**Rascunho de post.** "A tela da semana tinha dez barras, e ninguém lê dez barras. Virou um corpo que enche de cor. Em um segundo, dá para ver que faltou ombro."

## O visual novo, parte C: o cadastro e os ajustes (01/01/2027)

**De onde veio.** Última parte da "Ficha de treino". O Gustavo disse que a tela "Eu" estava básica e difícil de navegar (`revisoes/visual-novo`).

**O que mudou para quem usa.** O cadastro pergunta uma coisa por vez, com botões grandes, e termina em "Seu treino está pronto", com o corpo que o programa trabalha. "Meus dados" virou "Ajustes": cada bloco já mostra a escolha de hoje e abre direto na pergunta. "O que evitar" ganhou desenho.

![O cadastro, os ajustes e o que evitar no celular](revisoes/visual-novo/feito-parte-c.png)

**Decisões.** Nenhuma regra e nenhuma pergunta de saúde mudou.

**Rascunho de post.** "A tela de ajustes escondia as respostas: era preciso abrir cada linha para lembrar o que você tinha escolhido. Agora a resposta é o botão."

## As séries da volta e o tempo do treino (01/01/2027)

**De onde veio.** O Gustavo viu quase tudo com 2 séries, às vezes 1, e fez um treino em menos tempo que o previsto. As séries vinham da volta de pausa, que cortava pela metade cada exercício. O ajuste do tempo parava em 10% para menos (`revisoes/series-e-tempo`).

**O que mudou para quem usa.** Quem já treinava volta de uma pausa com pelo menos 2 séries por exercício. A tela diz que a semana leve é mais curta de propósito e quando ela acaba. O tempo aparece como uma faixa até o app conhecer o ritmo da pessoa, e o ajuste vai até 40% para menos sem acrescentar exercícios.

![A volta leve e o tempo no celular](revisoes/series-e-tempo/feito-celular.png)

**Decisões.** O programa completo não muda. O iniciante também não: quase todo o programa dele é de 2 séries, e a volta deixaria de ser leve. O mínimo de 2 na volta é consenso, sem estudo que o teste.

**Rascunho de post.** "Meu app previa o tempo do treino com um número exato. Comparei a conta com dois estudos: num deu 5 minutos a mais, no outro, 10 a menos. Agora ele mostra uma faixa até aprender o seu ritmo."

## Treinar em duas academias (01/01/2027)

**De onde veio.** O Gustavo treina ora na academia do prédio, ora na do bairro, e achava que precisava escolher uma. O app já alternava desde novembro, mas só para quem achasse "Meus locais". E o programa montado pelo prédio quase não usava os aparelhos da academia (`revisoes/duas-academias`).

**O que mudou para quem usa.** O cadastro pergunta se a pessoa treina em mais algum lugar, e a tela do treino tem "Treinar em outro lugar". O segundo lugar se cadastra em poucos toques. Se ele for mais completo, o app sugere montar o treino por ele, e no outro troca o que faltar. A semana, o histórico e as cargas continuam.

![O treino em duas academias, no celular](revisoes/duas-academias/telas-celular.png)

**Decisões.** Um programa só, escolha do Gustavo: com dois, cada lugar teria a sua fila, e um músculo poderia se repetir ou ficar de fora. A base só muda com o toque da pessoa. Os dados guardados não mudam de formato.

**Rascunho de post.** "Meu app já deixava alternar entre duas academias. Eu mesmo, que uso todo dia, não sabia. Função que ninguém acha não existe."

## O começo do app, do zero (01/01/2027)

**De onde veio.** O Gustavo pediu para refazer por completo a abertura, as perguntas de saúde e o cadastro. Recusou o primeiro desenho, feito de cartões, e aprovou o terceiro (`revisoes/abertura`).

**O que mudou para quem usa.** O começo virou um palco escuro, com a pessoa em 3D que muda a cada resposta: uma pessoa a mais por dia de treino, um arco por faixa de minutos, o músculo que acende quando você escolhe a prioridade, o aparelho do lugar onde você treina. Há uma pergunta por tela, e o "voltar" do celular volta uma pergunta. As condições de saúde cabem numa tela só.

![O começo do app no celular](revisoes/abertura/feito-celular.png)

**Decisões.** As imagens são folhas de quadros prontas, sem carregar o motor 3D antes da primeira pergunta. Nenhuma regra de treino, pergunta de saúde ou formato de dado mudou.

**Rascunho de post.** "Refiz a primeira tela do meu app três vezes. Na que ficou, saíram três frases, e ninguém deve sentir falta delas."

## A pessoa em 3D que congelava (01/01/2027)

A conferência do GitHub do PR 19 deu quatro falhas, numa máquina mais lenta que o normal.

- **Três eram um defeito de verdade, da entrega do 3D.** Ao fechar "Como fazer", o palco muda de lugar. Se o aparelho engasga, "saiu da tela" e "voltou" chegam juntos, e o app lia só o primeiro: a pessoa ficava parada, só com a imagem. Visto aqui em 1 de 14 tentativas com o computador freado. Agora vale o último aviso, também nos dois lugares do desenho antigo, e há um teste que força o caso.
- **A quarta é o cartão da semana.** A imagem ficou por mais de 5 s sem sair. Não consegui repetir (32 tentativas, 12 delas com a máquina sobrecarregada). O único passo que podia esperar era o `toBlob`, que o navegador deixa para quando está ocioso. Agora a imagem sai na hora do toque. A causa é provável, não provada.

## Logo novo, o lugar de hoje mais discreto e a pessoa em 3D mais nítida (01/01/2027)

Três pedidos do Gustavo, feitos depois de ver o começo novo no ar.

- **Logo.** A pessoa em 3D de costas, na barra, com as costas, os ombros e os braços acesos. Ele recusou os três primeiros (pessoa em formas chapadas, um T de peças e um halter) e escolheu este entre três da segunda rodada. É o mesmo corpo e o mesmo movimento do app, fotografado em 1.400 pontos. Os tamanhos saem de `scripts/icone/icones.py`; a foto e o programa que a tira ficam nos arquivos do projeto, em `logo/final/`.
- **Onde vou treinar hoje.** Com dois lugares, a pergunta ocupava o alto da tela com título, botões, caixa de trocas e link. Agora é uma linha pequena, com o nome do lugar e quantas trocas ele pede ("Prédio, 2 trocas"). Um toque abre os lugares, as trocas e "Meus locais". Trocar de lugar passou de um para dois toques, em troca de o treino ficar à vista.
- **Nitidez no celular.** A pessoa em 3D tinha um teto de 2 pontos por ponto de tela, e os celulares têm cerca de 3. Além disso, doze quadros lentos, comuns ao abrir a tela, baixavam a nitidez pelo resto do uso. Agora ela nasce na resolução da tela, e perde nitidez por degraus só se a lentidão durar (`src/engine/tresd/nitidez.ts`). Falta conferir num celular de verdade: mais pontos pedem mais da placa de vídeo. A revisão por quem não escreveu o código pegou que a primeira versão quase não aliviava os celulares fracos, e que uma folha nova na abertura sairia embaralhada para quem tinha a antiga guardada; a folha ficou a de antes.

## Não perder o treino (01/01/2027)

**De onde veio.** O Gustavo "perdeu, entre aspas" o treino dele numa atualização. Nos testes, atualizar não apagou nada: 500 cadastros fictícios de 100 versões antigas abriram iguais. Mas havia três jeitos de perder algo sem volta: "Atualizar" o programa, trazer uma cópia antiga, e o dado que o app não conseguia ler (`revisoes/nao-perder-treino`).

**O que mudou para quem usa.** O app guarda sozinho, no próprio aparelho, como tudo estava antes de cada troca. Em Ajustes, "Voltar a como estava" traz de volta o programa de antes ou os dados inteiros. Se o app abrir vazio e houver treinos na reserva, a primeira tela avisa.

![As telas no celular](revisoes/nao-perder-treino/telas-celular.png)

**Decisões.** Nada sai do aparelho, e o formato dos dados não muda. Ao voltar, os treinos feitos depois ficam, e das respostas de saúde vale a mais cautelosa.

**Rascunho de post.** "Um usuário perdeu o treino no meu app. O usuário era eu. Agora, antes de trocar qualquer coisa, o app guarda como estava."

## Traga o treino que você já faz (01/01/2027)

**De onde veio.** O Gustavo pediu que quem já tem um treino possa cadastrá-lo do jeito mais fácil e saber se ele está bom, antes de o app propor outro (`revisoes/trazer-o-meu-treino`).

**O que mudou para quem usa.** A pessoa escreve, cola ou dita o treino ("supino 4x10, terça pernas…"). O app mostra o que entendeu, pergunta o que ficou em dúvida e diz quais músculos estão sem séries, o que poria e onde sobra. Ela liga ou desliga cada ajuste e segue com o treino dela, agora com o peso, o descanso e a evolução do app.

![As telas no celular](revisoes/trazer-o-meu-treino/telas-celular.png)

**Decisões.** A leitura é por regras, sem IA: não custa nada e nada sai do aparelho. Os ajustes só põem, nunca tiram. Os dados guardados passam para a versão 12. Entrou uma regra nova, de um estudo só: peso subindo é um bom sinal de que o treino funciona.

**Rascunho de post.** "Todo app de treino quer te dar um treino novo. O meu agora começa perguntando: você já tem um? Cola aqui que eu te digo o que falta."

## "Não tem nesta academia" (01/01/2027)

**De onde veio.** O Gustavo só descobre que uma máquina não existe quando chega nela, e trocar treino por treino cansa (`revisoes/nao-tem-aqui`).

**O que mudou para quem usa.** Na folha do exercício e em "Trocar", um botão marca o aparelho que falta. O app mostra o que muda em cada treino, ajusta todos com um toque e deixa desfazer. Em "Meus locais", dá para marcar o aparelho de novo.

![As telas no celular](revisoes/nao-tem-aqui/telas-celular.png)

**Decisões.** Troca só o que depende do que falta; o resto do programa, a semana e as cargas ficam. A regra de escolha é a que já valia no segundo local. Os dados guardados passam para a versão 13.

**Rascunho de post.** "A máquina do seu treino não existe na sua academia. Antes: trocar em cada dia. Agora: um toque, e o app acerta a semana."

## Entrar com Google (01/01/2027)

**De onde veio.** O Gustavo quer usar o app em mais de um aparelho, e não perder o treino se um deles sumir. Entre um código do app, a cópia manual e o Google, escolheu o Google (`revisoes/entrar-com-google`).

**O que mudou para quem usa.** Em Ajustes ou na primeira tela, a pessoa entra com a conta Google dela. Os treinos ficam numa pasta do Google Drive dela que só o app abre, e aparecem no outro aparelho. Sem internet, tudo funciona como antes e se acerta depois. É opcional.

![As telas no celular](revisoes/entrar-com-google/telas-celular.png)

**Decisões.** Nenhum servidor nosso recebe treino nem resposta de saúde. Entre dois aparelhos, ficam os treinos dos dois; do cadastro, a mudança mais recente de cada parte; das respostas de saúde que discordam, a mais cautelosa. Os dados guardados passam para a versão 14. O botão só aparece depois do cadastro do app no Google.

**Rascunho de post.** "Meu app não tinha login. Agora tem, e continuo sem receber um dado sequer: o treino vai do seu celular para o seu Google Drive."
