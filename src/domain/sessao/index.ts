import { MUSCULOS_INFERIORES, POR_ID, type Exercicio } from '../biblioteca';
import { faseNaSemana, prescricaoDaSemana, type DiaPrograma, type ExercicioPrescrito, type Fase, type Programa } from '../gerador';
import { blocoAtual, naFaseDeAprendizado, semanaNoBloco, treinoFeito, type Hoje } from './bloco';
import { DEPOIS_DA_ESCADA, escadaDe, nomeDoDegrau, pedeMiniBand } from '../progressao/escadas';
import { existeNoPasso, janelaDeEstagnacao, noPassoAbaixo, proximaCarga, sugerirProgressao, sugestaoDepoisDeParar, sugestaoPorDor, textoDaCargaSimples, valorDaCarga, igual, type Alvo, type Carga, type OpcoesCarga, type SerieRegistrada, type SessaoExercicio, type Sugestao } from '../progressao';
import { calibrar, CARGA_NAO_SOBE, emCalibracao, fimDaCalibracao, semCalibracao, type ResultadoCalibracao } from '../progressao/calibracao';
import { metaDoDia, type Meta } from '../progressao/meta';
import { metaPorExtenso } from '../numero';
import { funcoesDoExercicio } from '../gerador/funcoes';
import { DOR, r, READAPTACAO, type Nivel } from '../regras';
import { CAPACIDADES, cargasCaneleiras, cargasHalter, cargasKettlebell, ITEM_IDS, MENOR_ANILHA_PADRAO_KG, type Capacidade, type Inventario } from '../taxonomia/equipamentos';
export * from './bloco';

// Sessão de treino: funções puras que ligam o programa, o histórico e a progressão.
// Datas entram como texto ISO (quem chama decide "hoje"); nada aqui lê o relógio.
// Decisões e fontes: docs/pesquisa/10-decisoes-m5.md.

export type ExercicioFeito = {
  /** Exercício que de fato foi feito (pode ser a alternativa). */
  exId: string;
  /** Exercício do programa que ele substituiu, se houve troca. */
  noLugarDe?: string;
  series: SerieRegistrada[];
  /** Encerrado por dor ou sinal de alerta. */
  interrompido?: boolean;
  /**
   * Nota de dor (1 a 10) dada antes de qualquer série do exercício (seguranca.dor.escala). Quando uma série é
   * registrada, a nota passa para ela; se o exercício foi encerrado sem série, fica aqui.
   */
  dorSemSerie?: number;
};

/** A maior nota de dor do exercício na sessão: a das séries ou a dada antes da 1ª (0 = sem nota). */
export const dorDoExercicio = (e: Pick<ExercicioFeito, 'series' | 'dorSemSerie'>): number =>
  Math.max(0, e.dorSemSerie ?? 0, ...e.series.map((s) => s.dor ?? 0));

/** O exercício parou por segurança: encerrado (dor acima de 5 ou sinal de alerta) ou com nota acima de 5. */
export const parouPorSeguranca = (e: Pick<ExercicioFeito, 'series' | 'dorSemSerie' | 'interrompido'>): boolean => !!e.interrompido || dorDoExercicio(e) > DOR.ajustarAte;

/**
 * O exercício que parou por segurança no último treino em que ele foi feito, em qualquer local (28/12/2026). O sinal de
 * alerta não tem nota: antes, ele se perdia no fim do treino, e o treino seguinte sugeria a mesma carga ou mais. Só um
 * treino com séries, sem parar, encerra o aviso: uma nota baixa sem fazer nenhuma série não encerra, e, com o exercício
 * repetido no mesmo treino, vale a parada.
 */
export function paradaAnterior(historico: Sessao[], exId: string): ExercicioFeito | undefined {
  for (const s of [...historico].reverse()) {
    const vezes = s.exercicios.filter((e) => e.exId === exId && (e.series.length > 0 || parouPorSeguranca(e)));
    if (vezes.length) return vezes.find(parouPorSeguranca);
  }
  return undefined;
}

/** Se `a` pesa menos que `b`. Tipos de carga diferentes não se comparam. */
const maisLeveQue = (a: Carga, b: Carga) => a.tipo === b.tipo && valorDaCarga(a) < valorDaCarga(b);

/**
 * A carga em que o exercício parou: a mais leve entre a da última série feita e a da série com a maior nota de dor. A
 * parada pode vir depois, já com a carga menor que o app mandou usar.
 */
function cargaDaParada(series: SerieRegistrada[]): Carga | undefined {
  const ultima = series.at(-1)?.carga;
  const maior = Math.max(0, ...series.map((s) => s.dor ?? 0));
  const comDor = maior > 0 ? [...series].reverse().find((s) => s.dor === maior)?.carga : undefined;
  return ultima && comDor && maisLeveQue(comDor, ultima) ? comDor : ultima;
}

/**
 * seguranca.alerta.cardiovascular: depois de um treino encerrado por um sinal de alerta do coração, o app bloqueia novos
 * treinos até a pessoa confirmar que foi avaliada. Vale o último treino encerrado assim; a confirmação precisa ser
 * posterior a ele. O sinal de cauda equina (`alerta`) manda a um pronto-socorro e não entra aqui: a regra dele não
 * pede bloqueio. Até 17/11/2026 a regra dizia isto e o app só orientava.
 */
export function alertaPendente(historico: Pick<Sessao, 'inicio' | 'fim' | 'encerradaPorAlerta' | 'alerta'>[], avaliadoEm?: string): boolean {
  const ultimo = [...historico].reverse().find((s) => s.encerradaPorAlerta && !s.alerta);
  if (!ultimo) return false;
  return !avaliadoEm || Date.parse(avaliadoEm) < Date.parse(ultimo.fim ?? ultimo.inicio);
}

export type Sessao = {
  id: string;
  diaId: string;
  semana: number;
  inicio: string;
  fim?: string;
  /** Encerrada por sinal de alerta: o cardiovascular (seguranca.alerta.cardiovascular) ou, com `alerta`, o que ele diz. */
  encerradaPorAlerta?: boolean;
  /** Qual sinal encerrou o treino, quando não foi o cardiovascular (seguranca.alerta.musculoesqueletico: cauda equina). */
  alerta?: 'cauda-equina';
  /** Local onde o treino foi feito (R1b); sem local = de antes do R1b, no 1º local. */
  localId?: string;
  exercicios: ExercicioFeito[];
  /** Toque opcional no fim do treino (deload.semana-leve): "hoje foi leve, normal ou pesado demais". */
  hojeFoi?: 'leve' | 'normal' | 'pesado';
  /** Feita durante uma semana leve aceita: fica fora da dupla progressão e da estagnação. */
  semanaLeve?: boolean;
};

/**
 * De qual local é o histórico que vale para a carga (progressao.troca-equivalente; decisão do Gustavo no R1b):
 * `localId` é o local de hoje; `localPadrao`, o das sessões sem local (o 1º local, o único que existia antes).
 */
export type LocalDaCarga = { localId: string; localPadrao?: string };


/**
 * Próximo dia da rotação: o seguinte ao do último treino feito; o primeiro se não há histórico (decisão 1). Só conta a
 * sessão com pelo menos 1 série (registro.treino-feito): "Começar" e "Terminar" sem série não pulam o dia.
 */
export function proximoDia(programa: Programa, historico: Sessao[]): DiaPrograma {
  const ultima = [...historico].reverse().find((s) => treinoFeito(s) && programa.dias.some((d) => d.id === s.diaId));
  if (!ultima) return programa.dias[0]!;
  const i = programa.dias.findIndex((d) => d.id === ultima.diaId);
  return programa.dias[(i + 1) % programa.dias.length]!;
}

/**
 * Semana do programa (readaptacao.durante-uso; decisão 3 do T6): as semanas com treino desde o início do bloco, e não
 * as semanas do calendário. O bloco recomeça na volta de uma pausa de 21 dias ou mais (ver ./bloco.ts).
 */
export function semanaDoPrograma(historico: Sessao[], hojeIso: string, fusoMin = 0): number {
  return semanaNoBloco(blocoAtual(historico, hojeIso, fusoMin), hojeIso, fusoMin);
}

/** O dia com séries e RIR da semana (fases de readaptação e aprendizado). */
export function diaDaSemana(programa: Programa, diaId: string, semana: number): DiaPrograma {
  return prescricaoDaSemana(programa, semana).find((d) => d.id === diaId) ?? programa.dias[0]!;
}

/** Prescrição de quem ocupa a vaga: a do programa ou, numa troca, a da alternativa (repetições, lado e animação dela). */
export function prescricaoDaVaga(orig: ExercicioPrescrito, altId?: string): ExercicioPrescrito {
  const alt = altId && altId !== orig.exId ? POR_ID[altId] : undefined;
  return alt ? { ...orig, exId: alt.id, nome: alt.nome, reps: alt.faixaReps, unilateral: alt.unilateral, animacaoId: alt.animacaoId, alternativas: [] } : orig;
}

/** Fase que vale na semana ("1", "1–2", "3+"; a fase "1ª sessão" do cadastro vale na semana 1). */
export function faseDaSemana(p: Programa, semana: number, fases: Fase[] = p.fases): Fase | undefined {
  return faseNaSemana(fases, semana) ?? (semana === 1 ? fases.find((f) => f.semanas === '1ª sessão') : undefined);
}

export type ContextoGuia = { diaId: string; exId: string; /** Exercício da vaga, quando houve troca pela alternativa. */ vaga?: string };

/**
 * O que o guia mostra quando é aberto pelo programa ou pelo treino (R1): a prescrição da pessoa naquela semana
 * (séries, repetições, RIR e descanso, com as fases de aprendizado e readaptação), nunca a do programa de
 * referência. Devolve null se o dia ou o exercício não estão no programa (o guia mostra então o catálogo).
 */
export function prescricaoNoGuia(
  programa: Programa,
  ctx: ContextoGuia,
  hoje: number | Pick<Hoje, 'semana' | 'dias' | 'fase'>,
): { dia: DiaPrograma; x: ExercicioPrescrito; semana: number; fase?: Fase } | null {
  const semana = typeof hoje === 'number' ? hoje : hoje.semana;
  const dias = typeof hoje === 'number' ? prescricaoDaSemana(programa, semana) : hoje.dias;
  const dia = dias.find((d) => d.id === ctx.diaId);
  const orig = dia?.exercicios.find((x) => x.exId === (ctx.vaga ?? ctx.exId));
  if (!dia || !orig) return null;
  const fase = typeof hoje === 'number' ? faseDaSemana(programa, semana) : hoje.fase;
  return { dia, x: prescricaoDaVaga(orig, ctx.vaga ? ctx.exId : undefined), semana, ...(fase ? { fase } : {}) };
}

export type TipoCarga = Carga['tipo'];

/** Placas ou menor anilha do item que dá a capacidade do exercício (o 1º do inventário que a dá sozinho). */
function atributoDoItem(ex: Exercicio | undefined, inv: Inventario, chave: 'placas' | 'menorAnilhaKg' | 'pesoBarraKg'): number | undefined {
  if (!ex) return undefined;
  const caps = ex.requer.find((g) => g.every((c) => CAPACIDADES[c](inv))) ?? ex.requer[0]!;
  for (const id of ITEM_IDS) {
    const a = (inv as Record<string, Record<string, unknown> | undefined>)[id];
    if (!a || typeof a[chave] !== 'number') continue;
    if (caps.some((c) => c !== 'apoio' && CAPACIDADES[c]({ [id]: a } as Inventario))) return a[chave] as number;
  }
  return undefined;
}

/**
 * Os pesos que a pessoa já registrou num exercício (progressao.incremento.halteres; pedido do Gustavo, 26/11/2026): o
 * histórico, no local de hoje (as sessões antigas, sem local, são do 1º local), e as cargas da sessão aberta.
 */
export type PesosUsados = { historico?: Sessao[]; local?: LocalDaCarga; daSessao?: Carga[] };

function kgUsados(exId: string, u: PesosUsados): number[] {
  const noLocal = (s: Sessao) => !u.local || (s.localId ?? u.local.localPadrao) === u.local.localId;
  const doHistorico = (u.historico ?? []).filter(noLocal).flatMap((s) => s.exercicios.filter((e) => e.exId === exId).flatMap((e) => e.series.map((x) => x.carga)));
  return [...doHistorico, ...(u.daSessao ?? [])].flatMap((c) => (c.tipo === 'kg' && c.kg > 0 ? [c.kg] : []));
}

/** A lista do equipamento somada aos pesos já registrados: o peso digitado em "Outro peso…" passa a existir. */
function comPesosUsados(lista: number[], exId: string, u: PesosUsados | undefined): number[] {
  if (!u) return lista;
  const todos = [...lista];
  for (const k of kgUsados(exId, u)) if (!todos.some((x) => Math.abs(x - k) < 1e-9)) todos.push(k);
  return todos.sort((a, b) => a - b);
}

/**
 * Como registrar a carga de um exercício, conforme o equipamento (progressao.incremento.*; pesquisa-v2/08, seção 1.1).
 * Com `usados`, a lista de halteres, kettlebell e caneleira ganha os pesos já registrados no exercício (26/11/2026).
 */
export function opcoesCarga(exId: string, inventario: Inventario, usados?: PesosUsados): OpcoesCarga & { registro: TipoCarga } {
  const ex = POR_ID[exId];
  let tipo = ex?.carga ?? 'peso-corpo';
  const placas = atributoDoItem(ex, inventario, 'placas');
  // A carga segue a versão possível do exercício (auditoria, achado 7): a Scott com halteres sobe pela lista dos
  // halteres; o hip thrust no smith, pelas anilhas por lado; e o que é "halter" sem halteres no local (a panturrilha
  // no chão ou no step) sobe pela escada, como o peso do corpo.
  const grupo = ex?.requer.find((g) => g.every((c) => CAPACIDADES[c](inventario)));
  const BARRAS: Capacidade[] = ['barra_longa', 'barra_w', 'barra_hexagonal'];
  if (tipo === 'barra' && grupo && !grupo.some((c) => BARRAS.includes(c))) tipo = grupo.includes('halteres') ? 'halter' : grupo.includes('smith') ? 'anilha' : tipo;
  if (tipo === 'halter' && !cargasHalter(inventario).length) tipo = 'peso-corpo';
  switch (tipo) {
    case 'halter':
      return { tipo, registro: 'kg', lista: comPesosUsados(cargasHalter(inventario), exId, usados) };
    case 'kettlebell':
      return { tipo, registro: 'kg', lista: comPesosUsados(cargasKettlebell(inventario), exId, usados) };
    case 'caneleira':
      return { tipo, registro: 'kg', lista: comPesosUsados(cargasCaneleiras(inventario), exId, usados) };
    case 'polia':
    case 'maquina':
      return { tipo, registro: 'placa', ...(placas ? { placasMax: placas } : {}) };
    case 'anilha': {
      const menor = atributoDoItem(ex, inventario, 'menorAnilhaKg');
      return { tipo, registro: 'anilha', ...(menor ? { menorAnilhaKg: menor } : {}) };
    }
    case 'assistida':
      return { tipo, registro: 'contrapeso', ...(placas ? { placasMax: placas } : {}) };
    case 'peso-corpo':
    case 'elastico':
      // progressao.escada-por-exercicio e progressao.escada-elastico: a escada do exercício, com as intensidades do local.
      return { tipo, registro: 'degrau', degraus: escadaDe(exId, inventario), ...(DEPOIS_DA_ESCADA[exId] ? { depois: POR_ID[DEPOIS_DA_ESCADA[exId]!]!.nome } : {}) };
    case 'barra': {
      // Sobe de 2 × a menor anilha (uma de cada lado), a partir do peso da barra quando informado (equipamento.menor-anilha).
      const menor = atributoDoItem(ex, inventario, 'menorAnilhaKg') ?? MENOR_ANILHA_PADRAO_KG;
      const base = atributoDoItem(ex, inventario, 'pesoBarraKg');
      return { tipo, registro: 'kg', passoKg: 2 * menor, ...(base ? { baseKg: base } : {}) };
    }
  }
}

/**
 * Texto da carga para a tela. No degrau (peso do corpo, elástico), o nome do degrau vem depois da base:
 * "peso do corpo × 12", e não "mais repetições × 12" (R1). O exercício, quando conhecido, diz se a base é o elástico
 * ou a faixa curta da mini-band (equipamento.mini-band).
 */
export function textoCarga(c: Carga, exId?: string): string {
  if (c.tipo === 'degrau') {
    const base = exId && POR_ID[exId]?.carga === 'elastico' ? (pedeMiniBand(exId) ? 'faixa curta' : 'elástico') : 'peso do corpo';
    if (c.degrau === 0) return base;
    return `${base} · ${nomeDoDegrau(exId, c.degrau) ?? `degrau ${c.degrau + 1}`}`;
  }
  return textoDaCargaSimples(c)!;
}

/**
 * A carga do exercício depende da máquina (placa da torre, anilhas por lado, contrapeso): a placa 7 de uma torre não
 * pesa o mesmo que a de outra, e o trenó de cada leg press pesa diferente. Halteres, kettlebell, caneleira, barra, peso do corpo
 * e elástico valem igual em qualquer local (kg é kg).
 */
export const cargaDaMaquina = (exId: string) => {
  const c = POR_ID[exId]?.carga;
  return c === 'polia' || c === 'maquina' || c === 'anilha' || c === 'assistida';
};

/**
 * Histórico de um exercício (só sessões em que ele foi feito com séries), do mais antigo ao mais recente. Com o local,
 * nas máquinas, só as sessões daquele local (decisão do R1b); fora delas, o histórico segue o exercício em qualquer local.
 * Nada é apagado nem misturado: é só uma leitura com filtro.
 */
export function historicoDoExercicio(historico: Sessao[], exId: string, local?: LocalDaCarga, filtro: FiltroHistorico = {}): SessaoExercicio[] {
  const noLocal = (s: Sessao) => !local || !cargaDaMaquina(exId) || (s.localId ?? local.localPadrao) === local.localId;
  const noFiltro = (s: Sessao) => (!filtro.desde || Date.parse(s.inicio) >= Date.parse(filtro.desde)) && (!filtro.semLeve || !s.semanaLeve);
  const reservaMaior = filtro.semanasDeReserva === undefined ? undefined : treinosDeReservaMaior(historico, exId, filtro.semanasDeReserva);
  return historico
    .filter((s) => noLocal(s) && noFiltro(s))
    .flatMap((s) => s.exercicios.filter((e) => e.exId === exId && e.series.length > 0).map((e) => ({ series: e.series, ...(reservaMaior?.has(s) ? { reservaMaior: true as const } : {}) })));
}

/**
 * Os treinos em que sobrar mais do que a meta não conta para subir a carga (progressao.subir; 28/12/2026): os das semanas
 * que pedem mais reserva (iniciante.fase-aprendizado, readaptacao.*), o 1º depois de 14 dias ou mais parado
 * (readaptacao.durante-uso) e o seguinte ao de uma dor de 3 ou mais ou de uma parada por segurança (seguranca.dor.escala).
 */
function treinosDeReservaMaior(historico: Sessao[], exId: string, semanas: number): Set<Sessao> {
  const fora = new Set<Sessao>();
  let fim: string | undefined;
  let doeu = false;
  for (const s of historico) {
    const parado = fim ? (Date.parse(s.inicio) - Date.parse(fim)) / 86_400_000 : 0;
    const vezes = s.exercicios.filter((e) => e.exId === exId && (e.series.length > 0 || e.dorSemSerie !== undefined || e.interrompido));
    if (s.semana <= semanas || parado > READAPTACAO.duranteUso.normalAte || doeu) fora.add(s);
    if (vezes.length) doeu = vezes.some((e) => e.interrompido || dorDoExercicio(e) >= DOR.ajustarDe);
    if (treinoFeito(s)) fim = s.fim;
  }
  return fora;
}

/** Recorte do histórico: desde o início do bloco, e sem as sessões da semana leve (fora da dupla progressão). */
export type FiltroHistorico = {
  desde?: string;
  semLeve?: boolean;
  /** Marca os treinos em que a reserva a mais não conta; o número é o de semanas do começo do bloco que pedem mais reserva. */
  semanasDeReserva?: number;
};

/** Última série registrada de um exercício, para pré-preencher a próxima (decisão 3). */
export function ultimaSerie(historico: Sessao[], exId: string, local?: LocalDaCarga): SerieRegistrada | undefined {
  return historicoDoExercicio(historico, exId, local).at(-1)?.series.at(-1);
}

/**
 * Opções de quem chama a sugestão: o local de hoje; a semana 1 da volta de uma pausa (a calibração só desce); o bloco
 * de hoje (readaptacao.durante-uso: a dupla progressão olha só o bloco, e a 1ª vez no bloco vem com a carga da volta);
 * e a semana leve (deload.semana-leve: a mesma carga).
 */
export type OpcoesSugestao = {
  local?: LocalDaCarga;
  /** 'parada': o exercício parou por segurança na última vez (seguranca.dor.escala), e o texto não fala em volta de pausa. */
  soDesce?: boolean | 'parada';
  bloco?: { inicio: string; reducao: number; calibrar?: boolean };
  semanaLeve?: boolean;
  /** Fase de aprendizado do iniciante (iniciante.fase-aprendizado): sem "estagnado" (R5a). */
  aprendizado?: boolean;
  /** O nível do programa: dá a janela do aviso de "sem melhora" (progressao.estagnacao). */
  nivel?: Nivel;
  /** Quantas semanas do começo do bloco pedem mais reserva (aprendizado, volta de pausa): nelas, a sobra não conta. */
  semanasDeReserva?: number;
  /** Volta de uma pausa: a tela mostra a carga, sem meta de repetições. */
  semMeta?: boolean;
};

/** As opções da sugestão que saem da prescrição de hoje: a semana 1 da volta, o bloco aberto por pausa e a semana leve. */
export const opcoesDeHoje = (hoje: Hoje): OpcoesSugestao => {
  const b = hoje.bloco;
  return {
    ...(hoje.fase?.regraId === 'readaptacao.semana1' ? { soDesce: true } : {}),
    ...(b.pausaDias !== undefined ? { bloco: { inicio: b.inicio, reducao: b.reducao, ...(b.calibrar ? { calibrar: true } : {}) } } : {}),
    ...(hoje.semanaLeve ? { semanaLeve: true } : {}),
    ...(naFaseDeAprendizado(hoje) ? { aprendizado: true } : {}),
    ...(hoje.nivel ? { nivel: hoje.nivel } : {}),
    ...(hoje.semanasDeReserva ? { semanasDeReserva: hoje.semanasDeReserva } : {}),
    ...(hoje.fase?.regraId.startsWith('readaptacao.') || hoje.rirMais1.length ? { semMeta: true } : {}),
  };
};

/**
 * Carga da volta de uma pausa (readaptacao.semana1): a última × (1 − redução), sempre para baixo no que o local de hoje
 * tem. Placa: placas × (1 − redução), para baixo; anilhas: no múltiplo da menor anilha; contrapeso: uma placa a mais
 * (mais ajuda); peso do corpo e elástico: um degrau abaixo.
 */
export function cargaDaVolta(c: Carga, reducao: number, o: OpcoesCarga): Carga {
  const f = 1 - reducao;
  switch (c.tipo) {
    case 'kg': {
      const alvo = c.kg * f;
      const lista = o.lista ?? [];
      if (lista.length) return { tipo: 'kg', kg: [...lista].reverse().find((k) => k <= alvo + 1e-9) ?? lista[0]! };
      const k = noPassoAbaixo(alvo, o);
      return { tipo: 'kg', kg: existeNoPasso(k, o) ? k : c.kg };
    }
    case 'placa':
      return { tipo: 'placa', placa: Math.max(1, Math.floor(c.placa * f + 1e-9)) };
    case 'anilha': {
      const passo = o.menorAnilhaKg ?? MENOR_ANILHA_PADRAO_KG;
      return { tipo: 'anilha', kgPorLado: Math.max(0, Math.round(Math.floor((c.kgPorLado * f) / passo + 1e-9) * passo * 100) / 100) };
    }
    case 'contrapeso':
      return proximaCarga(c, -1, o) ?? c;
    case 'degrau':
      return { tipo: 'degrau', degrau: Math.max(0, c.degrau - 1) };
  }
}

/** A carga de referência da última sessão: a 1ª série de trabalho (a da dupla progressão), ou a última de acerto. */
const cargaDeReferencia = (h: SessaoExercicio[]): Carga | undefined => {
  const ult = h.at(-1);
  return (ult?.series.find((x) => !x.calibracao) ?? ult?.series.at(-1))?.carga;
};

/** Carga dentro do que o local tem: halteres, kettlebell e caneleira pela lista do inventário (o maior até a carga). */
export function noInventario(c: Carga, o: OpcoesCarga): { carga: Carga; ajustada: boolean } {
  const lista = o.lista ?? [];
  if (c.tipo !== 'kg' || !lista.length || lista.some((k) => Math.abs(k - c.kg) < 1e-9)) return { carga: c, ajustada: false };
  const k = [...lista].reverse().find((x) => x <= c.kg) ?? lista[0]!;
  return { carga: { tipo: 'kg', kg: k }, ajustada: true };
}

/** Texto da 1ª vez (progressao.troca-equivalente): nunca mostra a carga do exercício antigo como número. */
export function textoPrimeiraVez(historico: Sessao[], exId: string, local?: LocalDaCarga): string {
  const comeco = 'comece com uma carga que pareça fácil; a 1ª série acerta a carga.';
  if (local && cargaDaMaquina(exId) && historicoDoExercicio(historico, exId).length)
    return `1ª vez nesta máquina neste local (a carga de outra máquina não vale aqui): ${comeco}`;
  const funcoes = funcoesDoExercicio(exId);
  const feito = [...historico]
    .reverse()
    .flatMap((s) => s.exercicios)
    .find((e) => e.exId !== exId && e.series.length > 0 && funcoes.some((f) => f.niveis.some((n) => n.includes(e.exId))));
  if (feito) return `Você já faz ${(POR_ID[feito.exId]?.nome ?? '').toLowerCase()}; aqui é a 1ª vez: ${comeco}`;
  return `1ª vez neste exercício: ${comeco}`;
}

/**
 * Sugestão para a próxima sessão do exercício, com o alvo da prescrição (decisão 9). Na 1ª vez (e na 1ª vez de uma
 * máquina num local), a calibração na 1ª série (progressao.calibracao); depois, a dupla progressão, só com as séries
 * de trabalho. A dor manda antes de tudo (seguranca.dor.escala).
 */
export function sugestaoDoExercicio(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  opcoes: OpcoesSugestao = {},
): Sugestao {
  const normal = sugestaoSemParada(historico, x, inventario, opcoes).sug;
  const parada = paradaAnterior(historico, x.exId);
  if (!parada) return normal;
  // as séries da própria parada; se ela foi numa máquina de outro local, as da última vez aqui
  const feitas = historicoDoExercicio(historico, x.exId, opcoes.local);
  const base = cargaDaParada((feitas.find((h) => h.series === parada.series) ?? feitas.at(-1))?.series ?? []);
  const s = sugestaoDepoisDeParar(dorDoExercicio(parada), base, opcoesCarga(x.exId, inventario, { historico, ...(opcoes.local ? { local: opcoes.local } : {}) }));
  // Se outra regra já mandava uma carga ainda mais leve (a volta de uma pausa longa), vale a mais leve das duas.
  return base && normal.proxima && maisLeveQue(normal.proxima, s.maisLeve ?? base) ? { ...s, maisLeve: normal.proxima } : s;
}

/**
 * A meta do dia em números (progressao.manter; docs/revisoes/carga-com-motivo). Sem meta: 1ª vez e calibração, dor de 3 ou
 * mais ou parada na última vez, semana leve e volta de uma pausa.
 */
export function metaDoExercicio(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'> & { series?: number },
  inventario: Inventario,
  opcoes: OpcoesSugestao = {},
): Meta | undefined {
  if (opcoes.semMeta || opcoes.semanaLeve || paradaAnterior(historico, x.exId)) return undefined;
  const { sug, trabalho } = sugestaoSemParada(historico, x, inventario, opcoes);
  if (!trabalho) return undefined;
  return metaDoDia(trabalho, { reps: x.reps, rir: x.rir }, opcoesCarga(x.exId, inventario, { historico, ...(opcoes.local ? { local: opcoes.local } : {}) }), sug, x.series);
}

/** A meta em duas linhas curtas: o que fazer hoje e o motivo. */
export function metaEmPalavras(m: Meta, exId: string): { hoje: string; apoio: string } {
  const c = (k: Carga) => textoCarga(k, exId);
  const lista = m.reps?.join(', ');
  const sobe = m.nota?.tipo !== 'sobe' ? '' : m.nota.para.tipo === 'degrau' ? ' para subir a dificuldade' : ` para ir a ${c(m.nota.para)}`;
  const pedido = {
    mais: ` Busque ${lista}.`,
    repetir: ` Repita ${lista}${m.reserva ? `, com ${metaPorExtenso(m.reserva)} sobrando` : ''}${sobe}.`,
    minimo: ` Busque ${m.minimo} ou mais.`,
    todas: ' Faça todas com essa carga.',
    carga: '',
  }[m.modo];
  const n = m.nota;
  const degrau = n && n.tipo !== 'antes' && n.para.tipo === 'degrau';
  const nova = !n || n.tipo === 'antes' ? '' : degrau ? 'A versão mais difícil' : c(n.para).replace(/^./, (l) => l.toUpperCase());
  const apoio = !n
    ? ''
    : n.tipo === 'antes'
      ? `Última vez${valorDaCarga(n.carga) === valorDaCarga(m.carga) ? '' : `, com ${c(n.carga)}`}: ${n.reps.join(', ')}.`
      : n.tipo === 'sobe'
        ? `Última vez: ${n.reps.join(', ')}.`
        : n.tipo === 'falta'
          ? `Para ir a ${c(n.para)}: ${n.reps} na 1ª série${n.reserva === undefined ? '' : `, com ${n.reserva} sobrando`}.`
          : n.tipo === 'longe'
            ? `${nova} é um salto grande demais.`
            : n.tipo === 'pesou'
              ? `${nova} pesou há pouco.`
              : `${nova} ainda pesou.`;
  return { hoje: `Hoje: ${c(m.carga)}.${pedido}`, apoio };
}

/**
 * As repetições com que uma série abre preenchida (28/12/2026): o que foi feito na mesma série da última vez com esta
 * carga. Antes, a 1ª série abria com o número da última série do treino passado. A meta fica só no texto: preencher com
 * ela registraria repetição que ninguém fez.
 */
export function repsIniciais(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  opcoes: OpcoesSugestao,
  carga: Carga | undefined,
  deHoje: SerieRegistrada[],
): number {
  const h = semCalibracao(historicoDoExercicio(historico, x.exId, opcoes.local));
  const { acao } = sugestaoDoExercicio(historico, x, inventario, opcoes);
  const cargaNova = (acao === 'subir' || acao === 'reduzir') && !!carga && !!h.at(-1) && !igual(h.at(-1)!.series[0]!.carga, carga);
  const mesma = carga && !cargaNova ? [...h].reverse().find((s) => igual(s.series[0]!.carga, carga)) : undefined;
  const daSerie = (s?: SessaoExercicio) => (s?.series[deHoje.length] ?? s?.series.at(-1))?.reps;
  const hoje = deHoje.at(-1)?.reps;
  if (mesma) return daSerie(mesma)!;
  if (hoje !== undefined) return hoje;
  return (cargaNova ? undefined : (daSerie(h.at(-1)) ?? ultimaSerie(historico, x.exId, opcoes.local)?.reps)) ?? x.reps[0];
}

/** A sugestão sem olhar para uma parada por segurança, e o histórico de trabalho quando ela sai da dupla progressão. */
function sugestaoSemParada(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  opcoes: OpcoesSugestao,
): { sug: Sugestao; trabalho?: SessaoExercicio[] } {
  const fora = foraDaDuplaProgressao(historico, x, inventario, opcoes);
  if (fora) return { sug: fora };
  const { op, alvo, hist } = leitura(historico, x, inventario, opcoes);
  const bloco = opcoes.bloco;
  const marca = { semLeve: true, semanasDeReserva: opcoes.semanasDeReserva ?? 0 };
  const h = semCalibracao(hist(bloco ? { desde: bloco.inicio, ...marca } : marca));
  const trabalho = h.length ? h : semCalibracao(hist(bloco ? { desde: bloco.inicio } : undefined));
  const sug = sugerirProgressao(trabalho, alvo, op, janelaDeEstagnacao(opcoes.nivel));
  // Na fase de aprendizado, a carga sobe quando a técnica estiver estável: nada de "estagnado" (R5a).
  if (sug.acao === 'estagnado' && opcoes.aprendizado)
    return { trabalho, sug: { acao: 'manter', motivo: 'Fase de aprendizado: mantenha a carga e busque +1 repetição com a técnica firme.', regraId: r('iniciante.fase-aprendizado') } };
  if (!sug.proxima) return { trabalho, sug };
  const { carga, ajustada } = noInventario(sug.proxima, op);
  return { trabalho, sug: ajustada ? { ...sug, proxima: carga, motivo: `${sug.motivo} Aqui, o peso mais perto é ${textoCarga(carga, x.exId)}.` } : sug };
}

/** O que as sugestões leem: as cargas do local, a faixa e o histórico do exercício. */
function leitura(historico: Sessao[], x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>, inventario: Inventario, opcoes: OpcoesSugestao) {
  const op = opcoesCarga(x.exId, inventario, { historico, ...(opcoes.local ? { local: opcoes.local } : {}) });
  // Registro por degrau: um "0 kg" antigo (antes do achado 7 da auditoria) vale como o 1º degrau.
  const deDegrau = (s: SessaoExercicio): SessaoExercicio => ({
    ...s,
    series: s.series.map((y) => (y.carga.tipo === 'kg' && y.carga.kg === 0 ? { ...y, carga: { tipo: 'degrau', degrau: 0 } } : y)),
  });
  const hist = (filtro?: FiltroHistorico) => {
    const lido = historicoDoExercicio(historico, x.exId, opcoes.local, filtro);
    return op.registro === 'degrau' ? lido.map(deDegrau) : lido;
  };
  const alvo: Alvo = { reps: x.reps, rir: x.rir };
  return { op, alvo, hist };
}

/** O que vem antes da dupla progressão: a dor, a calibração, a volta de uma pausa e a semana leve. */
function foraDaDuplaProgressao(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  opcoes: OpcoesSugestao,
): Sugestao | undefined {
  const { op, alvo, hist } = leitura(historico, x, inventario, opcoes);
  const h = hist();
  const ultima = h.at(-1);
  // A dor manda antes de tudo (seguranca.dor.escala), em qualquer semana. Se na última vez o exercício foi encerrado
  // pela dor antes da 1ª série, a nota está no exercício, e não numa série.
  const tentativa = [...historico.flatMap((s) => s.exercicios)].reverse().find((e) => e.exId === x.exId && (e.series.length > 0 || e.dorSemSerie !== undefined));
  if (tentativa && !tentativa.series.length) {
    const porDor = sugestaoPorDor(tentativa.dorSemSerie ?? 0, ultima?.series[0]?.carga, op);
    if (porDor) return porDor;
  }
  if (ultima?.series.some((s) => (s.dor ?? 0) >= DOR.ajustarDe)) return sugerirProgressao(h, alvo, op);
  if (emCalibracao(h)) {
    const s = ultima?.series.at(-1);
    if (!s) return { acao: 'calibrar', motivo: textoPrimeiraVez(historico, x.exId, opcoes.local), regraId: r('progressao.calibracao') };
    const fim = fimDaCalibracao(acertosDe(h), alvo);
    if (fim) return { acao: 'manter', proxima: noInventario(fim.proxima, op).carga, motivo: fim.motivo, regraId: fim.regraId };
    const c = calibrar(s, alvo, op, { soDesce: opcoes.soDesce });
    const prox = noInventario(c.proxima, op).carga;
    return { acao: 'calibrar', proxima: prox, motivo: `Ainda acertando o peso: comece por ${textoCarga(prox, x.exId)} e ajuste na 1ª série.`, regraId: r('progressao.calibracao') };
  }
  const bloco = opcoes.bloco;
  const noBloco = bloco ? hist({ desde: bloco.inicio }) : h;
  // Volta de uma pausa (readaptacao.durante-uso): a 1ª vez do exercício no bloco parte da última carga, reduzida.
  if (bloco && bloco.reducao > 0 && emCalibracao(noBloco)) {
    const base = cargaDeReferencia(h);
    if (base) {
      const pct = Math.round(bloco.reducao * 100);
      const volta = noInventario(cargaDaVolta(base, bloco.reducao, op), op).carga;
      if (bloco.calibrar) {
        const s = noBloco.at(-1)?.series.at(-1);
        const fim = fimDaCalibracao(acertosDe(noBloco), alvo);
        if (fim) return { acao: 'manter', proxima: noInventario(fim.proxima, op).carga, motivo: fim.motivo, regraId: fim.regraId };
        if (s) {
          const c = calibrar(s, alvo, op, { soDesce: opcoes.soDesce });
          const prox = noInventario(c.proxima, op).carga;
          return { acao: 'calibrar', proxima: prox, motivo: `Ainda acertando o peso: comece por ${textoCarga(prox, x.exId)} e ajuste na 1ª série.`, regraId: r('progressao.calibracao') };
        }
        return {
          acao: 'calibrar',
          proxima: volta,
          motivo: `Última vez: ${textoCarga(base, x.exId)}. Depois de uma pausa longa, a 1ª série acerta a carga, começando ${pct}% abaixo.`,
          regraId: r('readaptacao.durante-uso'),
        };
      }
      return {
        acao: 'reduzir',
        proxima: volta,
        motivo: `Última vez: ${textoCarga(base, x.exId)}. Volta da pausa: ${pct}% mais leve, para o corpo se readaptar sem dor.`,
        regraId: r('readaptacao.semana1'),
      };
    }
  }
  // Semana leve (deload.semana-leve): a mesma carga da última vez, com menos séries e mais reserva.
  if (opcoes.semanaLeve) {
    const base = cargaDeReferencia(noBloco);
    return { acao: 'manter', ...(base ? { proxima: base } : {}), motivo: 'Semana leve: a mesma carga, com menos séries e mais reserva.', regraId: r('deload.semana-leve') };
  }
  return undefined;
}

/**
 * Durante o treino: o exercício está em calibração enquanto não houver uma série de trabalho, nem no histórico (desta
 * chave de local) nem nesta sessão. Devolve o resultado da última série de acerto, para pré-preencher a próxima.
 */
export function calibracaoNaSessao(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  seriesDaSessao: SerieRegistrada[],
  opcoes: OpcoesSugestao = {},
): { calibrando: boolean; ultima?: ResultadoCalibracao; /** A calibração terminou pela saída (R5a): `ultima` traz a carga escolhida. */ fim?: boolean } {
  const h = historicoDoExercicio(historico, x.exId, opcoes.local);
  // Volta de mais de 182 dias (readaptacao.durante-uso): a 1ª série acerta a carga, mesmo com histórico de antes.
  const doBloco = opcoes.bloco?.calibrar ? historicoDoExercicio(historico, x.exId, opcoes.local, { desde: opcoes.bloco.inicio }) : undefined;
  const longa = !!doBloco && emCalibracao(doBloco);
  const calibrando = (emCalibracao(h) || longa) && !seriesDaSessao.some((s) => !s.calibracao);
  // A saída da calibração (progressao.calibracao; R5a): 3 séries de acerto, somando o histórico e a sessão.
  if (calibrando) {
    const fim = fimDaCalibracao([...acertosDe(longa ? doBloco! : h), ...seriesDaSessao.filter((s) => s.calibracao)], x);
    const usados: PesosUsados = { historico, ...(opcoes.local ? { local: opcoes.local } : {}), daSessao: seriesDaSessao.map((y) => y.carga) };
    if (fim) {
      const proxima = noInventario(fim.proxima, opcoesCarga(x.exId, inventario, usados)).carga;
      const agora = seriesDaSessao.at(-1)?.carga;
      // Depois de uma parada por segurança, nem o fim da calibração sobe a carga de hoje (seguranca.dor.escala).
      if (opcoes.soDesce === 'parada' && !agora) return { calibrando: false };
      if (opcoes.soDesce === 'parada' && agora && maisLeveQue(agora, proxima))
        return { calibrando: false, fim: true, ultima: { ...fim, acao: 'manter', proxima: agora, motivo: CARGA_NAO_SOBE } };
      return { calibrando: false, fim: true, ultima: { ...fim, proxima } };
    }
  }
  const s = seriesDaSessao.at(-1);
  if (!calibrando || !s) return { calibrando };
  // A dor manda (progressao.calibracao: "dor ≥ 3 manda"; seguranca.dor.escala): com nota de 3 ou mais na série, o acerto
  // não sugere carga nenhuma, e quem orienta é a regra da dor. Antes (conferência de 22/11/2026), uma série leve com dor 4
  // ainda devolvia "Ficou leve: na próxima série, 8 kg", já preenchido, ao lado do aviso de dor.
  if ((s.dor ?? 0) >= DOR.ajustarDe) return { calibrando };
  return { calibrando, ultima: avaliarSerieDeCalibracao(s, x, inventario, opcoes, { historico, ...(opcoes.local ? { local: opcoes.local } : {}), daSessao: seriesDaSessao.map((y) => y.carga) }) };
}

/** As séries de acerto da calibração de um histórico (progressao.calibracao). */
const acertosDe = (h: SessaoExercicio[]) => h.flatMap((e) => e.series.filter((s) => s.calibracao));

/** Avalia uma série feita em calibração: a próxima carga e se ela já caiu perto do alvo (vira série de trabalho). */
export function avaliarSerieDeCalibracao(
  s: Pick<SerieRegistrada, 'carga' | 'reps' | 'rir'>,
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  opcoes: OpcoesSugestao = {},
  usados: PesosUsados = {},
): ResultadoCalibracao {
  // a carga da própria série sempre conta como peso que a pessoa tem (o "Outro peso…" de 26/11/2026)
  const op = opcoesCarga(x.exId, inventario, { ...usados, daSessao: [...(usados.daSessao ?? []), s.carga] });
  const c = calibrar(s, { reps: x.reps, rir: x.rir }, op, { soDesce: opcoes.soDesce });
  return { ...c, proxima: noInventario(c.proxima, op).carga };
}

/** Lembrete de aquecimento antes do primeiro multiarticular de cada região (tempo.aquecimento; decisão 10). */
export function precisaAquecer(dia: DiaPrograma, indice: number): boolean {
  const regiao = (x: ExercicioPrescrito) => (POR_ID[x.exId]?.musculos.primarios.some((m) => MUSCULOS_INFERIORES.includes(m)) ? 'inf' : 'sup');
  const x = dia.exercicios[indice];
  if (!x || x.tipo !== 'composto') return false;
  return !dia.exercicios.slice(0, indice).some((y) => y.tipo === 'composto' && regiao(y) === regiao(x));
}

export const REGRA_AQUECIMENTO = r('tempo.aquecimento');

/** Resumo de uma sessão terminada: séries feitas e efetivas por exercício. */
export function resumoSessao(s: Sessao) {
  const series = s.exercicios.flatMap((e) => e.series);
  return {
    exercicios: s.exercicios.filter((e) => e.series.length > 0).length,
    series: series.length,
    minutos: s.fim ? Math.max(1, Math.round((Date.parse(s.fim) - Date.parse(s.inicio)) / 60_000)) : undefined,
  };
}
