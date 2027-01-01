import type { SerieRegistrada } from '../../domain/progressao';
import { DOR } from '../../domain/regras';
import { parouPorSeguranca, type Sessao } from '../../domain/sessao';
import { paraOFim } from '../../domain/sessao/ajustes';
import { avaliarDor, type Sinal } from '../../domain/triagem';
import type { Estado } from '../../storage/esquema';

// O que se faz com o treino aberto (estado → estado): séries, dor, troca, fim e desfazer. Fica fora de acoes.ts para não ir
// no pacote inicial do app, que só precisa começar o treino.

const mudarExercicio = (e: Estado, i: number, f: (x: Sessao['exercicios'][number]) => Sessao['exercicios'][number]): Estado =>
  e.sessaoAtual ? { ...e, sessaoAtual: { ...e.sessaoAtual, exercicios: e.sessaoAtual.exercicios.map((x, j) => (j === i ? f(x) : x)) } } : e;

/** Registra a série. A nota de dor dada antes da 1ª série (`dorSemSerie`) passa para ela. */
export const registrarSerie = (e: Estado, i: number, s: SerieRegistrada) =>
  mudarExercicio(e, i, ({ dorSemSerie, ...x }) => ({ ...x, series: [...x.series, comDor(s, dorSemSerie)] }));
/** Desfaz a última série. A nota de dor dela não se perde: fica na série anterior ou, sem nenhuma, no exercício. */
export const desfazerSerie = (e: Estado, i: number): Estado => apagarSerie(e, { exIndex: i, n: (e.sessaoAtual?.exercicios[i]?.series.length ?? 0) - 1 });
/**
 * A nota de dor do "Senti algo" (seguranca.dor.escala; R5a): fica na última série feita do exercício, com a maior nota
 * se já havia uma. Sem série feita, fica no próprio exercício (`dorSemSerie`) e passa para a 1ª série que for
 * registrada; se o exercício for encerrado antes disso, a nota continua nele. `naSerie` diz onde ela ficou.
 */
export function anotarDor(e: Estado, i: number, nota: number): { estado: Estado; naSerie: boolean } {
  const x = e.sessaoAtual?.exercicios[i];
  const n = Math.round(nota);
  if (!x || n < 1) return { estado: e, naSerie: false };
  if (!x.series.length) return { estado: mudarExercicio(e, i, (y) => ({ ...y, dorSemSerie: Math.max(y.dorSemSerie ?? 0, n) })), naSerie: false };
  return { estado: mudarExercicio(e, i, (y) => ({ ...y, series: y.series.map((s, k) => (k === y.series.length - 1 ? comDor(s, n) : s)) })), naSerie: true };
}

/** A série com a nota de dor (a maior, se já havia uma); notas abaixo de 1 não são guardadas. */
export const comDor = (s: SerieRegistrada, nota?: number): SerieRegistrada =>
  nota && nota > 0 ? { ...s, dor: Math.max(s.dor ?? 0, Math.round(nota)) } : s;

/** Onde está a série a corrigir: no treino aberto (sem `sessaoId`) ou num treino do histórico. */
export type OndeSerie = { sessaoId?: string; exIndex: number; n: number };
type ExercicioDaSessao = Sessao['exercicios'][number];

/** A série apontada, se ela existe. */
const serieEm = (e: Estado, onde: OndeSerie) =>
  (onde.sessaoId === undefined ? e.sessaoAtual : e.historico.find((s) => s.id === onde.sessaoId))?.exercicios[onde.exIndex]?.series[onde.n];

/** Muda um exercício do treino aberto ou de um treino do histórico. */
function noExercicio(e: Estado, onde: OndeSerie, f: (x: ExercicioDaSessao) => ExercicioDaSessao): Estado {
  const mudar = (s: Sessao): Sessao => ({ ...s, exercicios: s.exercicios.map((x, j) => (j === onde.exIndex ? f(x) : x)) });
  if (onde.sessaoId === undefined) return e.sessaoAtual ? { ...e, sessaoAtual: mudar(e.sessaoAtual) } : e;
  return { ...e, historico: e.historico.map((s) => (s.id === onde.sessaoId ? mudar(s) : s)) };
}

/**
 * Corrige uma série já registrada (registro.treino-feito; pedido do Gustavo, 26/11/2026): a carga, as repetições e quantas
 * sobraram. A nota de dor, as quedas do drop set e a marca de acerto da carga ficam como estavam.
 */
export function corrigirSerie(e: Estado, onde: OndeSerie, nova: Pick<SerieRegistrada, 'carga' | 'reps' | 'rir'>): Estado {
  if (!serieEm(e, onde)) return e;
  return noExercicio(e, onde, (x) => ({ ...x, series: x.series.map((s, k) => (k === onde.n ? { ...s, carga: nova.carga, reps: nova.reps, rir: nova.rir } : s)) }));
}

/**
 * Apaga uma série já registrada (registro.treino-feito). A nota de dor dela não se perde: vai para a última série que
 * fica ou, sem nenhuma, para o próprio exercício, como no "Desfazer".
 */
export const apagarSerie = (e: Estado, onde: OndeSerie) =>
  !serieEm(e, onde) ? e : noExercicio(e, onde, (x) => {
    const tirada = x.series[onde.n];
    const series = x.series.filter((_, k) => k !== onde.n);
    if (!tirada?.dor) return { ...x, series };
    if (!series.length) return { ...x, series, dorSemSerie: Math.max(x.dorSemSerie ?? 0, tirada.dor) };
    return { ...x, series: series.map((s, k) => (k === series.length - 1 ? comDor(s, tirada.dor) : s)) };
  });

/**
 * "Quantas ainda conseguiria?" respondida no descanso, depois da série registrada (registro.treino-feito). `acerto`: a
 * série ainda é de acerto do peso, agora que se sabe quantas sobraram (progressao.calibracao).
 */
export function responderReserva(e: Estado, onde: OndeSerie, rir: number | undefined, acerto: boolean): Estado {
  if (!serieEm(e, onde)) return e;
  return noExercicio(e, onde, (x) => ({
    ...x,
    series: x.series.map((s, k) => {
      if (k !== onde.n) return s;
      const { rir: _r, calibracao: _c, ...resto } = s;
      void _r;
      void _c;
      return { ...resto, ...(rir !== undefined ? { rir } : {}), ...(acerto ? { calibracao: true as const } : {}) };
    }),
  }));
}

/** "Aparelho ocupado: deixar para o fim". `mover`: o exercício e, na dupla, o par. */
export const deixarParaOFim = (e: Estado, mover: number[]): Estado =>
  e.sessaoAtual ? { ...e, sessaoAtual: { ...e.sessaoAtual, exercicios: paraOFim(e.sessaoAtual.exercicios, mover).exercicios } } : e;

/** O sintoma encerra o exercício (seguranca.dor.escala, seguranca.alerta.musculoesqueletico)? */
export const sintomaEncerra = (s: number | Sinal) => typeof s !== 'number' || avaliarDor(s).acao === 'encerrar-exercicio';

/**
 * O que "Senti algo" grava em cada exercício de `alvos` (um; ou os dois da dupla): a nota de dor e, se a nota ou o sinal
 * encerra o exercício, a parada. Com `antes`, parte do treino como estava antes da pergunta "Em qual dos dois?": o
 * sintoma é gravado nos dois já no toque, e a resposta deixa só no exercício certo (seguranca.dor.dupla).
 */
export function gravarSintoma(e: Estado, sintoma: number | Sinal, alvos: number[], antes?: Sessao): Estado {
  const base = antes && e.sessaoAtual?.id === antes.id ? { ...e, sessaoAtual: antes } : e;
  const encerra = sintomaEncerra(sintoma);
  return alvos.reduce((s, k) => {
    const comNota = typeof sintoma === 'number' ? anotarDor(s, k, sintoma).estado : s;
    return encerra ? interromperExercicio(comNota, k) : comNota;
  }, base);
}

/** A dor de um exercício antes da 1ª nota de agora, e as notas dadas desde então: é o que "Errei a nota" desfaz. */
export type NotasDeAgora = { exId: string; dores: (number | undefined)[]; dorSemSerie?: number; interrompido?: true; notas: number[]; ate: number };

/** Por quanto tempo "Errei a nota" fica na tela ([opinião] do projeto; aprovado pelo Gustavo em 31/12/2026). */
export const MINUTOS_PARA_CORRIGIR_A_NOTA = 15;

/** Junta uma nota às de agora. `x`: o exercício como estava antes dela; `agora`: em milissegundos. */
export const juntarNota = (antes: NotasDeAgora | undefined, x: ExercicioDaSessao, nota: number, agora: number): NotasDeAgora =>
  antes && antes.ate > agora && antes.exId === x.exId && antes.dores.length === x.series.length
    ? { ...antes, notas: [...antes.notas, nota] }
    : {
        exId: x.exId,
        dores: x.series.map((s) => s.dor),
        ...(x.dorSemSerie !== undefined ? { dorSemSerie: x.dorSemSerie } : {}),
        ...(x.interrompido ? { interrompido: true as const } : {}),
        notas: [nota],
        ate: agora + MINUTOS_PARA_CORRIGIR_A_NOTA * 60_000,
      };

/**
 * "Errei a nota": tira a maior das notas de agora (a que vale) e deixa as outras. O exercício encerrado por ela reabre,
 * a não ser que outra nota ou uma parada de antes ainda o encerre. O que não é dor (as séries, a carga) não muda.
 */
export function desfazerNota(e: Estado, i: number, n: NotasDeAgora): { estado: Estado; restam: number[] } {
  const maior = Math.max(...n.notas);
  const restam = n.notas.filter((x) => x !== maior);
  const x = e.sessaoAtual?.exercicios[i];
  if (!x || x.exId !== n.exId || x.series.length !== n.dores.length) return { estado: e, restam: n.notas };
  const limpo = mudarExercicio(e, i, ({ dorSemSerie: _d, interrompido: _i, ...y }) => {
    void _d;
    void _i;
    return {
      ...y,
      series: y.series.map(({ dor: _, ...s }, k) => {
        void _;
        return n.dores[k] === undefined ? s : { ...s, dor: n.dores[k] };
      }),
      ...(n.dorSemSerie !== undefined ? { dorSemSerie: n.dorSemSerie } : {}),
      ...(n.interrompido ? { interrompido: true as const } : {}),
    };
  });
  return { estado: restam.length ? gravarSintoma(limpo, Math.max(...restam), [i]) : limpo, restam };
}

export const interromperExercicio = (e: Estado, i: number) => mudarExercicio(e, i, (x) => ({ ...x, interrompido: true }));

/**
 * O que não some numa troca: as séries feitas e a dor. O exercício encerrado antes da 1ª série também fica registrado
 * (28/12/2026): ao trocar pela alternativa, a parada se perdia, e o treino seguinte não avisava.
 */
export const ficaNaTroca = (x: Sessao['exercicios'][number]) => x.series.length > 0 || !!x.interrompido || (x.dorSemSerie ?? 0) >= DOR.ajustarDe;

/**
 * As opções da troca neste treino: o exercício encerrado hoje por dor acima de 5 ou por um sinal de alerta não volta
 * à lista (seguranca.dor.escala, seguranca.alerta.musculoesqueletico). Antes, ao trocar de novo, a tela o oferecia.
 */
export const alternativasDeHoje = (s: Pick<Sessao, 'exercicios'>, alternativas: string[]): string[] =>
  alternativas.filter((id) => !s.exercicios.some((x) => x.exId === id && parouPorSeguranca(x)));

/** Troca pela alternativa só nesta sessão (decisão 7). Se há o que guardar do original, ele fica registrado e a alternativa entra depois dele. */
export function trocarExercicio(e: Estado, i: number, alternativa: string): Estado {
  if (!e.sessaoAtual) return e;
  const atual = e.sessaoAtual.exercicios[i];
  if (!atual) return e;
  const original = atual.noLugarDe ?? atual.exId;
  const nova = { exId: alternativa, noLugarDe: original, series: [] };
  const exercicios = [...e.sessaoAtual.exercicios];
  if (ficaNaTroca(atual)) exercicios.splice(i + 1, 0, nova);
  else exercicios[i] = nova;
  return { ...e, sessaoAtual: { ...e.sessaoAtual, exercicios } };
}

/** O que a troca tirou, para o "Desfazer" dela: a lista de antes. Vale enquanto a alternativa não tem nada anotado. */
export type TrocaFeita = { entrou: string; antes: Sessao['exercicios'] };
export function desfazerTroca(e: Estado, t: TrocaFeita): Estado {
  const s = e.sessaoAtual;
  const nova = s?.exercicios.find((x) => x.exId === t.entrou && x.noLugarDe);
  if (!s || !nova || nova.series.length || nova.interrompido || nova.dorSemSerie !== undefined) return e;
  // só a vaga trocada volta; o resto da lista fica como está agora
  const k = s.exercicios.indexOf(nova);
  const ficou = s.exercicios.length > t.antes.length;
  const exercicios = ficou ? s.exercicios.filter((_, i) => i !== k) : s.exercicios.map((x, i) => (i === k ? t.antes[k]! : x));
  return { ...e, sessaoAtual: { ...s, exercicios } };
}

/** Termina o treino: vai para o histórico. Exercícios sem série nenhuma continuam registrados (sem séries). */
export function terminarSessao(e: Estado, agora: string, porAlerta = false, alerta?: Sessao['alerta']): Estado {
  if (!e.sessaoAtual) return e;
  const feita: Sessao = { ...e.sessaoAtual, fim: agora, ...(porAlerta ? { encerradaPorAlerta: true } : {}), ...(porAlerta && alerta ? { alerta } : {}) };
  const { sessaoAtual, ...resto } = e;
  void sessaoAtual;
  return { ...resto, historico: [...e.historico, feita] };
}

/** Por quanto tempo depois do fim do treino a tela oferece voltar a ele: no fim comum e no de um sinal de alerta ("Toquei sem querer") ([opinião] do projeto). */
export const MINUTOS_PARA_VOLTAR_DO_ALERTA = 15;

/**
 * "Toquei sem querer. Voltar ao treino" (pacote D2; decisão do Gustavo de 22/11/2026, a saída C do pedido 7): o sinal de
 * alerta continua encerrando o treino com um toque, e a orientação de segurança aparece primeiro; nessa tela, por 15
 * minutos, a pessoa pode desfazer um toque errado. Desde 31/12/2026 vale também para quem tocou em "Terminar" antes da hora. O treino volta a ficar aberto, com as séries que já tinha, e o
 * encerramento por alerta sai do histórico (não bloqueia o próximo treino).
 */
export function podeVoltarAoTreino(e: Estado, sessaoId: string, agora: string): boolean {
  const ult = e.historico.at(-1);
  if (e.sessaoAtual || !ult || ult.id !== sessaoId || !ult.fim) return false;
  const minutos = (Date.parse(agora) - Date.parse(ult.fim)) / 60000;
  return minutos >= 0 && minutos <= MINUTOS_PARA_VOLTAR_DO_ALERTA;
}
/** `marcados`: os exercícios que o sinal tocado sem querer tinha encerrado (só o de dormência entre as pernas marca: o aberto ou, na dupla, os dois); eles reabrem. */
export function voltarAoTreino(e: Estado, sessaoId: string, agora: string, marcados: number | number[] = []): Estado {
  if (!podeVoltarAoTreino(e, sessaoId, agora)) return e;
  const { fim, encerradaPorAlerta, alerta, ...aberta } = e.historico.at(-1)!;
  void fim;
  void encerradaPorAlerta;
  void alerta;
  const exercicios = aberta.exercicios.map((x, i) => {
    if (![marcados].flat().includes(i)) return x;
    const { interrompido, ...reaberto } = x;
    void interrompido;
    return reaberto;
  });
  return { ...e, historico: e.historico.slice(0, -1), sessaoAtual: { ...aberta, exercicios } };
}

/** O treino em andamento ainda não tem nenhuma série (registro.treino-feito): "Terminar" oferece descartar. */
export const semSerie = (e: Estado) => !!e.sessaoAtual && !e.sessaoAtual.exercicios.some((x) => x.series.length > 0);

/** Apaga o último treino do histórico (registro.treino-feito), depois da confirmação de quem usa. */
export function apagarUltimoTreino(e: Estado, sessaoId: string): Estado {
  if (e.historico.at(-1)?.id !== sessaoId) return e;
  return { ...e, historico: e.historico.slice(0, -1) };
}

/** Descarta o treino em andamento sem guardar. */
export function descartarSessao(e: Estado): Estado {
  const { sessaoAtual, ...resto } = e;
  void sessaoAtual;
  return resto;
}
