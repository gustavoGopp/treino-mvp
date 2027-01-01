import { describe, expect, it } from 'vitest';
import { aindaEntraEm, proximoNaSemana, ultimasSemanas } from '../../src/domain/acompanhamento/corpo';
import { resumoDaSemana, volumePrescrito } from '../../src/domain/acompanhamento/semana';
import type { Estado } from '../../src/storage/esquema';
import { corpoDoEstado } from '../../src/features/acompanhamento/corpoDoEstado';
import { bruno } from '../personas';
import { dia, estadoDe, treinar } from './apoio-treino';

// O corpo da semana (visual novo, parte B): os números são os de acompanhamento.semana, arrumados por dia e por semana.
// O dia 0 é a segunda-feira 05/10/2026; o Bruno faz 4 treinos por semana.

const DIAS = ['superior-a', 'inferior-a', 'superior-b', 'inferior-b'];
const semanas = (e: Estado, n: number, fuso = 0) => ultimasSemanas(e.programa!.programa, e.historico, dia(n), fuso);
const resumo = (e: Estado, n: number) => resumoDaSemana(e.programa!.programa, e.historico, dia(n), { planejados: 4 });

describe('as últimas semanas', () => {
  it('sem treino nenhum, mostra só esta semana, vazia', () => {
    const s = semanas(estadoDe(bruno), 2);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ segunda: '2026-10-05', domingo: '2026-10-11', esta: true, feitos: 0, series: {} });
    expect(s[0]!.dias.map((d) => d.hoje)).toEqual([false, false, true, false, false, false, false]);
  });

  it('põe cada treino no seu dia, com os músculos treinados de verdade, e soma o mesmo que o quadro da semana', () => {
    let e = estadoDe(bruno);
    e = treinar(e, 0, DIAS[0]!);
    e = treinar(e, 2, DIAS[1]!);
    const [s] = semanas(e, 3);
    const nome = (id: string) => e.programa!.programa.dias.find((d) => d.id === id)!.nome;
    expect(s!.feitos).toBe(2);
    expect(s!.dias.map((d) => d.treinos)).toEqual([[nome(DIAS[0]!)], [], [nome(DIAS[1]!)], [], [], [], []]);
    expect(s!.dias[0]!.musculos).toContain('peito');
    expect(s!.dias[2]!.musculos).not.toContain('peito');
    for (const m of resumo(e, 3).musculos) expect(s!.series[m.musculo] ?? 0).toBe(m.feitas);
  });

  it('começa na semana do primeiro treino, guarda o buraco no meio e para em quatro', () => {
    let e = estadoDe(bruno);
    e = treinar(e, 0, DIAS[0]!);
    e = treinar(e, 14, DIAS[1]!);
    expect(semanas(e, 15).map((s) => s.feitos)).toEqual([1, 0, 1]);
    const depois = semanas(e, 36);
    expect(depois.map((s) => s.segunda)).toEqual(['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']);
    expect(depois.map((s) => s.esta)).toEqual([false, false, false, true]);
  });

  it('o dia é o do calendário da pessoa: 1 h de segunda em UTC ainda é domingo em São Paulo', () => {
    const e = treinar(estadoDe(bruno), 0, DIAS[0]!);
    const h = [{ ...e.historico[0]!, inicio: dia(7, 1) }];
    const s = ultimasSemanas(e.programa!.programa, h, dia(8), -180);
    expect(s[0]!.segunda).toBe('2026-10-05');
    expect(s[0]!.dias[6]!.treinos).toHaveLength(1);
  });

  it('o treino de um dia que saiu do programa aparece como "Treino"', () => {
    const e = treinar(estadoDe(bruno), 0, DIAS[0]!);
    const s = ultimasSemanas(e.programa!.programa, [{ ...e.historico[0]!, diaId: 'saiu' }], dia(1));
    expect(s[0]!.dias[0]!.treinos).toEqual(['Treino']);
  });
});

describe('o próximo treino e onde o músculo ainda entra', () => {
  it('diz só os músculos que o próximo treino leva até a meta', () => {
    let e = estadoDe(bruno);
    e = treinar(e, 0, DIAS[0]!);
    e = treinar(e, 1, DIAS[1]!);
    const r = resumo(e, 2);
    const p = e.programa!.programa;
    const proximo = proximoNaSemana(p, p.dias, e.historico, r)!;
    const d = p.dias.find((x) => x.id === DIAS[2])!;
    expect(proximo.nome).toBe(d.nome);
    expect(proximo.completa.length).toBeGreaterThan(0);
    for (const m of r.musculos) {
      const chega = m.feitas < m.meta && m.feitas + (volumePrescrito([d])[m.musculo] ?? 0) >= m.meta;
      expect(proximo.completa.includes(m.musculo), m.musculo).toBe(chega);
    }
  });

  it('com a semana completa, não há próximo nem onde entrar', () => {
    let e = estadoDe(bruno);
    [0, 1, 3, 4].forEach((n, i) => (e = treinar(e, n, DIAS[i]!)));
    const r = resumo(e, 5);
    const p = e.programa!.programa;
    expect(proximoNaSemana(p, p.dias, e.historico, r)).toBeNull();
    expect(aindaEntraEm(p.dias, r, 'peito')).toEqual([]);
  });

  it('o músculo só entra nos treinos que faltam e que o trabalham', () => {
    const e = treinar(estadoDe(bruno), 0, DIAS[0]!);
    const c = corpoDoEstado(e, resumo(e, 1), dia(1));
    const nome = (id: string) => e.programa!.programa.dias.find((d) => d.id === id)!.nome;
    expect(c.aindaEm('peito')).toEqual([nome(DIAS[2]!)]);
    expect(c.aindaEm('quadriceps')).toEqual([nome(DIAS[1]!), nome(DIAS[3]!)]);
  });
});
