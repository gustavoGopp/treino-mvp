import { diaNoLocal, type DiaNoLocal } from '../../domain/locais';
import { alertaPendente, hojeDaSessao, hojeNoPrograma, opcoesDeHoje, proximoDia, type Hoje, type OpcoesSugestao, type Sessao } from '../../domain/sessao';
import { comAjustes, SEM_AJUSTES, type AjustesDeHoje } from '../../domain/sessao/ajustes';
import { comHalterMaisPesado, type Inventario } from '../../domain/taxonomia/equipamentos';
import { maquinasAnotadas, sessaoEmQuilo } from '../../domain/sessao/quilo';
import { comInventario, localDaSessao, localDoPrograma, localDoTreino, localPorId, perfilDe, programaDe, type Estado } from '../../storage/esquema';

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
  if (!perfil || !local || local.id === doPrograma?.id) return { dia: base, trocas: [], avisos: [], noLocalDoPrograma: true };
  return { ...diaNoLocal(base, perfil, local.inventario), noLocalDoPrograma: false };
}

/** Inventário do local de um treino (o do programa, se a sessão não diz). */
export const inventarioDoTreino = (e: Estado, s?: Pick<Sessao, 'localId'>): Inventario =>
  (localPorId(e, s?.localId) ?? localDoPrograma(e))?.inventario ?? {};

/** "Meus pesos são outros": grava o halter mais pesado no local do treino (o do programa, se a sessão não diz). */
export function corrigirHalterMaisPesado(e: Estado, s: Pick<Sessao, 'localId'> | undefined, maxKg: number): Estado {
  const local = localPorId(e, s?.localId) ?? localDoPrograma(e);
  return local ? comInventario(e, local.id, comHalterMaisPesado(local.inventario, maxKg)) : e;
}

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
const doDia = (diaId: string) => (t: Troca) => t.diaId === diaId;
const comTrocas = (e: Estado, trocas: Troca[]): Estado => {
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
/** "Só neste treino": desfaz o "Trocar sempre" tocado neste treino, e volta a valer a troca que ele tinha encerrado. */
export function soNesteTreino(e: Estado, diaId: string, vaga: string, entra: string): Estado {
  const nova = trocaEmVigor(e, diaId, entra);
  const sai = nova?.sai ?? entra;
  const encerrada = (e.trocasSempre ?? []).filter((t) => t.diaId === diaId && t.sai === sai && t.entra === vaga && t.ate && (!nova || t.ate === nova.desde)).at(-1);
  return comTrocas(
    e,
    (e.trocasSempre ?? []).flatMap((t) => {
      if (t === nova) return [];
      if (t !== encerrada) return [t];
      const { ate: _, ...viva } = t;
      void _;
      return [viva];
    }),
  );
}
/** "Voltar ao de antes", no programa: a vaga volta ao exercício do programa a partir do próximo treino. */
export const voltarAoDoPrograma = (e: Estado, diaId: string, entra: string, agora: string): Estado =>
  comTrocas(e, (e.trocasSempre ?? []).map((t) => (t.diaId === diaId && t.entra === entra && !t.ate ? { ...t, ate: agora } : t)));
const estaNoDia = (e: Estado, diaId: string, exId: string) => !!programaDe(e)?.dias.find((d) => d.id === diaId)?.exercicios.some((x) => x.exId === exId);
/**
 * O que a tela do treino oferece a uma alternativa que entrou hoje: 'sempre' (ela já fica nos próximos), 'pode' (o toque faz
 * efeito) ou 'nao' (o programa não a oferece para esta vaga, como numa troca feita em outro local: a tela não promete).
 */
export function trocaNosProximos(e: Estado, diaId: string, vaga: string, entra: string, agora: string): 'sempre' | 'pode' | 'nao' {
  const fica = (x: Estado) => estaNoDia(x, diaId, entra) && !estaNoDia(x, diaId, vaga);
  return fica(e) ? 'sempre' : fica(trocarSempre(e, diaId, vaga, entra, agora)) ? 'pode' : 'nao';
}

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
