import { describe, expect, it } from 'vitest';
import { avaliarTriagem, respostasNenhuma } from '../../src/domain/triagem';
import { mesmoConteudo as igual } from '../../src/features/app/estado';
import type { Arquivo, Drive, Ligacao } from '../../src/features/google/drive';
import { baseDe, juntar, semOQueEDoAparelho, temMais } from '../../src/features/google/juntar';
import { ATUAL, sincronizar, type Porta } from '../../src/features/google/sincronizar';
import { iniciarSessao } from '../../src/features/treino/acoes';
import { carimbar } from '../../src/storage/carimbo';
import { estadoSchema, VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { PERSONAS } from '../personas';
import { dia, estadoDe } from './apoio-treino';

// "Entrar com Google": dois aparelhos da mesma pessoa (persona fictícia Ana) e um Google Drive de mentira, na memória.
const sessao = (n: number, mais: Partial<Estado['historico'][number]> = {}) => ({ id: `s${n}`, diaId: 'x', semana: 1, inicio: dia(n), fim: dia(n, 11), exercicios: [], ...mais });
const ana = (...ns: number[]): Estado => ({ ...estadoDe(PERSONAS.ana), historico: ns.map((n) => sessao(n)) });
const mexer = (e: Estado, n: number, f: (e: Estado) => Estado) => carimbar(e, f(e), dia(n));
const idsDe = (e: Estado) => e.historico.map((s) => s.id);
const base = (n: number) => ({ triagem: dia(n), restricoes: '' });
const comSim = (e: Estado): Estado => ({ ...e, triagem: { respostas: { ...respostasNenhuma(), tontura: true } } });
const primeiro = (e: Estado) => e.programa!.programa.dias[0]!.exercicios[0]!.exId;

describe('a data da última mudança de cada parte', () => {
  it('só a parte que mudou ganha data, e ela sempre avança', () => {
    const e = mexer(ana(1), 3, (x) => ({ ...x, preferidos: {} }));
    expect(e.mudou).toEqual({ preferidos: dia(3) });
    // o relógio do aparelho voltou atrás
    expect(mexer(e, 2, (x) => ({ ...x, preferidos: { x: 'supino-reto' } as never })).mudou!.preferidos! > dia(3)).toBe(true);
  });
  it('treino apagado, corrigido ou reaberto ganha data; treino novo, não', () => {
    const e = ana(1, 2);
    expect(mexer(e, 3, (x) => ({ ...x, historico: [...x.historico, sessao(3)] })).mudou).toEqual({});
    expect(mexer(e, 3, (x) => ({ ...x, historico: x.historico.slice(0, 1) })).mudou).toEqual({ 'treino:s2': dia(3) });
    expect(mexer(e, 3, (x) => ({ ...x, historico: x.historico.slice(0, 1), sessaoAtual: x.historico[1] })).mudou).toEqual({ 'treino:s2': dia(3) });
    // refazer uma lista igual não é mudar
    expect(mexer(e, 3, (x) => ({ ...x, historico: structuredClone(x.historico), rotina: { ...x.rotina! } })).mudou).toEqual({});
    expect(mexer(e, 3, (x) => ({ ...x, historico: [x.historico[0]!, { ...x.historico[1]!, semana: 2 }] })).mudou).toEqual({ 'treino:s2': dia(3) });
  });
  it('uma cópia trazida não apaga treinos dos outros aparelhos nem passa a saúde dela por resposta nova', () => {
    const hoje = mexer(ana(1, 2), 3, comSim);
    const troca = carimbar(hoje, ana(1), dia(4), true);
    expect(troca.mudou!.triagem).toBeUndefined();
    expect(troca.mudou!['treino:s2']).toBeUndefined();
    const junto = juntar(troca, hoje, base(3));
    expect(idsDe(junto)).toEqual(['s1', 's2']);
    expect(junto.triagem!.respostas.tontura).toBe(true);
  });
});

describe('juntar', () => {
  const a = mexer(mexer(ana(1, 2, 3), 5, (e) => ({ ...e, historico: e.historico.slice(0, 2) })), 6, (e) => ({ ...e, rotina: { ...e.rotina!, minutosSessao: 45 } }));
  const b = mexer(mexer(ana(1, 2, 3, 4), 7, (e) => ({ ...e, rotina: { ...e.rotina!, minutosSessao: 60 } })), 4, comSim);
  const c = mexer(ana(2, 9), 8, (e) => ({ ...e, restricoes: { evitarExercicios: [primeiro(e)], evitarEquipamentos: [] } }));

  it('a ordem não importa, repetir não muda nada, e o resultado é válido', () => {
    for (const [x, y] of [[a, b], [b, c], [a, c], [a, { versao: VERSAO_ESTADO, historico: [] } as Estado]] as const) {
      const xy = juntar(x, y);
      expect(igual(xy, juntar(y, x))).toBe(true);
      expect(igual(juntar(xy, y), xy)).toBe(true);
      expect(igual(juntar(x, xy), xy)).toBe(true);
      expect(igual(juntar(xy, xy), xy)).toBe(true);
      expect(estadoSchema.safeParse(JSON.parse(JSON.stringify(xy))).success).toBe(true);
    }
  });
  it('ficam os treinos dos dois; só sai o que a pessoa apagou', () => {
    expect(idsDe(juntar(a, b))).toEqual(['s1', 's2', 's4']);
    expect(idsDe(juntar(ana(1), ana(2)))).toEqual(['s1', 's2']);
  });
  it('do mesmo treino, vale a correção mais nova', () => {
    const corrigido = mexer(ana(1), 2, (e) => ({ ...e, historico: [{ ...e.historico[0]!, semana: 2 }] }));
    expect(juntar(ana(1), corrigido).historico[0]!.semana).toBe(2);
  });
  it('de cada parte do cadastro, a mudança mais recente', () => {
    expect(juntar(a, b).rotina!.minutosSessao).toBe(60);
  });
  it('quem não tem a parte não a tira do outro', () => {
    const novo: Estado = { versao: VERSAO_ESTADO, historico: [], avisoAceitoEm: dia(30) };
    const junto = juntar(novo, ana(1));
    expect(junto.programa).toEqual(ana(1).programa);
    expect(junto.rotina).toEqual(ana(1).rotina);
  });
  it('o que a pessoa passou a evitar num aparelho não volta pelo programa do outro', () => {
    const outro = mexer(ana(1), 9, (e) => ({ ...e, programa: { ...e.programa!, geradoEm: dia(9) } }));
    expect(primeiro(outro)).toBe(c.restricoes!.evitarExercicios[0]);
    const junto = juntar(c, outro);
    expect(junto.programa!.programa.dias.flatMap((d) => d.exercicios.map((x) => x.exId))).not.toContain(primeiro(outro));
  });

  it('o que cada aparelho passou a evitar sem ver o outro: valem os dois; tirar depois de ver vale', () => {
    const evita = (...xs: string[]) => (e: Estado): Estado => ({ ...e, restricoes: { evitarExercicios: xs, evitarEquipamentos: [] } });
    const celular = mexer(ana(1), 4, evita('supino-reto'));
    const notebook = mexer(ana(1), 6, evita('goblet'));
    const junto = juntar(notebook, celular, { triagem: '', restricoes: '' });
    expect(junto.restricoes!.evitarExercicios).toEqual(['goblet', 'supino-reto']);
    const feitos = junto.programa!.programa.dias.flatMap((d) => d.exercicios.map((x) => x.exId));
    expect(feitos).not.toContain('supino-reto');
    expect(feitos).not.toContain('goblet');
    const tirou = mexer(junto, 20, evita('goblet'));
    expect(juntar(tirou, junto, baseDe(junto)).restricoes!.evitarExercicios).toEqual(['goblet']);
  });
  it('treino reaberto que acabou em alerta não some por uma correção feita no outro aparelho', () => {
    const corrigido = mexer(ana(1), 5, (e) => ({ ...e, historico: [{ ...e.historico[0]!, semana: 2 }] }));
    const aberto = mexer(ana(1), 1, (e) => ({ ...e, historico: [], sessaoAtual: e.historico[0] }));
    const alerta = mexer(aberto, 1, (e) => ({ ...e, sessaoAtual: undefined, historico: [sessao(1, { fim: dia(1, 12), encerradaPorAlerta: true })] }));
    for (const j of [juntar(corrigido, alerta), juntar(alerta, corrigido)]) expect(j.historico[0]!.encerradaPorAlerta).toBe(true);
  });
  it('treino reaberto e descartado não volta do outro aparelho', () => {
    const aberto = mexer(ana(1, 2), 3, (e) => ({ ...e, historico: e.historico.slice(0, 1), sessaoAtual: e.historico[1] }));
    expect(idsDe(juntar(mexer(aberto, 3, (e) => ({ ...e, sessaoAtual: undefined })), ana(1, 2)))).toEqual(['s1']);
  });
  it('começar um treino não faz o programa velho vencer o novo do outro aparelho', () => {
    const troca = [{ diaId: 'corpo-a', de: 'goblet', para: 'bulgaro' }] as unknown as Estado['trocasSempre'];
    const celular = mexer({ ...ana(1), trocasSempre: troca }, 9, (e) => ({ ...iniciarSessao(e, dia(9)), sessaoAtual: undefined }));
    expect(celular.mudou?.trocasSempre).toBeUndefined();
    const notebook = mexer({ ...ana(1), trocasSempre: troca }, 8, (e) => ({ ...e, trocasSempre: undefined, programa: { ...e.programa!, geradoEm: dia(8) } }));
    for (const j of [juntar(celular, notebook), juntar(notebook, celular)]) {
      expect(j.programa!.geradoEm).toBe(dia(8));
      expect(j.trocasSempre).toBeUndefined();
    }
    // com a troca velha vencida no celular, ela ganha data, e mesmo assim o programa novo fica
    const vencida = mexer({ ...ana(1), trocasSempre: troca }, 9, (e) => ({ ...e, trocasSempre: undefined }));
    expect(juntar(vencida, notebook).programa!.geradoEm).toBe(dia(8));
  });

  describe('as respostas de saúde', () => {
    const tem = (e: Estado) => e.triagem!.respostas.tontura;
    it('os dois responderam sem ver a do outro: vale a mais cautelosa', () => {
      const semNada = mexer(ana(), 9, (e) => ({ ...e, triagem: { ...e.triagem!, liberacaoConfirmada: false } }));
      expect(tem(juntar(semNada, mexer(ana(), 4, comSim)))).toBe(true);
      expect(tem(juntar(semNada, mexer(ana(), 4, comSim), base(1)))).toBe(true);
    });
    it('a pessoa respondeu de novo depois de os dois ficarem iguais: vale a resposta nova', () => {
      const la = mexer(ana(), 4, comSim);
      const aqui = mexer(la, 9, (e) => ({ ...e, triagem: ana().triagem }));
      expect(tem(juntar(aqui, la, base(4)))).toBe(false);
      expect(tem(juntar(la, aqui, base(4)))).toBe(false);
    });
    it('com a saúde de um e o programa do outro, o programa bloqueado fica, pausado', () => {
      const junto = juntar(mexer(ana(1), 4, comSim), ana(1));
      expect(avaliarTriagem(junto.triagem!).bloqueado).toBe(true);
      expect(junto.programa).toBeDefined();
    });
  });
});

/** Um Google Drive na memória. `antesDeTrocar` simula o outro aparelho gravando no meio. */
function driveDeMentira() {
  const arquivos = new Map<string, { name: string; texto: string; v: number }>();
  let n = 0;
  const drive: Drive = {
    listar: async () => [...arquivos].map(([id, a]): Arquivo => ({ id, name: a.name, version: String(a.v) })),
    ler: async (id) => arquivos.get(id)!.texto,
    versao: async (id) => String(arquivos.get(id)!.v),
    criar: async (name, texto) => void arquivos.set(`f${n++}`, { name, texto, v: 1 }),
    trocar: async (id, texto) => {
      const a = arquivos.get(id)!;
      arquivos.set(id, { ...a, texto, v: a.v + 1 });
    },
    apagar: async (id) => void arquivos.delete(id),
  };
  const nomes = () => [...arquivos.values()].map((a) => a.name).sort();
  const atual = () => JSON.parse([...arquivos.values()].find((a) => a.name === ATUAL)!.texto).estado as Estado;
  return { drive, arquivos, nomes, atual };
}
function aparelho(drive: Drive, estado: Estado) {
  const t = { estado, hora: dia(10), ligacao: { aceitoEm: dia(0), ligado: true } as Ligacao, copias: [] as Estado[], parou: false };
  const porta = (mais: Partial<Porta> = {}): Porta => ({
    drive,
    ler: () => t.estado,
    aplicar: async (f) => void (t.estado = f(t.estado)),
    ligacao: () => t.ligacao,
    lembrar: (l) => void (t.ligacao = l),
    copiarAntes: async (e) => void t.copias.push(e),
    agora: () => t.hora,
    diaDe: (iso) => iso.slice(0, 10),
    outraAba: async () => false,
    parou: () => t.parou,
    ...mais,
  });
  return Object.assign(t, { ir: (mais?: Partial<Porta>) => sincronizar(porta(mais)) });
}

describe('sincronizar com o Drive', () => {
  it('o primeiro aparelho guarda; o segundo, vazio, recebe tudo; depois cada treino vai de um para o outro', async () => {
    const g = driveDeMentira();
    const um = aparelho(g.drive, { ...ana(1, 2), ajustes: { recolhido: true }, ultimoLocalId: 'local-1' });
    expect(await um.ir()).toEqual({ como: 'em-dia' });
    expect(g.nomes()).toEqual([ATUAL]);
    expect(g.atual().ajustes).toBeUndefined();
    const dois = aparelho(g.drive, { versao: VERSAO_ESTADO, historico: [], avisoAceitoEm: dia(9) });
    await dois.ir();
    expect(idsDe(dois.estado)).toEqual(['s1', 's2']);
    expect(dois.estado.programa).toEqual(um.estado.programa);

    dois.estado = mexer(dois.estado, 11, (e) => ({ ...e, historico: [...e.historico, sessao(11)] }));
    um.estado = mexer(um.estado, 11, (e) => ({ ...e, historico: [...e.historico, sessao(12)] }));
    await dois.ir();
    await um.ir();
    await dois.ir();
    expect(idsDe(um.estado)).toEqual(['s1', 's2', 's11', 's12']);
    expect(igual(semOQueEDoAparelho(um.estado), semOQueEDoAparelho(dois.estado))).toBe(true);
    expect(um.estado.ajustes).toEqual({ recolhido: true });
  });
  it('sem nada novo, nada é gravado', async () => {
    const g = driveDeMentira();
    const um = aparelho(g.drive, ana(1));
    await um.ir();
    const antes = JSON.stringify([...g.arquivos]);
    await um.ir();
    expect(JSON.stringify([...g.arquivos])).toBe(antes);
  });
  it('quem refez o cadastro num aparelho sem treinos não perde o programa do outro', async () => {
    const g = driveDeMentira();
    await aparelho(g.drive, ana(1)).ir();
    const novo = mexer(ana(), 9, (e) => ({ ...e, rotina: { ...e.rotina!, minutosSessao: 30 }, programa: { ...e.programa!, geradoEm: dia(9) } }));
    const dois = aparelho(g.drive, novo);
    await dois.ir();
    expect(dois.estado.rotina).toEqual(ana().rotina);
    expect(dois.estado.programa!.geradoEm).toBe(ana().programa!.geradoEm);
    expect(dois.copias).toEqual([novo]);
  });
  it('na ordem inversa também: o aparelho sem treinos chega antes, e o cadastro dele cede nos encontros seguintes', async () => {
    const g = driveDeMentira();
    const evita = { evitarExercicios: ['supino-reto'], evitarEquipamentos: [] } as unknown as Estado['restricoes'];
    const novo = aparelho(g.drive, mexer(ana(), 9, (e) => ({ ...e, restricoes: evita, rotina: { ...e.rotina!, minutosSessao: 30 }, programa: { ...e.programa!, geradoEm: dia(9) } })));
    await novo.ir();
    const antigo = aparelho(g.drive, ana(1));
    for (const quem of [antigo, novo, antigo, novo]) await quem.ir();
    for (const quem of [antigo, novo]) {
      expect(quem.estado.rotina).toEqual(ana().rotina);
      expect(idsDe(quem.estado)).toEqual(['s1']);
      // o que a pessoa marcou para evitar no aparelho novo conta
      expect(quem.estado.restricoes!.evitarExercicios).toEqual(['supino-reto']);
    }
    expect(igual(semOQueEDoAparelho(antigo.estado), semOQueEDoAparelho(novo.estado))).toBe(true);
  });
  it('ligar um aparelho novo não apaga o que o antigo mudou sem internet', async () => {
    const g = driveDeMentira();
    const antigo = aparelho(g.drive, ana(1));
    await antigo.ir();
    antigo.estado = mexer(antigo.estado, 5, (e) => ({ ...e, rotina: { ...e.rotina!, minutosSessao: 60 } }));
    const novo = aparelho(g.drive, { versao: VERSAO_ESTADO, historico: [], avisoAceitoEm: dia(9) });
    for (const quem of [novo, antigo, novo]) await quem.ir();
    for (const quem of [antigo, novo]) expect(quem.estado.rotina!.minutosSessao).toBe(60);
  });
  it('a aba que ficou para trás percebe o que outra gravou', () => {
    const e = ana(1);
    expect(temMais(undefined, e) || temMais(e, e) || temMais(ana(), e)).toBe(false);
    expect(temMais(ana(1, 2), e)).toBe(true);
    expect(temMais(mexer(e, 3, comSim), e)).toBe(true);
    expect(temMais(e, mexer(e, 3, comSim))).toBe(false);
    expect(temMais({ ...e, sessaoAtual: sessao(3) }, e)).toBe(true);
    expect(temMais({ ...e, respostas: { alertaAvaliadoEm: dia(3) } }, e)).toBe(true);
  });
  it('outra aba com um treino que esta não viu: não grava nada', async () => {
    const g = driveDeMentira();
    await aparelho(g.drive, ana(1, 2)).ir();
    const aba = aparelho(g.drive, ana(1));
    expect(await aba.ir({ outraAba: async () => true })).toEqual({ como: 'outra-aba' });
    expect(idsDe(aba.estado)).toEqual(['s1']);
  });
  it('treinos dos dois lados e nenhum em comum: pergunta antes de juntar, e não grava nada', async () => {
    const g = driveDeMentira();
    await aparelho(g.drive, ana(1, 2)).ir();
    const dois = aparelho(g.drive, ana(5));
    expect(await dois.ir()).toEqual({ como: 'perguntar', la: 2, aqui: 1 });
    expect(idsDe(dois.estado)).toEqual(['s5']);
    expect(idsDe(g.atual())).toEqual(['s1', 's2']);
    dois.ligacao = { ...dois.ligacao, mesmaPessoa: true };
    await dois.ir();
    expect(idsDe(g.atual())).toEqual(['s1', 's2', 's5']);
    expect(dois.copias).toHaveLength(1);
  });
  it('sem espaço para a cópia de antes, nada muda', async () => {
    const g = driveDeMentira();
    await aparelho(g.drive, ana(1)).ir();
    const dois = aparelho(g.drive, ana(1, 5));
    await expect(dois.ir({ copiarAntes: () => Promise.reject(new Error('cheio')) })).rejects.toThrow('cheio');
    expect(idsDe(dois.estado)).toEqual(['s1', 's5']);
    expect(idsDe(g.atual())).toEqual(['s1']);
  });
  it('o outro aparelho grava no meio: junta de novo, e nenhum treino se perde', async () => {
    const g = driveDeMentira();
    const um = aparelho(g.drive, ana(1));
    await um.ir();
    const dois = aparelho(g.drive, um.estado);
    await dois.ir();
    um.estado = mexer(um.estado, 11, (e) => ({ ...e, historico: [...e.historico, sessao(11)] }));
    dois.estado = mexer(dois.estado, 11, (e) => ({ ...e, historico: [...e.historico, sessao(12)] }));
    let uma = false;
    const versao = async (id: string) => {
      if (!uma) {
        uma = true;
        await dois.ir();
      }
      return g.drive.versao(id);
    };
    await um.ir({ drive: { ...g.drive, versao } });
    expect(idsDe(g.atual())).toEqual(['s1', 's11', 's12']);
  });
  it('dois arquivos criados ao mesmo tempo viram um, com os treinos dos dois', async () => {
    const g = driveDeMentira();
    await g.drive.criar(ATUAL, JSON.stringify({ app: 'treino-mvp', em: dia(1), estado: ana(1) }));
    await g.drive.criar(ATUAL, JSON.stringify({ app: 'treino-mvp', em: dia(1), estado: ana(2) }));
    await aparelho(g.drive, ana(1)).ir();
    expect(g.nomes().filter((n) => n === ATUAL)).toHaveLength(1);
    expect(idsDe(g.atual())).toEqual(['s1', 's2']);
  });
  it('a 1ª gravação do dia guarda como estava no dia anterior, e ficam 7 dias', async () => {
    const g = driveDeMentira();
    const um = aparelho(g.drive, ana(1));
    for (let n = 10; n < 21; n++) {
      um.hora = dia(n);
      um.estado = mexer(um.estado, n, (e) => ({ ...e, historico: [...e.historico, sessao(n)] }));
      await um.ir();
    }
    const dias = g.nomes().filter((n) => n !== ATUAL);
    expect(dias).toEqual([13, 14, 15, 16, 17, 18, 19].map((n) => `dia-${dia(n).slice(0, 10)}.json`));
  });
  it('dado de uma versão mais nova, ou que não abre, nunca é trocado', async () => {
    for (const [texto, como] of [
      [JSON.stringify({ app: 'treino-mvp', em: dia(1), estado: { ...ana(1), versao: VERSAO_ESTADO + 1 } }), 'app-antigo'],
      // um exercício que entrou na biblioteca depois deste app
      [JSON.stringify({ app: 'treino-mvp', em: dia(1), estado: { ...ana(1), restricoes: { evitarExercicios: ['exercicio-de-amanha'], evitarEquipamentos: [] } } }), 'app-antigo'],
      ['{"app":"treino-mvp"', 'ilegivel'],
      [JSON.stringify({ app: 'treino-mvp', em: dia(1), estado: { versao: VERSAO_ESTADO } }), 'ilegivel'],
    ] as const) {
      const g = driveDeMentira();
      await g.drive.criar(ATUAL, texto);
      const um = aparelho(g.drive, ana(1));
      expect(await um.ir()).toEqual({ como });
      expect([...g.arquivos.values()][0]!.texto).toBe(texto);
      expect(um.estado).toEqual(ana(1));
    }
  });
  it('com um treino aberto, espera; se a pessoa sai no meio, nada é gravado', async () => {
    const g = driveDeMentira();
    await aparelho(g.drive, ana(1, 2)).ir();
    const aberto = aparelho(g.drive, { ...ana(1), sessaoAtual: sessao(3, { fim: undefined }) });
    expect(await aberto.ir()).toEqual({ como: 'treino-aberto' });
    const saindo = aparelho(g.drive, ana(1, 3));
    const ler = async (id: string) => {
      saindo.parou = true;
      return g.drive.ler(id);
    };
    expect(await saindo.ir({ drive: { ...g.drive, ler } })).toEqual({ como: 'cancelado' });
    expect(idsDe(saindo.estado)).toEqual(['s1', 's3']);
    expect(idsDe(g.atual())).toEqual(['s1', 's2']);
  });
  it('treino apagado num aparelho some do outro; voltar a um dia anterior o traz de novo para os dois', async () => {
    const g = driveDeMentira();
    const um = aparelho(g.drive, ana(1, 2));
    await um.ir();
    const dois = aparelho(g.drive, um.estado);
    await dois.ir();
    um.estado = mexer(um.estado, 11, (e) => ({ ...e, historico: e.historico.slice(0, 1) }));
    await um.ir();
    await dois.ir();
    expect(idsDe(dois.estado)).toEqual(['s1']);
    dois.estado = carimbar(dois.estado, ana(1, 2), dia(12), true);
    await dois.ir();
    await um.ir();
    expect(idsDe(um.estado)).toEqual(['s1', 's2']);
  });
});
