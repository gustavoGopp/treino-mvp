import { POR_ID } from '../biblioteca';
import { contextoDeSelecao, type Perfil } from '../gerador';
import { capacidades, type Inventario } from '../taxonomia/equipamentos';

/** O exercício exige só o que o local tem? (para a propriedade "nenhum exercício exige o que o local não tem") */
export const possivelNoLocal = (exId: string, inventario: Inventario) => {
  const caps = capacidades(inventario);
  return !!POR_ID[exId]?.requer.some((g) => g.every((c) => caps.has(c)));
};

/**
 * Quantas vezes mais opções um local precisa ter para o app sugerir montar o programa por ele (local.base).
 * [opinião] 1,25: o prédio típico tem 59 exercícios possíveis e a academia completa, 118; entre dois lugares parecidos
 * (a casa com halteres e elásticos tem 64), trocar de base muda o programa sem ganho.
 */
export const VANTAGEM_DA_BASE = 1.25;

/**
 * O local que o app sugere como base do programa (local.base), ou null se o de hoje já serve. O programa montado pelo
 * mais completo se ajusta bem ao outro; no sentido contrário, o dia quase não usa os aparelhos a mais. É só sugestão:
 * o programa muda com o toque da pessoa. Empate: o primeiro da lista.
 */
export function baseSugerida(locais: readonly { id: string; inventario: Inventario }[], baseId: string, perfil: Perfil): string | null {
  const opcoes = (inv: Inventario) => contextoDeSelecao(perfil, inv).possiveis.length;
  const base = locais.find((l) => l.id === baseId);
  if (!base) return null;
  const minimo = opcoes(base.inventario) * VANTAGEM_DA_BASE;
  let melhor: { id: string; n: number } | null = null;
  for (const l of locais) {
    const n = opcoes(l.inventario);
    if (l.id !== baseId && n >= minimo && n > (melhor?.n ?? 0)) melhor = { id: l.id, n };
  }
  return melhor?.id ?? null;
}
