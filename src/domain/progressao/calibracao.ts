import { PROGRESSAO, r } from '../regras';
import { existeNoPasso, noPassoAbaixo, proximaCarga, textoDaCargaSimples, valorDaCarga, type Alvo, type Carga, type OpcoesCarga, type SerieRegistrada, type SessaoExercicio } from './index';

// Calibração da carga, série a série (progressao.calibracao; pesquisa-v2/07, seção 2.3, e pesquisa-v2/09).
// Vale na 1ª vez de um exercício e na 1ª vez de uma máquina de placa, anilhas ou contrapeso num local.
// R = repetições feitas + reserva relatada; A = meio da faixa + meio do RIR alvo.
// "Perto" (mantém a carga) é a faixa que a tela mostra, do mínimo de repetições com a menor reserva pedida ao máximo com
// a maior, ou até 2 de A (decisão do Gustavo em 22/11/2026, lote M3: antes só valia A ± 2, e quem ficava no começo da
// faixa mostrada via a carga cair). Fora dela, a conta continua mirando A.
// Os números ±2, +25% e 12 são do projeto (consenso); a fórmula é a de Brzycki (Mayhew 1995).

export type ResultadoCalibracao = {
  acao: 'manter' | 'subir' | 'descer';
  /** Carga da próxima série (ou da próxima sessão). */
  proxima: Carga;
  /** A série caiu perto do alvo (A ± 2): a carga está calibrada e vira a referência. */
  perto: boolean;
  motivo: string;
  regraId: string;
};

export const alvoDaCalibracao = (a: Alvo) => (a.reps[0] + a.reps[1]) / 2 + (a.rir[0] + a.rir[1]) / 2;

const FOLGA = 2;
/** A faixa de R em que a carga está certa: a que a tela mostra, nunca mais estreita que A ± 2. */
export const faixaDoPerto = (a: Alvo): [number, number] => {
  const alvo = alvoDaCalibracao(a);
  return [Math.min(a.reps[0] + a.rir[0], alvo - FOLGA), Math.max(a.reps[1] + a.rir[1], alvo + FOLGA)];
};
const noPerto = (rr: number, a: Alvo) => rr >= faixaDoPerto(a)[0] && rr <= faixaDoPerto(a)[1];
const FOLGA_DOIS_PASSOS = 6;
const REPS_FORMULA = 12;
const TETO_SUBIDA = 0.25;
const brzycki = (kg: number, a: number, rr: number) => (kg * (37 - a)) / (37 - rr);

/** Maior carga da lista do inventário até x (arredondar para baixo); sem lista, no passo da barra (2 × a menor anilha). */
function paraBaixo(x: number, o: OpcoesCarga): number | undefined {
  const lista = o.lista ?? [];
  if (lista.length) return [...lista].reverse().find((k) => k <= x + 1e-9);
  const k = noPassoAbaixo(x, o);
  return existeNoPasso(k, o) ? k : undefined;
}

const mesma = (a: Carga, b: Carga | undefined) => !!b && JSON.stringify(a) === JSON.stringify(b);

const texto = (c: Carga) => textoDaCargaSimples(c) ?? 'o próximo degrau';

/** O exercício parou por segurança na última vez (seguranca.dor.escala): no treino da volta, a carga só desce. */
export const CARGA_NAO_SOBE = 'Hoje a carga não sobe. Mantenha.';

/**
 * Na volta de uma pausa, a série parou com menos sobrando do que o pedido (readaptacao.semana1). TEXTO DE SEGURANÇA,
 * aprovado pelo Gustavo em 31/12/2026: só muda com a revisão dele.
 */
export const pareAntes = ([a, b]: Alvo['rir']) => `Pare antes na próxima: deixe ${a} a ${b} sobrando.`;

/**
 * Próxima carga a partir de uma série de calibração. `soDesce`: semana 1 da volta de uma pausa, em que a calibração
 * não sobe (a volta existe para evitar dano). A dor (seguranca.dor.escala) é tratada antes, por quem chama.
 */
export function calibrar(s: Pick<SerieRegistrada, 'carga' | 'reps' | 'rir'>, alvo: Alvo, o: OpcoesCarga, opcoes: { soDesce?: boolean | 'parada'; voltaDePausa?: boolean } = {}): ResultadoCalibracao {
  const regraId = r('progressao.calibracao');
  const c = s.carga;
  // sem "Quantas ainda conseguiria?", não dá para saber se a carga está certa: ela fica (versão 11)
  if (s.rir === undefined) return { acao: 'manter', proxima: c, perto: false, motivo: 'Sem dizer quantas sobraram, o peso fica o mesmo.', regraId };
  const rr = s.reps + s.rir;
  const a = alvoDaCalibracao(alvo);
  const manter = (motivo: string, perto: boolean): ResultadoCalibracao => ({ acao: 'manter', proxima: c, perto, motivo, regraId });

  // na volta de uma pausa, quem passou da reserva pedida não ouve "carga certa" nem sobe; a pesada demais ainda desce
  if (opcoes.voltaDePausa && s.rir < alvo.rir[0] && (noPerto(rr, alvo) || rr >= a)) return manter(pareAntes(alvo.rir), noPerto(rr, alvo));
  if (noPerto(rr, alvo)) return manter('Carga certa para a faixa: mantenha nas próximas séries.', true);

  if (rr < a) {
    // Pesada demais: a fórmula só em kg conhecido; nos outros tipos, passos.
    let prox: Carga | undefined;
    if (c.tipo === 'kg') {
      const k = paraBaixo(brzycki(c.kg, a, rr), o);
      prox = k !== undefined && k < c.kg - 1e-9 ? { tipo: 'kg', kg: k } : proximaCarga(c, -1, o);
    } else prox = proximaCarga(c, rr <= a - FOLGA_DOIS_PASSOS ? -2 : -1, o) ?? proximaCarga(c, -1, o);
    if (!prox || mesma(c, prox)) return manter('Pesada para a faixa, mas não há carga menor aqui: faça menos repetições ou use a alternativa.', false);
    return { acao: 'descer', proxima: prox, perto: false, motivo: `Ficou pesada: na próxima série, ${texto(prox)}.`, regraId };
  }

  // Leve demais.
  if (opcoes.soDesce === 'parada') return manter(CARGA_NAO_SOBE, false);
  if (opcoes.soDesce) return manter('Semana 1 da volta: a calibração não sobe a carga. Mantenha.', false);
  let prox: Carga | undefined;
  if (c.tipo === 'kg' && rr <= REPS_FORMULA) {
    const k = paraBaixo(brzycki(c.kg, a, rr), o);
    prox = k !== undefined && k > c.kg + 1e-9 ? { tipo: 'kg', kg: k } : proximaCarga(c, 1, o);
  } else {
    prox = proximaCarga(c, rr >= a + FOLGA_DOIS_PASSOS ? 2 : 1, o) ?? proximaCarga(c, 1, o);
    // No kg conhecido, nunca mais que +25%, e sempre pelo menos 1 passo.
    if (prox && c.tipo === 'kg' && prox.tipo === 'kg' && prox.kg > c.kg * (1 + TETO_SUBIDA) + 1e-9) {
      const k = paraBaixo(c.kg * (1 + TETO_SUBIDA), o);
      prox = k !== undefined && k > c.kg + 1e-9 ? { tipo: 'kg', kg: k } : proximaCarga(c, 1, o);
    }
  }
  if (!prox || mesma(c, prox)) return manter('Leve, mas não há carga maior aqui: siga a escada (mais repetições, descida lenta, pausa).', false);
  return { acao: 'subir', proxima: prox, perto: false, motivo: `Ficou leve: na próxima série, ${texto(prox)}.`, regraId };
}

/** Séries de trabalho (fora as de acerto da calibração): só elas entram na dupla progressão. */
export const semCalibracao = (h: SessaoExercicio[]): SessaoExercicio[] =>
  h.map((s) => ({ ...s, series: s.series.filter((x) => !x.calibracao) })).filter((s) => s.series.length > 0);

/** O exercício ainda está em calibração: nenhuma série de trabalho registrada (nesta chave de local). */
export const emCalibracao = (h: SessaoExercicio[]) => semCalibracao(h).length === 0;

/**
 * A saída da calibração (progressao.calibracao; R5a): depois de 3 séries de acerto sem cair perto, a carga com R mais
 * perto de A vira a de trabalho (no empate, a mais leve). Acontece quando o próximo peso possível é um salto grande
 * (halter de 4 kg dá R = 24 e o de 5 kg, R = 12). Devolve undefined enquanto a calibração ainda segue.
 */
export function fimDaCalibracao(acertos: Pick<SerieRegistrada, 'carga' | 'reps' | 'rir'>[], alvo: Alvo): ResultadoCalibracao | undefined {
  if (acertos.length < PROGRESSAO.acertosMax) return undefined;
  const a = alvoDaCalibracao(alvo);
  const meio = (alvo.rir[0] + alvo.rir[1]) / 2; // a série sem resposta conta com a reserva pedida
  const dist = (x: Pick<SerieRegistrada, 'reps' | 'rir'>) => Math.abs(x.reps + (x.rir ?? meio) - a);
  const melhor = [...acertos].sort((x, y) => dist(x) - dist(y) || valorDaCarga(x.carga) - valorDaCarga(y.carga))[0]!;
  return {
    acao: 'manter',
    proxima: melhor.carga,
    perto: true,
    motivo: `Peso acertado: ${texto(melhor.carga)} é a carga mais perto da sua faixa. Daqui em diante, as repetições sobem e depois a carga.`,
    regraId: r('progressao.calibracao'),
  };
}
