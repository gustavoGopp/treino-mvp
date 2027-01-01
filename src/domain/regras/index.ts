import selosJson from './selos.json';
import { selosSchema, type Selo } from './schema';

// As regras do gerador vêm de docs/pesquisa/regras.md (scripts/gerar-regras.mjs). No pacote inicial do app fica só o
// selo de cada regra (selos.json); o texto, os valores e as fontes (regras.json) ficam em ./completas, carregadas quando a
// pessoa abre a folha do selo (R5b, 09/11/2026: o pacote da tela do programa tinha chegado ao limite do orçamento).
export type { Regra, Selo } from './schema';
/** O selo de cada regra, pelo id (validado na carga: regras/schema.ts). */
export const SELOS: Record<string, Selo> = selosSchema.parse(selosJson);

/** Referência a uma regra; falha na hora se o id não existir em regras.md. */
export function r(id: string): string {
  if (!SELOS[id]) throw new Error(`regra inexistente: ${id}`);
  return id;
}

export type Nivel = 'iniciante' | 'intermediario' | 'avancado';
export const NIVEIS: Nivel[] = ['iniciante', 'intermediario', 'avancado'];
type PorNivel<T> = Record<Nivel, T>;

// Valores numéricos das regras. Cada bloco cita a regra de onde vem; os textos e selos estão em regras.md.
export const VOLUME = {
  regra: { minimo: r('volume.semanal.minimo'), alvo: r('volume.semanal.alvo'), maximo: r('volume.semanal.maximo') },
  minimo: { iniciante: 6, intermediario: 10, avancado: 12 } as PorNivel<number>,
  // volume.semanal.alvo: a meta dos músculos do foco. O iniciante foi de 8 para 10 no R5d (08/11/2026): o 8 era convenção,
  // e com ele o foco quase não aparecia (8 contra 6 dos outros); 10 é o topo da faixa do iniciante.
  alvo: { iniciante: 10, intermediario: 12, avancado: 14 } as PorNivel<number>,
  // tempo.sobra-series: sem foco, até onde o tempo que sobra leva cada músculo (o alvo de antes do R5d; decisão de 06/11).
  sobraAte: { iniciante: 8, intermediario: 12, avancado: 14 } as PorNivel<number>,
  // tempo.sobra-series, 2º passo (13/11/2026): até quantos grupos de foco o tempo que sobra leva o foco além da meta.
  focosComSobra: 2,
  // tempo.sobra-series, 2º passo com 3 grupos de foco ou mais (pacote D3, 23/11/2026): quem não é foco sobe até o mínimo
  // do nível, e o foco mais fraco fica pelo menos isto acima (escolha do projeto; é a medida de "o foco aparece" da régua).
  destaqueDoFoco: 1.3,
  // tempo.sobra-series, 2º passo, iniciante: fora do foco, só os multiarticulares sobem, até este número de séries.
  sobraDoIniciante: 3,
  // iniciante.fase-aprendizado: a fração das séries nas semanas 1–2 (6 de 8, a mesma de antes do R5d).
  faseAprendizado: 6 / 8,
  maximo: { iniciante: 10, intermediario: 16, avancado: 20 } as PorNivel<number>,
  teto: 20, // volume.semanal.teto-padrao
  // volume.semanal.minimo-eficaz (4–6): alvo 6 para músculos não prioritários; core fica no piso de 4.
  minimoEficaz: 6,
  minimoEficazPiso: 4,
  sessaoTeto: 10, // volume.sessao.teto
  pesoIndireta: 0.5, // volume.serie-indireta.peso
  seriesPorExercicio: { min: 2, max: 4 }, // volume.series-por-exercicio
  coxa: [0.5, 2] as [number, number], // volume.equilibrio-coxa: quadríceps ÷ posteriores (séries semanais)
};

export const RIR = {
  // rir.alvo
  composto: { iniciante: [2, 3], intermediario: [1, 2], avancado: [1, 2] } as PorNivel<[number, number]>,
  isolador: { iniciante: [1, 2], intermediario: [0, 1], avancado: [0, 1] } as PorNivel<[number, number]>,
  serieEfetivaMax: 4, // rir.serie-efetiva
  // No registro, a última opção é "4 ou mais": acima de 4 a série não é efetiva, e o número exato não muda nada.
  registroMax: 4,
  // rir.carga-baixa: com o meio da faixa em 15 repetições ou mais, a reserva vai no máximo a 2 (fora da fase de aprendizado).
  cargaBaixa: { repsMeio: 15, rirMax: 2 },
  pressaoMin: 2, // seguranca.triagem.pressao: com pressão alta, pelo menos 2 sobrando em toda série
};

export const DESCANSO = {
  // descanso.por-tipo (segundos: padrão). 90–120 s nos multiarticulares em todos os níveis (pesquisa-v2/02, ajuste 1).
  composto: { iniciante: 105, intermediario: 105, avancado: 105 } as PorNivel<number>,
  isolador: { iniciante: 75, intermediario: 75, avancado: 75 } as PorNivel<number>,
};

/** Objetivo "ficar mais forte" (objetivo.forca.*; pesquisa-v2/12, decisão do Gustavo em 04/11/2026). */
export const OBJETIVO_FORCA = {
  compostosPorTreino: 2, // objetivo.forca.faixa-compostos: os 2 primeiros multiarticulares com carga do treino
  reps: [5, 8] as [number, number], // objetivo.forca.faixa-compostos (consenso; a direção é robusta)
  descansoSeg: 150, // objetivo.forca.descanso (2 min 30 s; moderada)
  rirPesoLivre: [2, 3] as [number, number], // objetivo.forca.seguranca
};

export const TEMPO = {
  segPorRep: 3, // tempo.serie
  preparoSerie: 7.5, // tempo.serie (5–10 s)
  transicao: 90, // tempo.transicao (60–120 s)
  aquecimento: 180, // tempo.aquecimento (~2–4 min) no 1º multiarticular de cada região
  aquecimentoCurto: 90, // séries de aproximação nos multiarticulares seguintes
  colchao: 0.1, // tempo.colchao
  superserieEntre: 15, // tempo.superserie
  dropSet: 35, // tempo.drop-set: 2 quedas curtas com ~10–15 s entre elas, somadas à última série
  sobraFracao: 0.7, // tempo.sobra: abaixo de 70% dos minutos escolhidos, o aviso de que falta exercício, não tempo
  protegidoCurto: 30, // tempo.musculo-protegido: até 30 min, o protegido fica com 2 séries e troca por um isolador do dia
  extensaoPelaFaltaCurto: 45, // selecao.gluteo (R5a): até 45 min, a extensão de quadril que entra pela falta só sobe enquanto o dia couber
  // tempo.exercicios-do-iniciante (18/11/2026): o iniciante de 3 dias de até 60 min fica com até 6 exercícios por treino
  exerciciosDoIniciante: { maximo: 6, dias: 3, ateMinutos: 60 },
};

/** tempo.exercicios-por-sessao: exercícios por treino conforme os minutos (pesquisa-v2/05, seção 1). */
export const EXERCICIOS_POR_MINUTOS: [number, number][] = [
  [30, 4],
  [45, 6],
  [60, 8],
  [75, 10],
  [90, 12],
];
/** selecao.isolador-obrigatorio: com até este número de exercícios por treino, os obrigatórios entram depois das vagas-base. */
export const OBRIGATORIO_CURTO = 4;
export function exerciciosPorSessao(minutos: number): number {
  // Proporcional entre os pontos da tabela (2 exercícios a cada 15 min), com piso de 3 e teto de 14.
  const [m0, n0] = EXERCICIOS_POR_MINUTOS[0]!;
  return Math.max(3, Math.min(14, Math.floor(n0 + ((minutos - m0) * 2) / 15 + 1e-9)));
}

/** tempo.exercicios-do-iniciante: o iniciante de 3 dias de até 60 min fica com até 6 exercícios por treino. */
export const temLimiteDoIniciante = (nivel: Nivel, dias: number, minutos: number) => {
  const { maximo, dias: d, ateMinutos } = TEMPO.exerciciosDoIniciante;
  return nivel === 'iniciante' && dias === d && minutos <= ateMinutos && exerciciosPorSessao(minutos) > maximo;
};
/** "Cerca de N exercícios por treino", no cadastro, antes de haver programa: a mesma conta com que o gerador começa. */
export const exerciciosPrevistos = (nivel: Nivel, dias: number, minutos: number) =>
  temLimiteDoIniciante(nivel, dias, minutos) ? TEMPO.exerciciosDoIniciante.maximo : exerciciosPorSessao(minutos);

export const READAPTACAO = {
  // readaptacao.gatilho
  semanasNormal: 2,
  semanasProtocolo: 3,
  semana1: { fatorSeries: 0.55, rir: [3, 4] as [number, number], reducaoCarga: [0.1, 0.2] as [number, number] },
  semana2: { fatorSeries: 0.75, rir: [2, 3] as [number, number] },
  seriesMin: 2, // nas semanas 1 e 2 da volta, para o intermediário e o avançado (o iniciante pode ficar com 1)
  // readaptacao.durante-uso: cada uma das 2 semanas da volta dura 7 dias e uma vez cada treino, ou 14 dias
  passoDaVolta: { diasMin: 7, diasMax: 14, semanas: 2 },
  // readaptacao.durante-uso: dias sem treinar (do fim da última sessão terminada até hoje) e a carga da volta.
  duranteUso: {
    normalAte: 13,
    rirMais1Ate: 20,
    reducaoAte56: 0.1, // 21 a 56 dias (readaptacao.semana1)
    voltaMenorAte: 56,
    reducaoAte182: 0.15, // 57 a 182 dias
    voltaMaiorAte: 182,
    reducaoRefazer: 0.2, // mais de 182 dias: propõe refazer o nível; calibração a partir da última −20%
  },
};

/** progressao.salto-grande e progressao.carga-leve (revistas na auditoria do treino, 02/11/2026). */
export const PROGRESSAO = {
  saltoGrande: 0.1, // salto relativo acima de ~10%
  // progressao.salto-grande (28/12/2026): ninguém espera mais que `tetoReps` na 1ª série, se o salto for de até
  // `tetoSalto` do peso ou de até `tetoSaltoKg` (nos pesos pequenos, o próprio braço já pesa, e a conta exagera).
  tetoReps: 30,
  tetoSalto: 0.5,
  tetoSaltoKg: 2,
  janelaFalha: 6, // sessões em que uma carga que ficou pesada não volta a ser sugerida
  folgaDegrau: 2, // progressao.criterio-degrau: as séries depois da 1ª podem ficar até 2 repetições abaixo do topo
  reducaoEstagnacao: 0.1, // progressao.estagnacao: uma das saídas é reduzir 10% e reconstruir
  // progressao.estagnacao (16/11/2026): sessões seguidas com a mesma carga sem ganhar repetição para o aviso de "sem
  // melhora". Cresce com o nível (o ganho desacelera: steele2023); os números são escolha do projeto.
  janelaEstagnacao: { iniciante: 4, intermediario: 8, avancado: 16 } as PorNivel<number>,
  // O programa guardado antes da versão 9 não diz o nível: vale a janela de antes.
  janelaEstagnacaoSemNivel: 3,
  passoPilhaKg: 5, // progressao.incremento.polia e .assistido (31/12/2026): a máquina com torre anda de 5 em 5 kg
  acertosMax: 3, // progressao.calibracao (R5a): depois de 3 séries de acerto sem cair em A ± 2, a calibração termina
};

/** O dia passa do tempo acima disto vezes os minutos escolhidos (a estimativa já inclui a margem de fila; régua da G5, A3). */
export const LIMITE_DO_DIA = 1.1;

/** seguranca.dor.escala: de 3 a 5, ajustar (carga, amplitude, ritmo); acima de 5, encerrar o exercício. */
export const DOR = { ajustarDe: 3, ajustarAte: 5, reducaoCarga: [0.1, 0.2] as [number, number] };

/**
 * Quanto a carga sugerida desce: o meio da faixa de cada regra (progressao.reduzir: 5–10%; seguranca.dor.escala:
 * 10–20%). A carga sugerida é a que existe no equipamento mais perto disso, sempre abaixo da de hoje.
 */
export const REDUCAO = { abaixoDoMinimo: 0.075, dor: (DOR.reducaoCarga[0] + DOR.reducaoCarga[1]) / 2 };

/** deload.semana-leve: o conteúdo da semana leve e quando sugerir. */
export const SEMANA_LEVE = {
  fatorSeries: 0.5,
  rir: [3, 4] as [number, number],
  dias: 7, // decisão do Gustavo (02/11/2026): 7 dias a partir do aceite
  recusaDias: 7, // R5a: "Agora não" esconde a oferta por 7 dias (só a data é guardada)
  estagnados: 2,
  pesadoEm: 2, // "pesado demais" em 2 dos últimos 3 treinos
  pesadoDe: 3,
  dorMin: DOR.ajustarDe,
  dorMax: DOR.ajustarAte,
  carenciaSemanas: 3, // não sugere nas 3 semanas depois de uma volta de pausa ou de uma semana leve
};

/** selecao.complexidade-nivel (o filtro ganhou regraId no R5b): a complexidade máxima de cada nível. */
export const REGRA_COMPLEXIDADE = r('selecao.complexidade-nivel');
export const NIVEL_COMPLEXIDADE_MAX: PorNivel<number> = { iniciante: 2, intermediario: 3, avancado: 3 };
