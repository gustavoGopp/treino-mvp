import { APP_ID } from '../../storage/arquivo';
import { VERSAO_ESTADO, type Estado } from '../../storage/esquema';
import { IDS_ANTIGOS, IDS_DA_BIBLIOTECA } from '../../storage/ids';
import { migrar } from '../../storage/migracao';
import { mesmoConteudo } from '../app/estado';
import type { Arquivo, Drive, Ligacao } from './drive';
import { baseDe, juntar, quemTreinaVence, semOQueEDoAparelho } from './juntar';

// Uma ida ao Drive: lê o que está lá, junta com o que está aqui e grava o resultado nos dois lados. Nada é trocado sem juntar
// antes, e o Drive guarda como estava em cada um dos últimos 7 dias de uso.

export const ATUAL = 'atual.json';
const DO_DIA = /^dia-(\d{4}-\d\d-\d\d)\.json$/;
const DIAS = 7;

export type Fim =
  | { como: 'em-dia' }
  /** Há um treino aberto aqui: espera ele terminar. */
  | { como: 'treino-aberto' }
  /** O outro aparelho tem uma versão mais nova do app. */
  | { como: 'app-antigo' }
  /** O que está no Drive não abre: nada é gravado por cima. */
  | { como: 'ilegivel' }
  /** Treinos dos dois lados e nenhum em comum: pode ser a conta de outra pessoa. */
  | { como: 'perguntar'; la: number; aqui: number }
  /** Outra aba do app, neste aparelho, tem dados que esta não viu. */
  | { como: 'outra-aba' }
  | { como: 'cancelado' };

export type Porta = {
  drive: Drive;
  ler: () => Estado;
  /** Outra aba gravou no aparelho algo que esta não tem: gravar daqui apagaria. */
  outraAba: () => Promise<boolean>;
  /** Aplica `f` ao estado deste instante e espera gravar. */
  aplicar: (f: (e: Estado) => Estado) => Promise<void>;
  ligacao: () => Ligacao;
  lembrar: (l: Ligacao) => void;
  /** Antes do primeiro encontro com treinos neste aparelho; se não couber, rejeita e nada muda. */
  copiarAntes: (e: Estado) => Promise<void>;
  agora: () => string;
  /** O dia no relógio da pessoa (aaaa-mm-dd) de uma data ISO. */
  diaDe: (iso: string) => string;
  /** A pessoa saiu ou apagou tudo no meio. */
  parou: () => boolean;
};

type Lido = { estado: Estado; em: string; texto: string };
export function lerArquivo(texto: string): Lido | 'app-antigo' | 'ilegivel' {
  let b: { app?: unknown; em?: unknown; estado?: { versao?: unknown } } | null;
  try {
    b = JSON.parse(texto) as typeof b;
  } catch {
    return 'ilegivel';
  }
  if (b?.app !== APP_ID) return 'ilegivel';
  if (Number(b.estado?.versao) > VERSAO_ESTADO) return 'app-antigo';
  if (temExercicioNovo(b.estado)) return 'app-antigo';
  const r = migrar(b.estado);
  return r.ok ? { estado: r.estado, em: typeof b.em === 'string' ? b.em : '', texto } : 'ilegivel';
}
const escrever = (estado: Estado, em: string) => JSON.stringify({ app: APP_ID, em, estado });

/** Um exercício que este app ainda não conhece: quem gravou tem uma versão mais nova, e regravar o jogaria fora. */
function temExercicioNovo(v: unknown, chave = ''): boolean {
  if (chave === 'foraDaBiblioteca') return false;
  const novo = (id: unknown) => typeof id === 'string' && !IDS_DA_BIBLIOTECA.has(id) && !(id in IDS_ANTIGOS);
  if (chave === 'exId') return novo(v);
  if (chave === 'evitarExercicios' || chave === 'alternativas') return Array.isArray(v) && v.some(novo);
  if (!v || typeof v !== 'object') return false;
  if (chave === 'preferidos') return Object.values(v).some(novo);
  return Object.entries(v).some(([k, x]) => temExercicioNovo(x, k));
}

export async function sincronizar(p: Porta): Promise<Fim> {
  for (let vez = 0; ; vez++) {
    if (p.ler().sessaoAtual) return { como: 'treino-aberto' };
    if (await p.outraAba()) return { como: 'outra-aba' };
    const arquivos = await p.drive.listar();
    const atuais = arquivos.filter((a) => a.name === ATUAL);
    const lidos: Lido[] = [];
    for (const a of atuais) {
      const l = lerArquivo(await p.drive.ler(a.id));
      if (typeof l === 'string') return { como: l };
      lidos.push(l);
    }
    if (p.parou()) return { como: 'cancelado' };
    let la = lidos.length ? lidos.map((l) => l.estado).reduce((a, b) => juntar(a, b)) : undefined;

    const { base, mesmaPessoa } = p.ligacao();
    const primeira = !base;
    let daqui = semOQueEDoAparelho;
    if (la && primeira) {
      const [aqui, treinosLa] = [p.ler(), new Set(la.historico.map((s) => s.id))];
      if (aqui.historico.length && treinosLa.size) {
        if (!mesmaPessoa && !aqui.historico.some((s) => treinosLa.has(s.id))) return { como: 'perguntar', la: treinosLa.size, aqui: aqui.historico.length };
      } else if (la.programa && !aqui.historico.length) {
        la = quemTreinaVence(la, aqui)[0];
        const deLa = la;
        daqui = (e) => quemTreinaVence(deLa, semOQueEDoAparelho(e))[1];
      } else if (aqui.historico.length && aqui.programa) {
        const novo = la;
        daqui = (e) => quemTreinaVence(semOQueEDoAparelho(e), novo)[0];
        la = quemTreinaVence(aqui, novo)[1];
      }
      if (vez === 0 && (aqui.historico.length || aqui.programa)) await p.copiarAntes(aqui);
    }

    const deLa = la;
    if (await p.outraAba()) return { como: 'outra-aba' };
    if (deLa)
      await p.aplicar((e) => {
        if (e.sessaoAtual || p.parou()) return e;
        const junto = juntar(daqui(e), deLa, base);
        const { ultimoLocalId, ajustes } = e;
        return mesmoConteudo(junto, semOQueEDoAparelho(e))
          ? e
          : { ...junto, ...(junto.locais?.some((l) => l.id === ultimoLocalId) ? { ultimoLocalId } : {}), ...(ajustes ? { ajustes } : {}) };
      });
    if (p.parou()) return { como: 'cancelado' };
    const agora = p.ler();
    // um treino começou enquanto os dados vinham
    if (agora.sessaoAtual) return { como: 'treino-aberto' };
    const pronto = semOQueEDoAparelho(agora);

    if (atuais.length !== 1 || !mesmoConteudo(pronto, lidos[0]!.estado)) {
      const principal = atuais[0];
      if (principal) {
        // outro aparelho gravou enquanto este juntava: começa de novo, com o que ele pôs lá
        if ((await p.drive.versao(principal.id)) !== principal.version && vez < 3) continue;
        await guardarODia(p, arquivos, lidos[0]!);
        if (p.parou()) return { como: 'cancelado' };
        await p.drive.trocar(principal.id, escrever(pronto, p.agora()));
        for (const a of atuais.slice(1)) await p.drive.apagar(a.id);
      } else await p.drive.criar(ATUAL, escrever(pronto, p.agora()));
    }
    if (p.parou()) return { como: 'cancelado' };
    p.lembrar({ ...p.ligacao(), base: baseDe(pronto), em: p.agora() });
    return { como: 'em-dia' };
  }
}

/** A primeira gravação de um dia guarda antes como estava no fim do dia de uso anterior. */
async function guardarODia(p: Porta, arquivos: Arquivo[], antes: Lido): Promise<void> {
  const dia = antes.em && p.diaDe(antes.em);
  const nome = `dia-${dia}.json`;
  if (!dia || dia === p.diaDe(p.agora()) || !DO_DIA.test(nome) || arquivos.some((a) => a.name === nome)) return;
  await p.drive.criar(nome, antes.texto);
  const velhos = diasGuardados(arquivos).slice(DIAS - 1);
  for (const v of velhos) await p.drive.apagar(v.id);
}

/** Os dias guardados, do mais novo ao mais velho. */
export const diasGuardados = (arquivos: Arquivo[]): { id: string; dia: string }[] =>
  arquivos.flatMap((a) => (DO_DIA.test(a.name) ? [{ id: a.id, dia: DO_DIA.exec(a.name)![1]! }] : [])).sort((a, b) => (a.dia < b.dia ? 1 : -1));
