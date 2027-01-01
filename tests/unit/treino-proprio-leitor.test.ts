import { describe, expect, it } from 'vitest';
import { POR_ID } from '../../src/domain/biblioteca';
import { lerTreino, semAcento, type ExercicioLido } from '../../src/domain/treino-proprio/leitor';
import { FAMILIAS_DE_NOME, PALAVRAS } from '../../src/domain/treino-proprio/nomes';

// O leitor do treino que a pessoa já faz (docs/revisoes/trazer-o-meu-treino). Os textos são inventados, no jeito de cada um:
// ditado sem pontuação, ficha colada, tabela, anotação curta.
const linha = (e: ExercicioLido) =>
  [e.exId ?? (e.naoSei ? '??' : '--'), `${e.series}${e.supos ? '?' : ''}`, e.reps?.join('-'), e.nota && `(${e.nota})`, e.duvida && 'qual?'].filter(Boolean).join(' ');
const ler = (t: string) => lerTreino(t).map((d) => [`${d.nome} ×${d.vezes}`, ...d.exercicios.map(linha)]);

describe('os nomes dos exercícios', () => {
  it('todo exercício apontado existe na biblioteca; o que não existe no app tem nome para mostrar', () => {
    for (const f of FAMILIAS_DE_NOME)
      for (const o of f.opcoes) {
        for (const id of [o.exId, ...(o.duvida ?? [])]) if (id) expect(POR_ID[id], `${f.base}: ${id}`).toBeDefined();
        if (!o.exId) expect(o.nota, f.base).toBeTruthy();
        if (o.duvida) expect(o.duvida[0], f.base).toBe(o.exId);
      }
  });
  it('toda família tem uma leitura sem pista, por último: nenhum nome fica sem resposta', () => {
    for (const f of FAMILIAS_DE_NOME) expect(f.opcoes.findIndex((o) => !o.pistas.length), f.base).toBe(f.opcoes.length - 1);
  });
  it('as expressões e as palavras estão sem acento e em minúsculas, como o texto lido', () => {
    for (const s of [...PALAVRAS, ...FAMILIAS_DE_NOME.flatMap((f) => [f.base, ...f.opcoes.flatMap((o) => o.pistas)])]) expect(s).toBe(semAcento(s));
  });
});

describe('ditado, tudo numa frase', () => {
  it('separa os dias, os exercícios e os números por extenso', () => {
    expect(
      ler(
        'segunda eu faço peito e tríceps supino reto com barra quatro séries de dez supino inclinado com halter quatro de dez tríceps na corda quatro de doze tríceps testa três de dez quarta costas e bíceps puxada na frente quatro de dez rosca direta quatro de dez sexta perna agachamento livre quatro de dez panturrilha no leg press quatro de quinze',
      ),
    ).toMatchInlineSnapshot(`
      [
        [
          "Segunda: peito e tríceps ×1",
          "supino-barra 4 10-10",
          "supino-inclinado 4 10-10",
          "triceps-corda 4 12-12",
          "triceps-testa-halteres 3 10-10",
        ],
        [
          "Quarta: costas e bíceps ×1",
          "puxada-frente 4 10-10",
          "rosca-barra-w 4 10-10",
        ],
        [
          "Sexta: perna ×1",
          "agachamento-barra 4 10-10",
          "panturrilha-leg-press 4 15-15",
        ],
      ]
    `);
  });
  it('quantas vezes por semana vale para o treino único; "aí" e "depois" não atrapalham', () => {
    expect(ler('eu treino três vezes por semana faço supino três de dez depois agachamento três de dez aí remada três séries e abdominal')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×3",
          "supino-barra 3 10-10 qual?",
          "agachamento-barra 3 10-10",
          "remada-baixa-estacao 3 qual?",
          "abdominal-chao 3?",
        ],
      ]
    `);
  });
  it('a série de um exercício desconhecido vira pergunta, não some', () => {
    expect(ler('supino reto quatro de dez, balanço do dragão três de doze, rosca direta três de dez')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 4 10-10 qual?",
          "?? 3 12-12",
          "rosca-barra-w 3 10-10",
        ],
      ]
    `);
  });
});

describe('ficha colada', () => {
  it('dias com letra, peso entre parênteses, pirâmide, série antes do nome e exercício que o app não tem', () => {
    expect(
      ler(`TREINO A - Peito/Tríceps
Supino reto 4x10
Supino inclinado halter 3x8-12 (20kg)
Tríceps pulley 4x12/10/8/6

TREINO B - Costas e pernas
Remada cavalinho 3x10
Pullover 3x12
4x10 Agachamento no hack
Leg 45 4x12
Zercher maluco 3x10
Prancha 3x 40s`),
    ).toMatchInlineSnapshot(`
      [
        [
          "Treino A: peito e tríceps ×1",
          "supino-barra 4 10-10 qual?",
          "supino-inclinado 3 8-12",
          "triceps-barra-reta 4 6-12",
        ],
        [
          "Treino B: costas e pernas ×1",
          "remada-barra 3 10-10 (cavalinho)",
          "-- 3 12-12 (pullover)",
          "hack 4 10-10",
          "leg-press 4 12-12",
          "?? 3 10-10",
          "-- 3 (prancha)",
        ],
      ]
    `);
  });
  it('dois dias da semana no cabeçalho: o treino é feito duas vezes', () => {
    expect(ler('Segunda e quinta: superior\nsupino com halter 4x8\nbarra fixa 4x8\nTerça e sexta: inferior\nstiff 3x10\nelevação pélvica 3x10')).toMatchInlineSnapshot(`
      [
        [
          "Superior ×2",
          "supino-reto 4 8-8",
          "barra-fixa 4 8-8",
        ],
        [
          "Inferior ×2",
          "stiff 3 10-10",
          "hip-thrust 3 10-10",
        ],
      ]
    `);
  });
  it('cabeçalho em duas linhas, dias com número e nomes em inglês', () => {
    expect(ler('Treino A\nPeito e bíceps\nvoador 3x12\nsupino máquina 3x10')).toMatchInlineSnapshot(`
      [
        [
          "Treino A: peito e bíceps ×1",
          "voador 3 12-12",
          "supino-maquina 3 10-10",
        ],
      ]
    `);
    expect(ler('Dia 1: agachamento livre 5x5, leg press 3x10\nDia 2: desenvolvimento militar 3x8, paralelas 3x8')).toMatchInlineSnapshot(`
      [
        [
          "Treino 1 ×1",
          "agachamento-barra 5 5-5",
          "leg-press 3 10-10",
        ],
        [
          "Treino 2 ×1",
          "desenvolvimento 3 8-8",
          "mergulho 3 8-8",
        ],
      ]
    `);
    expect(ler('PUSH\nSupino máquina 3x10\nPULL\nPuxada alta 3x10\nLEGS\nCadeira flexora 4x10')).toMatchInlineSnapshot(`
      [
        [
          "Push ×1",
          "supino-maquina 3 10-10",
        ],
        [
          "Pull ×1",
          "puxada-frente 3 10-10",
        ],
        [
          "Legs ×1",
          "cadeira-flexora 4 10-10",
        ],
      ]
    `);
  });
  it('tabela com barras e lista numerada com descanso', () => {
    expect(ler('| Exercício | Séries | Reps |\n| Supino reto | 4 | 10 |\n| Leg press | 3 | 12 |')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 4 10-10 qual?",
          "leg-press 3 12-12",
        ],
      ]
    `);
    expect(ler('1. Supino reto - 4 séries x 10 repetições\n2. Supino inclinado com halteres - 3 séries de 8 a 12 repetições - 60s\n3. Tríceps na polia - 3 séries')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 4 10-10 qual?",
          "supino-inclinado 3 8-12",
          "triceps-barra-reta 3",
        ],
      ]
    `);
  });
  it('só a letra na linha, e uma linha em branco quando não há cabeçalho', () => {
    expect(ler('A\nsupino reto 15/12/10/8\nB\nlevantamento terra 3x5\nglúteo na polia 3x12')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 4 8-15 qual?",
        ],
        [
          "Treino B ×1",
          "terra-hexagonal 3 5-5 (terra com barra reta)",
          "coice-polia 3 12-12",
        ],
      ]
    `);
    expect(ler('supino, crucifixo, tríceps corda\n\nagachamento, leg press')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 3? qual?",
          "crucifixo-halteres 3?",
          "triceps-corda 3?",
        ],
        [
          "Treino B ×1",
          "agachamento-barra 3?",
          "leg-press 3?",
        ],
      ]
    `);
  });
  it('acerta o erro de digitação de uma letra; o que não conhece vira pergunta', () => {
    expect(ler('Treino A\nsupnio reto 4x10\ncoisa estranha 3x8\ntriceps testa 3 x 12\nobs: descansar bem')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 4 10-10 qual?",
          "?? 3 8-8",
          "triceps-testa-halteres 3 12-12",
        ],
      ]
    `);
  });
});

describe('jeitos que já falharam', () => {
  it('a série na linha de baixo é do exercício de cima', () => {
    expect(ler('Supino reto\n4 séries de 10\nCrucifixo\n3 séries de 12 repetições')).toMatchInlineSnapshot(`
      [
        [
          "Treino A ×1",
          "supino-barra 4 10-10 qual?",
          "crucifixo-halteres 3 12-12",
        ],
      ]
    `);
  });
  it('a série antes do nome, tudo numa frase: cada trecho guarda só o seu nome', () => {
    expect(lerTreino('3 séries de 10 de supino, 3 séries de 12 de remada')[0]!.exercicios.map((e) => [e.dito, e.series, e.reps])).toMatchInlineSnapshot(`
      [
        [
          "supino",
          3,
          [
            10,
            10,
          ],
        ],
        [
          "remada",
          3,
          [
            12,
            12,
          ],
        ],
      ]
    `);
  });
  it('"agacho", "leg day" e o desconhecido logo depois do dia', () => {
    expect(ler('segunda perna agacho 4x10 leg 3x12')).toMatchInlineSnapshot(`
      [
        [
          "Segunda: perna ×1",
          "agachamento-barra 4 10-10",
          "leg-press 3 12-12",
        ],
      ]
    `);
    expect(ler('leg day\nstiff 3x10\nafundo 3x10')).toMatchInlineSnapshot(`
      [
        [
          "Leg day ×1",
          "stiff 3 10-10",
          "afundo 3 10-10",
        ],
      ]
    `);
    expect(ler('segunda voo do morcego 4x10 stiff 3x12')).toMatchInlineSnapshot(`
      [
        [
          "Segunda ×1",
          "?? 4 10-10",
          "stiff 3 12-12",
        ],
      ]
    `);
  });
  it('a conversa antes da primeira série não vira nome', () => {
    expect(ler('hoje eu faço 4x10 de stiff e 3x12 de afundo')).toEqual([['Treino A ×1', 'stiff 4 10-10', 'afundo 3 12-12']]);
  });
  it('o número por extenso não deixa resto no nome seguinte', () => {
    expect(lerTreino('flexão quatro séries de vinte, zercher três séries, stiff três de dez')[0]!.exercicios.map((e) => e.dito)).toMatchInlineSnapshot(`
      [
        "flexão",
        "zercher",
        "stiff",
      ]
    `);
  });
});

describe('sempre', () => {
  it('texto sem exercício devolve uma lista vazia', () => {
    for (const t of ['', '   \n ', 'oi, tudo bem?', 'Treino A', 'segunda e quinta', '4x10']) expect(lerTreino(t), t).toEqual([]);
  });
  it('a mesma frase dá o mesmo treino, com acento composto ou decomposto', () => {
    const t = 'Terça: tríceps na corda 3x12\nElevação pélvica 3x10';
    expect(lerTreino(t.normalize('NFD'))).toEqual(lerTreino(t.normalize('NFC')));
  });
  it('guarda o que a pessoa escreveu, com acento e maiúscula', () => {
    expect(lerTreino('Tríceps Francês na corda 3x10')[0]!.exercicios[0]!.dito).toBe('Tríceps Francês na corda');
  });
  it('"cada treino 3x na semana" numa linha só não vira exercício; zero não vira repetição', () => {
    expect(lerTreino('Cada treino 3x na semana\nTreino A\nsupino 4x10\nTreino B\nleg press 4x0').map((d) => [d.nome, d.vezes, d.exercicios.length])).toEqual([['Treino A', 3, 1], ['Treino B', 3, 1]]);
    expect(lerTreino('leg press 4x0')[0]!.exercicios[0]!.reps).toBeUndefined();
  });
  it('um texto muito longo não trava', () => {
    const t = 'supino reto 4x10 depois crucifixo três de doze\n'.repeat(400);
    expect(lerTreino(t)[0]!.exercicios).toHaveLength(800);
  });
});
