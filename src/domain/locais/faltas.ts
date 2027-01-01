import { POR_ID } from '../biblioteca';
import type { Funcao } from '../gerador/funcoes';
import { capacidades, ESTACOES_MULTIFUNCIONAL, ITEM_IDS, type Capacidade, type Inventario, type ItemId } from '../taxonomia/equipamentos';
import { estacaoDe, semFaltas, type Falta } from './sem-faltas';

// "Não tem nesta academia" (local.treino-do-dia; decisão do Gustavo, 01/01/2027: trocar só o que depende da máquina). O que
// a pessoa marcou fica numa lista do local, à parte do inventário: o programa guardado não muda, as vagas que dependem do
// que falta trocam na leitura, e tirar a marca devolve tudo.

/** Um item com tudo o que pode ter, para saber o que ele permite quando o inventário nunca o teve (o treino que a pessoa trouxe). */
const COMPLETO = {
  ...Object.fromEntries(ITEM_IDS.map((id) => [id, {}])),
  polia_simples: { altura: 'regulavel' },
  banco_regulavel: { declina: true },
  voador: { invertido: true },
  triceps_maquina: { acimaDaCabeca: true },
  multifuncional: Object.fromEntries(ESTACOES_MULTIFUNCIONAL.map((e) => [e, true])),
} as unknown as Inventario;
/** Um inventário só com o item (ou a estação). */
export const so = (inv: Inventario, f: Falta): Inventario => {
  const e = estacaoDe(f);
  return (e ? { multifuncional: { [e]: true } } : { [f]: inv[f as ItemId] ?? COMPLETO[f as ItemId] }) as Inventario;
};

/**
 * As capacidades que o local perde com o que foi marcado. O aparelho conta com tudo o que poderia ter (o voador que inverte),
 * porque o treino trazido pode usar o que o cadastro não diz; menos a polia, em que a altura diz qual das duas falta.
 */
export function perdidasPor(inv: Inventario, faltam: readonly Falta[]): Set<Capacidade> {
  const ficam = capacidades(semFaltas(inv, faltam));
  return new Set(faltam.flatMap((f) => [...capacidades(so(f === 'polia_simples' ? inv : {}, f))]).filter((c) => !ficam.has(c)));
}

/** O exercício sai deste local por causa do que foi marcado? O que já não era possível antes, por outro motivo, fica como está. */
export function dependeDoQueFalta(exId: string, inv: Inventario, faltam: readonly Falta[], funcao?: Funcao): boolean {
  if (!faltam.length) return false;
  const e = POR_ID[exId];
  if (!e) return false;
  const caps = capacidades(semFaltas(inv, faltam));
  const perdidas = perdidasPor(inv, faltam);
  const condicoes = funcao?.condicoes?.[exId] ?? [];
  const possivel = e.requer.some((g) => g.every((c) => caps.has(c)));
  return (!possivel && e.requer.some((g) => g.some((c) => perdidas.has(c)))) || condicoes.some((c) => perdidas.has(c));
}
