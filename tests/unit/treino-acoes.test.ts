import { describe, expect, it } from 'vitest';
import { gerarPrograma } from '../../src/domain/gerador';
import { iniciarSessao } from '../../src/features/treino/acoes';
import { alternativasDeHoje, gravarSintoma, anotarDor, apagarUltimoTreino, comDor, corrigirSerie, descartarSessao, desfazerSerie, interromperExercicio, registrarSerie, semSerie, terminarSessao, trocarExercicio, desfazerTroca } from '../../src/features/treino/durante';
import { sugestaoDoExercicio } from '../../src/domain/sessao';
import { estadoSchema, VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { PERSONAS } from '../personas';

const T0 = '2026-11-02T10:00:00.000Z';
const T1 = '2026-11-02T10:50:00.000Z';
const serie = { carga: { tipo: 'kg' as const, kg: 8 }, reps: 10, rir: 2 };

function estadoAna(): Estado {
  const p = PERSONAS.ana;
  const r = gerarPrograma(p.perfil, p.inventario);
  if (r.status !== 'ok') throw new Error('bloqueado');
  return { versao: VERSAO_ESTADO, locais: [{ id: 'local-1', nome: 'Meu local', inventario: p.inventario }], programa: { programa: r.programa, geradoEm: T0 }, historico: [] };
}

describe('ações do treino', () => {
  it('começa o próximo dia da rotação, na semana certa, com os exercícios do dia', () => {
    const e = iniciarSessao(estadoAna(), T0);
    expect(e.sessaoAtual).toMatchObject({ diaId: 'corpo-a', semana: 1, inicio: T0 });
    expect(e.sessaoAtual!.exercicios.map((x) => x.series)).toEqual(e.programa!.programa.dias[0]!.exercicios.map(() => []));
    // Não começa outro por cima de um treino em andamento.
    expect(iniciarSessao(e, T1, 'corpo-b').sessaoAtual!.diaId).toBe('corpo-a');
    expect(iniciarSessao({ ...estadoAna(), programa: undefined }, T0).sessaoAtual).toBeUndefined();
  });

  it('registra, desfaz e termina; o resultado continua válido no esquema salvo', () => {
    let e = iniciarSessao(estadoAna(), T0);
    e = registrarSerie(e, 0, serie);
    e = registrarSerie(e, 0, serie);
    e = desfazerSerie(e, 0);
    expect(e.sessaoAtual!.exercicios[0]!.series).toEqual([serie]);
    e = terminarSessao(e, T1);
    expect(e.sessaoAtual).toBeUndefined();
    expect(e.historico).toHaveLength(1);
    expect(e.historico[0]).toMatchObject({ fim: T1 });
    expect(estadoSchema.parse(e)).toEqual(e);
    // Depois de terminar, o próximo treino é o B.
    expect(iniciarSessao(e, T1).sessaoAtual!.diaId).toBe('corpo-b');
  });

  it('a série com drop set guarda as quedas (até 2) e continua válida no esquema salvo', () => {
    let e = iniciarSessao(estadoAna(), T0);
    const comQuedas = { ...serie, quedas: [{ carga: { tipo: 'kg' as const, kg: 6 }, reps: 8 }, { carga: { tipo: 'kg' as const, kg: 4 }, reps: 6 }] };
    e = registrarSerie(e, 0, comQuedas);
    expect(e.sessaoAtual!.exercicios[0]!.series[0]!.quedas).toHaveLength(2);
    expect(estadoSchema.parse(e)).toEqual(e);
    const tres = { ...comQuedas, quedas: [...comQuedas.quedas, comQuedas.quedas[0]!] };
    expect(estadoSchema.safeParse(registrarSerie(e, 0, tres)).success).toBe(false);
  });
  it('a troca não oferece o que foi encerrado hoje por segurança; a dor até 5 não tira ninguém da lista', () => {
    const e = iniciarSessao(estadoAna(), T0);
    const [a, b, c] = e.sessaoAtual!.exercicios.map((x) => x.exId) as [string, string, string];
    const lista = [a, b, c, 'agachamento-peso-corpo'];
    expect(alternativasDeHoje(e.sessaoAtual!, lista)).toEqual(lista);
    expect(alternativasDeHoje(interromperExercicio(e, 0).sessaoAtual!, lista)).toEqual([b, c, 'agachamento-peso-corpo']);
    expect(alternativasDeHoje(anotarDor(e, 1, 5).estado.sessaoAtual!, lista)).toEqual(lista);
    expect(alternativasDeHoje(anotarDor(e, 1, 6).estado.sessaoAtual!, lista)).toEqual([a, c, 'agachamento-peso-corpo']);
  });
  it('troca pela alternativa: no lugar quando não houve série; depois, quando já houve', () => {
    let e = iniciarSessao(estadoAna(), T0);
    const orig = e.sessaoAtual!.exercicios[0]!.exId;
    e = trocarExercicio(e, 0, 'agachamento-peso-corpo');
    expect(e.sessaoAtual!.exercicios[0]).toEqual({ exId: 'agachamento-peso-corpo', noLugarDe: orig, series: [] });
    let f = registrarSerie(iniciarSessao(estadoAna(), T0), 0, serie);
    const n = f.sessaoAtual!.exercicios.length;
    f = trocarExercicio(f, 0, 'agachamento-peso-corpo');
    expect(f.sessaoAtual!.exercicios).toHaveLength(n + 1);
    expect(f.sessaoAtual!.exercicios[1]).toMatchObject({ exId: 'agachamento-peso-corpo', noLugarDe: orig });
    expect(trocarExercicio(f, 99, 'x')).toBe(f);
  });

  it('interrupção por alerta e descarte', () => {
    let e = interromperExercicio(iniciarSessao(estadoAna(), T0), 0);
    expect(e.sessaoAtual!.exercicios[0]!.interrompido).toBe(true);
    expect(terminarSessao(e, T1, true).historico[0]!.encerradaPorAlerta).toBe(true);
    e = descartarSessao(e);
    expect(e.sessaoAtual).toBeUndefined();
    expect(e.historico).toEqual([]);
    expect(terminarSessao(e, T1)).toBe(e);
    expect(registrarSerie(e, 0, serie)).toBe(e);
  });
});

describe('o registro que não engana (R5a; seguranca.dor.escala, registro.treino-feito)', () => {
  it('a nota de dor vai para a última série feita do exercício, com a maior nota', () => {
    let e = registrarSerie(iniciarSessao(estadoAna(), T0), 0, serie);
    e = registrarSerie(e, 0, serie);
    const r = anotarDor(e, 0, 4);
    expect(r.naSerie).toBe(true);
    expect(r.estado.sessaoAtual!.exercicios[0]!.series.map((s) => s.dor)).toEqual([undefined, 4]);
    expect(anotarDor(r.estado, 0, 3).estado.sessaoAtual!.exercicios[0]!.series[1]!.dor).toBe(4);
    expect(estadoSchema.parse(r.estado)).toEqual(r.estado);
  });

  it('sem série feita, a nota fica no exercício e passa para a 1ª série registrada', () => {
    const e = iniciarSessao(estadoAna(), T0);
    const r = anotarDor(e, 0, 4);
    expect(r.naSerie).toBe(false);
    expect(r.estado.sessaoAtual!.exercicios[0]!.dorSemSerie).toBe(4);
    // a maior nota fica; nota 0 não é guardada
    expect(anotarDor(r.estado, 0, 3).estado.sessaoAtual!.exercicios[0]!.dorSemSerie).toBe(4);
    expect(anotarDor(e, 0, 0).estado).toBe(e);
    expect(estadoSchema.parse(r.estado)).toEqual(r.estado);
    const comSerie = registrarSerie(r.estado, 0, serie);
    expect(comSerie.sessaoAtual!.exercicios[0]).toMatchObject({ series: [{ ...serie, dor: 4 }] });
    expect(comSerie.sessaoAtual!.exercicios[0]).not.toHaveProperty('dorSemSerie');
    // desfazer a única série devolve a nota ao exercício: ela não some com a série
    expect(desfazerSerie(comSerie, 0).sessaoAtual!.exercicios[0]).toMatchObject({ series: [], dorSemSerie: 4 });
    // com outra série no exercício, a nota passa para ela (31/12/2026: ela sumia com a série desfeita)
    const duas = anotarDor(registrarSerie(registrarSerie(e, 0, serie), 0, serie), 0, 4).estado;
    expect(desfazerSerie(duas, 0).sessaoAtual!.exercicios[0]!.series).toEqual([{ ...serie, dor: 4 }]);
    expect(comDor(serie, 4)).toEqual({ ...serie, dor: 4 });
    expect(comDor({ ...serie, dor: 5 }, 4).dor).toBe(5);
    expect(comDor(serie, 0)).toEqual(serie);
    expect(comDor(serie)).toEqual(serie);
  });

  // Auditoria de 12/11/2026: a dor acima de 5 antes da 1ª série encerrava o exercício e a nota não ia para lugar nenhum.
  it('dor acima de 5 antes da 1ª série: a nota fica no exercício encerrado e vale na próxima sessão', () => {
    let e = iniciarSessao(estadoAna(), T0);
    const exId = e.sessaoAtual!.exercicios[0]!.exId;
    e = interromperExercicio(anotarDor(e, 0, 7).estado, 0);
    e = registrarSerie(e, 1, serie);
    e = terminarSessao(e, T1);
    expect(e.historico[0]!.exercicios[0]).toMatchObject({ exId, series: [], interrompido: true, dorSemSerie: 7 });
    expect(estadoSchema.parse(e)).toEqual(e);
    const x = e.programa!.programa.dias[0]!.exercicios[0]!;
    const s = sugestaoDoExercicio(e.historico, x, e.locais![0]!.inventario);
    expect(s).toMatchObject({ acao: 'interromper', regraId: 'seguranca.dor.escala' });
    expect(s.motivo).toMatch(/use a alternativa/);
  });

  it('dor 4 guardada reduz a carga da próxima sessão do exercício', () => {
    let e = iniciarSessao(estadoAna(), T0);
    const x = e.programa!.programa.dias[0]!.exercicios[0]!;
    const inv = e.locais![0]!.inventario;
    e = registrarSerie(e, 0, serie);
    e = anotarDor(e, 0, 4).estado;
    e = terminarSessao(e, T1);
    const sug = sugestaoDoExercicio(e.historico, { ...x, exId: e.historico[0]!.exercicios[0]!.exId }, inv);
    expect(sug.acao).toBe('ajustar');
    expect(sug.regraId).toBe('seguranca.dor.escala');
  });

  it('"Terminar" sem série: o treino em andamento está vazio; descartar não grava nada e mantém o dia', () => {
    const e = iniciarSessao(estadoAna(), T0);
    expect(semSerie(e)).toBe(true);
    expect(semSerie(registrarSerie(e, 0, serie))).toBe(false);
    const d = descartarSessao(e);
    expect(d.historico).toHaveLength(0);
    expect(iniciarSessao(d, T1).sessaoAtual!.diaId).toBe('corpo-a');
    // "Guardar mesmo assim": fica no histórico, mas não conta para a rotação.
    const g = terminarSessao(e, T1);
    expect(g.historico).toHaveLength(1);
    expect(iniciarSessao(g, T1).sessaoAtual!.diaId).toBe('corpo-a');
  });

  it('apaga o último treino e corrige uma série dele; outro id não muda nada', () => {
    let e = terminarSessao(registrarSerie(iniciarSessao(estadoAna(), T0), 0, serie), T1);
    const id = e.historico[0]!.id;
    expect(apagarUltimoTreino(e, 'outro')).toBe(e);
    expect(iniciarSessao(apagarUltimoTreino(e, id), T1).sessaoAtual!.diaId).toBe('corpo-a');
    const certa = { ...serie, reps: 12 };
    e = corrigirSerie(e, { sessaoId: id, exIndex: 0, n: 0 }, certa);
    expect(e.historico[0]!.exercicios[0]!.series[0]).toEqual(certa);
    expect(corrigirSerie(e, { sessaoId: id, exIndex: 0, n: 5 }, serie)).toBe(e);
    expect(estadoSchema.parse(e)).toEqual(e);
  });

  // seguranca.dor.dupla (revisão de 31/12/2026): o sintoma é gravado nos dois no toque, e a resposta deixa só no certo
  it('gravarSintoma: nos dois enquanto não há resposta, e só no escolhido depois dela', () => {
    const e = registrarSerie(iniciarSessao(estadoAna(), T0), 0, serie);
    const antes = e.sessaoAtual!;
    for (const [sintoma, encerra] of [[7, true], [4, false], ['formigamento', true]] as const) {
      const nosDois = gravarSintoma(e, sintoma, [0, 1]);
      expect(nosDois.sessaoAtual!.exercicios.slice(0, 2).map((x) => !!x.interrompido)).toEqual([encerra, encerra]);
      if (typeof sintoma === 'number') {
        expect(nosDois.sessaoAtual!.exercicios[0]!.series[0]!.dor).toBe(sintoma);
        expect(nosDois.sessaoAtual!.exercicios[1]!.dorSemSerie).toBe(sintoma);
      }
      const so2 = gravarSintoma(nosDois, sintoma, [1], antes);
      expect(so2.sessaoAtual!.exercicios[0]).toEqual(antes.exercicios[0]);
      expect(so2.sessaoAtual!.exercicios[1]).toEqual(nosDois.sessaoAtual!.exercicios[1]);
      expect(estadoSchema.parse(nosDois)).toEqual(nosDois);
    }
  });
});

describe('desfazer a troca (31/12/2026)', () => {
  const comTroca = (antes: Estado) => {
    const alt = 'supino-reto';
    return { t: { entrou: alt, antes: antes.sessaoAtual!.exercicios }, depois: trocarExercicio(antes, 0, alt) };
  };
  it('sem nada anotado, o exercício de antes volta como estava, com ou sem série feita', () => {
    const limpo = iniciarSessao(estadoAna(), T0);
    for (const antes of [limpo, registrarSerie(limpo, 0, serie)]) {
      const { t, depois } = comTroca(antes);
      expect(depois).not.toEqual(antes);
      expect(desfazerTroca(depois, t)).toEqual(antes);
    }
  });
  it('com série ou dor na alternativa, nada se perde: a troca fica', () => {
    const { t, depois } = comTroca(iniciarSessao(estadoAna(), T0));
    for (const e of [registrarSerie(depois, 0, serie), anotarDor(depois, 0, 2).estado, interromperExercicio(depois, 0)]) expect(desfazerTroca(e, t)).toBe(e);
  });
  it('o que mudou nos outros exercícios depois da troca continua', () => {
    const { t, depois } = comTroca(iniciarSessao(estadoAna(), T0));
    const e = desfazerTroca(registrarSerie(depois, 1, serie), t);
    expect(e.sessaoAtual!.exercicios[1]!.series).toEqual([serie]);
  });
});
