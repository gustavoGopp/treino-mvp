import { z } from 'zod';
import { ARTICULACOES, BIBLIOTECA, MUSCULOS, PADROES } from '../domain/biblioteca';
import { GRUPOS, OBJETIVOS, type Grupo, type Perfil, type Programa } from '../domain/gerador';
import { comCuidadosDaPressao } from '../domain/gerador/pressao';
import { comTrocasSempre } from '../domain/gerador/trocas-sempre';
import { DIVISAO_IDS } from '../domain/gerador/divisoes';
import { CONFIANCA_TECNICA, TEMPOS_DE_TREINO } from '../domain/nivel';
import { FALTAS, semFaltas, type Falta } from '../domain/locais/sem-faltas';
import { NIVEIS } from '../domain/regras';
import { ITEM_IDS, inventarioSchema, type ItemId } from '../domain/taxonomia/equipamentos';
import { avaliarTriagem, RESPOSTA_IDS, type RespostaId } from '../domain/triagem';

// Estado guardado no aparelho (IndexedDB) e no arquivo de exportação. Versionado: toda mudança de formato
// ganha uma versão nova e uma migração em src/storage/migracao.ts, com teste.

export const VERSAO_ESTADO = 14;

const enumDe = <T extends string>(xs: readonly T[]) => z.enum(xs as unknown as [T, ...T[]]);
const ids = <T extends { id: string }>(xs: readonly T[]) => xs.map((x) => x.id) as T['id'][];
const data = z.string().datetime({ offset: true });

const articulacao = enumDe(ARTICULACOES);
const musculo = enumDe(MUSCULOS);
const nivel = enumDe(NIVEIS);
const grupo = enumDe(Object.keys(GRUPOS) as Grupo[]);
const itemId = enumDe(ITEM_IDS as ItemId[]);
const exercicioId = z.string().refine((id) => BIBLIOTECA.some((e) => e.id === id), 'exercício fora da biblioteca');
const faixa = z.tuple([z.number(), z.number()]);

export const triagemSchema = z.object({
  respostas: z.object(Object.fromEntries(RESPOSTA_IDS.map((id) => [id, z.boolean()])) as Record<RespostaId, z.ZodBoolean>),
  /**
   * Desde a versão 10 (lote M6): presente = "sim" em pressão alta, com o seguimento (seguranca.triagem.pressao).
   * Um app da versão 9 jogaria este campo fora e liberaria o programa sem as perguntas: por isso a versão subiu.
   */
  pressao: z
    .object({ controlada: z.enum(['sim', 'nao', 'nao-sei']), restricao: z.boolean(), soRemedioDaPressao: z.boolean().optional() })
    .strict()
    .optional(),
  /**
   * Regiões marcadas e a dor de hoje, de 0 a 10 (seguranca.dor.programa). Desde a versão 5, é o único lugar
   * da dor no cadastro. Sem nota = região de um estado antigo, que segue excluída até a pessoa dar a nota.
   */
  dores: z.array(z.object({ articulacao, nota: z.number().int().min(0).max(10).optional() }).strict()).optional(),
  liberacaoConfirmada: z.boolean().optional(),
  /** Data em que a pessoa confirmou a liberação (seguranca.triagem). Só a data: nada sobre o profissional. */
  liberacaoConfirmadaEm: data.optional(),
});

export const nivelSchema = z.object({
  respostas: z.object({
    tempoContinuo: enumDe(ids(TEMPOS_DE_TREINO)),
    semanasParado: z.number().int().min(0).max(520),
    tecnica: enumDe(ids(CONFIANCA_TECNICA)),
  }),
  escolhido: nivel,
});

export const rotinaSchema = z.object({
  diasSemana: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  /** Divisão escolhida (divisao.recomendacao). Ausente = a pessoa não escolheu, e vale a recomendada. */
  divisao: enumDe(DIVISAO_IDS).optional(),
  minutosSessao: z.number().int().min(20).max(150),
  prioridades: z.array(grupo),
  /** Objetivo (objetivo.pergunta). Ausente = a pessoa não respondeu, e vale "ganhar músculo". */
  objetivo: enumDe(OBJETIVOS).optional(),
});

export const restricoesSchema = z.object({
  evitarExercicios: z.array(exercicioId),
  evitarEquipamentos: z.array(itemId),
});

const porque = z.object({ regraId: z.string(), texto: z.string() });
const exercicioPrescrito = z.object({
  exId: exercicioId,
  nome: z.string(),
  padrao: enumDe(PADROES),
  tipo: z.enum(['composto', 'isolador']),
  funcao: z.string().optional(),
  series: z.number().int().positive(),
  reps: faixa,
  rir: faixa,
  descansoSeg: z.number().nonnegative(),
  unilateral: z.boolean(),
  animacaoId: z.string().nullable(),
  supersetCom: z.string().optional(),
  dropSet: z.boolean().optional(),
  alternativas: z.array(exercicioId),
  porque: z.array(porque),
});
const volume = z.record(musculo, z.number()).transform((v) => v as Partial<Record<z.infer<typeof musculo>, number>>);

export const programaSchema = z.object({
  versao: z.literal(1),
  entradasHash: z.string(),
  /** O nível para o qual o programa foi montado (versão 9; progressao.estagnacao). Ausente no programa antigo. */
  nivel: enumDe(NIVEIS).optional(),
  divisao: z.string(),
  divisaoId: enumDe(DIVISAO_IDS).optional(),
  dias: z.array(
    z.object({ id: z.string(), nome: z.string(), exercicios: z.array(exercicioPrescrito), minutosEstimados: z.number() }),
  ),
  volumeSemanal: volume,
  metas: volume,
  fases: z.array(
    z.object({ semanas: z.string(), fatorSeries: z.number(), rir: faixa.nullable(), texto: z.string(), regraId: z.string() }),
  ),
  avisos: z.array(porque),
  porque: z.array(porque),
  regioesExcluidas: z.array(articulacao),
  /** A margem pessoal de tempo com que o programa foi estimado (versão 8; tempo.calibracao). */
  margemTempo: z.number().min(-0.4).max(0.5).optional(),
}) satisfies z.ZodType<Programa, z.ZodTypeDef, unknown>;

const carga = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('kg'), kg: z.number().nonnegative() }),
  /** O quilo da torre da máquina ou da polia, e o quilo de ajuda da assistida (versão 11). */
  z.object({ tipo: z.literal('pilha'), kg: z.number().positive() }),
  z.object({ tipo: z.literal('ajuda'), kg: z.number().positive() }),
  // até a versão 10, a máquina era registrada pelo número da placa: fica no histórico, sem entrar nas sugestões
  z.object({ tipo: z.literal('placa'), placa: z.number().int().positive() }),
  z.object({ tipo: z.literal('anilha'), kgPorLado: z.number().nonnegative() }),
  z.object({ tipo: z.literal('contrapeso'), placa: z.number().int().positive() }),
  z.object({ tipo: z.literal('degrau'), degrau: z.number().int().nonnegative() }),
]);
const serie = z.object({
  carga,
  reps: z.number().int().nonnegative(),
  /** Ausente = "Quantas ainda conseguiria?" em branco (versão 11). */
  rir: z.number().int().min(0).max(10).optional(),
  /** Quando foi salva (versão 11). */
  em: data.optional(),
  amplitudeCompleta: z.boolean().optional(),
  dor: z.number().int().min(0).max(10).optional(),
  /** Quedas de carga do drop set (tempo.drop-set), registradas na última série; a progressão não as usa. */
  quedas: z.array(z.object({ carga, reps: z.number().int().nonnegative() })).max(2).optional(),
  /** Série de acerto da calibração (progressao.calibracao): fica no histórico, fora da dupla progressão. */
  calibracao: z.boolean().optional(),
});
export const sessaoSchema = z.object({
  id: z.string(),
  diaId: z.string(),
  semana: z.number().int().positive(),
  inicio: data,
  fim: data.optional(),
  encerradaPorAlerta: z.boolean().optional(),
  alerta: z.enum(['cauda-equina']).optional(),
  /** Local onde o treino foi feito (R1b). Sessão sem local = de antes do R1b, feita no 1º local (o único que existia). */
  localId: z.string().optional(),
  exercicios: z.array(
    z.object({
      exId: exercicioId,
      noLugarDe: exercicioId.optional(),
      series: z.array(serie),
      interrompido: z.boolean().optional(),
      /** Nota de dor dada antes de qualquer série (versão 8; seguranca.dor.escala). */
      dorSemSerie: z.number().int().min(1).max(10).optional(),
    }),
  ),
  /**
   * Exercícios registrados cujo id saiu da biblioteca (versão 8; storage/ids.ts): ficam guardados como estavam, fora
   * das regras e das telas, para o registro não se perder nem deixar o estado ilegível.
   */
  foraDaBiblioteca: z.array(z.object({ exId: z.string(), series: z.array(serie) }).passthrough()).optional(),
  /** Toque opcional no fim do treino (R2; deload.semana-leve). Nada vem marcado: ausente = a pessoa não tocou. */
  hojeFoi: z.enum(['leve', 'normal', 'pesado']).optional(),
  /** Feita durante uma semana leve aceita (R2): fora da dupla progressão e da estagnação. */
  semanaLeve: z.boolean().optional(),
});

/** Um local de treino (R1b): o nome que a pessoa escolheu e o inventário dele. */
export const localSchema = z.object({
  id: z.string().regex(/^local-\d+$/),
  nome: z.string().trim().min(1).max(40),
  inventario: inventarioSchema,
  /** O que a pessoa marcou que não tem ali (versão 13; "Não tem nesta academia"). Ausente = nada marcado. */
  faltam: z.array(enumDe(FALTAS)).optional(),
});
export type Local = z.infer<typeof localSchema>;

export const estadoSchema = z.object({
  versao: z.literal(VERSAO_ESTADO),
  avisoAceitoEm: data.optional(),
  triagem: triagemSchema.optional(),
  nivel: nivelSchema.optional(),
  rotina: rotinaSchema.optional(),
  /** Locais de treino, cada um com o seu inventário (R1b). O 1º vem do cadastro. */
  locais: z
    .array(localSchema)
    .refine((ls) => new Set(ls.map((l) => l.id)).size === ls.length, 'id de local repetido')
    .optional(),
  /** Local para o qual o programa é montado. Ausente = o 1º local. */
  localPrincipalId: z.string().optional(),
  /** Último local escolhido em "onde vou treinar hoje" (lembrado, mas a escolha continua visível). */
  ultimoLocalId: z.string().optional(),
  /** "Prefiro este" por função (selecao.preferencia): id da função → id do exercício. Nada vem preferido. */
  preferidos: z.record(z.string(), exercicioId).optional(),
  restricoes: restricoesSchema.optional(),
  /**
   * "Trocar sempre" (versão 11): na vaga do dia, entra a alternativa no lugar do exercício do programa. O programa salvo
   * não muda, e desfazer é tirar a linha (trocasNoPrograma, abaixo).
   */
  trocasSempre: z.array(z.object({ diaId: z.string(), sai: exercicioId, entra: exercicioId, /** Só vale nos treinos começados depois do toque. */ desde: data, /** Acabou (trocada por outra, ou desfeita). Fica até o próximo treino começar: o treino aberto segue com ela. */ ate: data.optional() })).optional(),
  /** Quando a pessoa disse quais máquinas já estavam em quilo (versão 11); ausente = ainda não respondeu. */
  maquinasEmKgEm: data.optional(),
  /**
   * Programa salvo: só muda quando a pessoa pede (docs/pesquisa/09-decisoes-m3.md, seção 5). `localId` é o local
   * para o qual ele foi montado (ausente = o 1º local).
   */
  programa: z.object({ programa: programaSchema, geradoEm: data, localId: z.string().optional() }).optional(),
  /**
   * O treino que a pessoa trouxe (versão 12; docs/revisoes/trazer-o-meu-treino). Presente = o programa sai dele, e
   * "Atualizar" o monta de novo sem mudar os exercícios nem as séries. `foraDaConta`: o que o app ainda não tem.
   */
  treinoProprio: z
    .object({
      em: data,
      dias: z
        .array(
          z.object({
            id: z.string().regex(/^meu-\d+$/),
            nome: z.string().trim().min(1).max(60),
            vezes: z.number().int().min(1).max(7),
            exercicios: z.array(z.object({ exId: exercicioId, series: z.number().int().min(1).max(12), reps: z.tuple([z.number().int().positive(), z.number().int().positive()]).optional() })),
          }),
        )
        .min(1),
      foraDaConta: z.array(z.string()).optional(),
    })
    .optional(),
  /** Painel de ajustes calculados: "Manter" recolhe o painel até a pessoa reabrir. */
  ajustes: z.object({ recolhido: z.boolean() }).optional(),
  /** Sessões terminadas, da mais antiga à mais recente (M5). */
  historico: z.array(sessaoSchema),
  /** Treino em andamento, salvo a cada série para não se perder se o app fechar. */
  sessaoAtual: sessaoSchema.optional(),
  /** Semana leve aceita pela pessoa (R2; deload.semana-leve): vale por 7 dias a partir de `inicio`. */
  semanaLeve: z.object({ inicio: data, /** "Voltar ao normal" antes dos 7 dias. */ encerradaEm: data.optional() }).optional(),
  /** Respostas às ofertas do acompanhamento (R2). Nada é decidido sem o toque da pessoa. */
  respostas: z
    .object({
      /** "Manter" na oferta de um programa com menos dias (acompanhamento.mensagens): esconde a oferta por 4 semanas. */
      revisaoMetaEm: data.optional(),
      /** Resposta à proposta de refazer o nível depois de mais de 26 semanas (readaptacao.durante-uso). */
      voltaLongaEm: data.optional(),
      /** "Agora não" na sugestão da semana leve: esconde a oferta por 7 dias (R5a). */
      semanaLeveEm: data.optional(),
      /** "Não" ao ajuste do tempo estimado (tempo.calibracao). */
      tempoEm: data.optional(),
      /** "Confirmo que fui avaliado" depois de um treino encerrado por sinal de alerta do coração (seguranca.alerta.cardiovascular). */
      alertaAvaliadoEm: data.optional(),
    })
    .optional(),
  /** Margem pessoal do tempo estimado (tempo.calibracao), só com o aceite: substitui os 10% de tempo.colchao. */
  margemTempo: z.number().min(-0.4).max(0.5).optional(),
  /** A data da última mudança de cada parte (versão 14; storage/carimbo.ts). Ausente = mudou antes de haver datas. */
  mudou: z.record(z.string(), data).optional(),
});

export type Estado = z.infer<typeof estadoSchema>;
export type TriagemSalva = z.infer<typeof triagemSchema>;
export type NivelSalvo = z.infer<typeof nivelSchema>;
export type Rotina = z.infer<typeof rotinaSchema>;
export type Restricoes = z.infer<typeof restricoesSchema>;

export const estadoVazio = (): Estado => ({ versao: VERSAO_ESTADO, historico: [] });

// Locais (R1b). Funções puras sobre o estado: quem chama nunca lê `locais` direto.
/** O local para o qual o programa é montado: o marcado como principal, ou o 1º. */
export const localPrincipal = (e: Estado): Local | undefined =>
  e.locais?.find((l) => l.id === e.localPrincipalId) ?? e.locais?.[0];
export const localPorId = (e: Estado, id: string | undefined): Local | undefined => e.locais?.find((l) => l.id === id);
/** Inventário do local principal: o do programa. */
export const inventarioPrincipal = (e: Estado) => localPrincipal(e)?.inventario;
/** Local lembrado para o treino de hoje: o último usado, se ainda existe; senão, o principal. */
export const localDoTreino = (e: Estado): Local | undefined => localPorId(e, e.ultimoLocalId) ?? localPrincipal(e);
/** Local do programa salvo: aquele para o qual ele foi montado (ausente = o 1º local). */
export const localDoPrograma = (e: Estado): Local | undefined => localPorId(e, e.programa?.localId) ?? e.locais?.[0];
/** Local de uma sessão: a de antes do R1b, sem local, foi feita no 1º local (o único que existia). */
export const localDaSessao = (e: Estado, s: { localId?: string }): string | undefined => s.localId ?? e.locais?.[0]?.id;
/** Próximo id livre ("local-2", "local-3"…), determinístico. */
export function novoLocalId(e: Estado): string {
  const usados = new Set((e.locais ?? []).map((l) => l.id));
  let n = 1;
  while (usados.has(`local-${n}`)) n++;
  return `local-${n}`;
}
/** Grava o inventário de um local (cria o 1º, "Meu local", no cadastro). */
export function comInventario(e: Estado, id: string | undefined, inventario: Local['inventario'], nome?: string): Estado {
  const locais = e.locais ?? [];
  const alvo = id ?? locais[0]?.id;
  if (alvo && locais.some((l) => l.id === alvo))
    return { ...e, locais: locais.map((l) => (l.id === alvo ? { ...l, inventario, ...(nome ? { nome } : {}) } : l)) };
  return { ...e, locais: [...locais, { id: alvo ?? novoLocalId(e), nome: nome ?? NOME_LOCAL_PADRAO, inventario }] };
}
/** O que o local tem de verdade: o cadastro, sem o que a pessoa marcou que falta. */
export const inventarioReal = (l: Pick<Local, 'inventario' | 'faltam'> | undefined): Local['inventario'] => (l ? semFaltas(l.inventario, l.faltam) : {});
/** O local com outra lista do que falta. */
export const comFaltam = (l: Local, faltam: readonly Falta[]): Local => {
  const { faltam: _, ...resto } = l;
  void _;
  return faltam.length ? { ...resto, faltam: [...faltam] } : resto;
};
/**
 * Antes de o gerador montar o programa de novo, o que falta sai do cadastro do local principal: o programa novo já nasce sem
 * ele. O treino que a pessoa trouxe não passa por isso: os exercícios são os dela, e a lista continua trocando o que não dá.
 */
export function semPendencias(e: Estado): Estado {
  const principal = localPrincipal(e);
  if (e.treinoProprio || !principal?.faltam?.length) return e;
  const limpo = comFaltam({ ...principal, inventario: inventarioReal(principal) }, []);
  return { ...e, locais: e.locais!.map((l) => (l.id === principal.id ? limpo : l)) };
}
/**
 * Por que um local não pode ser apagado agora, ou null se pode (pacote D2, 22/11/2026). O programa tem de seguir
 * válido: fica o único local, o principal, o local para o qual o programa guardado foi montado e o do treino aberto.
 */
export function porQueNaoApagarLocal(e: Estado, id: string): string | null {
  const locais = e.locais ?? [];
  if (!locais.some((l) => l.id === id)) return 'Este local não existe mais.';
  if (locais.length < 2) return 'É o único local: o programa precisa de um.';
  if (localPrincipal(e)?.id === id) return 'É o local principal. Torne outro o principal antes de apagar este.';
  if (localDoPrograma(e)?.id === id) return 'O programa de hoje foi montado para este local. Atualize o programa no início e apague depois.';
  if (e.sessaoAtual && (e.sessaoAtual.localId ?? locais[0]?.id) === id) return 'Há um treino aberto neste local. Termine o treino antes.';
  return null;
}
/** Apaga um local (se `porQueNaoApagarLocal` deixar). Os treinos feitos nele continuam no histórico. */
export function semLocal(e: Estado, id: string): Estado {
  if (porQueNaoApagarLocal(e, id)) return e;
  const { ultimoLocalId, ...resto } = e;
  return { ...resto, ...(ultimoLocalId && ultimoLocalId !== id ? { ultimoLocalId } : {}), locais: (e.locais ?? []).filter((l) => l.id !== id) };
}
/** Todos os itens de todos os locais (para a lista de "o que evitar", que vale em qualquer local). */
export const inventarioDeTodos = (e: Estado): Local['inventario'] =>
  Object.assign({}, ...[...(e.locais ?? [])].reverse().map((l) => l.inventario)) as Local['inventario'];
/** Nome neutro do 1º local, que a pessoa troca quando quiser (R1b). */
export const NOME_LOCAL_PADRAO = 'Meu local';

/**
 * O programa a mostrar e a conduzir: o guardado, com as trocas "sempre" da pessoa (selecao.troca-sempre) e, com a
 * pressão alta controlada, com os cuidados aplicados (seguranca.triagem.pressao). Quem compara com um programa novo ou grava usa o guardado, sem passar por aqui.
 */
export function programaDe(e: Pick<Estado, 'programa' | 'triagem' | 'trocasSempre'>, treino?: { inicio: string }): Programa | undefined {
  const salvo = e.programa?.programa;
  // um treino já começado segue com o programa que ele tinha: a troca "sempre" vale a partir do próximo
  const inicio = treino && Date.parse(treino.inicio);
  const trocas = e.trocasSempre?.filter((t) => (inicio === undefined ? !t.ate : Date.parse(t.desde) <= inicio && (!t.ate || Date.parse(t.ate) > inicio)));
  const guardado = salvo && trocas?.length ? comTrocasSempre(salvo, trocas, e.triagem) : salvo;
  return guardado && e.triagem && avaliarTriagem(e.triagem).cuidadosPressao ? comCuidadosDaPressao(guardado) : guardado;
}

/**
 * Perfil completo para o gerador, ou null se ainda falta algum passo do onboarding. "O que evitar" é opcional (pedido 5
 * do redesign, lote 3): sem `restricoes`, as duas listas valem vazias; ele mudou para Ajustes.
 */
export function perfilDe(e: Estado): Perfil | null {
  if (!e.triagem || !e.nivel || !e.rotina) return null;
  return {
    nivel: e.nivel.escolhido,
    semanasParado: e.nivel.respostas.semanasParado,
    diasSemana: e.rotina.diasSemana,
    ...(e.rotina.divisao ? { divisao: e.rotina.divisao } : {}),
    minutosSessao: e.rotina.minutosSessao,
    ...(e.rotina.objetivo && e.rotina.objetivo !== 'hipertrofia' ? { objetivo: e.rotina.objetivo } : {}),
    prioridades: e.rotina.prioridades,
    ...(e.preferidos && Object.keys(e.preferidos).length ? { preferidos: e.preferidos } : {}),
    ...(e.margemTempo !== undefined ? { margemTempo: e.margemTempo } : {}),
    evitarExercicios: e.restricoes?.evitarExercicios ?? [],
    evitarEquipamentos: e.restricoes?.evitarEquipamentos ?? [],
    triagem: {
      respostas: e.triagem.respostas,
      ...(e.triagem.dores?.length ? { dores: e.triagem.dores } : {}),
      ...(e.triagem.pressao ? { pressao: e.triagem.pressao } : {}),
      ...(e.triagem.liberacaoConfirmada ? { liberacaoConfirmada: true } : {}),
    },
  };
}

/**
 * Passos do onboarding, na ordem. O primeiro incompleto é para onde a pessoa volta. Desde o lote 3 do redesign, o
 * "Tudo certo?" saiu: o equipamento gera o programa.
 */
export const PASSOS = [
  { id: 'aviso', rota: '/', titulo: 'Boas-vindas' },
  { id: 'triagem', rota: '/comecar/triagem', titulo: 'Triagem' },
  { id: 'nivel', rota: '/comecar/nivel', titulo: 'Experiência' },
  { id: 'rotina', rota: '/comecar/rotina', titulo: 'Rotina' },
  { id: 'inventario', rota: '/comecar/inventario', titulo: 'Equipamento' },
] as const;
export type PassoId = (typeof PASSOS)[number]['id'];

export function passoCompleto(e: Estado, id: PassoId): boolean {
  switch (id) {
    case 'aviso':
      return !!e.avisoAceitoEm;
    case 'triagem':
      // M6 (pedido 11): no 1º cadastro, quem guardou as respostas e ainda espera a avaliação ("Vou procurar avaliação
      // e volto depois") volta para a tela da pausa, e não para as perguntas seguintes. Com o cadastro já feito, a
      // pausa aparece na tela do programa ("Programa pausado"), que tem a saída para "Ajustes".
      return !!e.triagem && !(avaliarTriagem(e.triagem).bloqueado && !e.nivel);
    case 'nivel':
      return !!e.nivel;
    case 'rotina':
      return !!e.rotina;
    case 'inventario':
      return !!e.locais?.length;
  }
}

/** Primeiro passo que falta, ou null se o onboarding está completo. */
export const primeiroPassoPendente = (e: Estado) => PASSOS.find((p) => !passoCompleto(e, p.id)) ?? null;
