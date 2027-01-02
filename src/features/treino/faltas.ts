import { POR_ID } from '../../domain/biblioteca';
import { dependeDoQueFalta } from '../../domain/locais/faltas';
import type { Falta } from '../../domain/locais/sem-faltas';
import type { ExercicioNoLocal } from '../../domain/locais';
import type { Sessao } from '../../domain/sessao';
import { comFaltam, localDoPrograma, localPorId, type Estado } from '../../storage/esquema';
import { diaDoTreino, hojeDoEstado, semEvitados } from './acoes';
import { alternativasDeHoje, ficaNaTroca } from './durante';

// "Não tem nesta academia" (local.treino-do-dia): marca o que falta num local, acerta o treino aberto e conta o que mudou em
// todos os treinos. Puro, como acoes.ts; fica à parte para só baixar quando a pessoa toca no botão.

const vagaDe = (x: { exId: string; noLugarDe?: string }) => x.noLugarDe ?? x.exId;

/** Marca a falta no local. Com um treino aberto ali, o que ainda não começou e depende dela troca também; série feita não sai. */
export function marcarFalta(e: Estado, localId: string, falta: Falta, fusoMin = 0, /** O exercício em que a pessoa tocou. */ tocado?: string): Estado {
  const local = localPorId(e, localId);
  if (!local || local.faltam?.includes(falta)) return e;
  const faltam = [...(local.faltam ?? []), falta];
  const novo: Estado = { ...e, locais: e.locais!.map((l) => (l.id === localId ? comFaltam(l, faltam) : l)) };
  const s = e.sessaoAtual;
  if (!s || (s.localId ?? localDoPrograma(e)?.id) !== localId) return novo;
  const dia = diaDoTreino(novo, s, fusoMin)?.dia;
  if (!dia) return novo;
  const cadastro = semEvitados(e, local);
  const sai = (id: string) => dependeDoQueFalta(id, cadastro, faltam);
  const naLista = new Set(s.exercicios.filter((x) => !sai(x.exId)).map((x) => x.exId));
  const exercicios = s.exercicios.flatMap((feito, i): Sessao['exercicios'] => {
    if (!sai(feito.exId) || feito.interrompido) return [feito];
    const fica = ficaNaTroca(feito);
    const x = dia.exercicios.find((y) => vagaDe(y) === vagaDe(feito));
    const jaTemOutro = s.exercicios.some((y, k) => k > i && vagaDe(y) === vagaDe(feito));
    // o que já tem série fica como foi feito; só o exercício tocado ganha substituto para o que falta dele
    if (fica && (feito.exId !== tocado || jaTemOutro || !x || feito.series.length >= x.series)) return [feito];
    const entra = x && alternativasDeHoje(s, [x.exId, ...x.alternativas]).find((id) => !sai(id) && !naLista.has(id));
    if (!entra) return fica ? [feito] : [];
    naLista.add(entra);
    const nova = { exId: entra, ...(entra === vagaDe(feito) ? {} : { noLugarDe: vagaDe(feito) }), series: [] };
    return fica ? [feito, nova] : [nova];
  });
  // o treino aberto nunca fica vazio
  return { ...novo, sessaoAtual: { ...s, exercicios: exercicios.length ? exercicios : s.exercicios } };
}

/** "Desfazer": a lista do local e o treino aberto voltam a como estavam. */
export function desfazerFalta(e: Estado, antes: Estado, localId: string): Estado {
  const faltam = localPorId(antes, localId)?.faltam ?? [];
  const { sessaoAtual: _, ...resto } = e;
  void _;
  return {
    ...resto,
    ...(antes.sessaoAtual ? { sessaoAtual: antes.sessaoAtual } : {}),
    locais: e.locais!.map((l) => (l.id === localId ? comFaltam(l, faltam) : l)),
  };
}

/** Uma vaga que mudou. Sem `entra`, ela fica sem substituto. */
export type Mudanca = { dia: string; sai: string; entra?: string };
/** O que muda, em todos os treinos do programa naquele local, entre dois estados. */
export function mudancas(antes: Estado, depois: Estado, localId: string, agora: string, fusoMin = 0): Mudanca[] {
  const lista = (e: Estado, diaId: string): ExercicioNoLocal[] => diaDoTreino({ ...e, sessaoAtual: undefined }, { id: agora, inicio: agora, diaId, localId }, fusoMin)?.dia.exercicios ?? [];
  return (hojeDoEstado(antes, agora, fusoMin)?.dias ?? []).flatMap((d) => {
    const agoraNoDia = lista(depois, d.id);
    return lista(antes, d.id).flatMap((x) => {
      const y = agoraNoDia.find((z) => vagaDe(z) === vagaDe(x));
      return y?.exId === x.exId ? [] : [{ dia: d.nome, sai: POR_ID[x.exId]!.nome, ...(y ? { entra: y.nome } : {}) }];
    });
  });
}

/** O exercício tocado sai mesmo, no programa ou só no treino de hoje? (não, se dá para fazer com o que sobra) */
export function saiDoTreino(e: Estado, localId: string, exId: string): boolean {
  const local = localPorId(e, localId)!;
  return dependeDoQueFalta(exId, semEvitados(e, local), local.faltam ?? []);
}
