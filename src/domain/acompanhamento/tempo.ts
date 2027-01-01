import { colchaoDe, minutos, type DiaPrograma, type Programa } from '../gerador';
import { r, TEMPO } from '../regras';
import { hojeDaSessao, resumoSessao, treinoFeito, type Sessao } from '../sessao';

// Calibração do tempo (tempo.calibracao; pesquisa-v2/05, seção 5): depois de 3 treinos terminados, o tempo real
// registrado ajusta a margem pessoal do tempo estimado, no lugar dos 10% fixos (tempo.colchao). É medição da própria
// pessoa, não um estudo. Só propõe; nada muda sem o aceite.

export const TEMPO_CALIBRACAO = {
  sessoesMin: 3,
  ultimas: 6,
  olhar: 20, // quantos treinos olhar para trás: quem anota tudo de uma vez não faz a tela reler anos de histórico
  feitoMin: 0.8, // só conta o treino com 80% ou mais das séries prescritas
  diferencaMin: 5, // só oferece com 5 min ou mais de diferença
  margemMin: -0.4, // era −0,1 até 01/01/2027: quem é 30% mais rápido nunca via o tempo certo
  margemMax: 0.5,
  faixa: 0.2, // até conhecer o ritmo, a tela mostra de −20% a +20%, de 5 em 5 min
  realMin: 0.4, // abaixo de 40% do previsto, as séries foram anotadas de uma vez: não é o tempo do treino
  descansoCurto: 0.7, // descanso mediano abaixo de 70% do pedido: o app diz que parte da diferença vem dele
  descansosMin: 10,
};

export type CalibracaoDoTempo = {
  sessoes: number;
  /** Diferença média, em minutos, entre o real e o estimado com a margem de hoje (positiva = demora mais). */
  diferenca: number;
  /** A margem pessoal proposta (no lugar da de hoje). */
  margem: number;
  /** O ajuste só muda os minutos mostrados: os exercícios e as séries ficam. */
  soOTempo: boolean;
  texto: string;
  regraId: string;
};

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2;
};

/** Abaixo da margem padrão, quem treina mais rápido termina antes e não ganha exercícios: só os minutos mudam. */
export const soOTempoMuda = (atual: number, nova: number) => atual <= TEMPO.colchao && nova <= TEMPO.colchao;

/** Os minutos de um treino na tela: uma faixa até o app conhecer o ritmo da pessoa; depois, um número. */
export function tempoPorExtenso(min: number, ritmoConhecido: boolean): string {
  const de = Math.max(5, Math.round((min * (1 - TEMPO_CALIBRACAO.faixa)) / 5) * 5);
  const ate = Math.round((min * (1 + TEMPO_CALIBRACAO.faixa)) / 5) * 5;
  return ritmoConhecido || de >= ate ? `cerca de ${min} min` : `de ${de} a ${ate} min`;
}

/** O descanso entre duas séries seguidas de um exercício, como fração do pedido (fora das superséries e das pausas longas). */
function descansosDe(s: Sessao, dia: DiaPrograma): number[] {
  return s.exercicios.flatMap((e) => {
    const x = dia.exercicios.find((y) => y.exId === (e.noLugarDe ?? e.exId));
    if (!x || x.supersetCom || !x.descansoSeg) return [];
    return e.series.slice(1).flatMap((b, i) => {
      const a = e.series[i]!;
      if (!a.em || !b.em) return [];
      const fazendo = (b.reps * TEMPO.segPorRep + TEMPO.preparoSerie) * (x.unilateral ? 2 : 1);
      const fracao = ((Date.parse(b.em) - Date.parse(a.em)) / 1000 - fazendo) / x.descansoSeg;
      return fracao > 0 && fracao < 5 ? [fracao] : [];
    });
  });
}

/** Os últimos treinos que contam para o ritmo: o tempo real, o estimado sem margem e os descansos medidos. */
export function medidasDoTempo(programa: Programa, historico: Sessao[], fusoMin?: number) {
  // Do mais recente para trás, só até ter os que contam (31/12/2026): reler o histórico inteiro a cada toque deixava a
  // troca de dia lenta com os anos (0,9 s com 450 treinos).
  const medidas: { real: number; base: number; descansos: number[] }[] = [];
  const ate = Math.max(0, historico.length - TEMPO_CALIBRACAO.olhar);
  for (let i = historico.length - 1; i >= ate && medidas.length < TEMPO_CALIBRACAO.ultimas; i--) {
    const s = historico[i]!;
    const real = resumoSessao(s).minutos;
    if (real === undefined || !treinoFeito(s) || s.encerradaPorAlerta) continue;
    const dia = hojeDaSessao(programa, historico, s, fusoMin).dias.find((d) => d.id === s.diaId);
    if (!dia) continue;
    const prescritas = dia.exercicios.reduce((t, x) => t + x.series, 0);
    const feitas = s.exercicios.reduce((t, e) => t + e.series.length, 0);
    if (!prescritas || feitas / prescritas < TEMPO_CALIBRACAO.feitoMin) continue;
    const base = minutos(dia.exercicios, 0);
    if (base > 0 && real >= TEMPO_CALIBRACAO.realMin * base) medidas.unshift({ real, base, descansos: descansosDe(s, dia) });
  }
  return medidas;
}

/** A proposta de ajuste do tempo estimado, ou null (poucos treinos, diferença pequena ou já ajustado). */
export function calibracaoDoTempo(programa: Programa, historico: Sessao[], o: { margemAtual?: number; fusoMin?: number; medidas?: ReturnType<typeof medidasDoTempo> } = {}): CalibracaoDoTempo | null {
  const atual = colchaoDe({ ...(o.margemAtual !== undefined ? { margemTempo: o.margemAtual } : {}) });
  const medidas = o.medidas ?? medidasDoTempo(programa, historico, o.fusoMin);
  if (medidas.length < TEMPO_CALIBRACAO.sessoesMin) return null;
  const margem = Math.round(Math.min(TEMPO_CALIBRACAO.margemMax, Math.max(TEMPO_CALIBRACAO.margemMin, mediana(medidas.map((m) => m.real / m.base)) - 1)) * 100) / 100;
  const diferenca = Math.round(medidas.reduce((t, m) => t + (m.real - m.base * (1 + atual)), 0) / medidas.length);
  if (Math.abs(diferenca) < TEMPO_CALIBRACAO.diferencaMin || Math.abs(margem - atual) < 0.05) return null;
  const quanto = `cerca de ${Math.abs(diferenca)} min a ${diferenca > 0 ? 'mais' : 'menos'}`;
  const descansos = medidas.flatMap((m) => m.descansos);
  const descanso = descansos.length >= TEMPO_CALIBRACAO.descansosMin ? mediana(descansos) : 1;
  // descanso.por-tipo: o dado da pessoa, sem dizer que ela fez errado
  const curto = diferenca < 0 && descanso < TEMPO_CALIBRACAO.descansoCurto ? ` Seu descanso entre as séries tem ficado em cerca de ${Math.round(descanso * 10) * 10}% do pedido.` : '';
  return {
    sessoes: medidas.length,
    diferenca,
    margem,
    soOTempo: soOTempoMuda(Math.max(atual, colchaoDe(programa)), margem),
    texto: `Seus treinos levam ${quanto} que o previsto (nos últimos ${medidas.length}).${curto} Ajustar a estimativa do tempo?`,
    regraId: r('tempo.calibracao'),
  };
}
