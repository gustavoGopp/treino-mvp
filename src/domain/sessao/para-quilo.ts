import type { Carga, SerieRegistrada } from '../progressao';
import type { Sessao } from './index';
import type { LocalDe, MaquinaAnotada } from './quilo';

// A resposta da pergunta das máquinas (quilo.ts): acontece uma vez na vida, e fica fora do pacote da 1ª tela.

type ChaveDaMaquina = Pick<MaquinaAnotada, 'exId' | 'localId'>;
const paraKg = (c: Carga): Carga => (c.tipo === 'placa' ? { tipo: 'pilha', kg: c.placa } : c.tipo === 'contrapeso' ? { tipo: 'ajuda', kg: c.placa } : c);

/** A sessão com as máquinas de `eramQuilo` em quilo; o resto fica igual. */
export function sessaoEmQuilo(s: Sessao, eramQuilo: ChaveDaMaquina[], localDe: LocalDe): Sessao {
  const local = localDe(s) ?? '';
  const era = new Set(eramQuilo.filter((m) => m.localId === local).map((m) => m.exId));
  if (!s.exercicios.some((e) => era.has(e.exId))) return s;
  const serie = (x: SerieRegistrada): SerieRegistrada => ({ ...x, carga: paraKg(x.carga), ...(x.quedas ? { quedas: x.quedas.map((q) => ({ ...q, carga: paraKg(q.carga) })) } : {}) });
  return { ...s, exercicios: s.exercicios.map((e) => (era.has(e.exId) ? { ...e, series: e.series.map(serie) } : e)) };
}
