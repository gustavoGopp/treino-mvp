# O movimento em 3D

Desde 01/01/2027, a série, o "Como fazer", o guia e as listas mostram uma pessoa em 3D no lugar do desenho do Boneco. O estilo foi escolhido pelo Gustavo em 31/12/2026, depois de três rodadas de protótipo, e a biblioteca three.js (gratuita, licença MIT) foi aprovada no mesmo dia.

## Como funciona

1. **O movimento é o mesmo de antes.** Quem decide onde está cada junta e cada peça do aparelho é o motor do app (`src/engine/novo`), já aprovado. O 3D só veste esse esqueleto. Nenhuma técnica foi inventada, e nenhuma foi revisada de novo por um profissional.
2. **Tudo é calculado antes.** `scripts/animacao-3d/assar.mjs` guarda, por exercício, 33 pontos de cada trecho do movimento, no jeito certo e em cada erro (`src/engine/tresd/dados/<id>.bin`, 17 kB em média). O celular só mistura dois pontos vizinhos. Na metade entre dois pontos, a diferença para o cálculo exato é de 0,2 a 0,5 mm na maioria e de 9,2 mm no pior caso (face pull na suspensão).
3. **Um palco só.** `src/engine/tresd/palco.ts` tem uma tela (canvas) para o app inteiro, que muda de lugar. Se o aparelho fica lento, ele baixa a resolução e depois a sombra.
4. **As imagens das listas** (`public/miniaturas`) são fotos do mesmo palco.

## Quando o desenho de antes aparece

Sem placa de vídeo, navegador sem como abrir gzip, modo de economia de dados, arquivo que não baixou em 12 s, placa que parou no meio, ou a escolha "Manequim" ou "Pessoa" em Meus dados (`src/features/app/boneco3d.ts`). As abas e os textos são os mesmos. Os testes de tela rodam sem placa de vídeo e por isso conferem o desenho de antes; `tests/e2e/boneco-3d.spec.ts` liga o 3D à força.

## Peso

| O quê | Tamanho | Quando |
|---|---|---|
| biblioteca e palco | 148 kB | depois que a tela aparece |
| corpo (pessoa; músculos e ossos) | 1,24 MB | fica guardado a partir do 1º treino começado |
| cada exercício | 17 kB em média, 219 kB no maior | ao abrir; os do dia, logo depois de começar o treino |

O pacote inicial não cresceu (162,1 kB, teto de 163).

## De onde vem o corpo

- **Ossos e músculos:** BodyParts3D, © The Database Center for Life Science, licença CC BY 4.0. Foram simplificados e postos em movimento. O crédito está em "Termos e privacidade" e não pode sair de lá.
- **Pessoa:** feita com o MakeHuman (CC0). Não é ninguém real.
- **Grande dorsal e reto do abdômen** não existem soltos no atlas: saem da superfície do corpo.
- **O brilho do músculo é ilustrativo.** Ele sobe na subida da carga e desce na volta; não é medida de ativação. Quais músculos acendem vem da ficha de cada exercício.

## Como mexer

- **Mudou o motor ou um ajuste:** `node scripts/animacao-3d/assar.mjs [ids]`, depois `node scripts/animacao-3d/miniaturas.mjs [ids]`. `npm run conferir:animacao` falha se um arquivo ficou para trás (cerca de 1 min).
- **Consertar um exercício só:** um gancho em `scripts/animacao-3d/ajustes/bloco-N.mjs` (VISTA, MAO, ANTES, AJUSTES, POSE).
- **Olhar:** `node scripts/animacao-3d/folha.mjs saida.png id:modo:erro:camera:ponto ...`.
- **Erro que salta:** quando a demonstração do motor troca de posição de um ponto para o outro, o assador distribui o salto pelo caminho (`semSalto`, em `exercicio.mjs`). Vale para seis: nórdico, ponte com halter, rosca na máquina e voador, que saltavam, e as duas barras fixas, que davam um tranco.
- **Corpo:** `corpo/exporta.py` e `corpo/alonga.py` montam a malha e `empacotar-corpo.mjs` a comprime. Os arquivos pesados de que os dois partem ficam fora do repositório, na pasta do projeto (`animacao-nova/todos/fontes`).
