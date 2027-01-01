import { get } from 'idb-keyval';
import { CHAVE_COPIAS, type CopiaGuardada, type Motivo } from './copias';
import type { Estado } from './esquema';
import { CHAVE_ILEGIVEL } from './idb';
import { migrar } from './migracao';

// À parte de copias.ts: só Ajustes e as boas-vindas leem as cópias, e quem volta ao app não precisa baixar isto.
async function todas(): Promise<CopiaGuardada[]> {
  const lista = await get<CopiaGuardada[]>(CHAVE_COPIAS);
  return Array.isArray(lista) ? lista : [];
}
/** Os dados postos de lado que a versão de hoje ainda não lê: só dá para exportar. */
export const lerNaoLidas = async (): Promise<unknown[]> => (await todas()).filter((c) => c.motivo === 'ilegivel' && !migrar(c.estado).ok).map((c) => c.estado);

export type CopiaLegivel = { em: string; motivo: Motivo; estado: Estado };
/** As cópias que a versão de hoje consegue ler, da mais nova à mais velha. */
export async function lerCopias(): Promise<CopiaLegivel[]> {
  return (await todas()).flatMap((c) => {
    const r = migrar(c.estado);
    return r.ok ? [{ em: c.em, motivo: c.motivo, estado: r.estado }] : [];
  });
}

/** O dado antigo que o app não conseguiu ler e guardou antes de salvar por cima; undefined se não há. */
export const lerIlegivel = (): Promise<unknown> => get(CHAVE_ILEGIVEL);

/** Só consulta, sem pedir (dados.persistente): true/false, ou null se o navegador não tem a API. */
export async function consultarPersistencia(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}
