import { diaNoLocal, type DiaNoLocal } from '../../domain/locais';
import { dependeDoQueFalta, perdidasPor } from '../../domain/locais/faltas';
import { alertaPendente, hojeDaSessao, hojeNoPrograma, opcoesDeHoje, proximoDia, type Hoje, type OpcoesSugestao, type Sessao } from '../../domain/sessao';
import { comAjustes, SEM_AJUSTES, type AjustesDeHoje } from '../../domain/sessao/ajustes';
import type { Inventario } from '../../domain/taxonomia/equipamentos';
import { maquinasAnotadas, sessaoEmQuilo } from '../../domain/sessao/quilo';
import { inventarioReal, localDaSessao, localDoPrograma, localDoTreino, localPorId, perfilDe, programaDe, type Estado } from '../../storage/esquema';

// Ações sobre o treino em andamento (estado → estado). Puras: quem chama passa a data de agora e o fuso do aparelho.

/** A prescrição de hoje no programa salvo (bloco, semana, volta de pausa, semana leve). */
export function hojeDoEstado(e: Estado, agora: string, fusoMin = 0): Hoje | null {
  const programa = programaDe(e);
  if (!programa) return null;
  return hojeNoPrograma(programa, e.historico, agora, { fusoMin, ...(e.semanaLeve ? { semanaLeve: e.semanaLeve } : {}) });
}

/** A prescrição de uma sessão, refeita com o histórico de antes dela. */
export const hojeDoTreino = (e: Estado, s: Pick<Sessao, 'id' | 'inicio' | 'semanaLeve'>, fusoMin = 0): Hoje | null => {
  const programa = programaDe(e, s);
  return programa ? hojeDaSessao(programa, e.historico, s, fusoMin) : null;
};

/**
 * O dia de um treino no local escolhido (local.treino-do-dia): no local do programa, o dia do programa; em outro
 * local, cada vaga troca para o equivalente possível ali, com o motivo. A prescrição da semana vale igual.
 * No local do programa, só trocam as vagas que dependem do que a pessoa marcou que não tem ("Não tem nesta academia").
 */
export function diaDoTreino(
  e: Estado,
  s: Pick<Sessao, 'id' | 'inicio' | 'diaId' | 'localId' | 'semanaLeve'>,
  fusoMin = 0,
): (DiaNoLocal & { noLocalDoPrograma: boolean }) | null {
  const hoje = hojeDoTreino(e, s, fusoMin);
  if (!e.programa || !hoje) return null;
  const base = hoje.dias.find((d) => d.id === s.diaId) ?? hoje.dias[0]!;
  const perfil = perfilDe(e);
  const doPrograma = localDoPrograma(e);
  const local = localPorId(e, s.localId) ?? doPrograma;
  const faltam = local?.faltam ?? [];
  const noDoPrograma = local?.id === doPrograma?.id;
  if (!perfil || !local || (noDoPrograma && !faltam.length)) return { dia: base, trocas: [], avisos: [], noLocalDoPrograma: true };
  const d = diaNoLocal(base, perfil, inventarioReal(local), noDoPrograma ? { sai: (id, f) => dependeDoQueFalta(id, local.inventario, faltam, f), perdidas: perdidasPor(local.inventario, faltam) } : undefined);
  if (!faltam.length || !e.sessaoAtual || e.sessaoAtual.id !== s.id) return { ...d, noLocalDoPrograma: false };
  // o treino aberto não perde a prescrição do que já tem série feita, mesmo que a vaga tenha ficado sem substituto
  const vagas = new Set(d.dia.exercicios.map((x) => x.noLugarDe ?? x.exId));
  const feitas = base.exercicios.filter((x) => !vagas.has(x.exId) && e.sessaoAtual!.exercicios.some((y) => (y.noLugarDe ?? y.exId) === x.exId));
  return { ...d, dia: { ...d.dia, exercicios: [...d.dia.exercicios, ...feitas] }, noLocalDoPrograma: false };
}

/** Inventário do local de um treino (o do programa, se a sessão não diz). */
export const inventarioDoTreino = (e: Estado, s?: Pick<Sessao, 'localId'>): Inventario =>
  (localPorId(e, s?.localId) ?? localDoPrograma(e))?.inventario ?? {};

/**
 * Como ler o histórico de carga num treino (progressao.troca-equivalente): nas máquinas, só o do local de hoje (as
 * sessões antigas, sem local, são do 1º local); e, na semana 1 da volta de uma pausa, a calibração só desce.
 */
export function opcoesDaCarga(e: Estado, s: Pick<Sessao, 'id' | 'inicio' | 'localId' | 'semanaLeve'> & { diaId?: string }, fusoMin = 0): OpcoesSugestao {
  const localId = s.localId ?? localDoPrograma(e)?.id;
  const hoje = hojeDoTreino(e, s, fusoMin);
  return {
    ...(localId ? { local: { localId, ...(e.locais?.[0] ? { localPadrao: e.locais[0].id } : {}) } } : {}),
    ...(hoje ? opcoesDeHoje(hoje, s.diaId) : {}),
  };
}

/**
 * Começa o treino de um dia (ou o próximo da rotação), no local escolhido (ou no lembrado). O local fica lembrado
 * para a próxima vez. Se já há um treino em andamento, mantém o atual.
 */
export function iniciarSessao(e: Estado, agora: string, diaId?: string, localId?: string, fusoMin = 0, ajustes: AjustesDeHoje = SEM_AJUSTES): Estado {
  if (e.sessaoAtual || !e.programa) return e;
  // seguranca.alerta.cardiovascular: sem a confirmação da avaliação, nenhum treino novo começa
  if (alertaPendente(e.historico, e.respostas?.alertaAvaliadoEm)) return e;
  const programa = e.programa.programa;
  const id = diaId ?? proximoDia(programa, e.historico).id;
  const hoje = hojeDoEstado(e, agora, fusoMin)!;
  const local = localPorId(e, localId) ?? localDoTreino(e);
  const leve = hoje.semanaLeve ? { semanaLeve: true } : {};
  const d = diaDoTreino(e, { id: agora, inicio: agora, diaId: id, ...(local ? { localId: local.id } : {}), ...leve }, fusoMin);
  const lista: { exId: string; noLugarDe?: string }[] = comAjustes(d?.dia.exercicios ?? hoje.dias.find((x) => x.id === id)!.exercicios, ajustes);
  const exercicios: Sessao['exercicios'] = lista.map((x) => ({ exId: x.exId, ...(x.noLugarDe ? { noLugarDe: x.noLugarDe } : {}), series: [] }));
  const sessaoAtual: Sessao = { id: agora, diaId: id, semana: hoje.semana, inicio: agora, ...(local ? { localId: local.id } : {}), ...leve, exercicios };
  // as trocas que já acabaram só serviam ao treino anterior
  return { ...comTrocas(e, (e.trocasSempre ?? []).filter((t) => !t.ate)), sessaoAtual, ...(local && (e.locais?.length ?? 0) > 1 ? { ultimoLocalId: local.id } : {}) };
}

/** "Prefiro este" (selecao.preferencia): um toque marca; tocar de novo desfaz. Uma preferência por função. */
export function alternarPreferencia(e: Estado, funcaoId: string, exId: string): Estado {
  const atual = e.preferidos ?? {};
  const { [funcaoId]: antes, ...resto } = atual;
  const preferidos = antes === exId ? resto : { ...resto, [funcaoId]: exId };
  if (!Object.keys(preferidos).length) {
    const { preferidos: _, ...sem } = e;
    void _;
    return sem;
  }
  return { ...e, preferidos };
}

type Troca = NonNullable<Estado['trocasSempre']>[number];
export const doDia = (diaId: string) => (t: Troca) => t.diaId === diaId;
export const comTrocas = (e: Estado, trocas: Troca[]): Estado => {
  const { trocasSempre: _, ...resto } = e;
  void _;
  return trocas.length ? { ...resto, trocasSempre: trocas } : resto;
};
/** A troca "sempre" em vigor que pôs `exId` no dia. */
export const trocaEmVigor = (e: Estado, diaId: string, exId: string) => e.trocasSempre?.filter(doDia(diaId)).find((t) => t.entra === exId && !t.ate);
/**
 * "Trocar sempre" (selecao.troca-sempre): a alternativa fica na vaga em todos os treinos do dia, a partir do próximo. `vaga`:
 * o exercício que estava nela; se ele mesmo já era uma troca, vale o do programa. A linha de antes não some: ganha a hora
 * em que acabou, porque o treino aberto começou com ela.
 */
export function trocarSempre(e: Estado, diaId: string, vaga: string, entra: string, agora: string): Estado {
  const sai = trocaEmVigor(e, diaId, vaga)?.sai ?? vaga;
  const antes = (e.trocasSempre ?? []).map((t) => (t.diaId === diaId && t.sai === sai && !t.ate ? { ...t, ate: agora } : t));
  return comTrocas(e, entra === sai ? antes : [...antes, { diaId, sai, entra, desde: agora }]);
}
/** "Voltar ao de antes", no programa: a vaga volta ao exercício do programa a partir do próximo treino. */
export const voltarAoDoPrograma = (e: Estado, diaId: string, entra: string, agora: string): Estado =>
  comTrocas(e, (e.trocasSempre ?? []).map((t) => (t.diaId === diaId && t.entra === entra && !t.ate ? { ...t, ate: agora } : t)));
/** As máquinas em que o número anotado já era quilo (versão 11): converte os treinos e não pergunta de novo. */
export function responderMaquinas(e: Estado, eramQuilo: { exId: string; localId: string }[], agora: string): Estado {
  const converter = (s: Sessao) => sessaoEmQuilo(s, eramQuilo, (x) => localDaSessao(e, x));
  return { ...e, historico: e.historico.map(converter), ...(e.sessaoAtual ? { sessaoAtual: converter(e.sessaoAtual) } : {}), maquinasEmKgEm: agora };
}
/** O que perguntar: as máquinas anotadas pelo número da placa, enquanto a pessoa não respondeu. */
export const maquinasAPerguntar = (e: Estado) =>
  e.maquinasEmKgEm ? [] : maquinasAnotadas([...e.historico, ...(e.sessaoAtual ? [e.sessaoAtual] : [])], (s) => localDaSessao(e, s));

/** A pessoa confirmou que foi avaliada depois do sinal de alerta do coração: os treinos voltam (seguranca.alerta.cardiovascular). */
export const confirmarAvaliacaoDoAlerta = (e: Estado, agora: string): Estado => ({ ...e, respostas: { ...e.respostas, alertaAvaliadoEm: agora } });
