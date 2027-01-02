import { useSyncExternalStore } from 'react';
import { guardarCopiaAntes } from '../../storage/copias';
import type { Estado } from '../../storage/esquema';
import { lerBruto } from '../../storage/idb';
import { agoraIso } from '../app/estado';
import { apagarLocal, gravarLocal, LOCAL } from '../app/local';
import { driveDaPessoa, esquecerPermissao, Falha, gravarLigacao, lerLigacao, servidor, type Motivo } from './drive';
import { temMais } from './juntar';
import { sincronizar, type Fim } from './sincronizar';

// Uma ligação por aba: quem pede para atualizar, um por vez, e o que a tela de Ajustes mostra.

export type Situacao = { como: 'parado' | 'atualizando' | 'segurado' } | Fim | { como: Motivo };
let situacao: Situacao = { como: 'parado' };
const ouvintes = new Set<() => void>();
const dizer = (s: Situacao) => {
  situacao = s;
  ouvintes.forEach((f) => f());
};
export const useSituacao = (): Situacao =>
  useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => situacao,
  );

/** O estado do app, entregue por Sincronia.tsx. */
type App = { /** O aparelho recusou a última gravação: o que vale está só na memória. */ erroAoSalvar: boolean; /** O app não leu o que está guardado: nada vai nem vem até a pessoa resolver. */ cargaFalhou: boolean; juntarCom: (f: (e: Estado) => Estado) => Promise<void> };
let app: App | undefined;
export const usarApp = (a: App | undefined) => (app = a);

/** Sair ou apagar tudo muda a geração: o que estava a caminho para sem gravar nada. */
let geracao = 0;
let emCurso: Promise<void> | undefined;
let outraVez = false;
let apagando = false;
let segurado = false;

export function atualizarAgora(): Promise<void> {
  if (emCurso) {
    outraVez = true;
    return emCurso;
  }
  emCurso = (async () => {
    do {
      outraVez = false;
      await umaVez();
    } while (outraVez);
  })().finally(() => (emCurso = undefined));
  return emCurso;
}

async function umaVez(): Promise<void> {
  const a = app;
  if (!a || a.cargaFalhou || apagando || !lerLigacao()?.ligado) return;
  if (segurado) return dizer({ como: 'segurado' });
  const minha = geracao;
  const parou = () => minha !== geracao || !lerLigacao()?.ligado;
  dizer({ como: 'atualizando' });
  const ler = () => {
    let e!: Estado;
    void a.juntarCom((x) => (e = x));
    return e;
  };
  const ir = () =>
    sincronizar({
      drive: driveDaPessoa,
      ler,
      outraAba: async () => {
        await a.juntarCom((e) => e); // espera o que esta aba ainda está gravando
        return !app?.erroAoSalvar && temMais((await lerBruto()) as Estado | undefined, ler());
      },
      aplicar: a.juntarCom,
      ligacao: () => lerLigacao()!,
      lembrar: (l) => {
        gravarLigacao(l);
        // é uma cópia fora do aparelho: o lembrete de guardar uma (dados.copia) só volta se isto parar
        gravarLocal(LOCAL.ultimaCopia, l.em!);
      },
      copiarAntes: (e) => guardarCopiaAntes('troca', e),
      agora: agoraIso,
      diaDe: (iso) => {
        const d = new Date(iso);
        return Number.isNaN(+d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      },
      parou,
    });
  let fim: Situacao;
  try {
    // duas abas do app não gravam no Drive ao mesmo tempo
    fim = navigator.locks ? await navigator.locks.request('treino-google', ir) : await ir();
  } catch (e) {
    fim = { como: e instanceof Falha ? e.motivo : 'erro' };
  }
  if (minha === geracao) dizer(fim.como === 'cancelado' || fim.como === 'outra-aba' ? { como: 'parado' } : fim);
}

export function ligar(): void {
  esquecerPermissao();
  apagarLocal(LOCAL.googleSair);
  // outra conta, ou a mesma de novo: o encontro com o Drive recomeça do zero
  gravarLigacao({ aceitoEm: lerLigacao()?.aceitoEm ?? agoraIso(), ligado: true });
  window.dispatchEvent(new Event(MUDOU));
  void atualizarAgora();
}
/** Avisa o App.tsx de que a ligação começou (o pedaço da sincronia só é baixado por quem entrou). */
export const MUDOU = 'treino-google';

/** A pessoa disse que os treinos dos dois lados são dela. */
export function saoMeus(): void {
  gravarLigacao({ ...lerLigacao()!, mesmaPessoa: true });
  void atualizarAgora();
}

/**
 * Enquanto o "Desfazer" de uma troca de dados está na tela, nada vai ao Drive: o arquivo errado chegaria aos outros aparelhos,
 * e desfazer aqui não o tiraria de lá. Espera o que estava a caminho.
 */
export async function segurar(): Promise<void> {
  segurado = true;
  await emCurso;
}
export function soltar(): void {
  if (!segurado) return;
  segurado = false;
  void atualizarAgora();
}

/** Só este aparelho sai. Sem internet, a permissão guardada no navegador sai na próxima vez que houver. */
export async function sair(): Promise<void> {
  geracao++;
  gravarLigacao(null);
  esquecerPermissao();
  dizer({ como: 'parado' });
  gravarLocal(LOCAL.googleSair, 'sim');
  // uma renovação a caminho poria a permissão de volta; sem resposta, a próxima abertura termina (Sincronia.tsx)
  await Promise.race([emCurso, new Promise((ok) => setTimeout(ok, 5000))]);
  await terminarDeSair();
}
export async function terminarDeSair(): Promise<void> {
  try {
    await servidor('sair');
    apagarLocal(LOCAL.googleSair);
  } catch {
    // Sincronia.tsx tenta de novo
  }
}

/** Apaga tudo do Drive e desfaz a permissão, para todos os aparelhos. Os treinos de cada aparelho ficam nele. */
export async function apagarDoDrive(): Promise<void> {
  geracao++;
  apagando = true;
  try {
    await emCurso;
    for (const a of await driveDaPessoa.listar()) await driveDaPessoa.apagar(a.id);
    apagarLocal(LOCAL.ultimaCopia);
    await servidor('desligar-todos');
    await sair();
  } finally {
    apagando = false;
  }
}
