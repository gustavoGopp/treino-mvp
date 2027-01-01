import { get } from 'idb-keyval';
import { CHAVE_COPIAS, type CopiaGuardada, type Motivo } from './copias';
import type { Estado } from './esquema';
import { migrar } from './migracao';

// À parte de copias.ts: só Ajustes e as boas-vindas leem as cópias, e quem volta ao app não precisa baixar isto.
export type CopiaLegivel = { em: string; motivo: Motivo; estado: Estado };
/** As cópias que a versão de hoje consegue ler, da mais nova à mais velha. */
export async function lerCopias(): Promise<CopiaLegivel[]> {
  const lista = await get<CopiaGuardada[]>(CHAVE_COPIAS);
  return (Array.isArray(lista) ? lista : []).flatMap((c) => {
    const r = migrar(c.estado);
    return r.ok ? [{ em: c.em, motivo: c.motivo, estado: r.estado }] : [];
  });
}
