import { estacaoDe, temNoCadastro, type Falta } from '../../domain/locais/sem-faltas';
import type { Inventario, ItemId } from '../../domain/taxonomia/equipamentos';
import { comFaltam, comInventario, localPorId, type Estado } from '../../storage/esquema';

/** O multifuncional de antes, sem nenhuma estação ligada. */
const torreDe = (inv: Inventario) => Object.fromEntries(Object.entries(inv.multifuncional ?? {}).filter(([, v]) => typeof v !== 'boolean'));

/**
 * O cadastro do local salvo pela tela de equipamento: o que a pessoa marcou de novo deixa de faltar; o que continua fora
 * segue na lista, com os dados de antes guardados, para o programa não perder a troca.
 */
export function editarComFaltas(novo: Inventario, antes: Inventario, faltam: readonly Falta[] = []): { inventario: Inventario; faltam: Falta[] } {
  const seguem = faltam.filter((f) => !temNoCadastro(novo, f));
  const estacoes = seguem.flatMap((f) => (temNoCadastro(antes, f) ? (estacaoDe(f) ?? []) : []));
  const itens = seguem.filter((f) => !estacaoDe(f) && f in antes);
  const inventario = {
    ...novo,
    ...Object.fromEntries(itens.map((f) => [f, antes[f as ItemId]])),
    ...(estacoes.length ? { multifuncional: { ...(novo.multifuncional ?? torreDe(antes)), ...Object.fromEntries(estacoes.map((e) => [e, true])) } } : {}),
  } as Inventario;
  return { inventario, faltam: seguem };
}

/** Grava o equipamento que a pessoa editou: o que ela marcou de novo deixa de faltar. */
export function comInventarioEditado(e: Estado, id: string | undefined, inventario: Inventario, nome?: string): Estado {
  const local = localPorId(e, id);
  if (!local?.faltam?.length) return comInventario(e, id, inventario, nome);
  const editado = editarComFaltas(inventario, local.inventario, local.faltam);
  const novo = comInventario(e, local.id, editado.inventario, nome);
  return { ...novo, locais: novo.locais!.map((l) => (l.id === local.id ? comFaltam(l, editado.faltam) : l)) };
}
