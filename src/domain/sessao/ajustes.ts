import type { ExercicioNoLocal } from '../locais';
import { prescricaoDaVaga, type Sessao } from './index';

// Os ajustes do treino antes de começar (registro.treino-feito; entrega "o visual novo", parte A): trocar só hoje, fazer
// primeiro e não fazer hoje. Valem para um dia do programa, na data em que foram feitos, e somem quando o treino começa:
// a lista do treino já sai com eles. "Trocar sempre" não passa por aqui (trocasSempre, em features/treino/acoes.ts).

/** `vaga` é o exercício do programa; é por ela que tudo se acha, mesmo depois de uma troca. */
export type AjustesDeHoje = { trocas: Record<string, string>; primeiro: string[]; fora: string[] };
export const SEM_AJUSTES: AjustesDeHoje = { trocas: {}, primeiro: [], fora: [] };

export const vagaDe = (x: Pick<ExercicioNoLocal, 'exId' | 'noLugarDe'>) => x.noLugarDe ?? x.exId;

/** O par da dupla que está ao lado na lista, ou -1. */
export function parNaLista(lista: ExercicioNoLocal[], i: number): number {
  const com = lista[i]?.supersetCom;
  return com ? [i + 1, i - 1].find((k) => lista[k] && (lista[k]!.exId === com || vagaDe(lista[k]!) === com)) ?? -1 : -1;
}

/** Um exercício e, se estiver em dupla, o par dele: andam juntos na lista. */
const bloco = (lista: ExercicioNoLocal[], i: number): number[] => {
  const j = parNaLista(lista, i);
  return j < 0 ? [i] : [Math.min(i, j), Math.max(i, j)];
};

/** A lista do dia com os ajustes de hoje. Uma troca que o dia não oferece mais é ignorada. */
export function comAjustes(doDia: ExercicioNoLocal[], a: AjustesDeHoje): ExercicioNoLocal[] {
  let lista = doDia;
  // do mais antigo ao mais novo: o último "Fazer primeiro" fica na frente
  for (const vaga of a.primeiro) {
    const i = lista.findIndex((x) => vagaDe(x) === vaga);
    if (i < 0) continue;
    const ks = bloco(lista, i);
    lista = [...ks.map((k) => lista[k]!), ...lista.filter((_, k) => !ks.includes(k))];
  }
  const ficam = lista.filter((x) => !a.fora.includes(vagaDe(x)));
  const base = ficam.length ? ficam : lista;
  const hoje = base.map((x) => {
    const alt = a.trocas[vagaDe(x)];
    return alt && x.alternativas.includes(alt) ? { ...prescricaoDaVaga(x, alt), alternativas: x.alternativas, noLugarDe: vagaDe(x) } : x;
  });
  // um exercício não entra duas vezes: a troca que aponta para quem já está na lista (a de antes foi desfeita) não vale
  const repetida = () => hoje.findIndex((x, k) => x !== base[k] && hoje.some((y, j) => j !== k && y.exId === x.exId));
  for (let k = repetida(); k >= 0; k = repetida()) hoje[k] = base[k]!;
  return hoje;
}

/** "Fazer primeiro" muda alguma coisa? (não, para quem já está na frente) */
export const jaEOPrimeiro = (lista: ExercicioNoLocal[], i: number) => bloco(lista, i)[0] === 0;

/**
 * "Aparelho ocupado": o exercício (e o par da dupla, se os dois ainda têm série a fazer) vai para o fim da lista e
 * continua contando como falta. Devolve a lista nova e onde cada exercício de antes foi parar.
 */
export function paraOFim(exercicios: Sessao['exercicios'], mover: number[]): { exercicios: Sessao['exercicios']; onde: number[] } {
  const ordem = [...exercicios.keys()].filter((k) => !mover.includes(k)).concat([...mover].sort((a, b) => a - b));
  return { exercicios: ordem.map((k) => exercicios[k]!), onde: exercicios.map((_, k) => ordem.indexOf(k)) };
}
