import { POR_ID } from '../../domain/biblioteca';
import { lerTreino, type DiaLido, type ExercicioLido } from '../../domain/treino-proprio/leitor';
import type { DiaProprio } from '../../domain/treino-proprio/programa';
import type { Estado } from '../../storage/esquema';
import { diasDaRotina } from './dias';
import { apagarLocal, gravarLocal, lerLocal, LOCAL } from '../app/local';

// O treino sendo contado, antes de a pessoa usá-lo. Fica no localStorage: fechar o app no meio não perde o que ela escreveu.
export type DiaContado = DiaLido & { id: string };
export type Rascunho = {
  texto: string;
  /** O texto que já virou `dias`: voltar e conferir de novo não desfaz as correções. */
  lido: string;
  dias: DiaContado[];
  /** O que já estava fora da conta num treino guardado. */
  fora?: string[];
};
export const VAZIO: Rascunho = { texto: '', lido: '', dias: [] };

export function lerRascunho(): Rascunho | null {
  try {
    const r = JSON.parse(lerLocal(LOCAL.trazer)) as Rascunho;
    // um exercício que saiu da biblioteca entre uma versão e outra volta como não reconhecido
    const conhecido = (e: ExercicioLido): ExercicioLido => (e.exId && !POR_ID[e.exId] ? { dito: e.dito, series: e.series, supos: e.supos, exId: null, naoSei: true } : e);
    return { ...VAZIO, ...r, dias: r.dias.map((d) => ({ ...d, exercicios: d.exercicios.map(conhecido) })) };
  } catch {
    return null;
  }
}
export const gravarRascunho = (r: Rascunho) => gravarLocal(LOCAL.trazer, JSON.stringify(r));
export const esquecerRascunho = () => apagarLocal(LOCAL.trazer);

/** O treino guardado, pronto para mudar; a troca "sempre" que a pessoa fez num exercício já vem no lugar dele. */
export function rascunhoDoEstado(e: Estado): Rascunho | null {
  if (!e.treinoProprio) return null;
  const troca = (diaId: string, exId: string) => e.trocasSempre?.find((t) => !t.ate && t.sai === exId && t.diaId.startsWith(`${diaId}.`))?.entra ?? exId;
  return {
    ...VAZIO,
    dias: e.treinoProprio.dias.map((d) => ({ ...d, exercicios: d.exercicios.map((x) => ({ ...x, exId: troca(d.id, x.exId), dito: '', supos: false })) })),
    ...(e.treinoProprio.foraDaConta ? { fora: e.treinoProprio.foraDaConta } : {}),
  };
}

/** O próximo id livre ("meu-3"). */
export const novoDiaId = (dias: { id: string }[]) => `meu-${Math.max(0, ...dias.map((d) => Number(d.id.slice(4)) || 0)) + 1}`;

export function contarDoTexto(texto: string): Rascunho {
  const vistos: Record<string, number> = {};
  const dias = lerTreino(texto).map((d, i) => {
    const n = (vistos[d.nome] = (vistos[d.nome] ?? 0) + 1);
    return { ...d, id: `meu-${i + 1}`, nome: n > 1 ? `${d.nome} ${n}` : d.nome };
  });
  return { texto, lido: texto, dias };
}

/** O treino como vai para o app: só o que ele conhece, sem exercício repetido no dia e sem dia vazio. */
export function treinoDoRascunho(r: Rascunho): { dias: DiaProprio[]; foraDaConta: string[] } {
  const dias = r.dias.flatMap((d): DiaProprio[] => {
    const exercicios: DiaProprio['exercicios'] = [];
    for (const { exId, series, reps } of d.exercicios) {
      if (!exId) continue;
      const igual = exercicios.find((x) => x.exId === exId);
      if (igual) igual.series = Math.min(12, igual.series + series);
      else exercicios.push({ exId, series: Math.min(12, Math.max(1, series)), ...(reps ? { reps } : {}) });
    }
    return exercicios.length ? [{ id: d.id, nome: d.nome.trim().slice(0, 60) || 'Treino', vezes: Math.min(7, d.vezes), exercicios }] : [];
  });
  const fora = r.dias.flatMap((d) => d.exercicios.filter((e) => !e.exId).map((e) => e.nota ?? e.dito));
  return { dias, foraDaConta: [...new Set([...(r.fora ?? []), ...fora])] };
}

/** O treino da pessoa no estado. As trocas "sempre" do treino de antes já entraram nele. */
export function comTreinoProprio(e: Estado, dias: DiaProprio[], foraDaConta: string[], em: string): Estado {
  const trocas = e.trocasSempre?.filter((t) => !t.diaId.startsWith('meu-'));
  const { divisao, ...rotina } = e.rotina ?? {};
  void divisao;
  return {
    ...e,
    treinoProprio: { em, dias, ...(foraDaConta.length ? { foraDaConta } : {}) },
    trocasSempre: trocas?.length ? trocas : undefined,
    ajustes: undefined,
    ...(e.rotina ? { rotina: { ...(rotina as typeof e.rotina), diasSemana: diasDaRotina(dias) } } : {}),
  };
}
export const semTreinoProprio = (e: Estado): Estado => ({ ...e, treinoProprio: undefined, trocasSempre: e.trocasSempre?.filter((t) => !t.diaId.startsWith('meu-')) });
