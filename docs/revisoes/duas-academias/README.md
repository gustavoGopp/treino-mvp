# Treinar em duas academias

01/01/2027. O Gustavo treina às vezes na academia do prédio, às vezes na do bairro, e achava que só dava para escolher um modelo fixo. No mesmo dia, ele escolheu o caminho: **um programa só, com base na academia mais completa**.

![A tela do treino, o cadastro, o lugar novo e a sugestão da base, no celular](telas-celular.png)

As fotos são do app, com uma pessoa fictícia.

## Como estava

O app já alternava entre locais desde o R1b ("Meus locais" e "Onde vou treinar hoje?"), com dois defeitos:

- a escolha só aparecia com dois locais cadastrados, e o único caminho era Ajustes, Meus locais, Novo local;
- com o programa montado pelo prédio, a academia quase não era aproveitada, porque o app só troca o que falta.

Medido em 24 perfis fictícios (3 níveis, 2 a 5 dias, 45 e 60 min), com os kits típicos de condomínio e de academia, na semana 3:

| Programa montado por | Treino em | Exercícios trocados | Igual a um programa feito para lá |
|---|---|---|---|
| Condomínio | Academia | 50 de 531 (9%) | 208 de 531 (39%) |
| Academia | Condomínio | 355 de 543 (65%) | 464 de 543 (85%) |

Não é que aparelho dê mais músculo: entre máquina e peso livre, não há diferença clara (`haugen2023`, selo moderada). O ganho é ter mais opções e mais carga.

## O que mudou

| Onde | Antes | Depois |
|---|---|---|
| Cadastro | não perguntava | "Você treina em mais algum lugar?"; quem marca cadastra o outro em seguida |
| Tela do treino, com um lugar | nada | "Treinar em outro lugar" |
| Lugar novo | nome obrigatório, escrito antes | o toque no lugar já sugere o nome, e "Meu local" ganha um nome |
| Base do programa | "Tornar principal", e depois "Atualizar" no início | o app sugere a mais completa e explica; um toque muda na hora |

Regra nova no catálogo, `local.base` (consenso): é só uma sugestão, e nenhuma regra que monta o treino mudou. Os dados guardados têm o mesmo formato.

## Decisões técnicas

- **Mais completa** é a que tem mais exercícios possíveis para a pessoa (equipamento, dor e o que ela evita), com pelo menos 1,25 vez os da base de hoje. O limite é [opinião]: condomínio 59, casa 64, academia 118. Entre casa e condomínio, trocar não traz ganho.
- A recusa não fica guardada, porque pediria mudar os dados. A sugestão aparece uma vez ao cadastrar o lugar, e depois só em "Meus locais".
- Com um treino aberto, o programa espera: a tela do programa oferece "Atualizar" quando ele terminar.
- A tela de um local perdeu o vão embaixo do botão, que cobria o foco do teclado. Os cenários de tela agora passam por ela.

## Testes

- Trocar a base na 3ª semana mantém a semana, a fila dos treinos e o histórico (`locais.test.ts`).
- O caminho inteiro pela tela do treino e pelo cadastro (`locais.spec.ts`), e as telas nos 7 cenários (`cenarios.spec.ts`).

## Revisão por quem não escreveu o código

Nada grave. Consertados:

| Achado | Conserto |
|---|---|
| Depois da sugestão da base, o "voltar" trazia o formulário de volta | a folha sai do histórico antes de mudar de tela |
| Tocar em "Condomínio" e depois em "Academia" deixava o nome "Prédio" | o nome sugerido acompanha o lugar, até a pessoa escrever o dela |
| Com um treino aberto, nada dizia que a mudança ficava para depois | a folha e "Meus locais" dizem |
| "Atualizado com as regras novas" depois de mudar só a base | a mensagem diz o local |
| Com a triagem pausando o programa, o app dizia "Pronto" | não sugere, e diz que muda quando o programa voltar |
| Do corpo livre para a academia, com 4 ou 5 dias, a ordem dos treinos muda | o texto da regra diz isso; entre condomínio e academia, não muda |
| "O seu local de antes" confundia | mostra o nome do local |

Fica como está: uma troca "sempre" deixa de valer se o exercício trocado não estiver no programa novo, como em qualquer atualização.

## O que não foi testado

- Nenhum celular de verdade, nem as duas academias reais do Gustavo.
