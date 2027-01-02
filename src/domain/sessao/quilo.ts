import type { Sessao } from './index';

// As máquinas já anotadas antes da versão 11 (31/12/2026): o app pedia o número da placa, e havia quem anotasse o quilo. A
// pessoa diz, uma vez, em quais máquinas o número era quilo. O app nunca adivinha: sem a resposta, o número fica como placa.

/** Uma máquina de um local, com o último número anotado. */
export type MaquinaAnotada = { exId: string; localId: string; numero: number; tipo: 'placa' | 'contrapeso' };
export type LocalDe = (s: Sessao) => string | undefined;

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
