import { del, get, set, update } from 'idb-keyval';
import { CHAVE_COPIAS, receita, type CopiaGuardada } from './copias';
import type { Estado } from './esquema';
import { CHAVE, CHAVE_ILEGIVEL } from './idb';

/** Cópias de cada motivo: um motivo não empurra as do outro para fora. */
export const MAX_POR_MOTIVO = 3;

const versaoDe = (e: unknown) => (e as { versao?: unknown } | null)?.versao;

const mesmoEstado = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const mesmoPrograma = (a: unknown, b: unknown) => {
  try {
    return receita(a as Estado) === receita(b as Estado);
  } catch {
    return false; // formato antigo ou ilegível
  }
};

/**
 * A lista com a cópia nova na frente, sem gastar vaga com repetição: do mesmo programa fica a cópia mais nova, e a da
 * versão é uma por dia e por formato. O programa de um estado que acabou de ir inteiro para a lista não entra de novo.
 */
export function comCopia(lista: readonly CopiaGuardada[], nova: CopiaGuardada): CopiaGuardada[] {
  const jaTem = (c: CopiaGuardada) =>
    nova.motivo === 'versao'
      ? c.motivo === 'versao' && c.em.slice(0, 10) === nova.em.slice(0, 10) && versaoDe(c.estado) === versaoDe(nova.estado)
      : c.motivo === (nova.motivo === 'programa' ? 'troca' : nova.motivo) && mesmoEstado(c.estado, nova.estado);
  if (lista.some(jaTem)) return [...lista];
  const outras = nova.motivo === 'programa' ? lista.filter((c) => c.motivo !== 'programa' || !mesmoPrograma(c.estado, nova.estado)) : lista;
  let vagas = MAX_POR_MOTIVO;
  return [nova, ...outras].filter((c) => c.motivo !== nova.motivo || vagas-- > 0);
}

const gravar = (nova: CopiaGuardada): Promise<void> => update<CopiaGuardada[]>(CHAVE_COPIAS, (l) => comCopia(Array.isArray(l) ? l : [], nova));

/** O aparelho recusou a gravação por falta de espaço. */
const semEspaco = (e: unknown) => (e as Error | null)?.name === 'QuotaExceededError';

/**
 * Tira uma cópia para abrir espaço: a mais velha das de versão, depois das de programa, depois das de troca. Ficam sempre a
 * última troca e o dado que o app não lê, que podem ser o único exemplar. Devolve se havia o que tirar.
 */
export async function abrirEspaco(): Promise<boolean> {
  const l = await get<CopiaGuardada[]>(CHAVE_COPIAS);
  const lista = Array.isArray(l) ? l : [];
  const ultimaDe = (m: CopiaGuardada['motivo'], ficam = 0) => lista.filter((c) => c.motivo === m).slice(ficam).at(-1);
  const sai = ultimaDe('versao') ?? ultimaDe('programa') ?? ultimaDe('troca', 1);
  if (!sai) return false;
  const ficam = lista.filter((c) => c !== sai);
  try {
    await set(CHAVE_COPIAS, ficam);
  } catch (e) {
    if (!semEspaco(e)) throw e;
    // Com o espaço já estourado, o navegador pode recusar até a lista menor: apagar antes é o que libera.
    await del(CHAVE_COPIAS);
    await set(CHAVE_COPIAS, ficam).catch(() => undefined);
  }
  return true;
}

/** Repete uma gravação recusada por falta de espaço, tirando uma cópia por vez, até ela entrar ou não haver o que tirar. */
export async function abrindoEspaco(gravar: () => Promise<void>, erro: unknown): Promise<void> {
  for (;;) {
    if (!semEspaco(erro) || !(await abrirEspaco())) throw erro;
    try {
      return await gravar();
    } catch (e) {
      erro = e;
    }
  }
}

/** Guarda a cópia; sem espaço, tira as menos importantes e tenta de novo. */
export const porNaLista = (nova: CopiaGuardada): Promise<void> => gravar(nova).catch((e) => abrindoEspaco(() => gravar(nova), e));

/** Ver `guardarIlegivel` (idb.ts). Um segundo dado ilegível não apaga o primeiro: ele passa para a lista. */
export async function porNaReserva(): Promise<void> {
  const bruto = await get(CHAVE);
  if (bruto === undefined) return;
  const anterior = await get(CHAVE_ILEGIVEL);
  if (anterior !== undefined) await porNaLista({ em: new Date().toISOString(), motivo: 'ilegivel', estado: anterior });
  await set(CHAVE_ILEGIVEL, bruto);
}
