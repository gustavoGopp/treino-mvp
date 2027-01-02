import { avaliarTriagem } from '../../domain/triagem';
import { triagemMaisCautelosa } from '../../domain/triagem/juntar';
import type { Estado } from '../../storage/esquema';
import { comProgramaNovo, emOrdem } from '../app/estado';

// Junta os dados de dois aparelhos da mesma pessoa. Função pura: a ordem não importa, e repetir não muda nada.
// - Treinos: ficam todos; do mesmo treino, a versão mais nova. Só sai o que a pessoa apagou.
// - Cadastro, programa e ajustes: a mudança mais recente de cada parte.
// - Saúde e "O que evitar": a resposta nova vale; se os dois responderam sem ver a do outro, a mais cautelosa.

type Sessao = Estado['historico'][number];
type Chave = keyof Estado;
/** Chaves que só fazem sentido juntas: vão as de um aparelho só. */
const PARTES: Chave[][] = [['nivel'], ['rotina'], ['preferidos'], ['margemTempo'], ['semanaLeve'], ['locais', 'localPrincipalId'], ['programa', 'treinoProprio'], ['trocasSempre']];

const maior = (...ds: (string | undefined)[]) => ds.reduce<string>((m, d) => (d && d > m ? d : m), '');
const depoisDe = (d: string) => new Date((Date.parse(d) || 0) + 1).toISOString();
/** Para o que mudou antes de as datas existirem. */
const dataAntiga = (e: Estado) => maior(e.programa?.geradoEm ?? e.avisoAceitoEm);

/** O que vai para o Drive: o treino aberto e as lembranças da tela são só deste aparelho. */
export function semOQueEDoAparelho(e: Estado): Estado {
  const { sessaoAtual, ultimoLocalId, ajustes, ...resto } = e;
  void [sessaoAtual, ultimoLocalId, ajustes];
  return resto;
}

function qualTreino(a: Sessao, b: Sessao, ta = '', tb = ''): Sessao {
  // quem terminou mais tarde vem antes da correção: o treino foi reaberto, e pode ter acabado num sinal de alerta
  const chave = (s: Sessao, t: string) => [s.fim ?? s.inicio, t, s.encerradaPorAlerta ? '1' : '0', emOrdem(s)];
  const ka = chave(a, ta);
  const kb = chave(b, tb);
  const i = ka.findIndex((x, n) => x !== kb[n]);
  return i < 0 || ka[i]! > kb[i]! ? a : b;
}

/** As datas da saúde e do "O que evitar" na última vez em que este aparelho e o Drive ficaram iguais. */
export type Base = { triagem: string; restricoes: string };
export const baseDe = (e: Estado): Base => ({ triagem: e.mudou?.triagem ?? '', restricoes: e.mudou?.restricoes ?? '' });

/** `a` é este aparelho, e `base` é a dele. */
export function juntar(a: Estado, b: Estado, base?: Base): Estado {
  const mudou: Record<string, string> = {};
  for (const k of new Set([...Object.keys(a.mudou ?? {}), ...Object.keys(b.mudou ?? {})])) mudou[k] = maior(a.mudou?.[k], b.mudou?.[k]);
  const e: Record<string, unknown> = { versao: a.versao };
  const pegar = (de: Estado, chaves: Chave[]) => chaves.forEach((k) => de[k] !== undefined && (e[k] = de[k]));

  let donosDoPrograma = [a, b];
  for (const chaves of PARTES) {
    const lado = (x: Estado) => {
      const so = Object.fromEntries(chaves.map((k) => [k, x[k]]));
      const tem = chaves.some((k) => x[k] !== undefined);
      // quem nunca teve a parte não a tira do outro
      const data = maior(...chaves.map((k) => x.mudou?.[k]));
      return { x, tem, texto: emOrdem(so), comData: !!data, data: data || (tem ? dataAntiga(x) : '') };
    };
    const [la, lb] = [lado(a), lado(b)];
    // a troca "sempre" é de um programa: com programas diferentes, vem junto com o que ficou
    if (chaves[0] === 'trocasSempre' && donosDoPrograma.length === 1) {
      const dono = donosDoPrograma[0]!;
      pegar(dono, chaves);
      delete mudou.trocasSempre;
      if (dono.mudou?.trocasSempre) mudou.trocasSempre = dono.mudou.trocasSempre;
      continue;
    }
    if (la.texto === lb.texto) {
      pegar(a, chaves);
      continue;
    }
    // o que mudou já com data é mais novo que o que mudou antes de haver datas
    const ganha = la.comData !== lb.comData ? (la.comData ? la : lb) : la.data !== lb.data ? (la.data > lb.data ? la : lb) : la.tem !== lb.tem ? (la.tem ? la : lb) : la.texto > lb.texto ? la : lb;
    pegar(ganha.x, chaves);
    if (ganha.data) chaves.forEach((k) => (mudou[k] = ganha.data));
    if (chaves.includes('programa')) donosDoPrograma = [ganha.x];
  }

  const triagem = cautela('triagem', a.triagem, b.triagem, a, b, mudou, base, triagemMaisCautelosa);
  if (triagem) e.triagem = triagem;
  const restricoes = cautela('restricoes', a.restricoes, b.restricoes, a, b, mudou, base, (x, y) => ({
    evitarExercicios: uniao(x.evitarExercicios, y.evitarExercicios),
    evitarEquipamentos: uniao(x.evitarEquipamentos, y.evitarEquipamentos),
  }));
  if (restricoes) e.restricoes = restricoes;

  const aceites = [a.avisoAceitoEm, b.avisoAceitoEm].filter((d) => d !== undefined).sort();
  if (aceites[0]) e.avisoAceitoEm = aceites[0];
  const emKg = maior(a.maquinasEmKgEm, b.maquinasEmKgEm);
  if (emKg) e.maquinasEmKgEm = emKg;
  const respostas = Object.fromEntries(
    Object.keys({ ...a.respostas, ...b.respostas }).map((k) => [k, maior(a.respostas?.[k as keyof typeof a.respostas], b.respostas?.[k as keyof typeof b.respostas])]),
  );
  if (Object.keys(respostas).length) e.respostas = respostas;

  const treinos = new Map<string, Sessao>();
  const la = new Map(a.historico.map((s) => [s.id, s]));
  const lb = new Map(b.historico.map((s) => [s.id, s]));
  for (const id of new Set([...la.keys(), ...lb.keys()])) {
    const [sa, sb, ta, tb] = [la.get(id), lb.get(id), a.mudou?.[`treino:${id}`], b.mudou?.[`treino:${id}`]];
    if (sa && sb) treinos.set(id, qualTreino(sa, sb, ta, tb));
    else if ((sa ? tb : ta) === undefined || (sa ? tb! : ta!) <= ((sa ? ta : tb) ?? '')) treinos.set(id, (sa ?? sb)!);
  }
  e.historico = [...treinos.values()].sort((x, y) => Date.parse(x.inicio) - Date.parse(y.inicio) || (x.id < y.id ? -1 : 1));

  const junto = { ...e, ...(Object.keys(mudou).length ? { mudou } : {}) } as Estado;
  return comProgramaParaASaude(junto, donosDoPrograma);
}

const uniao = <T>(x: T[], y: T[]): T[] => [...new Set([...x, ...y])].sort();

function cautela<T>(k: keyof Base, x: T | undefined, y: T | undefined, a: Estado, b: Estado, mudou: Record<string, string>, base: Base | undefined, maisCauta: (x: T, y: T) => T): T | undefined {
  if (!x || !y) return x ?? y;
  const [tx, ty] = [emOrdem(x), emOrdem(y)];
  if (tx === ty) return x;
  const [da, db] = [a.mudou?.[k] ?? '', b.mudou?.[k] ?? ''];
  // só um dos dois mudou desde que ficaram iguais: é a resposta nova, dada depois de ver a outra
  if (base && db === base[k] && da > db) return x;
  if (base && da === base[k] && db > da) return y;
  const cauta = maisCauta(x, y);
  const maisNova = da === db ? null : da > db ? tx : ty;
  // a data nova diz aos dois aparelhos que esta resposta não é a que eles já tinham
  if (emOrdem(cauta) !== maisNova) mudou[k] = depoisDe(maior(da, db) || maior(dataAntiga(a), dataAntiga(b)));
  return cauta;
}

/**
 * No primeiro encontro, o cadastro de quem já treina vale mais que o de um aparelho que ainda não treinou. Deste ficam a saúde
 * e o "O que evitar", que se juntam com cautela (`soCautela`). Se o cadastro dele já está no Drive, o de quem treina ganha data
 * nova (`comDataNova`), para o outro aparelho também ceder.
 */
export function comDataNova(treina: Estado, novo: Estado): Estado {
  const mudou = { ...treina.mudou };
  for (const k of PARTES.flat()) if (treina[k] !== undefined) mudou[k] = depoisDe(maior(treina.mudou?.[k], novo.mudou?.[k], dataAntiga(treina), dataAntiga(novo)));
  return { ...treina, mudou };
}
export function soCautela(novo: Estado): Estado {
  const { versao, avisoAceitoEm, triagem, restricoes } = novo;
  const datas = Object.fromEntries((['triagem', 'restricoes'] as const).flatMap((k) => (novo.mudou?.[k] ? [[k, novo.mudou[k]]] : [])));
  return { versao, historico: [], ...(avisoAceitoEm ? { avisoAceitoEm } : {}), ...(triagem ? { triagem } : {}), ...(restricoes ? { restricoes } : {}), mudou: datas };
}

const SEM_RESTRICOES = { evitarExercicios: [], evitarEquipamentos: [] };
/**
 * O programa foi montado para as respostas de saúde e para o "O que evitar" do aparelho dele. Se os que valem são outros, ele é
 * montado de novo: o dele podia trazer um exercício que a pessoa tirou por dor.
 */
function comProgramaParaASaude(e: Estado, donos: Estado[]): Estado {
  if (!e.programa || !e.triagem) return e;
  const vale = avaliarTriagem(e.triagem);
  // bloqueado, o programa fica: a tela o mostra pausado até a pessoa se avaliar
  if (vale.bloqueado) return e;
  const mesmas = donos.every((d) => (!d.triagem || emOrdem(vale) === emOrdem(avaliarTriagem(d.triagem))) && emOrdem(e.restricoes ?? SEM_RESTRICOES) === emOrdem(d.restricoes ?? SEM_RESTRICOES));
  if (mesmas) return e;
  const agora = depoisDe(maior(e.mudou?.programa, e.mudou?.triagem, e.mudou?.restricoes, e.programa.geradoEm));
  const novo = comProgramaNovo(e, agora, true);
  return { ...novo, mudou: { ...e.mudou, programa: agora, treinoProprio: agora, trocasSempre: agora } };
}

/** O que está no aparelho tem algo que esta aba não viu? Toda mudança tem data, então basta uma data mais nova. */
export function temMais(guardado: Estado | undefined, aqui: Estado): boolean {
  if (!guardado) return false;
  const maisNova = (x: Record<string, string | undefined> = {}, y: Record<string, string | undefined> = {}) => Object.keys(x).some((k) => x[k]! > (y[k] ?? ''));
  const vistos = new Set(aqui.historico.map((s) => s.id));
  return (
    (!!guardado.sessaoAtual && !aqui.sessaoAtual) ||
    maisNova(guardado.mudou, aqui.mudou) ||
    maisNova(guardado.respostas, aqui.respostas) ||
    guardado.historico.some((s) => !vistos.has(s.id) && !aqui.mudou?.[`treino:${s.id}`])
  );
}
