import type { ContextoGuia } from '../../domain/sessao';

// Link para o guia com o contexto de quem abriu (R1): o guia mostra a prescrição da pessoa naquela semana.
export type OrigemGuia = 'programa' | 'treino';
export type ContextoLink = ContextoGuia & { de: OrigemGuia };

export function linkDoGuia(animacaoId: string, ctx: ContextoLink): string {
  const q = new URLSearchParams({ de: ctx.de, dia: ctx.diaId, ex: ctx.exId, ...(ctx.vaga ? { vaga: ctx.vaga } : {}) });
  return `/guia/${animacaoId}?${q.toString()}`;
}

// O guia aberto fora do treino (a aba Exercícios e a evolução; visual novo, parte B): sem prescrição, só com o caminho de volta.
export type OrigemSolta = 'exercicios' | 'evolucao';
/** `doPrograma`: a evolução foi aberta pela lista do treino, e a volta do guia precisa devolver isso a ela. */
export const linkDoGuiaSolto = (animacaoId: string, de: OrigemSolta, exId: string, doPrograma = false) =>
  `/guia/${animacaoId}?${new URLSearchParams({ de, ex: exId, ...(doPrograma ? { via: 'programa' } : {}) }).toString()}`;

/** Para onde o guia aberto sem prescrição volta; null no catálogo (sem origem). */
export function voltaSolta(params: URLSearchParams): { para: string; rotulo: string } | null {
  const de = params.get('de');
  if (de === 'exercicios') return { para: '/exercicios', rotulo: 'Voltar aos exercícios' };
  const exId = params.get('ex');
  return de === 'evolucao' && exId ? { para: `/evolucao/${encodeURIComponent(exId)}${params.get('via') === 'programa' ? '?de=programa' : ''}`, rotulo: 'Voltar à evolução' } : null;
}

export function lerContexto(params: URLSearchParams): ContextoLink | null {
  const de = params.get('de');
  const diaId = params.get('dia');
  const exId = params.get('ex');
  if ((de !== 'programa' && de !== 'treino') || !diaId || !exId) return null;
  const vaga = params.get('vaga');
  return { de, diaId, exId, ...(vaga ? { vaga } : {}) };
}
