import { describe, expect, it } from 'vitest';
import { POR_ID } from '../../src/domain/biblioteca';
import type { Nivel } from '../../src/domain/regras';
import { VOLUME } from '../../src/domain/regras';
import { inventarioDoKit } from '../../src/domain/taxonomia/atalhos';
import { ajustesPara, aplicarAjustes, avaliarProprio, type Ajuste } from '../../src/domain/treino-proprio/ajustes';
import { semanaDe, type DiaProprio } from '../../src/domain/treino-proprio/programa';
import { lerTreino } from '../../src/domain/treino-proprio/leitor';
import { ana } from '../personas';

// Os ajustes do treino trazido: julgados pelo avaliador do app, sobre treinos inventados.
const dias = (t: string): DiaProprio[] =>
  lerTreino(t).map((d, i) => ({ id: `d${i}`, nome: d.nome, vezes: d.vezes, exercicios: d.exercicios.flatMap((e) => (e.exId ? [{ exId: e.exId, series: e.series }] : [])) }));
const perfil = (nivel: Nivel, minutosSessao = 60) => ({ ...ana.perfil, nivel, minutosSessao, semanasParado: 0, prioridades: [], evitarExercicios: [], evitarEquipamentos: [] });
const FICHAS = {
  abc: 'Segunda: peito e tríceps\nsupino reto barra 4x10\nsupino inclinado halter 4x10\ntríceps na corda 4x12\nQuarta: costas e bíceps\npuxada na frente 4x10\nremada baixa 4x10\nrosca direta 4x10\nSexta: pernas\nagachamento livre 4x10\nleg press 4x12\ncadeira extensora 4x15\npanturrilha em pé 4x15',
  corpoTodo: 'Full body, 3x na semana\nagachamento livre 3x8\nsupino reto barra 3x8\nremada baixa 3x8\nrosca direta 2x12',
  soPeito: 'supino reto barra 4x10\ncrucifixo 4x12',
};
const ACADEMIA = inventarioDoKit('academia');
const seriesDe = (a: ReturnType<typeof avaliarProprio>, m: string) => a.musculos.find((x) => x.musculo === m)!.series;

describe('a semana da pessoa', () => {
  it('o treino feito 3 vezes entra 3 vezes na conta', () => {
    const d = dias(FICHAS.corpoTodo);
    expect(semanaDe(d).map((x) => x.id)).toEqual(['d0.1', 'd0.2', 'd0.3']);
    const uma = avaliarProprio([{ ...d[0]!, vezes: 1 }], perfil('intermediario'), ACADEMIA);
    expect(seriesDe(avaliarProprio(d, perfil('intermediario'), ACADEMIA), 'peito')).toBe(3 * seriesDe(uma, 'peito'));
  });
  it('o exercício que a pessoa já faz não vira alerta de equipamento', () => {
    const a = avaliarProprio(dias(FICHAS.abc), perfil('intermediario'), inventarioDoKit('corpo'));
    expect(a.achados.filter((x) => x.tipo === 'equipamento')).toEqual([]);
  });
});

describe('os ajustes', () => {
  it('o ABC comum, sem nada para o posterior da coxa: põe um exercício de posterior no dia de pernas', () => {
    const d = dias(FICHAS.abc);
    const a = ajustesPara(d, perfil('intermediario'), ACADEMIA);
    const p = a.find((x) => x.musculo === 'posteriores');
    expect(p).toMatchObject({ tipo: 'por', diaId: 'd2', grupo: 'falta' });
    expect(POR_ID[p!.exId]!.musculos.primarios).toContain('posteriores');
  });

  const casos = Object.entries(FICHAS).flatMap(([ficha, t]) =>
    (['iniciante', 'intermediario', 'avancado'] as const).flatMap((nivel) => (['academia', 'condominio', 'casa', 'corpo'] as const).map((kit) => ({ ficha, t, nivel, kit }))),
  );
  it.each(casos)('$ficha, $nivel, $kit: só melhora, nunca tira, e respeita os tetos', ({ t, nivel, kit }) => {
    const d = dias(t);
    const antesDeTudo = JSON.stringify(d);
    const pf = perfil(nivel);
    const inv = inventarioDoKit(kit);
    const ajustes = ajustesPara(d, pf, inv);
    expect(JSON.stringify(d)).toBe(antesDeTudo);
    expect(ajustesPara(d, pf, inv)).toEqual(ajustes);

    const hoje = avaliarProprio(d, pf, inv);
    const depois = aplicarAjustes(d, ajustes);
    const av = avaliarProprio(depois, pf, inv);
    const falta = (a: typeof av) => a.musculos.reduce((s, m) => s + Math.max(0, m.piso - m.series), 0);
    expect(falta(av)).toBeLessThanOrEqual(falta(hoje));
    for (const [i, dia] of d.entries())
      for (const [k, x] of dia.exercicios.entries()) {
        expect(depois[i]!.exercicios[k]!.exId).toBe(x.exId);
        expect(depois[i]!.exercicios[k]!.series).toBeGreaterThanOrEqual(x.series);
      }
    for (const a of ajustes) {
      expect(depois.find((x) => x.id === a.diaId)!.exercicios.find((x) => x.exId === a.exId)!.series).toBeLessThanOrEqual(Math.max(VOLUME.seriesPorExercicio.max));
      for (const m of av.minutos.filter((x) => x.diaId.startsWith(`${a.diaId}.`))) expect(m.minutos).toBeLessThanOrEqual(av.orcamento);
    }
    // um ajuste por exercício e dia: cada linha da tela liga e desliga uma coisa só
    expect(new Set(ajustes.map((a) => `${a.diaId} ${a.exId}`)).size).toBe(ajustes.length);
  });

  it('sem tempo no treino, não sugere nada', () => {
    expect(ajustesPara(dias(FICHAS.abc), perfil('intermediario', 20), ACADEMIA)).toEqual([]);
  });
  it('sem treino nenhum, não há o que ajustar', () => {
    expect(ajustesPara([], perfil('iniciante'), ACADEMIA)).toEqual([]);
  });
  it('a dor no joelho declarada vale aqui também: nada entra que o gerador não poria', () => {
    const t = { respostas: { ...ana.perfil.triagem.respostas, osteoarticular: true }, dores: [{ articulacao: 'joelho' as const, nota: 5 }] };
    const pf = { ...perfil('intermediario'), triagem: t };
    const d = dias(FICHAS.abc);
    const inv = ACADEMIA;
    const novas = aplicarAjustes(d, ajustesPara(d, pf, inv));
    const ruins = (x: DiaProprio[]) => avaliarProprio(x, pf, inv).achados.filter((a) => a.gravidade === 'seguranca').flatMap((a) => a.itens);
    expect(ruins(novas).length).toBeLessThanOrEqual(ruins(d).length);
  });
  it('ligar um ajuste: põe o exercício novo ou soma as séries, sem mexer no original', () => {
    const d: DiaProprio[] = [{ id: 'a', nome: 'A', vezes: 1, exercicios: [{ exId: 'supino-barra', series: 2 }] }];
    const base = { diaId: 'a', musculo: 'peito', grupo: 'falta' } as const;
    const mais: Ajuste = { ...base, tipo: 'mais', exId: 'supino-barra', series: 2 };
    const por: Ajuste = { ...base, tipo: 'por', exId: 'crucifixo', series: 3 };
    expect(aplicarAjustes(d, [mais, por])[0]!.exercicios).toEqual([{ exId: 'supino-barra', series: 4 }, { exId: 'crucifixo', series: 3 }]);
    expect(aplicarAjustes(d, [por, por])[0]!.exercicios).toHaveLength(2);
    expect(aplicarAjustes(d, [{ ...mais, diaId: 'outro' }])).toEqual(d);
    expect(d[0]!.exercicios).toEqual([{ exId: 'supino-barra', series: 2 }]);
  });
});
