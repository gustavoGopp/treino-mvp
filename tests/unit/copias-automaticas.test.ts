import { beforeEach, describe, expect, it, vi } from 'vitest';

const banco = vi.hoisted(() => ({ dados: new Map<string, unknown>(), cheio: false }));
vi.mock('idb-keyval', () => {
  const copia = (v: unknown) => (v === undefined ? undefined : structuredClone(v));
  const set = async (k: string, v: unknown) => {
    if (banco.cheio && (k === 'copias-antes' || banco.dados.has('copias-antes'))) throw new DOMException('cheio', 'QuotaExceededError');
    banco.dados.set(k, copia(v));
  };
  return {
    get: async (k: string) => copia(banco.dados.get(k)),
    set,
    del: async (k: string) => void banco.dados.delete(k),
    update: async (k: string, f: (v: unknown) => unknown) => set(k, f(copia(banco.dados.get(k)))),
  };
});

import { gerarPrograma } from '../../src/domain/gerador';
import { comCopiaDeAntes, comProgramaDeAntes, porQueNaoVoltarOPrograma } from '../../src/features/dados/voltar';
import { oQueSePerde, type CopiaGuardada } from '../../src/storage/copias';
import { comCopia, MAX_POR_MOTIVO } from '../../src/storage/guardarCopia';
import { VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { anotarPendente, apagar, carregar, copiarSeSePerde, guardarIlegivel, salvar } from '../../src/storage/idb';
import { lerCopias } from '../../src/storage/lerCopias';
import { PERSONAS } from '../personas';

// As cópias automáticas do aparelho e o "Voltar a como estava" (01/01/2027). Persona fictícia Ana.
const d2 = (dia: number) => String(dia).padStart(2, '0');
const sessao = (dia: number) => ({ id: `s${dia}`, diaId: 'x', semana: 1, inicio: `2026-12-${d2(dia)}T10:00:00.000Z`, fim: `2026-12-${d2(dia)}T11:00:00.000Z`, exercicios: [] });
function ana(...dias: number[]): Estado {
  const p = PERSONAS.ana;
  const r = gerarPrograma(p.perfil, p.inventario);
  if (r.status !== 'ok') throw new Error('bloqueada');
  return {
    versao: VERSAO_ESTADO,
    triagem: p.perfil.triagem,
    nivel: { respostas: { tempoContinuo: '6-24m', semanasParado: p.perfil.semanasParado, tecnica: 'sim' }, escolhido: p.perfil.nivel },
    rotina: { diasSemana: p.perfil.diasSemana, minutosSessao: p.perfil.minutosSessao, prioridades: p.perfil.prioridades },
    locais: [{ id: 'local-1', nome: 'Meu local', inventario: p.inventario }],
    programa: { programa: r.programa, geradoEm: '2026-12-01T10:00:00.000Z' },
    historico: dias.map(sessao),
  };
}
/** O mesmo cadastro com outro programa (uma série a mais no 1º exercício). */
function outroPrograma(e: Estado): Estado {
  const n = structuredClone(e);
  n.programa!.programa.dias[0]!.exercicios[0]!.series += 1;
  return n;
}
const guardadas = () => (banco.dados.get('copias-antes') ?? []) as CopiaGuardada[];
const local = new Map<string, string>();
beforeEach(() => {
  banco.dados.clear();
  banco.cheio = false;
  local.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => void local.set(k, v), removeItem: (k: string) => void local.delete(k) });
});

describe('a lista de cópias', () => {
  const c = (motivo: CopiaGuardada['motivo'], em: string, estado: unknown = em): CopiaGuardada => ({ motivo, em, estado });
  it('guarda 3 de cada motivo, da mais nova à mais velha, sem um motivo empurrar o outro', () => {
    let l: CopiaGuardada[] = [c('troca', '2026-12-01')];
    for (let i = 1; i <= 5; i++) l = comCopia(l, c('programa', `2026-12-1${i}`));
    expect(l.filter((x) => x.motivo === 'programa').map((x) => x.em)).toEqual(['2026-12-15', '2026-12-14', '2026-12-13']);
    expect(l.filter((x) => x.motivo === 'troca')).toHaveLength(1);
    expect(MAX_POR_MOTIVO).toBe(3);
  });
  it('não repete a mesma cópia; a da versão é uma por dia e por formato', () => {
    expect(comCopia([c('programa', 'a', 1)], c('programa', 'b', 1))).toHaveLength(1);
    const v = [c('versao', '2026-12-10T08:00', { versao: 10, x: 1 })];
    expect(comCopia(v, c('versao', '2026-12-10T20:00', { versao: 10, x: 2 }))).toHaveLength(1);
    expect(comCopia(v, c('versao', '2026-12-10T20:00', { versao: 11 }))).toHaveLength(2);
    expect(comCopia(v, c('versao', '2026-12-11T08:00', { versao: 10, x: 2 }))).toHaveLength(2);
  });
});

describe('o que se perde', () => {
  it('programa trocado, treino que some, e nada no uso comum', () => {
    const e = ana(10, 12);
    expect(oQueSePerde(e, outroPrograma(e))).toBe('programa');
    expect(oQueSePerde(e, { ...e, programa: undefined })).toBe('programa');
    expect(oQueSePerde(e, ana(10))).toBe('troca');
    expect(oQueSePerde(e, ana(10, 12, 14))).toBeNull();
    expect(oQueSePerde(e, { ...e, rotina: { ...e.rotina!, minutosSessao: 90 } })).toBeNull();
    // reabrir o último treino
    expect(oQueSePerde(e, { ...e, historico: e.historico.slice(0, 1), sessaoAtual: e.historico[1]! })).toBeNull();
  });
});

describe('guardar antes', () => {
  it('na 1ª abertura de outra versão do app, copia os dados como estavam; depois, não copia de novo', async () => {
    banco.dados.set('estado', ana(10));
    await carregar();
    expect(guardadas().map((c) => c.motivo)).toEqual(['versao']);
    banco.dados.set('estado', ana(10, 12));
    await carregar();
    expect(guardadas()).toHaveLength(1);
  });
  it('formato antigo: a cópia fica no formato antigo, e o app a lê', async () => {
    banco.dados.set('estado', { ...ana(10), versao: 10 });
    expect((await carregar()).erro).toBeUndefined();
    expect(guardadas()[0]!.estado).toMatchObject({ versao: 10 });
    expect((await lerCopias())[0]!.estado).toMatchObject({ versao: VERSAO_ESTADO, historico: [{ id: 's10' }] });
  });
  it('quem começou nesta versão não ganha uma cópia de uma atualização que não houve', async () => {
    await carregar();
    banco.dados.set('estado', ana(10));
    await carregar();
    expect(guardadas()).toEqual([]);
  });
  it('sem espaço: o app abre, e a gravação do treino ganha das cópias', async () => {
    banco.dados.set('estado', ana(10));
    banco.cheio = true;
    expect((await carregar()).estado.historico).toHaveLength(1);
    banco.dados.set('copias-antes', [{ em: 'x', motivo: 'troca', estado: 1 }]);
    await salvar(ana(10, 12));
    expect((banco.dados.get('estado') as Estado).historico).toHaveLength(2);
    expect(banco.dados.has('copias-antes')).toBe(false);
  });
  it('a página que sai no meio da troca ainda guarda como estava', async () => {
    const e = ana(10);
    banco.dados.set('estado', e);
    anotarPendente(outroPrograma(e));
    await carregar();
    expect(guardadas()[0]).toMatchObject({ motivo: 'programa' });
  });
  it('o diário que esta versão não lê não é jogado fora', async () => {
    banco.dados.set('estado', ana(10));
    anotarPendente({ ...ana(10, 12), versao: 99 } as unknown as Estado);
    expect((await carregar()).estado.historico).toHaveLength(1);
    expect(guardadas().find((c) => c.motivo === 'ilegivel')!.estado).toMatchObject({ versao: 99 });
  });
  it('um segundo dado ilegível não apaga o primeiro', async () => {
    banco.dados.set('estado', { marca: 1 });
    await guardarIlegivel();
    banco.dados.set('estado', { marca: 2 });
    await guardarIlegivel();
    expect(banco.dados.get('estado-ilegivel')).toEqual({ marca: 2 });
    expect(guardadas()[0]!.estado).toEqual({ marca: 1 });
  });
  it('apagar tudo apaga também as cópias', async () => {
    const e = ana(10);
    await copiarSeSePerde(e, outroPrograma(e));
    banco.dados.set('estado', e);
    banco.dados.set('estado-ilegivel', 1);
    await apagar();
    expect([...banco.dados.keys()]).toEqual([]);
  });
});

describe('voltar', () => {
  const AGORA = '2026-12-31T10:00:00.000Z';
  it('o programa de antes volta, e os treinos feitos depois ficam', () => {
    const antes = ana(10);
    const hoje = { ...outroPrograma(antes), historico: [sessao(10), sessao(12)] };
    const r = comProgramaDeAntes(hoje, antes);
    expect(r.programa).toEqual(antes.programa);
    expect(r.historico).toEqual(hoje.historico);
  });
  it('o programa não volta se a saúde, o nível, o que evitar ou o equipamento mudou, nem com treino aberto', () => {
    const antes = ana(10);
    const ex = antes.programa!.programa.dias[0]!.exercicios[0]!.exId;
    const mudados: Estado[] = [
      { ...antes, triagem: { ...antes.triagem!, dores: [{ articulacao: 'ombro', nota: 7 }] } },
      { ...antes, nivel: { ...antes.nivel!, escolhido: 'avancado' } },
      { ...antes, restricoes: { evitarExercicios: [ex], evitarEquipamentos: [] } },
      { ...antes, locais: [{ ...antes.locais![0]!, inventario: {} }] },
      { ...antes, sessaoAtual: sessao(20) },
    ];
    for (const hoje of mudados) {
      expect(porQueNaoVoltarOPrograma(hoje, antes)).not.toBeNull();
      expect(comProgramaDeAntes(hoje, antes)).toBe(hoje);
    }
    expect(porQueNaoVoltarOPrograma({ ...antes, restricoes: { evitarExercicios: [], evitarEquipamentos: [] } }, antes)).toBeNull();
  });
  it('a cópia inteira volta com os treinos feitos depois dela, em ordem e sem repetir', () => {
    const c = { em: '2026-12-13T00:00:00.000Z', motivo: 'versao' as const, estado: ana(10, 12) };
    // o do dia 11 não está na cópia e é de antes dela: foi tirado de propósito, e não volta
    expect(comCopiaDeAntes(ana(11, 12, 14), c, AGORA).historico.map((s) => s.id)).toEqual(['s10', 's12', 's14']);
    expect(comCopiaDeAntes(ana(9), { ...c, em: 'reserva', motivo: 'ilegivel' }, AGORA).historico.map((s) => s.id)).toEqual(['s9', 's10', 's12']);
  });
  it('a resposta de saúde de hoje fica: com um "sim" novo, o programa da cópia não volta', () => {
    const c = { em: '2026-12-13T00:00:00.000Z', motivo: 'versao' as const, estado: { ...ana(10), sessaoAtual: sessao(12) } };
    const hoje = ana(10);
    hoje.triagem = { ...hoje.triagem!, respostas: { ...hoje.triagem!.respostas, peito: true } };
    const r = comCopiaDeAntes(hoje, c, AGORA);
    expect(r.triagem).toEqual(hoje.triagem);
    expect(r.programa).toBeUndefined();
    expect(r.sessaoAtual).toBeUndefined();
  });
  it('num app vazio, volta a cópia como era', () => {
    const e = ana(10);
    expect(comCopiaDeAntes({ versao: VERSAO_ESTADO, historico: [] }, { em: '2026-12-13T00:00:00.000Z', motivo: 'troca', estado: e }, AGORA)).toEqual(e);
  });
});
