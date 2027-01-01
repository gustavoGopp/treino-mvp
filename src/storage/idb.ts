import { del, get, set } from 'idb-keyval';
import { apagarCopias, guardarCopiaAntes, oQueSePerde } from './copias';
import { estadoVazio, VERSAO_ESTADO, type Estado } from './esquema';
import { migrar } from './migracao';

// IndexedDB (idb-keyval). Uma chave só: o estado inteiro, pequeno e versionado.
export const CHAVE = 'estado';

export type Carga = { estado: Estado; erro?: string; /** O estado veio do diário e o IndexedDB recusou a gravação. */ naoSalvo?: boolean };

export async function carregar(): Promise<Carga> {
  const pendente = await recuperarPendente();
  if (pendente) return pendente;
  const bruto = await get(CHAVE);
  if (bruto === undefined) {
    marcarVersao();
    return { estado: estadoVazio() };
  }
  const r = migrar(bruto);
  if (r.ok) await guardarAntesDaVersao(bruto);
  // Dado ilegível não é apagado na carga: a pessoa vê o erro e pode importar um backup antes de mexer em algo.
  return r.ok ? { estado: r.estado } : { estado: estadoVazio(), erro: r.erro };
}

// A versão do app que abriu por último. Na primeira abertura de outra versão, ou de outro formato, os dados são copiados
// como estavam, antes de a versão nova gravar por cima.
declare const __VERSAO__: string; // vite.config.ts
const CHAVE_VERSAO = 'treino-mvp:versao-aberta';
function marcarVersao() {
  try {
    diario()?.setItem(CHAVE_VERSAO, __VERSAO__);
  } catch {
    // sem armazenamento: a próxima abertura tenta de novo
  }
}
async function guardarAntesDaVersao(bruto: unknown): Promise<void> {
  const d = diario();
  try {
    if ((bruto as Estado).versao === VERSAO_ESTADO && d?.getItem(CHAVE_VERSAO) === __VERSAO__) return;
    await guardarCopiaAntes('versao', bruto);
    marcarVersao();
  } catch {
    // sem espaço para a cópia: o app abre do mesmo jeito
  }
}

/**
 * O que está guardado, sem migrar nem validar: a tela de erro exporta daqui, mesmo que o app não consiga mais ler o dado.
 * Devolve undefined se não há nada guardado.
 */
export const lerBruto = (): Promise<unknown> => get(CHAVE);

// A gravação no IndexedDB é assíncrona: quem recarrega ou fecha a aba logo depois do toque perdia a última mudança
// (o "sim" da triagem refeita não pausava o programa). Antes de gravar, o estado vai, de forma síncrona, para um
// diário no localStorage do próprio aparelho; o diário some quando o IndexedDB confirma, e a carga seguinte recupera
// o que tiver ficado nele. Se o localStorage não existe ou está cheio, vale só o IndexedDB, como antes.
const CHAVE_PENDENTE = 'treino-mvp:estado-pendente';
let serie = 0;

const diario = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

/** Anota o estado no diário, na hora (síncrono). Devolve o número desta anotação, para `salvar` saber se ainda é a última. */
export function anotarPendente(estado: Estado): number {
  serie += 1;
  try {
    diario()?.setItem(CHAVE_PENDENTE, JSON.stringify(estado));
  } catch {
    // sem espaço ou bloqueado: segue só com o IndexedDB
  }
  return serie;
}

function limparPendente() {
  try {
    diario()?.removeItem(CHAVE_PENDENTE);
  } catch {
    // nada a limpar
  }
}

/** O estado que ficou no diário (a página saiu antes de o IndexedDB confirmar), já gravado no lugar certo; ou undefined. */
async function recuperarPendente(): Promise<Carga | undefined> {
  let texto: string | null | undefined;
  try {
    texto = diario()?.getItem(CHAVE_PENDENTE);
  } catch {
    return undefined;
  }
  if (!texto) return undefined;
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    limparPendente();
    return undefined;
  }
  const r = migrar(bruto);
  if (!r.ok) {
    // pode ser de uma versão mais nova do app: fica à parte, para quem souber ler
    try {
      await guardarCopiaAntes('ilegivel', bruto);
      limparPendente();
    } catch {
      // sem espaço: o diário fica
    }
    return undefined;
  }
  try {
    // Se o que está no IndexedDB é um dado que o app não lê, ele vai para a reserva antes de ser trocado.
    const guardado = await get(CHAVE);
    const antes = guardado === undefined ? undefined : migrar(guardado);
    if (antes && !antes.ok) await guardarIlegivel();
    // A página saiu no meio de uma gravação, e a cópia de antes pode não ter sido feita.
    if (antes?.ok) {
      await guardarAntesDaVersao(guardado);
      await copiarSeSePerde(guardado, r.estado);
    }
    await set(CHAVE, r.estado);
    limparPendente();
  } catch {
    // o IndexedDB recusou: o diário fica, e a tela avisa que nada foi salvo
    return { estado: r.estado, naoSalvo: true };
  }
  return { estado: r.estado };
}

/**
 * Copia o que está guardado quando gravar `depois` tiraria algo da pessoa. Compara com o que está no aparelho, e não com a
 * memória desta tela: outra aba pode ter registrado um treino. Se a cópia não couber, a gravação segue.
 */
async function copiarSeSePerde(guardado: unknown, depois: Estado): Promise<void> {
  try {
    const motivo = guardado === undefined ? null : oQueSePerde(guardado as Estado, depois);
    if (motivo) await guardarCopiaAntes(motivo, guardado);
  } catch {
    // dado em outro formato (a versão nova já o copiou ao abrir), ou sem espaço
  }
}

/** Grava o estado. `anotacao` é o número devolvido por `anotarPendente`, quando quem chama já anotou no toque. */
export async function salvar(estado: Estado, anotacao = anotarPendente(estado)): Promise<void> {
  await copiarSeSePerde(await get(CHAVE), estado);
  const gravar = () => set(CHAVE, estado);
  // Sem espaço, o treino de agora vale mais que as cópias automáticas menos importantes.
  await gravar().catch(async (e) => (await import('./guardarCopia')).abrindoEspaco(gravar, e));
  if (anotacao === serie) limparPendente();
}
export const apagar = () => {
  serie += 1;
  limparPendente();
  return Promise.all([del(CHAVE), del(CHAVE_ILEGIVEL), apagarCopias()]).then(() => undefined);
};

// Quando a carga falha (dado ilegível), o app abre vazio e o primeiro "salvar" trocaria o que estava guardado pelo
// estado vazio: o histórico inteiro sumia num toque. Antes desse primeiro salvar, o dado antigo vai para esta chave.
export const CHAVE_ILEGIVEL = 'estado-ilegivel';

/** Copia o que está guardado (sem validar) para a chave de reserva. Se a leitura falhar, rejeita: nada é sobrescrito. */
export const guardarIlegivel = async (): Promise<void> => (await import('./guardarCopia')).porNaReserva();

/**
 * Pede ao navegador para não apagar os dados por falta de espaço (docs/pesquisa/09-decisoes-m3.md, seção 5).
 * Devolve se o armazenamento ficou persistente; nunca falha.
 */
export async function pedirPersistencia(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}
