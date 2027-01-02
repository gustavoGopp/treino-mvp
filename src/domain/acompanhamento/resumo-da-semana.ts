import { diaLocal, semanaLocal, treinoFeito, type Sessao } from '../sessao';
import type { EstadoMusculo, ResumoDaSemana } from './semana';

// As palavras e o cartão da semana: só a aba Semana e o fim do treino os usam, e ficam fora do pacote da 1ª tela.

export const TEXTO_ESTADO: Record<EstadoMusculo, string> = {
  'na-meta': 'na meta',
  // lote M3 (22/11/2026): "crescendo" e "mantendo" não diziam o quê; a frase diz o que aquelas séries dão
  crescendo: 'dá para crescer',
  mantendo: 'dá para manter',
  'sem-treino': 'ainda não treinou nesta semana',
};

/**
 * O treino de hoje dentro da semana, em palavras (lote M5, 22/11/2026): "2º treino da semana. Falta 1." É o que o fim do
 * treino diz primeiro. Reconhece o que foi feito e diz o que falta, sem cobrar: quem passa do planejado só vê a conta.
 */
export function treinoNaSemanaEmPalavras(r: Pick<ResumoDaSemana, 'feitos' | 'planejados'>): string {
  if (r.feitos <= 0) return '';
  const n = `${r.feitos}º treino da semana.`;
  const falta = r.planejados - r.feitos;
  if (falta > 1) return `${n} Faltam ${falta}.`;
  if (falta === 1) return `${n} Falta 1.`;
  return falta === 0 ? `${n} Semana completa.` : n;
}

/**
 * Semanas seguidas com treino, contando para trás a partir desta (ou da passada, se esta ainda não tem treino: o número
 * não cai no meio da semana). Só o cartão da semana usa (lote M5). Nas telas do app continua valendo "X das últimas 8
 * semanas com treino", que não zera.
 */
export function semanasSeguidas(historico: Sessao[], hojeIso: string, fusoMin = 0): number {
  const comTreino = new Set(historico.filter(treinoFeito).map((s) => semanaLocal(diaLocal(s.inicio, fusoMin))));
  let w = semanaLocal(diaLocal(hojeIso, fusoMin));
  if (!comTreino.has(w)) w--;
  let n = 0;
  while (comTreino.has(w)) {
    n++;
    w--;
  }
  return n;
}

export type CartaoDaSemana = { feitos: number; planejados: number; linha: string; semanas: boolean[] };

/**
 * O que o cartão da semana mostra (lote M5): só frequência, nunca carga, nem nome de exercício, nem dado de saúde.
 * A segunda linha é a sequência de semanas quando ela existe (2 ou mais); senão, as semanas com treino da janela.
 * Sem treino nesta semana, não há cartão (null): o cartão reconhece o que foi feito, não lembra o que faltou.
 */
export function cartaoDaSemana(r: Pick<ResumoDaSemana, 'feitos' | 'planejados' | 'semanas' | 'comTreino'>, seguidas: number): CartaoDaSemana | null {
  if (r.feitos <= 0) return null;
  const linha = seguidas >= 2 ? `${seguidas}ª semana seguida` : r.semanas.length > 1 ? `${r.comTreino} de ${r.semanas.length} semanas com treino` : '';
  return { feitos: r.feitos, planejados: r.planejados, linha, semanas: r.semanas };
}
