import { ordemFixa } from '../ordem';
import { RESPOSTA_IDS, respostasNenhuma, type DorRegiao, type Pressao, type Triagem } from './index';

type Salva = Triagem & { liberacaoConfirmadaEm?: string };

/**
 * Duas triagens da mesma pessoa que discordam (uma cópia e a de hoje): não há como saber qual é a mais nova, então vale a
 * mais cautelosa em cada ponto. Um "sim" em qualquer uma continua "sim"; a dor é a maior nota (sem nota exclui a região);
 * e a liberação só vale se toda triagem com algum "sim" a tem. Iguais, devolve o mesmo conteúdo.
 */
export function triagemMaisCautelosa(a: Salva, b: Salva): Salva {
  const duas = [a, b];
  const respostas = respostasNenhuma();
  for (const id of RESPOSTA_IDS) respostas[id] = a.respostas[id] || b.respostas[id];

  const notas = new Map<DorRegiao['articulacao'], DorRegiao>();
  for (const d of duas.flatMap((t) => t.dores ?? [])) {
    const ja = notas.get(d.articulacao);
    if (!ja || d.nota === undefined || (ja.nota !== undefined && d.nota > ja.nota)) notas.set(d.articulacao, d);
  }
  const dores = [...notas.values()].sort((x, y) => ordemFixa(x.articulacao, y.articulacao));

  const pressoes = duas.flatMap((t) => (t.pressao ? [t.pressao] : []));
  const remedio = duas.filter((t) => t.respostas.medicamento);
  const pressao: Pressao | undefined = pressoes.length
    ? {
        controlada: (['nao', 'nao-sei', 'sim'] as const).find((c) => pressoes.some((p) => p.controlada === c))!,
        restricao: pressoes.some((p) => p.restricao),
        ...(remedio.length ? { soRemedioDaPressao: remedio.every((t) => t.pressao?.soRemedioDaPressao === true) } : {}),
      }
    : undefined;

  const comSim = duas.filter((t) => t.pressao || RESPOSTA_IDS.some((id) => t.respostas[id]));
  const liberada = comSim.length > 0 && comSim.every((t) => t.liberacaoConfirmada);
  const datas = comSim.flatMap((t) => (t.liberacaoConfirmadaEm ? [t.liberacaoConfirmadaEm] : [])).sort((x, y) => Date.parse(x) - Date.parse(y));
  return {
    respostas,
    ...(pressao ? { pressao } : {}),
    ...(dores.length ? { dores } : {}),
    ...(liberada ? { liberacaoConfirmada: true, ...(datas[0] ? { liberacaoConfirmadaEm: datas[0] } : {}) } : {}),
  };
}
