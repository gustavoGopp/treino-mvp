import { POR_ID } from '../biblioteca';
import type { ExercicioPrescrito } from '../gerador';
import type { ExercicioNoLocal } from '../locais';
import { prescricaoDaVaga, type Sessao } from './index';

// A dupla conduzida (tempo.superserie; docs/revisoes/dupla-conduzida, aprovada pelo Gustavo em 31/12/2026): a tela manda
// fazer um exercício, depois o outro, e só então descansar. Tudo sai das séries já registradas: nada novo é guardado no
// treino. Quem decide a vez, o descanso e o próximo exercício são as funções daqui; a tela só mostra.

type Feito = Sessao['exercicios'][number];
/** Um exercício do treino: a prescrição (a da vaga, ou a da alternativa que entrou nela), o que foi feito e a vaga do dia. */
export type ItemDoTreino = { x: ExercicioPrescrito; feito: Feito; vagaId: string };
/** O que a pessoa soltou da dupla, só neste treino. */
export type SoltosDaDupla = { /** "Fazer separado" */ separados: string[]; /** "Próximo", sem terminar */ pulados: string[] };
export type Dupla = [number, number];

/** Junta o que foi feito com a prescrição do dia; numa troca pela alternativa, a prescrição da vaga com a alternativa. */
export function itensDoTreino(feitos: Feito[], doDia: ExercicioNoLocal[]): ItemDoTreino[] {
  return feitos.map((feito) => {
    const id = feito.noLugarDe ?? feito.exId;
    const vaga = doDia.find((x) => (x.noLugarDe ?? x.exId) === id) ?? doDia[0]!;
    return { x: feito.exId === vaga.exId ? vaga : prescricaoDaVaga(vaga, feito.exId), feito, vagaId: vaga.exId };
  });
}

/** As séries pedidas foram feitas, ou o exercício foi encerrado por segurança. */
export const acabou = ({ x, feito }: ItemDoTreino) => feito.series.length >= x.series || !!feito.interrompido;
/** Saiu numa troca, mas ficou na lista porque já tinha série: quem vale na vaga é o que entrou depois. */
export const superado = (itens: ItemDoTreino[], i: number) => itens.some((t, k) => k > i && t.vagaId === itens[i]!.vagaId);

/** O par deste exercício no programa, se os dois estão juntos na lista (sem nada a fazer no meio). */
export function parDe(itens: ItemDoTreino[], i: number): number | null {
  const com = itens[i]?.x.supersetCom;
  if (!com || superado(itens, i)) return null;
  const j = itens.findIndex((t, k) => t.vagaId === com && !superado(itens, k));
  if (j < 0) return null;
  for (let k = Math.min(i, j) + 1; k < Math.max(i, j); k++) if (!superado(itens, k)) return null;
  return j;
}

export type OpcoesDaDupla = { /** A pessoa já fez uma série deste exercício em algum treino guardado. */ jaFez: (exId: string) => boolean; soltos: SoltosDaDupla };

/**
 * Por que os dois, que são dupla no programa, vão um de cada vez hoje; null se vão em dupla (ou se não há par).
 * - primeira-vez (tempo.superserie.primeira-vez): a pessoa nunca fez um dos dois.
 * - mesmo-musculo: a alternativa que entrou treina o mesmo músculo do outro.
 */
export function motivoSeparado(itens: ItemDoTreino[], i: number, { jaFez, soltos }: OpcoesDaDupla): 'encerrado' | 'escolha' | 'pulado' | 'primeira-vez' | 'mesmo-musculo' | null {
  const j = parDe(itens, i);
  if (j === null) return null;
  const ids = [itens[i]!.feito.exId, itens[j]!.feito.exId];
  if (itens[i]!.feito.interrompido || itens[j]!.feito.interrompido) return 'encerrado';
  if (ids.some((id) => soltos.separados.includes(id))) return 'escolha';
  if (ids.some((id) => soltos.pulados.includes(id))) return 'pulado';
  if (!ids.every(jaFez)) return 'primeira-vez';
  const [a, b] = ids.map((id) => POR_ID[id]?.musculos.primarios ?? []);
  return a!.some((m) => b!.includes(m)) ? 'mesmo-musculo' : null;
}

/** A dupla em que este exercício está hoje, na ordem da lista; null se ele vai sozinho. */
export function duplaDe(itens: ItemDoTreino[], i: number, o: OpcoesDaDupla): Dupla | null {
  const j = parDe(itens, i);
  return j === null || motivoSeparado(itens, i, o) ? null : [Math.min(i, j), Math.max(i, j)];
}

/** De quem é a vez: o 1º abre a rodada, o 2º fecha; quem já acabou não volta. */
export function vezDe(itens: ItemDoTreino[], [a, b]: Dupla): number {
  if (acabou(itens[a]!)) return b;
  if (acabou(itens[b]!)) return a;
  return itens[a]!.feito.series.length <= itens[b]!.feito.series.length ? a : b;
}

/** "Rodada 2 de 3", pelo exercício com menos séries; null quando só falta a série que sobra de um deles. */
export function rodadaDe(itens: ItemDoTreino[], [a, b]: Dupla): { n: number; de: number } | null {
  if (acabou(itens[a]!) && acabou(itens[b]!)) return null;
  const de = Math.min(itens[a]!.x.series, itens[b]!.x.series);
  const n = Math.min(itens[a]!.feito.series.length, itens[b]!.feito.series.length) + 1;
  return n > de ? null : { n, de };
}

/**
 * Depois de salvar uma série de `i` (já contada em `itens`): o exercício que vem e o descanso; sem descanso (null) se o
 * outro ainda não fez a série desta rodada. No fim da rodada, vale o maior descanso dos dois, como na conta do tempo
 * (`minutos`); na série que sobra, o do próprio exercício.
 */
export function aposSerie(itens: ItemDoTreino[], dupla: Dupla, i: number): { indice: number; descanso: number | null } {
  const outro = itens[dupla[0] === i ? dupla[1] : dupla[0]]!;
  const feitas = itens[i]!.feito.series.length;
  const doOutro = outro.feito.series.length;
  const indice = vezDe(itens, dupla);
  if (!acabou(outro) && doOutro < feitas) return { indice, descanso: null };
  return { indice, descanso: doOutro < feitas ? itens[i]!.x.descansoSeg : Math.max(itens[i]!.x.descansoSeg, outro.x.descansoSeg) };
}

/**
 * O exercício da última série feita na dupla; null se nenhum tem série. `ordem` são os exercícios das séries salvas nesta
 * aba; sem ela (o app foi reaberto), vale a ordem da lista: o 2º fecha a rodada.
 */
export function ultimaFeita(itens: ItemDoTreino[], [a, b]: Dupla, ordem: string[] = []): number | null {
  const ultimo = [...ordem].reverse().find((id) => [a, b].some((k) => itens[k]!.feito.exId === id));
  const salvo = [a, b].find((k) => itens[k]!.feito.exId === ultimo && itens[k]!.feito.series.length);
  if (salvo !== undefined) return salvo;
  const [na, nb] = [itens[a]!.feito.series.length, itens[b]!.feito.series.length];
  return na + nb === 0 ? null : na > nb ? a : b;
}

/** O exercício que vem depois deste: o par que ainda falta (menos o que a pessoa pulou) ou o seguinte à dupla; null no fim. */
export function proximoIndice(itens: ItemDoTreino[], i: number, soltos: SoltosDaDupla, paradoAntes: (t: ItemDoTreino) => boolean = () => false): number | null {
  const j = parDe(itens, i);
  if (j !== null && !acabou(itens[j]!) && !soltos.pulados.includes(itens[j]!.feito.exId)) return j;
  // o que ainda falta: primeiro daqui para a frente e, sem nada, o que ficou para trás (31/12/2026: o fim da lista
  // anunciava "exercício 7 de 6", e quem tinha pulado um precisava voltar um por um até ele)
  const falta = (t: ItemDoTreino, k: number) => k !== i && !acabou(t) && !superado(itens, k);
  const depois = itens.findIndex((t, k) => k > Math.max(i, j ?? i) && falta(t, k));
  if (depois >= 0) return depois;
  // o que parou por segurança no treino anterior e foi pulado hoje não "ficou faltando": o app mandou pular
  const atras = itens.findIndex((t, k) => falta(t, k) && !(paradoAntes(t) && !t.feito.series.length));
  return atras >= 0 ? atras : null;
}
