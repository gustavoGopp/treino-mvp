import { POR_ID } from '../biblioteca';
import { CAPACIDADES, capacidades, ITENS, NOME_CAPACIDADE, type Capacidade, type EstacaoMultifuncional, type Inventario, type ItemId } from '../taxonomia/equipamentos';
import { so } from './faltas';
import { estacaoDe, FALTAS, semFaltas, temNoCadastro as tem, type Falta } from './sem-faltas';

// O que a tela pergunta em "Não tem nesta academia", e com que nome. Só baixa quando a pessoa chega lá.

const CAPACIDADE_DA_ESTACAO: Record<EstacaoMultifuncional, Capacidade> = {
  puxador: 'puxador',
  remadaBaixa: 'remada_estacao',
  extensora: 'cadeira_extensora',
  flexora: 'cadeira_flexora',
  voador: 'voador',
  supino: 'supino_maquina',
};
/** "Leg press"; para a estação, "Puxador alto do multifuncional". */
export const nomeDaFalta = (f: Falta): string => {
  const e = estacaoDe(f);
  if (!e) return ITENS[f as ItemId].nome;
  const nome = NOME_CAPACIDADE[CAPACIDADE_DA_ESTACAO[e]];
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} do multifuncional`;
};

export type OpcaoDeFalta = { falta: Falta; nome: string };
/**
 * O que pode estar faltando quando a pessoa diz "não tem" num exercício: um aparelho, ou a lista para ela escolher (o
 * supino com barra pede a barra, o banco e o rack). Com a lista vazia, o exercício não usa aparelho nenhum.
 */
export function opcoesDeFalta(exId: string, inventario: Inventario, faltam: readonly Falta[] = []): OpcaoDeFalta[] {
  const inv = semFaltas(inventario, faltam);
  const caps = capacidades(inv);
  const requer: Capacidade[][] = POR_ID[exId]?.requer ?? [];
  const possiveis = requer.filter((g) => g.every((c) => caps.has(c)));
  const pedidas = [...new Set((possiveis.length ? possiveis : requer).flat())].filter((c) => c !== 'apoio');
  const saida = new Map<Falta, string>();
  for (const c of pedidas) {
    const daqui = FALTAS.filter((f) => f !== 'multifuncional' && tem(inv, f) && CAPACIDADES[c](so(inv, f)));
    if (daqui.length) for (const f of daqui) saida.set(f, nomeDaFalta(f));
    else {
      // nunca esteve no cadastro: o primeiro item que a daria, com o nome do que o exercício pede
      const f = FALTAS.find((x) => !faltam.includes(x) && CAPACIDADES[c](so(x === 'polia_simples' ? inv : {}, x)));
      if (f && !saida.has(f)) saida.set(f, NOME_CAPACIDADE[c].charAt(0).toUpperCase() + NOME_CAPACIDADE[c].slice(1));
    }
  }
  return [...saida].map(([falta, nome]) => ({ falta, nome }));
}
