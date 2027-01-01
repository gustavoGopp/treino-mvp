import { describe, expect, it } from 'vitest';
import { calibracaoDoTempo, tempoPorExtenso } from '../../src/domain/acompanhamento/tempo';
import { gerarPrograma, minutos } from '../../src/domain/gerador';
import { estadoSchema, perfilDe, type Estado } from '../../src/storage/esquema';
import { aceitarMargemTempo, recusarMargemTempo, ritmoDoEstado } from '../../src/features/acompanhamento/acoes';
import { gerarDoEstado, mesmoConteudo } from '../../src/features/app/estado';
import { bruno } from '../personas';
import { estadoDe, treinar } from './apoio-treino';

// Calibração do tempo (tempo.calibracao; pesquisa-v2/05, seção 5): depois de 3 treinos, o tempo real ajusta a margem.

/** O último treino passa a durar `fator` × o estimado sem a margem. */
function comDuracao(e: Estado, fator: number): Estado {
  const s = e.historico.at(-1)!;
  const dia = e.programa!.programa.dias.find((d) => d.id === s.diaId)!;
  const fim = new Date(Date.parse(s.inicio) + Math.round(minutos(dia.exercicios, 0) * fator) * 60_000).toISOString();
  return { ...e, historico: [...e.historico.slice(0, -1), { ...s, fim }] };
}
const DIAS = ['superior-a', 'inferior-a', 'superior-b', 'inferior-b'];
function treinos(fatores: number[], e = estadoDe(bruno)): Estado {
  fatores.forEach((f, i) => (e = comDuracao(treinar(e, i * 2, DIAS[i % 4]!), f)));
  return e;
}

describe('tempo.calibracao', () => {
  it('com menos de 3 treinos, nada é proposto', () => {
    const e = treinos([1.4, 1.4]);
    expect(calibracaoDoTempo(e.programa!.programa, e.historico)).toBeNull();
  });

  it('depois de 3 treinos mais longos que o previsto, propõe a margem pessoal (a mediana do real ÷ estimado)', () => {
    const e = treinos([1.3, 1.35, 1.3]);
    const c = calibracaoDoTempo(e.programa!.programa, e.historico)!;
    expect(c.sessoes).toBe(3);
    expect(c.margem).toBeCloseTo(0.3, 1);
    expect(c.diferenca).toBeGreaterThanOrEqual(5);
    expect(c.texto).toMatch(/^Seus treinos levam cerca de \d+ min a mais que o previsto \(nos últimos 3\)\. Ajustar a estimativa do tempo\?$/);
    expect(c.regraId).toBe('tempo.calibracao');
  });

  it('diferença pequena (menos de 5 min) ou já ajustada: nada é proposto', () => {
    const e = treinos([1.12, 1.1, 1.08]);
    expect(calibracaoDoTempo(e.programa!.programa, e.historico)).toBeNull();
    const f = treinos([1.3, 1.3, 1.3]);
    expect(calibracaoDoTempo(f.programa!.programa, f.historico, { margemAtual: 0.3 })).toBeNull();
  });

  it('com muitos treinos, só os 6 últimos que contam entram, e a conta não cresce com o quadrado do histórico', () => {
    const e = treinos([1.3, 1.35, 1.3]);
    const tres = e.historico;
    const muitos = Array.from({ length: 30 }, () => tres).flat();
    let lidos = 0;
    const espiado = muitos.map((s) => new Proxy(s, { get: (alvo, p, r) => (p === 'fim' && lidos++, Reflect.get(alvo, p, r) as unknown) }));
    expect(calibracaoDoTempo(e.programa!.programa, espiado)!.sessoes).toBe(6);
    // medido: 1.102 leituras com 90 treinos (6 vezes o histórico, e não 90 vezes, como antes)
    expect(lidos).toBeLessThan(20 * muitos.length);
  });

  it('treino com menos de 80% das séries feitas não entra na conta', () => {
    let e = estadoDe(bruno);
    for (let i = 0; i < 3; i++) e = comDuracao(treinar(e, i * 2, DIAS[i]!, 'local-1', undefined, () => 1), 0.6);
    expect(calibracaoDoTempo(e.programa!.programa, e.historico)).toBeNull();
  });

  it('nada muda sem o aceite: o programa só muda depois do "Ajustar" e da atualização; "Não" esconde até o próximo treino', () => {
    const e = treinos([1.3, 1.35, 1.3]);
    expect(perfilDe(e)!.margemTempo).toBeUndefined();
    const prop = ritmoDoEstado(e).proposta!;
    const a = aceitarMargemTempo(e, prop.margem, '2026-10-20T10:00:00.000Z');
    expect(a.programa).toBe(e.programa);
    expect(perfilDe(a)!.margemTempo).toBe(prop.margem);
    // O programa gerado com a margem pessoal é outro (com mais margem, cabe menos nos 70 min): ele só entra quando a
    // pessoa toca em "Atualizar", no aviso "Há uma versão nova do seu programa".
    const novo = gerarDoEstado(a)!;
    expect(novo).not.toEqual(e.programa!.programa);
    expect(novo.dias.every((d) => d.minutosEstimados <= 70 || novo.avisos.some((x) => x.regraId === 'tempo.corte'))).toBe(true);
    expect(ritmoDoEstado(a).proposta).toBeNull();
    const n = recusarMargemTempo(e, '2026-10-20T10:00:00.000Z');
    expect(ritmoDoEstado(n).proposta).toBeNull();
    expect(ritmoDoEstado(comDuracao(treinar(n, 20, 'inferior-b'), 1.3)).proposta).not.toBeNull();
  });

  it('sem margem pessoal, o gerador sai idêntico; com a margem de 10%, também (é o padrão)', () => {
    const p = gerarPrograma(bruno.perfil, bruno.inventario);
    const q = gerarPrograma({ ...bruno.perfil, margemTempo: 0.1 }, bruno.inventario);
    const sem = (r: typeof p) => (r.status === 'ok' ? { ...r.programa, entradasHash: '' } : null);
    expect(sem(q)).toEqual(sem(p));
  });
});

// 01/01/2027: quem treina rápido nunca via o tempo certo (a margem parava em −10%), e ganharia exercícios com o ajuste.
describe('quem treina mais rápido que o previsto', () => {
  /** Troca os horários das séries do último treino: `descanso` é a fração do descanso pedido. */
  const comHoras = (e: Estado, descanso: number): Estado => {
    const s = e.historico.at(-1)!;
    const dia = e.programa!.programa.dias.find((d) => d.id === s.diaId)!;
    let t = Date.parse(s.inicio);
    const exercicios = s.exercicios.map((ex) => {
      const x = dia.exercicios.find((y) => y.exId === ex.exId)!;
      t += 60_000;
      return { ...ex, series: ex.series.map((z, i) => ({ ...z, em: new Date((t += ((z.reps * 3 + 7.5) * (x.unilateral ? 2 : 1) + (i ? x.descansoSeg * descanso : 0)) * 1000)).toISOString() })) };
    });
    return { ...e, historico: [...e.historico.slice(0, -1), { ...s, exercicios, fim: new Date(t).toISOString() }] };
  };

  it('a margem acompanha até −40%, e para aí', () => {
    const c = calibracaoDoTempo(bruno30().programa!.programa, bruno30().historico)!;
    expect(c.margem).toBeCloseTo(-0.3, 1);
    expect(c.soOTempo).toBe(true);
    const d = treinos([0.45, 0.45, 0.45]);
    expect(calibracaoDoTempo(d.programa!.programa, d.historico)!.margem).toBe(-0.4);
  });
  const bruno30 = () => treinos([0.7, 0.7, 0.7]);

  it('o aceite muda só os minutos, na hora, e não pede "Atualizar"; os exercícios e as séries ficam', () => {
    const e0 = bruno30();
    const e = { ...e0, programa: { ...e0.programa!, programa: gerarDoEstado(e0)! } };
    const a = aceitarMargemTempo(e, -0.3, '2026-10-20T10:00:00.000Z');
    expect(estadoSchema.safeParse(a).success).toBe(true);
    const [p, q] = [e.programa.programa, a.programa!.programa];
    expect(q.dias.map((d) => d.exercicios)).toEqual(p.dias.map((d) => d.exercicios));
    q.dias.forEach((d, i) => {
      expect(d.minutosEstimados).toBe(minutos(d.exercicios, -0.3));
      expect(d.minutosEstimados).toBeLessThan(p.dias[i]!.minutosEstimados);
    });
    expect(mesmoConteudo(q, gerarDoEstado(a))).toBe(true);
    // o programa guardado que já estava desatualizado recebe os minutos, e mais nada
    const velho = { ...e, programa: { ...e.programa, programa: { ...e.programa.programa, entradasHash: 'antigo' } } };
    const b = aceitarMargemTempo(velho, -0.3, '2026-10-20T10:00:00.000Z').programa!.programa;
    expect(b.dias).toEqual(q.dias);
    expect(b.entradasHash).toBe('antigo');
  });

  it('com uma margem maior aceita e ainda não aplicada, a proposta e o aceite concordam: o programa só muda ao atualizar', () => {
    const e = aceitarMargemTempo(bruno30(), 0.3, '2026-10-06T10:00:00.000Z');
    const prop = calibracaoDoTempo(e.programa!.programa, e.historico, { margemAtual: 0.3 })!;
    expect(prop.soOTempo).toBe(false);
    expect(aceitarMargemTempo(e, prop.margem, '2026-10-20T10:00:00.000Z').programa).toBe(e.programa);
  });

  it('os avisos que dizem minutos acompanham a margem: o dia que passa a caber não diz que não cabe', () => {
    let longos = 0;
    for (const dias of [2, 3, 4] as const)
      for (const min of [20, 30, 45]) {
        const de = (m?: number) => {
          const g = gerarPrograma({ ...bruno.perfil, diasSemana: dias, minutosSessao: min, ...(m !== undefined ? { margemTempo: m } : {}) }, bruno.inventario);
          if (g.status !== 'ok') throw new Error('bloqueado');
          return g.programa;
        };
        const avisam = (p: ReturnType<typeof de>) => p.avisos.filter((a) => /deve levar ~/.test(a.texto)).map((a) => a.texto.split(':')[0]);
        const acima = (p: ReturnType<typeof de>) => p.dias.filter((d) => d.minutosEstimados > min).map((d) => d.nome);
        longos += avisam(de()).length;
        expect(avisam(de(-0.3)).sort()).toEqual(acima(de(-0.3)).sort());
      }
    expect(longos).toBeGreaterThan(0);
  });

  it('o treino anotado de uma vez (menos de 40% do previsto) não conta', () => {
    const e = treinos([0.1, 0.1, 0.1]);
    expect(calibracaoDoTempo(e.programa!.programa, e.historico)).toBeNull();
    expect(ritmoDoEstado(e).conhecido).toBe(false);
  });

  it('com descanso mais curto que o pedido, a proposta diz quanto; com o descanso pedido, não fala nisso', () => {
    const com = (fracao: number) => {
      let e = estadoDe(bruno);
      for (let i = 0; i < 3; i++) e = comHoras(treinar(e, i * 2, DIAS[i]!), fracao);
      return calibracaoDoTempo(e.programa!.programa, e.historico)!;
    };
    expect(com(0.5).texto).toMatch(/a menos que o previsto \(nos últimos 3\)\. Seu descanso entre as séries tem ficado em cerca de 50% do pedido\. Ajustar a estimativa do tempo\?$/);
    expect(com(1).texto).not.toContain('descanso');
  });

  it('a tela mostra uma faixa até conhecer o ritmo: o aceite, ou 3 treinos sem diferença a ajustar; depois do "Não", segue a faixa', () => {
    const conhecido = (e: Estado) => ritmoDoEstado(e).conhecido;
    expect(conhecido(treinos([1.1, 1.1]))).toBe(false);
    expect(conhecido(treinos([1.1, 1.1, 1.1]))).toBe(true);
    expect(conhecido(treinos([0.7, 0.7, 0.7]))).toBe(false);
    expect(conhecido(recusarMargemTempo(treinos([0.7, 0.7, 0.7]), '2026-10-20T10:00:00.000Z'))).toBe(false);
    expect(conhecido(aceitarMargemTempo(treinos([0.7]), 0.2, '2026-10-20T10:00:00.000Z'))).toBe(true);
    expect([tempoPorExtenso(33, false), tempoPorExtenso(58, false), tempoPorExtenso(33, true), tempoPorExtenso(4, false)]).toEqual(['de 25 a 40 min', 'de 45 a 70 min', 'cerca de 33 min', 'cerca de 4 min']);
  });
});
