import { beforeEach, describe, expect, it } from 'vitest';
import { gerarPrograma } from '../../src/domain/gerador';
import type { ExercicioNoLocal } from '../../src/domain/locais';
import { comAjustes, jaEOPrimeiro, paraOFim, SEM_AJUSTES, vagaDe } from '../../src/domain/sessao/ajustes';
import { iniciarSessao } from '../../src/features/treino/acoes';
import { deixarParaOFim, registrarSerie, responderReserva } from '../../src/features/treino/durante';
import { esquecerAjustes, gravarAjustes, lerAjustes } from '../../src/features/programa/ajustesDeHoje';
import { estadoSchema, VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { PERSONAS } from '../personas';

// Lista do treino e troca (registro.treino-feito): o que se muda antes de começar, e "Aparelho ocupado" durante o treino.

const T0 = '2026-11-02T10:00:00.000Z';
const p = PERSONAS.ana;
const r = gerarPrograma(p.perfil, p.inventario);
if (r.status !== 'ok') throw new Error('bloqueado');
const programa = r.programa;
const dia = programa.dias[0]!.exercicios as ExercicioNoLocal[];
const ana = (): Estado => ({ versao: VERSAO_ESTADO, locais: [{ id: 'local-1', nome: 'Meu local', inventario: p.inventario }], programa: { programa, geradoEm: T0 }, historico: [] });
const ids = (l: { exId: string }[]) => l.map((x) => x.exId);
const solto = (x: ExercicioNoLocal): ExercicioNoLocal => {
  const { supersetCom: _, ...resto } = x;
  void _;
  return resto;
};
const soltos = dia.map(solto);

describe('ajustes de hoje', () => {
  it('sem ajustes, a lista é a do dia', () => {
    expect(comAjustes(dia, SEM_AJUSTES)).toEqual(dia);
  });

  it('"Fazer primeiro" põe na frente, e o último pedido fica antes', () => {
    const [a, b, c] = ids(soltos) as [string, string, string];
    expect(ids(comAjustes(soltos, { ...SEM_AJUSTES, primeiro: [b, c] })).slice(0, 3)).toEqual([c, b, a]);
    expect(jaEOPrimeiro(soltos, 0)).toBe(true);
    expect(jaEOPrimeiro(soltos, 1)).toBe(false);
  });

  it('a dupla anda junta', () => {
    const [a, b, c, ...resto] = soltos as [ExercicioNoLocal, ExercicioNoLocal, ExercicioNoLocal, ...ExercicioNoLocal[]];
    const lista = [a, { ...b, supersetCom: c.exId }, { ...c, supersetCom: b.exId }, ...resto];
    expect(ids(comAjustes(lista, { ...SEM_AJUSTES, primeiro: [c.exId] })).slice(0, 3)).toEqual([b.exId, c.exId, a.exId]);
  });

  it('"Não fazer hoje" tira da lista, mas nunca deixa o treino vazio', () => {
    const [a] = ids(soltos) as [string];
    expect(ids(comAjustes(soltos, { ...SEM_AJUSTES, fora: [a] }))).toEqual(ids(soltos).slice(1));
    expect(comAjustes(soltos, { ...SEM_AJUSTES, fora: ids(soltos) })).toHaveLength(soltos.length);
  });

  it('a troca só de hoje guarda a vaga; a que o dia não oferece é ignorada', () => {
    const x = soltos.find((y) => y.alternativas.length)!;
    const alt = x.alternativas[0]!;
    const trocado = comAjustes(soltos, { ...SEM_AJUSTES, trocas: { [x.exId]: alt } }).find((y) => vagaDe(y) === x.exId)!;
    expect(trocado).toMatchObject({ exId: alt, noLugarDe: x.exId, series: x.series });
    expect(comAjustes(soltos, { ...SEM_AJUSTES, trocas: { [x.exId]: 'nao-existe' } })).toEqual(soltos);
  });

  it('um exercício não entra duas vezes: desfeita a troca que o tirou, a que o usava em outra vaga não vale', () => {
    const [a, b] = soltos as [ExercicioNoLocal, ExercicioNoLocal];
    const lista = [{ ...a, alternativas: ['x1'] }, { ...b, alternativas: [a.exId] }];
    expect(ids(comAjustes(lista, { ...SEM_AJUSTES, trocas: { [a.exId]: 'agachamento-peso-corpo', [b.exId]: a.exId } }))).toEqual([a.exId, b.exId]);
    const com = [{ ...a, alternativas: ['agachamento-peso-corpo'] }, lista[1]!];
    expect(ids(comAjustes(com, { ...SEM_AJUSTES, trocas: { [a.exId]: 'agachamento-peso-corpo', [b.exId]: a.exId } }))).toEqual(['agachamento-peso-corpo', a.exId]);
    expect(ids(comAjustes(com, { ...SEM_AJUSTES, trocas: { [b.exId]: a.exId } }))).toEqual([a.exId, b.exId]);
  });

  it('o treino começa com os ajustes, e continua válido no esquema', () => {
    const [a, b] = ids(dia) as [string, string];
    const e = iniciarSessao(ana(), T0, undefined, undefined, 0, { ...SEM_AJUSTES, fora: [a] });
    expect(ids(e.sessaoAtual!.exercicios)).not.toContain(a);
    expect(ids(e.sessaoAtual!.exercicios)).toContain(b);
    expect(estadoSchema.parse(e)).toEqual(e);
  });
});

describe('ajustes guardados no aparelho', () => {
  const guardado = new Map<string, string>();
  beforeEach(() => {
    guardado.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) },
    });
  });
  const a = { ...SEM_AJUSTES, fora: ['goblet'] };

  it('valem para o dia do programa, o local e a data; no dia seguinte, somem', () => {
    gravarAjustes(T0, 0, 'corpo-a', 'local-1', a);
    expect(lerAjustes('2026-11-02T22:00:00.000Z', 0, 'corpo-a', 'local-1')).toEqual(a);
    expect(lerAjustes(T0, 0, 'corpo-b', 'local-1')).toEqual(SEM_AJUSTES);
    expect(lerAjustes(T0, 0, 'corpo-a', 'local-2')).toEqual(SEM_AJUSTES);
    expect(lerAjustes('2026-11-03T10:00:00.000Z', 0, 'corpo-a', 'local-1')).toEqual(SEM_AJUSTES);
  });

  it('começado o treino, são esquecidos; guardado estragado vale como nenhum', () => {
    gravarAjustes(T0, 0, 'corpo-a', undefined, a);
    esquecerAjustes();
    expect(lerAjustes(T0, 0, 'corpo-a', undefined)).toEqual(SEM_AJUSTES);
    gravarAjustes(T0, 0, 'corpo-a', undefined, a);
    for (const k of guardado.keys()) guardado.set(k, '{quebrado');
    expect(lerAjustes(T0, 0, 'corpo-a', undefined)).toEqual(SEM_AJUSTES);
  });
});

describe('durante o treino', () => {
  const serie = { carga: { tipo: 'kg' as const, kg: 8 }, reps: 10 };

  it('"Aparelho ocupado" leva o exercício ao fim, com as séries dele, e diz onde cada um foi parar', () => {
    const e = registrarSerie(iniciarSessao(ana(), T0), 0, serie);
    const antes = e.sessaoAtual!.exercicios;
    const depois = deixarParaOFim(e, [0]);
    expect(ids(depois.sessaoAtual!.exercicios)).toEqual([...ids(antes).slice(1), antes[0]!.exId]);
    expect(depois.sessaoAtual!.exercicios.at(-1)!.series).toEqual([serie]);
    const { onde, exercicios } = paraOFim(antes, [1, 0]);
    antes.forEach((x, k) => expect(exercicios[onde[k]!]).toBe(x));
    expect(ids(exercicios).slice(-2)).toEqual(ids(antes).slice(0, 2));
    expect(estadoSchema.parse(depois)).toEqual(depois);
  });

  it('a reserva respondida no descanso entra na série, muda e volta a ficar em branco; o resto da série fica', () => {
    const e = registrarSerie(iniciarSessao(ana(), T0), 0, { ...serie, calibracao: true });
    const onde = { exIndex: 0, n: 0 };
    const s = (x: Estado) => x.sessaoAtual!.exercicios[0]!.series[0];
    expect(s(responderReserva(e, onde, 3, false))).toEqual({ ...serie, rir: 3 });
    const com = responderReserva(e, onde, 0, true);
    expect(s(com)).toEqual({ ...serie, rir: 0, calibracao: true });
    expect(s(responderReserva(com, onde, undefined, false))).toEqual(serie);
    expect(responderReserva(e, { exIndex: 0, n: 5 }, 2, false)).toBe(e);
    expect(estadoSchema.parse(com)).toEqual(com);
  });
});
