import { ESTACOES_MULTIFUNCIONAL, ITEM_IDS, type EstacaoMultifuncional, type Inventario, type ItemId } from '../taxonomia/equipamentos';

// O mínimo da lista do que falta, usado pelo estado guardado: vai no pacote da 1ª tela, por isso fica à parte (faltas.ts).

/** O que se marca como faltando: um item da taxonomia ou uma estação só do multifuncional. */
export type Falta = ItemId | `multifuncional:${EstacaoMultifuncional}`;
const PREFIXO = 'multifuncional:';
export const FALTAS: Falta[] = [...ITEM_IDS, ...ESTACOES_MULTIFUNCIONAL.map((e) => `${PREFIXO}${e}` as Falta)];
export const estacaoDe = (f: Falta) => (f.startsWith(PREFIXO) ? (f.slice(PREFIXO.length) as EstacaoMultifuncional) : undefined);

/** O inventário sem o que falta: é com ele que se escolhe exercício. */
export function semFaltas(inv: Inventario, faltam: readonly Falta[] = []): Inventario {
  if (!faltam.length) return inv;
  const fica = Object.fromEntries(Object.entries(inv).filter(([k]) => !faltam.includes(k as Falta))) as Inventario;
  const estacoes = faltam.flatMap((f) => estacaoDe(f) ?? []);
  if (!fica.multifuncional || !estacoes.length) return fica;
  const torre = { ...fica.multifuncional, ...Object.fromEntries(estacoes.map((e) => [e, false])) };
  // sem nenhuma estação sobrando, a torre também não conta
  if (ESTACOES_MULTIFUNCIONAL.some((e) => torre[e])) return { ...fica, multifuncional: torre };
  const { multifuncional: _, ...resto } = fica;
  void _;
  return resto as Inventario;
}

/** O cadastro tem este item, ou esta estação? */
export const temNoCadastro = (inv: Inventario, f: Falta) => {
  const e = estacaoDe(f);
  return e ? !!inv.multifuncional?.[e] : f in inv;
};
