import { describe, expect, it } from 'vitest';
import { opcoesDeFalta } from '../../src/domain/locais/opcoes-de-falta';
import { semFaltas } from '../../src/domain/locais/sem-faltas';
import { comInventarioEditado, editarComFaltas } from '../../src/features/locais/editar';
import { BIBLIOTECA } from '../../src/domain/biblioteca';
import { dependeDoQueFalta } from '../../src/domain/locais/faltas';
import { possivelNoLocal } from '../../src/domain/locais/base';
import { inventarioDoKit } from '../../src/domain/taxonomia/atalhos';
import { inventarioSchema, ITEM_IDS } from '../../src/domain/taxonomia/equipamentos';
import { comProgramaNovo, gerarDoEstado, mesmoConteudo } from '../../src/features/app/estado';
import { diaDoTreino, hojeDoEstado, iniciarSessao } from '../../src/features/treino/acoes';
import { registrarSerie, trocarExercicio } from '../../src/features/treino/durante';
import { desfazerFalta, marcarFalta, mudancas, saiDoTreino } from '../../src/features/treino/faltas';
import { estadoSchema, inventarioReal, programaDe, type Estado } from '../../src/storage/esquema';
import { migrar } from '../../src/storage/migracao';
import { ana, bruno, carla, diego, elisa, fabio } from '../personas';
import { dia, estadoDe, serieTipica, treinar } from './apoio-treino';

// "Não tem nesta academia" (local.treino-do-dia; decisão do Gustavo, 01/01/2027): troca só o que depende do que falta, em
// todos os treinos, e só naquele local.

const academia = inventarioDoKit('academia');
const predio = inventarioDoKit('condominio');
const doBruno = (locais = [{ id: 'local-1', nome: 'Academia', inventario: academia }]): Estado => comProgramaNovo(estadoDe({ ...bruno, inventario: academia }, locais), dia(0));
const listaDe = (e: Estado, localId = 'local-1') =>
  Object.fromEntries(programaDe(e)!.dias.map((d) => [d.id, diaDoTreino(e, { id: dia(1), inicio: dia(1), diaId: d.id, localId })!.dia.exercicios.map((x) => x.exId)]));

describe('marcar o que não tem', () => {
  it('sem leg press, mudam só as duas vagas que o usam, e as séries ficam', () => {
    const e = doBruno();
    const d = marcarFalta(e, 'local-1', 'leg_press');
    expect(mudancas(e, d, 'local-1', dia(1))).toEqual([
      { dia: 'Inferior A', sai: 'Leg press', entra: 'Agachamento no hack' },
      { dia: 'Inferior B', sai: 'Panturrilha no leg press', entra: 'Panturrilha em pé na máquina' },
    ]);
    const antes = diaDoTreino(e, { id: dia(1), inicio: dia(1), diaId: 'inferior-a' })!.dia.exercicios[0]!;
    const depois = diaDoTreino(d, { id: dia(1), inicio: dia(1), diaId: 'inferior-a' })!;
    expect(depois.dia.exercicios[0]).toMatchObject({ exId: 'hack', noLugarDe: antes.exId, series: antes.series, rir: antes.rir, descansoSeg: antes.descansoSeg });
    expect(depois.trocas[0]!.motivo).toContain('aqui não tem leg press');
  });

  it('em todos os perfis, tirando um aparelho por vez: nada depende do que falta, e o que não dependia fica igual', () => {
    for (const p of [ana, bruno, carla, diego, elisa, fabio])
      for (const kit of [academia, predio]) {
        const e = comProgramaNovo(estadoDe({ ...p, inventario: kit }), dia(0));
        const antes = listaDe(e);
        for (const item of ITEM_IDS.filter((i) => i in kit && i !== 'multifuncional')) {
          const d = marcarFalta(e, 'local-1', item);
          const real = inventarioReal(d.locais![0]);
          for (const [diaId, lista] of Object.entries(listaDe(d))) {
            expect(lista.filter((id) => !possivelNoLocal(id, real))).toEqual([]);
            expect(new Set(lista).size).toBe(lista.length);
            expect(antes[diaId]!.filter((id) => possivelNoLocal(id, semFaltas(real, p.perfil.evitarEquipamentos)) && !lista.includes(id))).toEqual([]);
          }
        }
      }
  });

  it('as alternativas também deixam de oferecer o que falta', () => {
    const d = marcarFalta(doBruno(), 'local-1', 'leg_press');
    for (const x of programaDe(d)!.dias.flatMap((y) => diaDoTreino(d, { id: dia(1), inicio: dia(1), diaId: y.id })!.dia.exercicios)) expect(x.alternativas).not.toContain('leg-press');
  });

  it('o programa guardado, a semana e o histórico não mudam, e o app não oferece um programa novo por isso', () => {
    const e = treinar(doBruno(), 1, 'superior-a');
    const d = marcarFalta(e, 'local-1', 'leg_press');
    expect(d.programa).toBe(e.programa);
    expect(d.historico).toBe(e.historico);
    expect(hojeDoEstado(d, dia(3))!.semana).toBe(hojeDoEstado(e, dia(3))!.semana);
    expect(mesmoConteudo(gerarDoEstado(d), d.programa!.programa)).toBe(true);
  });

  it('vale só para aquele local', () => {
    const e = doBruno([
      { id: 'local-1', nome: 'Academia', inventario: academia },
      { id: 'local-2', nome: 'Bairro', inventario: academia },
    ]);
    expect(listaDe(marcarFalta(e, 'local-1', 'leg_press'), 'local-2')).toEqual(listaDe(e, 'local-2'));
    const noOutro = marcarFalta(e, 'local-2', 'leg_press');
    expect(listaDe(noOutro, 'local-1')).toEqual(listaDe(e, 'local-1'));
    expect(Object.values(listaDe(noOutro, 'local-2')).flat()).not.toContain('leg-press');
  });

  it('montar o programa de novo tira o que falta do cadastro', () => {
    const d = comProgramaNovo(marcarFalta(doBruno(), 'local-1', 'leg_press'), dia(2));
    expect(d.locais![0]!.faltam).toBeUndefined();
    expect('leg_press' in d.locais![0]!.inventario).toBe(false);
    expect(d.programa!.programa.dias.flatMap((x) => x.exercicios.map((y) => y.exId))).not.toContain('leg-press');
  });
});

describe('com o treino aberto', () => {
  const aberto = (diaId = 'inferior-a') => iniciarSessao(doBruno(), dia(1), diaId);
  it('troca o que ainda não começou, no mesmo lugar da lista, e desfaz', () => {
    const e = aberto();
    const d = marcarFalta(e, 'local-1', 'leg_press', 0, 'leg-press');
    expect(d.sessaoAtual!.exercicios[0]).toEqual({ exId: 'hack', noLugarDe: 'leg-press', series: [] });
    expect(d.sessaoAtual!.exercicios.slice(1)).toEqual(e.sessaoAtual!.exercicios.slice(1));
    expect(desfazerFalta(d, e, 'local-1')).toEqual(e);
  });
  it('não perde série feita: o exercício fica, e o substituto entra depois', () => {
    const e = registrarSerie(aberto(), 0, serieTipica('leg-press'));
    const d = marcarFalta(e, 'local-1', 'leg_press', 0, 'leg-press');
    expect(d.sessaoAtual!.exercicios.slice(0, 2)).toEqual([e.sessaoAtual!.exercicios[0], { exId: 'hack', noLugarDe: 'leg-press', series: [] }]);
  });
  it('a alternativa posta só hoje também sai, sem repetir exercício', () => {
    const e = trocarExercicio(aberto(), 0, 'hack');
    const d = marcarFalta(e, 'local-1', 'hack', 0, 'hack');
    const ids = d.sessaoAtual!.exercicios.map((x) => x.exId);
    expect(ids[0]).toBe('leg-press');
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('num treino aberto em outro local, nada muda nele', () => {
    const e = iniciarSessao(
      doBruno([
        { id: 'local-1', nome: 'Academia', inventario: academia },
        { id: 'local-2', nome: 'Bairro', inventario: academia },
      ]),
      dia(1),
      'inferior-a',
      'local-2',
    );
    expect(marcarFalta(e, 'local-1', 'leg_press').sessaoAtual).toBe(e.sessaoAtual);
  });
  it('sem substituto nenhum, a vaga sai, mas o que já tem série continua com a prescrição dele', () => {
    const e0 = comProgramaNovo(estadoDe({ ...bruno, inventario: { halteres_fixos: { minKg: 2, maxKg: 20, passoKg: 2 } } }), dia(0));
    const e1 = iniciarSessao(e0, dia(1));
    const k = e1.sessaoAtual!.exercicios.findIndex((x) => !possivelNoLocal(x.exId, {}));
    const e = registrarSerie(e1, k, { carga: { tipo: 'kg', kg: 10 }, reps: 10, rir: 2 });
    const d = marcarFalta(e, 'local-1', 'halteres_fixos');
    const feito = d.sessaoAtual!.exercicios.find((x) => x.series.length)!;
    expect(feito).toEqual(e.sessaoAtual!.exercicios[k]);
    expect(diaDoTreino(d, d.sessaoAtual!)!.dia.exercicios.some((x) => (x.noLugarDe ?? x.exId) === (feito.noLugarDe ?? feito.exId))).toBe(true);
  });
});

describe('achados da revisão (01/01/2027)', () => {
  it('um aparelho que a pessoa pediu para evitar não segura o exercício que perdeu o dele', () => {
    const e: Estado = comProgramaNovo({ ...estadoDe({ ...ana, inventario: academia }), restricoes: { evitarExercicios: [], evitarEquipamentos: ['banco_reto'] } }, dia(0));
    const d = marcarFalta(e, 'local-1', 'banco_regulavel');
    const pode = semFaltas(academia, ['banco_reto', 'banco_regulavel']);
    for (const id of Object.values(listaDe(d)).flat()) expect(possivelNoLocal(id, pode), id).toBe(true);
  });
  it('a folha sabe que sai o que foi posto só hoje', () => {
    const e = iniciarSessao(doBruno(), dia(1), 'superior-a');
    const d = marcarFalta(trocarExercicio(e, 0, 'supino-maquina'), 'local-1', 'supino_maquina', 0, 'supino-maquina');
    expect(saiDoTreino(d, 'local-1', 'supino-maquina')).toBe(true);
    expect(d.sessaoAtual!.exercicios.map((x) => x.exId)).not.toContain('supino-maquina');
  });
  it('todo exercício que pede aparelho tem o que perguntar, e marcar qualquer opção única o tira', () => {
    for (const ex of BIBLIOTECA)
      for (const inv of [academia, predio, {}]) {
        const opcoes = opcoesDeFalta(ex.id, inv);
        expect(opcoes.length > 0, ex.id).toBe(opcoesDeFalta(ex.id, {}).length > 0);
        if (opcoes.length === 1) expect(dependeDoQueFalta(ex.id, inv, [opcoes[0]!.falta]), ex.id).toBe(true);
      }
  });
  it('não entra um segundo substituto na mesma vaga', () => {
    let e = registrarSerie(iniciarSessao(doBruno(), dia(1), 'inferior-a'), 0, serieTipica('leg-press'));
    e = trocarExercicio(e, 0, 'agachamento-smith');
    const d = marcarFalta(e, 'local-1', 'leg_press', 0, 'leg-press');
    expect(d.sessaoAtual).toEqual(e.sessaoAtual);
  });
  it('sem nenhuma estação sobrando, o multifuncional sai; salvar o local sem ele mantém as faltas', () => {
    const antes = { multifuncional: { puxador: true, extensora: true, placas: 15 } };
    const faltam = ['multifuncional:puxador', 'multifuncional:extensora'] as const;
    expect(semFaltas(antes, faltam)).toEqual({});
    const salvo = editarComFaltas({}, antes, faltam);
    expect(salvo.faltam).toEqual(faltam);
    expect(semFaltas(salvo.inventario, salvo.faltam)).toEqual({});
  });
});

describe('o que perguntar', () => {
  it('um aparelho só não pergunta; o supino com barra pergunta qual falta', () => {
    expect(opcoesDeFalta('leg-press', academia)).toEqual([{ falta: 'leg_press', nome: 'Leg press' }]);
    expect(opcoesDeFalta('supino-barra', academia).map((o) => o.falta).sort()).toEqual(['banco_regulavel', 'banco_reto', 'barra_longa', 'rack_de_agachamento']);
    expect(opcoesDeFalta('flexao', academia)).toEqual([]);
  });
  it('no multifuncional, falta só a estação', () => {
    const inv = { multifuncional: { puxador: true, extensora: true } };
    const [o] = opcoesDeFalta('cadeira-extensora', inv);
    expect(o).toEqual({ falta: 'multifuncional:extensora', nome: 'Cadeira extensora do multifuncional' });
    expect(semFaltas(inv, [o!.falta]).multifuncional).toEqual({ puxador: true, extensora: false });
  });
  it('depois de marcar um, a lista não o oferece de novo', () => {
    expect(opcoesDeFalta('puxada-frente', academia, ['estacao_puxada']).map((o) => o.falta)).not.toContain('estacao_puxada');
  });
});

describe('o treino que a pessoa trouxe', () => {
  const trazido = (inv = academia): Estado =>
    comProgramaNovo(
      {
        ...estadoDe({ ...bruno, inventario: inv }),
        treinoProprio: { em: dia(0), dias: [{ id: 'meu-1', nome: 'Pernas', vezes: 1, exercicios: [{ exId: 'leg-press', series: 4 }, { exId: 'puxada-frente', series: 3 }, { exId: 'cadeira-extensora', series: 3 }] }] },
      },
      dia(0),
    );
  const ids = (e: Estado) => Object.values(listaDe(e)).flat();
  it('troca o que falta, com as séries dela, e continua trocado depois de Atualizar', () => {
    const d = marcarFalta(trazido(), 'local-1', 'leg_press');
    expect(ids(d)).toEqual(['hack', 'puxada-frente', 'cadeira-extensora']);
    expect(ids(comProgramaNovo(d, dia(2)))).toEqual(ids(d));
  });
  it('o que o cadastro nunca teve fica, até a pessoa dizer que não tem', () => {
    const e = trazido(predio);
    expect(ids(e)).toEqual(['leg-press', 'puxada-frente', 'cadeira-extensora']);
    const [o] = opcoesDeFalta('leg-press', predio);
    const d = marcarFalta(e, 'local-1', o!.falta);
    expect(ids(d)).not.toContain('leg-press');
    expect(ids(d).slice(1)).toEqual(['puxada-frente', 'cadeira-extensora']);
  });
});

describe('o que fica guardado', () => {
  it('o estado com a lista é válido, e a versão 12 abre sem ela', () => {
    const d = marcarFalta(doBruno(), 'local-1', 'leg_press');
    expect(estadoSchema.safeParse(d).success).toBe(true);
    const antigo = { ...doBruno(), versao: 12 };
    expect(migrar(antigo)).toEqual({ ok: true, estado: doBruno() });
  });
  it('editar o local: marcar de novo devolve o exercício; salvar sem mexer mantém a falta', () => {
    const e = doBruno();
    const d = marcarFalta(e, 'local-1', 'leg_press');
    const mesmo = comInventarioEditado(d, 'local-1', inventarioReal(d.locais![0]));
    expect(listaDe(mesmo)).toEqual(listaDe(d));
    expect(mesmo.locais).toEqual(d.locais);
    const volta = comInventarioEditado(d, 'local-1', { ...inventarioReal(d.locais![0]), leg_press: {} });
    expect(volta.locais![0]!.faltam).toBeUndefined();
    expect(listaDe(volta)).toEqual(listaDe(e));
  });
  it('a estação do multifuncional guarda e devolve o resto dele', () => {
    const antes = { multifuncional: { puxador: true, extensora: true, placas: 15 } };
    const semExtensora = semFaltas(antes, ['multifuncional:extensora']);
    expect(editarComFaltas(semExtensora, antes, ['multifuncional:extensora'])).toEqual({ inventario: antes, faltam: ['multifuncional:extensora'] });
    expect(inventarioSchema.safeParse(semExtensora).success).toBe(true);
  });
});
