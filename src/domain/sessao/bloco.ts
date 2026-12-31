import { aplicarFase, colchaoDe, faseNaSemana, fasesDeReadaptacao, type DiaPrograma, type Fase, type Programa } from '../gerador';
import { r, READAPTACAO, SEMANA_LEVE, type Nivel } from '../regras';
import type { Sessao } from './index';

// Pausas detectadas sozinhas e a semana do programa (readaptacao.durante-uso; pesquisa-v2/07, seção 3).
// Tudo sai do histórico e da data de hoje, que quem chama passa (nada aqui lê o relógio). O fuso entra como número
// (minutos somados ao UTC; Brasília é −180) para que a semana de segunda a domingo seja a do calendário da pessoa.

const DIA_MS = 86_400_000;

/** Dia do calendário local: dias desde 01/01/1970 no fuso da pessoa. */
export const diaLocal = (iso: string, fusoMin = 0) => Math.floor((Date.parse(iso) + fusoMin * 60_000) / DIA_MS);
/** Semana do calendário (segunda a domingo) de um dia local. 01/01/1970 foi uma quinta-feira. */
export const semanaLocal = (dia: number) => Math.floor((dia + 3) / 7);
/** Dia local da segunda-feira de uma semana. */
export const segundaDaSemana = (semana: number) => semana * 7 - 3;

/**
 * Semanas da fase de aprendizado do iniciante (iniciante.fase-aprendizado): RIR 3–4 e foco na técnica. Nelas, nem
 * "estagnado" nem semana leve sugerida (R5a; d-longo-prazo.md, opção 1c).
 */
export const naFaseDeAprendizado = (h: { fase?: Fase }) => h.fase?.regraId === 'iniciante.fase-aprendizado' && !!h.fase.rir;

/** Um treino que conta: sessão terminada com pelo menos 1 série registrada. */
export const treinoFeito = (s: Sessao) => !!s.fim && s.exercicios.some((e) => e.series.length > 0);

export type FaixaPausa = 'normal' | 'rir+1' | 'volta' | 'refazer-nivel';

/** O que a pausa pede, pelos dias sem treinar (readaptacao.durante-uso). */
export function faixaDaPausa(dias: number): { faixa: FaixaPausa; reducao: number } {
  const d = READAPTACAO.duranteUso;
  if (dias <= d.normalAte) return { faixa: 'normal', reducao: 0 };
  if (dias <= d.rirMais1Ate) return { faixa: 'rir+1', reducao: 0 };
  if (dias <= d.voltaMenorAte) return { faixa: 'volta', reducao: d.reducaoAte56 };
  if (dias <= d.voltaMaiorAte) return { faixa: 'volta', reducao: d.reducaoAte182 };
  return { faixa: 'refazer-nivel', reducao: d.reducaoRefazer };
}

/** Dias sem treinar até hoje: do fim do último treino feito (em qualquer local) até hoje, no calendário local. */
export function diasSemTreino(historico: Sessao[], hojeIso: string, fusoMin = 0): number | undefined {
  const ultima = historico.filter(treinoFeito).at(-1);
  return ultima ? diaLocal(hojeIso, fusoMin) - diaLocal(ultima.fim!, fusoMin) : undefined;
}

export type Bloco = {
  /** Início do bloco: a 1ª sessão dele, ou hoje, quando uma pausa abriu o bloco e ainda não houve treino. */
  inicio: string;
  /** Dias da pausa que abriu o bloco (21 ou mais). Ausente no 1º bloco. */
  pausaDias?: number;
  /** Redução da carga da volta (0 no 1º bloco). */
  reducao: number;
  /** Mais de 182 dias: a 1ª série acerta a carga, a partir da última −20%. */
  calibrar: boolean;
  /** Treinos feitos do bloco, do mais antigo ao mais recente. */
  treinos: Sessao[];
};

/**
 * O bloco de hoje. O 1º bloco começa na 1ª sessão; cada pausa de 21 dias ou mais (entre dois treinos, ou do último
 * treino até hoje) abre um bloco novo, com a volta gradual.
 */
export function blocoAtual(historico: Sessao[], hojeIso: string, fusoMin = 0): Bloco {
  const treinos = historico.filter(treinoFeito);
  const abre = (dias: number) => dias > READAPTACAO.duranteUso.rirMais1Ate;
  let ini = 0;
  let pausa: number | undefined;
  for (let i = 1; i < treinos.length; i++) {
    const dias = diaLocal(treinos[i]!.inicio, fusoMin) - diaLocal(treinos[i - 1]!.fim!, fusoMin);
    if (abre(dias)) {
      ini = i;
      pausa = dias;
    }
  }
  const hoje = diasSemTreino(historico, hojeIso, fusoMin);
  const bloco = (inicio: string, dias: number | undefined, lista: Sessao[]): Bloco => {
    if (dias === undefined) return { inicio, reducao: 0, calibrar: false, treinos: lista };
    const f = faixaDaPausa(dias);
    return { inicio, pausaDias: dias, reducao: f.reducao, calibrar: f.faixa === 'refazer-nivel', treinos: lista };
  };
  if (hoje !== undefined && abre(hoje)) return bloco(hojeIso, hoje, []);
  const lista = treinos.slice(ini);
  return bloco(lista[0]?.inicio ?? hojeIso, pausa, lista);
}

/**
 * Semana do programa (readaptacao.durante-uso; decisão 3 do T6): as semanas de segunda a domingo com treino desde o
 * início do bloco, contando a de hoje. Uma semana sem treino não avança o programa.
 *
 * Na volta de uma pausa de 21 dias ou mais (com o `programa`), as semanas 1 e 2 não seguem a segunda-feira (31/12/2026):
 * cada uma dura 7 dias e uma vez cada treino do programa, ou 14 dias, o que vier primeiro, contados do 1º treino dela.
 * Antes, quem voltava num domingo pulava a semana mais leve no dia seguinte.
 */
export function semanaNoBloco(bloco: Bloco, hojeIso: string, fusoMin = 0, programa?: Pick<Programa, 'dias' | 'fases'>): number {
  const hoje = diaLocal(hojeIso, fusoMin);
  let treinos = bloco.treinos.map((s) => ({ dia: diaLocal(s.inicio, fusoMin), diaId: s.diaId }));
  let volta = 0;
  if (programa && voltaDePausa(programa, bloco)) {
    const { diasMin, diasMax, semanas } = READAPTACAO.passoDaVolta;
    for (; volta < semanas; volta++) {
      const inicio = treinos[0]?.dia;
      if (inicio === undefined) return volta + 1;
      const feitos = programa.dias.map((d) => treinos.find((t) => t.diaId === d.id)?.dia ?? Infinity);
      const fim = Math.min(inicio + diasMax, Math.max(inicio + diasMin, Math.max(...feitos) + 1));
      if (hoje < fim) return volta + 1;
      treinos = treinos.filter((t) => t.dia >= fim);
    }
  }
  const antes = new Set(treinos.map((t) => semanaLocal(t.dia)).filter((w) => w < semanaLocal(hoje)));
  return volta + antes.size + 1;
}

/** O bloco é a volta de uma pausa de 21 dias ou mais: a detectada no uso ou, no 1º bloco, a dita no cadastro. */
const voltaDePausa = (programa: Pick<Programa, 'fases'>, bloco: Bloco) => bloco.pausaDias !== undefined || programa.fases.some((f) => f.regraId === 'readaptacao.semana1');

/** As fases do bloco: no 1º, as do programa (a pausa dita no cadastro); num bloco aberto por pausa, a volta gradual. */
export const fasesDoBloco = (programa: Programa, bloco: Bloco): Fase[] =>
  bloco.pausaDias === undefined ? programa.fases : fasesDeReadaptacao({ reducao: bloco.reducao, calibrar: bloco.calibrar });

/** A fase da semana leve (deload.semana-leve): metade das séries, RIR 3–4, carga mantida. */
export const FASE_SEMANA_LEVE: Fase = {
  semanas: 'leve',
  fatorSeries: SEMANA_LEVE.fatorSeries,
  rir: SEMANA_LEVE.rir,
  texto: 'Semana leve: cerca de metade das séries, RIR 3–4 e a mesma carga. Para descansar, não para crescer.',
  regraId: r('deload.semana-leve'),
};

/** A semana leve aceita vale por 7 dias a partir do aceite (decisão do Gustavo, 02/11/2026). */
export type SemanaLeveAceita = { inicio: string; encerradaEm?: string };
export const semanaLeveAtiva = (semanaLeve: SemanaLeveAceita | undefined, hojeIso: string, fusoMin = 0) => {
  if (!semanaLeve) return false;
  if (semanaLeve.encerradaEm && Date.parse(hojeIso) >= Date.parse(semanaLeve.encerradaEm)) return false;
  const d = diaLocal(hojeIso, fusoMin) - diaLocal(semanaLeve.inicio, fusoMin);
  return d >= 0 && d < SEMANA_LEVE.dias;
};

/** RIR +1 (até 4) numa prescrição: a 1ª sessão de cada dia depois de uma pausa de 14 a 20 dias. */
export const comRirMais1 = (d: DiaPrograma): DiaPrograma => ({
  ...d,
  exercicios: d.exercicios.map((x) => ({ ...x, rir: [Math.min(4, x.rir[0] + 1), Math.min(4, x.rir[1] + 1)] as [number, number] })),
});

/**
 * Dias do programa que levam RIR +1 hoje: depois da última pausa de 14 a 20 dias do bloco (ou, no 1º bloco, da pausa
 * de 2 semanas dita no cadastro), os dias que ainda não foram feitos desde então.
 */
function diasComRirMais1(programa: Programa, historico: Sessao[], bloco: Bloco, hojeIso: string, fusoMin: number): string[] {
  const d = READAPTACAO.duranteUso;
  const media = (dias: number) => dias > d.normalAte && dias <= d.rirMais1Ate;
  let desde: number | undefined;
  const t = bloco.treinos;
  // A pausa de 2 semanas dita no cadastro vale na 1ª volta pelo programa: enquanto o 1º bloco tem menos treinos que dias
  // no programa (readaptacao.gatilho; conferência regra por regra, pacote D3, 23/11/2026). Antes, valia para todo dia ainda
  // não feito no bloco, e a pessoa que mudava a rotina meses depois recebia o RIR +1 em todos os dias novos.
  if (bloco.pausaDias === undefined && t.length < programa.dias.length && programa.fases.some((f) => f.regraId === 'readaptacao.gatilho')) desde = 0;
  for (let i = 1; i < t.length; i++) if (media(diaLocal(t[i]!.inicio, fusoMin) - diaLocal(t[i - 1]!.fim!, fusoMin))) desde = i;
  const hoje = diasSemTreino(historico, hojeIso, fusoMin);
  if (hoje !== undefined && media(hoje)) desde = t.length;
  if (desde === undefined) return [];
  const feitos = new Set(t.slice(desde).map((s) => s.diaId));
  return programa.dias.map((x) => x.id).filter((id) => !feitos.has(id));
}

export type Hoje = {
  /** Dias desde o último treino (ausente sem histórico). */
  diasSemTreino?: number;
  faixa?: FaixaPausa;
  bloco: Bloco;
  semana: number;
  /** A fase que vale hoje (a da semana do bloco, ou a semana leve). */
  fase?: Fase;
  semanaLeve: boolean;
  /** Dias do programa com RIR +1 hoje (pausa de 14 a 20 dias). */
  rirMais1: string[];
  /** O programa com a prescrição de hoje. */
  dias: DiaPrograma[];
  /** Quantas semanas do começo do bloco pedem mais reserva (aprendizado, volta de pausa). */
  semanasDeReserva?: number;
  /** Na volta de uma pausa de 21 dias ou mais: a menor reserva pedida em cada semana leve (readaptacao.semana1 e semana2). */
  reservaDaVolta?: number[];
  /** Quem disse no cadastro que vinha de 2 semanas paradas: o número de dias do programa (readaptacao.gatilho). */
  voltaDoCadastro?: number;
  /** O nível do programa (progressao.estagnacao: a janela do aviso de "sem melhora"); ausente no programa antigo. */
  nivel?: Nivel;
};

/**
 * A prescrição de hoje: o bloco, a semana do bloco, a fase (volta gradual, aprendizado ou semana leve) e o RIR +1 da
 * 1ª sessão de cada dia depois de uma pausa de 14 a 20 dias.
 */
export function hojeNoPrograma(
  programa: Programa,
  historico: Sessao[],
  hojeIso: string,
  opcoes: { fusoMin?: number; semanaLeve?: SemanaLeveAceita } = {},
): Hoje {
  const fuso = opcoes.fusoMin ?? 0;
  const bloco = blocoAtual(historico, hojeIso, fuso);
  const semana = semanaNoBloco(bloco, hojeIso, fuso, programa);
  const fases = fasesDoBloco(programa, bloco);
  const daSemana = faseNaSemana(fases, semana);
  // as semanas do começo em que uma fase muda a reserva; as fases vêm em ordem, da semana 1 em diante
  let semanasDeReserva = 0;
  while (semanasDeReserva < 52 && faseNaSemana(fases, semanasDeReserva + 1)?.rir) semanasDeReserva++;
  const leve = semanaLeveAtiva(opcoes.semanaLeve, hojeIso, fuso);
  // A semana leve não deixa mais pesado do que a semana já está (por exemplo, a semana 1 de uma volta).
  const fase = leve && !(daSemana && daSemana.fatorSeries <= SEMANA_LEVE.fatorSeries) ? FASE_SEMANA_LEVE : daSemana;
  const rirMais1 = diasComRirMais1(programa, historico, bloco, hojeIso, fuso);
  const dias = aplicarFase(programa.dias, fase, colchaoDe(programa), programa.nivel).map((d) => (rirMais1.includes(d.id) ? comRirMais1(d) : d));
  const dst = diasSemTreino(historico, hojeIso, fuso);
  return {
    ...(dst !== undefined ? { diasSemTreino: dst, faixa: faixaDaPausa(dst).faixa } : {}),
    bloco,
    semana,
    ...(fase ? { fase } : {}),
    semanaLeve: fase === FASE_SEMANA_LEVE,
    rirMais1,
    dias,
    ...(semanasDeReserva ? { semanasDeReserva } : {}),
    ...(voltaDePausa(programa, bloco) ? { reservaDaVolta: fases.flatMap((f) => (f.rir ? [f.rir[0]] : [])) } : {}),
    ...(bloco.pausaDias === undefined && programa.fases.some((f) => f.regraId === 'readaptacao.gatilho') ? { voltaDoCadastro: programa.dias.length } : {}),
    ...(programa.nivel ? { nivel: programa.nivel } : {}),
  };
}

/**
 * A prescrição de uma sessão (em andamento ou terminada), refeita com o histórico de antes dela e a data em que ela
 * começou: a mesma conta do dia em que foi iniciada.
 */
export function hojeDaSessao(programa: Programa, historico: Sessao[], s: Pick<Sessao, 'id' | 'inicio' | 'semanaLeve'>, fusoMin = 0): Hoje {
  const antes = historico.filter((x) => x.id !== s.id && Date.parse(x.inicio) < Date.parse(s.inicio));
  return hojeNoPrograma(programa, antes, s.inicio, { fusoMin, ...(s.semanaLeve ? { semanaLeve: { inicio: s.inicio } } : {}) });
}
