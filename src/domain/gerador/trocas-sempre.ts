import { POR_ID } from '../biblioteca';
import { avaliarTriagem, type Triagem } from '../triagem';
import { r } from '../regras';
import { colchaoDe, lembretesDeDor, minutos, type Programa } from './index';

// "Trocar sempre" (selecao.troca-sempre; ok do Gustavo em 31/12/2026): a alternativa ocupa a vaga do programa em todos os
// treinos, até a pessoa voltar atrás. A troca é aplicada na leitura; o programa guardado não muda.

/** No dia `diaId`, `entra` ocupa a vaga de `sai`. */
export type TrocaSempre = { diaId: string; sai: string; entra: string };

/**
 * Só vale a alternativa que o próprio programa oferece para a vaga: elas já passaram pela dor, pelo equipamento e pelo que
 * a pessoa evita. Num programa novo, a troca de um exercício que saiu não faz nada.
 */
export function comTrocasSempre(p: Programa, trocas: TrocaSempre[], triagem?: Triagem): Programa {
  const dores = triagem && avaliarTriagem(triagem);
  return {
    ...p,
    dias: p.dias.map((d) => {
      const doDia = trocas.filter((t) => t.diaId === d.id && POR_ID[t.entra] && !d.exercicios.some((x) => x.exId === t.entra) && d.exercicios.some((x) => x.exId === t.sai && x.alternativas.includes(t.entra)));
      if (!doDia.length) return d;
      const usados = new Set<string>();
      const por = new Map(doDia.flatMap((t) => (usados.has(t.entra) ? [] : (usados.add(t.entra), [[t.sai, t.entra] as const]))));
      const exercicios = d.exercicios.map((x) => {
          const entra = por.get(x.exId);
          const par = x.supersetCom ? { supersetCom: por.get(x.supersetCom) ?? x.supersetCom } : {};
          if (!entra) return { ...x, ...par };
          const alt = POR_ID[entra]!;
          const { dropSet, ...vaga } = x;
          return {
            ...vaga,
            // o drop-set depende de como a carga baixa: só fica entre aparelhos do mesmo tipo
            ...(dropSet && alt.carga === POR_ID[x.exId]?.carga ? { dropSet } : {}),
            ...par,
            exId: alt.id,
            nome: alt.nome,
            tipo: alt.tipo,
            reps: alt.faixaReps,
            unilateral: alt.unilateral,
            animacaoId: alt.animacaoId,
            alternativas: [x.exId, ...x.alternativas.filter((a) => a !== entra)],
            // os motivos do exercício que saiu não são os deste
            porque: [
              { regraId: r('selecao.troca-sempre'), texto: `Você escolheu este no lugar de ${x.nome.toLowerCase()}.` },
              ...(dores ? lembretesDeDor(alt, dores) : []),
            ],
          };
        });
      return { ...d, exercicios, minutosEstimados: minutos(exercicios, colchaoDe(p)) };
    }),
  };
}
