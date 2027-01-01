import type { Carga, SerieRegistrada } from '../progressao';
import type { Sessao } from './index';

// As máquinas já anotadas antes da versão 11 (31/12/2026): o app pedia o número da placa, e havia quem anotasse o quilo. A
// pessoa diz, uma vez, em quais máquinas o número era quilo. O app nunca adivinha: sem a resposta, o número fica como placa.

/** Uma máquina de um local, com o último número anotado. */
export type MaquinaAnotada = { exId: string; localId: string; numero: number; tipo: 'placa' | 'contrapeso' };
type LocalDe = (s: Sessao) => string | undefined;
type ChaveDaMaquina = Pick<MaquinaAnotada, 'exId' | 'localId'>;

/** As máquinas com número de placa anotado, da mais recente à mais antiga. */
export function maquinasAnotadas(sessoes: Sessao[], localDe: LocalDe): MaquinaAnotada[] {
  const vistas = new Map<string, MaquinaAnotada>();
  for (const s of [...sessoes].reverse())
    for (const e of s.exercicios) {
      const localId = localDe(s) ?? '';
      const chave = `${localId}|${e.exId}`;
      const c = e.series.map((x) => x.carga).filter((x) => x.tipo === 'placa' || x.tipo === 'contrapeso').at(-1);
      if (c && !vistas.has(chave)) vistas.set(chave, { exId: e.exId, localId, numero: c.placa, tipo: c.tipo });
    }
  return [...vistas.values()];
}

const paraKg = (c: Carga): Carga => (c.tipo === 'placa' ? { tipo: 'pilha', kg: c.placa } : c.tipo === 'contrapeso' ? { tipo: 'ajuda', kg: c.placa } : c);

/** A sessão com as máquinas de `eramQuilo` em quilo; o resto fica igual. */
export function sessaoEmQuilo(s: Sessao, eramQuilo: ChaveDaMaquina[], localDe: LocalDe): Sessao {
  const local = localDe(s) ?? '';
  const era = new Set(eramQuilo.filter((m) => m.localId === local).map((m) => m.exId));
  if (!s.exercicios.some((e) => era.has(e.exId))) return s;
  const serie = (x: SerieRegistrada): SerieRegistrada => ({ ...x, carga: paraKg(x.carga), ...(x.quedas ? { quedas: x.quedas.map((q) => ({ ...q, carga: paraKg(q.carga) })) } : {}) });
  return { ...s, exercicios: s.exercicios.map((e) => (era.has(e.exId) ? { ...e, series: e.series.map(serie) } : e)) };
}
