import type { Estado } from '../../storage/esquema';

export const treinosPorSemana = (dias: { vezes: number }[]) => dias.reduce((t, d) => t + d.vezes, 0);
/** Quantos treinos a pessoa faz por semana: os do treino que ela trouxe (1 a 7), ou os dias da rotina. */
export const treinosDaSemana = (e: Pick<Estado, 'treinoProprio' | 'rotina'>) => (e.treinoProprio ? treinosPorSemana(e.treinoProprio.dias) : e.rotina?.diasSemana);
/** Os dias da rotina do app, que vai de 2 a 6. */
export const diasDaRotina = (dias: { vezes: number }[]) => Math.min(6, Math.max(2, treinosPorSemana(dias))) as 2 | 3 | 4 | 5 | 6;
