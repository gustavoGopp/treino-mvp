export const treinosPorSemana = (dias: { vezes: number }[]) => dias.reduce((t, d) => t + d.vezes, 0);
/** Os dias da rotina do app, que vai de 2 a 6. */
export const diasDaRotina = (dias: { vezes: number }[]) => Math.min(6, Math.max(2, treinosPorSemana(dias))) as 2 | 3 | 4 | 5 | 6;
