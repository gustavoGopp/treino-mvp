import { migrar, type ResultadoMigracao } from './migracao';

// Exportação e importação em JSON. O arquivo fica com a pessoa; nada sai do aparelho sem ela.
export const APP_ID = 'treino-mvp';

/** `estado` é o Estado do app ou, na tela de erro, o que estiver guardado (mesmo ilegível): a importação migra depois. */
export function exportarJson(estado: unknown, exportadoEm: string): string {
  return JSON.stringify({ app: APP_ID, exportadoEm, estado }, null, 2);
}

export function importarJson(texto: string): ResultadoMigracao {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'O arquivo não é um JSON válido.' };
  }
  if (!bruto || typeof bruto !== 'object' || (bruto as { app?: unknown }).app !== APP_ID)
    return { ok: false, erro: 'Este arquivo não foi exportado pelo treino-mvp.' };
  return migrar((bruto as { estado?: unknown }).estado);
}

export type CopiaLida = Extract<ResultadoMigracao, { ok: true }> & {
  /** Data em que a cópia foi feita; ausente se o arquivo não traz uma data legível. */
  feitaEm?: string;
  /** Treinos terminados que a cópia traz. */
  treinos: number;
};

/** Lê uma cópia sem trocar nada: a tela mostra a data e quantos treinos ela tem antes de a pessoa decidir. */
export function lerCopia(texto: string): CopiaLida | Extract<ResultadoMigracao, { ok: false }> {
  const r = importarJson(texto);
  if (!r.ok) return r;
  const { exportadoEm } = JSON.parse(texto) as { exportadoEm?: unknown };
  const feitaEm = typeof exportadoEm === 'string' && !Number.isNaN(Date.parse(exportadoEm)) ? exportadoEm : undefined;
  return { ...r, ...(feitaEm ? { feitaEm } : {}), treinos: r.estado.historico.length };
}

export const nomeDoArquivo = (data: Date, tipo: 'json' | 'txt' = 'json') => `treino-mvp-${data.toISOString().slice(0, 10)}.${tipo}`;
