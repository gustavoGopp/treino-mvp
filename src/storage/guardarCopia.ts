import { update } from 'idb-keyval';
import { CHAVE_COPIAS, type CopiaGuardada } from './copias';

/** Cópias de cada motivo: um motivo não empurra as do outro para fora. */
export const MAX_POR_MOTIVO = 3;

const versaoDe = (e: unknown) => (e as { versao?: unknown } | null)?.versao;

/** A lista com a cópia nova na frente. A da versão é uma por dia e por formato: várias versões no mesmo dia não gastam as vagas. */
export function comCopia(lista: readonly CopiaGuardada[], nova: CopiaGuardada): CopiaGuardada[] {
  const igual = (c: CopiaGuardada) =>
    c.motivo === nova.motivo &&
    (nova.motivo === 'versao'
      ? c.em.slice(0, 10) === nova.em.slice(0, 10) && versaoDe(c.estado) === versaoDe(nova.estado)
      : JSON.stringify(c.estado) === JSON.stringify(nova.estado));
  if (lista.some(igual)) return [...lista];
  let vagas = MAX_POR_MOTIVO;
  return [nova, ...lista].filter((c) => c.motivo !== nova.motivo || vagas-- > 0);
}

export const porNaLista = (nova: CopiaGuardada): Promise<void> => update<CopiaGuardada[]>(CHAVE_COPIAS, (l) => comCopia(Array.isArray(l) ? l : [], nova));
