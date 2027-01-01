import { cargaEmTodas, falhouHaPouco, igual, noTopo, proximaCarga, repsParaOPesoNovo, saltoGrande, sugerirProgressao, type Alvo, type Carga, type OpcoesCarga, type SerieRegistrada, type SessaoExercicio, type Sugestao } from './index';
import { PROGRESSAO } from '../regras';

/**
 * A meta do dia em números (progressao.manter: buscar +1 repetição; entrega "carga com motivo", 28/12/2026). Não muda o
 * que a dupla progressão decide: só diz, por série, o que buscar com a carga de hoje e o porquê.
 */
export type Meta = {
  carga: Carga;
  /** `mais`: +1 repetição; `repetir`: o mesmo; `minimo`: carga nova; `todas`: a carga da 1ª em todas; `carga`: só a carga. */
  modo: 'mais' | 'repetir' | 'minimo' | 'todas' | 'carga';
  /** Repetições de cada série (mais, repetir). */
  reps?: number[];
  /** Repetir com a reserva pedida, que da última vez não sobrou. */
  reserva?: [number, number];
  minimo?: number;
  nota?:
    | { tipo: 'antes'; carga: Carga; reps: number[] }
    | { tipo: 'sobe'; para: Carga; reps: number[] }
    | { tipo: 'falta'; para: Carga; reps: number; /** As repetições já saíram; falta a reserva. */ reserva?: number }
    | { tipo: 'longe' | 'pesou' | 'ainda-pesou'; para: Carga };
};

/**
 * `feito`: o histórico de trabalho do exercício (o mesmo que a dupla progressão usou); `s`: a sugestão dela; `series`:
 * quantas séries são para hoje. Sem meta na calibração, com dor e depois de uma parada por segurança.
 */
export function metaDoDia(feito: SessaoExercicio[], alvo: Alvo, o: OpcoesCarga, s: Sugestao, series = Infinity): Meta | undefined {
  const ultima = feito.at(-1);
  if (!ultima?.series.length || s.acao === 'calibrar' || s.acao === 'ajustar' || s.acao === 'interromper') return undefined;
  // sem outra carga para onde ir (a última placa de ajuda, o peso mais leve), pedir mais repetições contradiria a regra
  if (!s.proxima && (s.acao === 'subir' || s.acao === 'reduzir')) return undefined;
  const carga = ultima.series[0]!.carga;
  const reps = ultima.series.map((x) => x.reps);
  const iguais = ultima.series.every((x) => igual(x.carga, carga));
  const antes = { tipo: 'antes' as const, carga, reps: reps.slice(0, series) };

  if (s.proxima && !igual(s.proxima, carga))
    return s.acao === 'voltar'
      ? { carga: s.proxima, modo: 'carga', nota: { tipo: 'ainda-pesou', para: carga } }
      : { carga: s.proxima, modo: 'minimo', minimo: alvo.reps[0], ...(iguais ? { nota: antes } : {}) };
  if (!cargaEmTodas(ultima)) return { carga, modo: 'todas' };
  if (!iguais) return { carga, modo: 'carga' };

  const topo = alvo.reps[1];
  // progressao.criterio-degrau: no peso do corpo e no elástico, as séries depois da 1ª podem ficar até 2 abaixo do topo.
  const alvoDaSerie = (i: number) => (carga.tipo === 'degrau' && i > 0 ? topo - PROGRESSAO.folgaDegrau : topo);
  // só pede mais numa série em que sobrou a reserva da meta, com o movimento inteiro
  const comFolga = (x: SerieRegistrada) => x.rir !== undefined && x.rir >= alvo.rir[0] && x.amplitudeCompleta !== false;
  const mais = (i: number, nota: Meta['nota']): Meta =>
    i >= 0 && i < series
      ? { carga, modo: 'mais', reps: reps.map((n, k) => (k === i ? n + 1 : n)).slice(0, series), nota }
      : { carga, modo: 'repetir', reps: reps.slice(0, series), ...(ultima.series.slice(0, series).some(comFolga) ? {} : { reserva: alvo.rir }), nota };

  // A promessa ("para ir a…") só aparece se, feito isso com a menor reserva pedida, a dupla progressão sobe mesmo.
  const sobeCom = (r: number[]) => {
    const hoje = r.slice(0, series).map((n) => ({ carga, reps: n, rir: alvo.rir[0] }));
    return sugerirProgressao([...feito, { series: hoje }], alvo, o).acao === 'subir';
  };
  const tudoNoTopo = reps.every((n, i) => n >= alvoDaSerie(i));
  const prox = proximaCarga(carga, 1, o);
  const grande = !!prox && saltoGrande(carga, prox);
  if (tudoNoTopo || (grande && reps[0]! >= topo + 2)) {
    const primeira = ultima.series[0]!;
    const naPrimeira = (ate: number) => (comFolga(primeira) && primeira.reps < ate ? 0 : -1);
    if (!prox) return mais(naPrimeira(PROGRESSAO.tetoReps), antes);
    if (falhouHaPouco(feito, prox, alvo)) return mais(naPrimeira(PROGRESSAO.tetoReps), { tipo: 'pesou', para: prox });
    // repetir o topo ou, se não basta, o que já foi feito; com mais séries hoje do que da última vez, sem promessa
    const repete = tudoNoTopo && (series === Infinity || series <= reps.length) ? [reps.map((n) => Math.min(n, topo)), reps].find(sobeCom) : undefined;
    if (repete) return { carga, modo: 'repetir', reps: repete.slice(0, series), ...(ultima.series.some((x) => x.rir === undefined) ? { reserva: alvo.rir } : {}), nota: { tipo: 'sobe', para: prox, reps: antes.reps } };
    if (grande) {
      let n = repsParaOPesoNovo(carga, prox, alvo);
      if (n === undefined) return mais(naPrimeira(PROGRESSAO.tetoReps), { tipo: 'longe', para: prox });
      while (n < topo + 2 && !sobeCom([n, ...reps.slice(1)])) n++;
      return mais(naPrimeira(n), { tipo: 'falta', para: prox, reps: n, ...(primeira.reps >= n ? { reserva: alvo.rir[0] } : {}) });
    }
    return { carga, modo: 'repetir', reps: antes.reps, ...(noTopo(ultima, alvo) ? {} : { reserva: alvo.rir }), nota: antes };
  }
  return mais(ultima.series.findIndex((x, i) => x.reps < alvoDaSerie(i) && comFolga(x) && i < series), antes);
}
