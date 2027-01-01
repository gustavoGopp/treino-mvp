import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POR_ID } from '../../src/domain/biblioteca';
import { avaliarProprio, oQueSobra, semForaDeHoje } from '../../src/domain/treino-proprio/ajustes';
import { montarProprio, MEU_TREINO, type DiaProprio } from '../../src/domain/treino-proprio/programa';
import { comProgramaNovo, mesmoConteudo, resultadoDoEstado } from '../../src/features/app/estado';
import { semanaDoEstado } from '../../src/features/acompanhamento/acoes';
import { LOCAL } from '../../src/features/app/local';
import { comProgramaDeAntes } from '../../src/features/dados/voltar';
import { comTreinoProprio, contarDoTexto, gravarRascunho, lerRascunho, novoDiaId, rascunhoDoEstado, semTreinoProprio, treinoDoRascunho } from '../../src/features/trazer/rascunho';
import { trocarSempre } from '../../src/features/treino/acoes';
import { exportarJson, importarJson } from '../../src/storage/arquivo';
import { programaDe, VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { MIGRACOES, migrar } from '../../src/storage/migracao';
import { PERSONAS } from '../personas';
import { dia, estadoDe } from './apoio-treino';

// O programa feito do treino que a pessoa trouxe, e o lugar dele nos dados (docs/revisoes/trazer-o-meu-treino). Treino inventado.
const ana = PERSONAS.ana;
const perfil = { ...ana.perfil, semanasParado: 0 };
const A: DiaProprio = { id: 'meu-1', nome: 'Superior', vezes: 2, exercicios: [{ exId: 'supino-barra', series: 5, reps: [10, 10] }, { exId: 'puxada-frente', series: 4, reps: [8, 12] }] };
const B: DiaProprio = { id: 'meu-2', nome: 'Inferior', vezes: 1, exercicios: [{ exId: 'leg-press', series: 3 }] };
const montar = (dias: DiaProprio[], p = perfil) => {
  const r = montarProprio(dias, p, ana.inventario);
  if (r.status !== 'ok') throw new Error(r.status);
  return r.programa;
};

describe('montarProprio', () => {
  it('os exercícios, a ordem e as séries são os da pessoa; os treinos se alternam na semana', () => {
    const p = montar([A, B]);
    expect(p.divisao).toBe(MEU_TREINO);
    expect(p.dias.map((d) => [d.id, d.nome])).toEqual([['meu-1.1', 'Superior 1'], ['meu-2.1', 'Inferior'], ['meu-1.2', 'Superior 2']]);
    expect(p.dias[0]!.exercicios.map((x) => [x.exId, x.series])).toEqual([['supino-barra', 5], ['puxada-frente', 4]]);
    expect(p.volumeSemanal.peito).toBe(10);
  });

  it('"de 10" vira 8 a 10, para a carga poder subir; "8 a 12" fica; sem repetições, a faixa do app', () => {
    const p = montar([A, B]);
    expect(p.dias[0]!.exercicios.map((x) => x.reps)).toEqual([[8, 10], [8, 12]]);
    const [de, ate] = p.dias[1]!.exercicios[0]!.reps;
    expect(de).toBeGreaterThan(0);
    expect(ate).toBeGreaterThan(de);
  });

  it('quem já faz o treino não passa pela fase de aprendizado; a volta de uma pausa continua valendo', () => {
    expect(montar([A]).fases.filter((f) => f.regraId === 'iniciante.fase-aprendizado')).toEqual([]);
    expect(montar([A], { ...perfil, semanasParado: 12 }).fases.length).toBeGreaterThan(0);
  });

  it('dor acima de 5 tira o exercício, e o aviso diz qual e por quê; sem nenhum, não há programa', () => {
    const joelho = { ...perfil, triagem: { ...perfil.triagem, dores: [{ articulacao: 'joelho' as const, nota: 7 }] } };
    const p = montar([A, B], joelho);
    expect(p.dias.map((d) => d.id)).toEqual(['meu-1.1', 'meu-1.2']);
    expect(p.avisos[0]!.texto).toContain(POR_ID['leg-press']!.nome.toLowerCase());
    expect(p.avisos[0]!.texto).toContain('no joelho (7 hoje)');
    expect(semForaDeHoje([A, B], joelho, ana.inventario).map((d) => d.id)).toEqual(['meu-1']);
    expect(montarProprio([B], joelho, ana.inventario)).toMatchObject({ status: 'sem-exercicio', aviso: { regraId: 'seguranca.dor.programa' } });
  });

  it('o que a pessoa pediu para evitar sai com aviso; a triagem que bloqueia continua bloqueando', () => {
    expect(montar([A, B], { ...perfil, evitarExercicios: ['leg-press'] }).avisos[0]!.texto).toContain('Você pediu para evitar');
    const r = { ...perfil, triagem: { ...perfil.triagem, respostas: { ...perfil.triagem.respostas, coracao: true } } };
    expect(montarProprio([A], r, ana.inventario).status).toBe('bloqueado');
    expect(montarProprio([], perfil, ana.inventario)).toMatchObject({ status: 'sem-exercicio' });
  });
});

it('oQueSobra: aponta o excesso no dia, na semana, no exercício e no tempo, sem mudar nada', () => {
  const muito: DiaProprio = { id: 'meu-1', nome: 'Peito', vezes: 2, exercicios: [{ exId: 'supino-barra', series: 8 }, { exId: 'supino-reto', series: 8 }, { exId: 'leg-press', series: 8 }] };
  const a = avaliarProprio([muito], perfil, ana.inventario);
  expect(oQueSobra([muito], a).map((s) => s.tipo)).toEqual(['sessao', 'semana', 'exercicio', 'tempo']);
  expect(oQueSobra([B], avaliarProprio([B], perfil, ana.inventario))).toEqual([]);
});

describe('o treino da pessoa nos dados guardados (versão 12)', () => {
  const base = estadoDe(ana);
  const proprio = comProgramaNovo(comTreinoProprio(base, [A, B], ['pullover'], dia(0)), dia(0));

  it('versão 11 → 12: nada muda além da versão, e um app da 11 recusa o dado da 12', () => {
    const r = migrar({ ...base, versao: 11 } as Record<string, unknown>);
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.estado).toEqual({ ...base, versao: VERSAO_ESTADO });
    expect(migrar(proprio as Record<string, unknown>, MIGRACOES, 11)).toEqual({ ok: false, erro: expect.stringMatching(/versão mais nova/) });
  });

  it('exportar e trazer de volta devolve o mesmo treino', () => {
    const r = importarJson(exportarJson(proprio, dia(1)));
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(mesmoConteudo(r.estado, proprio)).toBe(true);
  });

  it('"Atualizar" nunca troca o treino da pessoa, nem quando os minutos mudam', () => {
    const outro: Estado = { ...proprio, rotina: { ...proprio.rotina!, minutosSessao: 30 } };
    const exercicios = (e: Estado) => e.programa!.programa.dias.map((d) => d.exercicios.map((x) => [x.exId, x.series]));
    expect(exercicios(comProgramaNovo(outro, dia(2)))).toEqual(exercicios(proprio));
    expect(resultadoDoEstado(semTreinoProprio(proprio))).toMatchObject({ status: 'ok' });
    expect(comProgramaNovo(semTreinoProprio(proprio), dia(2)).programa!.programa.divisao).not.toBe(MEU_TREINO);
  });

  it('a semana conta os treinos dela, e o app não oferece um programa com menos dias', () => {
    expect(semanaDoEstado(proprio, dia(1))).toMatchObject({ planejados: 3 });
    expect(semanaDoEstado(proprio, dia(1))!.revisao).toBeUndefined();
    expect(proprio.rotina!.diasSemana).toBe(3);
  });

  it('voltar ao programa de antes traz ou tira o treino da pessoa junto', () => {
    const volta = comProgramaDeAntes(proprio, base);
    expect(volta.treinoProprio).toBeUndefined();
    expect(volta.programa).toEqual(base.programa);
    const deNovo = comProgramaDeAntes(base, proprio);
    expect(deNovo.treinoProprio).toEqual(proprio.treinoProprio);
    expect(deNovo.rotina).toEqual(proprio.rotina);
  });

  it('o exercício que saiu da biblioteca vai para o que fica fora da conta, sem derrubar o treino', () => {
    const velho = { ...proprio, programa: undefined, treinoProprio: { ...proprio.treinoProprio!, dias: [{ ...A, exercicios: [...A.exercicios, { exId: 'nao-existe', series: 3 }] }] } };
    const r = migrar(JSON.parse(JSON.stringify(velho)));
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.estado.treinoProprio).toMatchObject({ dias: [{ exercicios: A.exercicios }], foraDaConta: ['pullover', 'nao-existe'] });
  });

  it('a troca "sempre" entra no treino quando a pessoa vai mudá-lo, e sai da lista de trocas', () => {
    const outro = programaDe(proprio)!.dias[1]!.exercicios[0]!.alternativas[0]!;
    const comTroca = trocarSempre(proprio, 'meu-2.1', 'leg-press', outro, dia(1));
    expect(programaDe(comTroca)!.dias[1]!.exercicios[0]!.exId).toBe(outro);
    const r = rascunhoDoEstado(comTroca)!;
    expect(r.dias[1]!.exercicios[0]).toMatchObject({ exId: outro, series: 3 });
    expect(r.fora).toEqual(['pullover']);
    const t = treinoDoRascunho(r);
    expect(comTreinoProprio(comTroca, t.dias, t.foraDaConta, dia(2)).trocasSempre).toBeUndefined();
    expect(rascunhoDoEstado(base)).toBeNull();
  });
});

describe('o rascunho', () => {
  const guardado: Record<string, string> = {};
  beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => void (guardado[k] = v), removeItem: (k: string) => void delete guardado[k] }));
  afterEach(() => vi.unstubAllGlobals());

  it('junta o exercício repetido no dia, tira dia vazio e guarda o nome do que o app não tem', () => {
    const r = contarDoTexto('Treino A\nsupino reto com barra 4x10\nsupino reto com barra 2x10\npullover 3x12\nTreino A\nleg press 3x12');
    expect(r.dias.map((d) => [d.id, d.nome])).toEqual([['meu-1', 'Treino A'], ['meu-2', 'Treino A 2']]);
    const t = treinoDoRascunho({ ...r, dias: [...r.dias, { id: novoDiaId(r.dias), nome: '', vezes: 1, exercicios: [] }] });
    expect(t.dias).toHaveLength(2);
    expect(t.dias[0]!.exercicios).toEqual([{ exId: 'supino-barra', series: 6, reps: [10, 10] }]);
    expect(t.foraDaConta).toEqual(['pullover']);
    expect(novoDiaId(r.dias)).toBe('meu-3');
  });

  it('volta do aparelho como estava; um id que saiu da biblioteca volta como não reconhecido, e lixo é ignorado', () => {
    expect(lerRascunho()).toBeNull();
    const r = contarDoTexto('supino reto com barra 4x10');
    gravarRascunho(r);
    expect(lerRascunho()).toEqual(r);
    gravarRascunho({ ...r, dias: [{ ...r.dias[0]!, exercicios: [{ exId: 'nao-existe', dito: 'x', series: 3, supos: false }] }] });
    expect(lerRascunho()!.dias[0]!.exercicios[0]).toMatchObject({ exId: null, naoSei: true });
    guardado[LOCAL.trazer] = '{';
    expect(lerRascunho()).toBeNull();
  });
});
