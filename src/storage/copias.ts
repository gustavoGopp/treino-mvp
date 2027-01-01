import { del } from 'idb-keyval';
import type { Estado } from './esquema';

// Cópias automáticas no próprio aparelho (01/01/2027): antes de cada troca grande, o app guarda como estava, para a pessoa
// poder voltar. Ficam numa chave separada do estado, que não muda de formato, e nunca saem do aparelho.
export const CHAVE_COPIAS = 'copias-antes';

/**
 * O que aconteceu logo depois da cópia: o programa mudou; os dados vieram de outro arquivo (ou de outra cópia); o app
 * mudou de versão. "ilegivel" é o dado que o app não conseguiu ler na época.
 */
export type Motivo = 'programa' | 'troca' | 'versao' | 'ilegivel';
/** `estado` fica como estava guardado, sem migrar: quem lê migra. */
export type CopiaGuardada = { em: string; motivo: Motivo; estado: unknown };

/** Guarda uma cópia. O código da lista vem à parte (limite de peso da 1ª tela); o service worker já o tem no aparelho. */
export const guardarCopiaAntes = async (motivo: Motivo, estado: unknown): Promise<void> =>
  (await import('./guardarCopia')).porNaLista({ em: new Date().toISOString(), motivo, estado });

export const apagarCopias = (): Promise<void> => del(CHAVE_COPIAS);

/** Os exercícios, as séries e as repetições de cada dia: dois programas com a mesma receita são o mesmo para a pessoa. */
export const receita = (e: Pick<Estado, 'programa'>) => JSON.stringify(e.programa?.programa.dias.map((d) => [d.id, d.exercicios.map((x) => [x.exId, x.series, x.reps, x.rir])]));

/**
 * O que a gravação de `depois` por cima de `antes` tiraria da pessoa: treinos terminados ('troca') ou o programa
 * ou o treino que ela trouxe ('programa'); null se nada se perde. Reabrir o último treino não conta: ele passa a ser o treino aberto.
 */
export function oQueSePerde(antes: Estado, depois: Estado): 'troca' | 'programa' | null {
  if (antes.historico !== depois.historico) {
    const ficam = new Set([...depois.historico.map((s) => s.id), depois.sessaoAtual?.id]);
    if (antes.historico.some((s) => !ficam.has(s.id))) return 'troca';
  }
  if (antes.treinoProprio && !depois.treinoProprio) return 'programa';
  return antes.programa && antes.programa !== depois.programa && receita(antes) !== receita(depois) ? 'programa' : null;
}
