import { describe, expect, it } from 'vitest';
import { POR_ID } from '../../src/domain/biblioteca';
import { colchaoDe, minutos } from '../../src/domain/gerador';
import { comTrocasSempre } from '../../src/domain/gerador/trocas-sempre';
import { sessaoEmQuilo } from '../../src/domain/sessao/para-quilo';
import { maquinasAnotadas } from '../../src/domain/sessao/quilo';
import { resumoSessao, textoPrimeiraVez, type Sessao } from '../../src/domain/sessao';
import { responderMaquinas } from '../../src/features/programa/responderMaquinas';
import { soNesteTreino, trocaNosProximos } from '../../src/features/treino/acoes-na-troca';
import { maquinasAPerguntar, iniciarSessao, trocarSempre, voltarAoDoPrograma } from '../../src/features/treino/acoes';
import { programaDe, VERSAO_ESTADO } from '../../src/storage/esquema';
import { migrar } from '../../src/storage/migracao';
import { PERSONAS } from '../personas';
import { dia, estadoDe } from './apoio-treino';

// As cinco mudanças nos dados do treino (versão 11; ok do Gustavo em 31/12/2026).
const sessao = (n: number, exercicios: Sessao['exercicios'], localId?: string): Sessao => ({ id: `s${n}`, diaId: 'a', semana: 1, inicio: dia(n), fim: dia(n, 11), exercicios, ...(localId ? { localId } : {}) });
const placa = (p: number) => ({ carga: { tipo: 'placa' as const, placa: p }, reps: 10, rir: 2 });

describe('máquinas em quilo', () => {
  const h = [sessao(0, [{ exId: 'cadeira-extensora', series: [placa(45)] }, { exId: 'puxada-frente', series: [placa(6)] }], 'l1'), sessao(3, [{ exId: 'cadeira-extensora', series: [placa(8)] }], 'l2')];
  const local = (s: Sessao) => s.localId;
  it('lista cada máquina de cada local uma vez, da mais recente à mais antiga', () => {
    expect(maquinasAnotadas(h, local).map((m) => `${m.localId} ${m.exId} ${m.numero}`)).toEqual(['l2 cadeira-extensora 8', 'l1 cadeira-extensora 45', 'l1 puxada-frente 6']);
  });
  it('só a máquina marcada vira quilo; a mesma máquina de outro local e as outras ficam como placa; nada some', () => {
    const r = h.map((s) => sessaoEmQuilo(s, [{ exId: 'cadeira-extensora', localId: 'l1' }], local));
    expect(r[0]!.exercicios[0]!.series[0]).toEqual({ carga: { tipo: 'pilha', kg: 45 }, reps: 10, rir: 2 });
    expect(r[0]!.exercicios[1]).toEqual(h[0]!.exercicios[1]);
    expect(r[1]).toBe(h[1]);
  });
  it('a pergunta vem uma vez: depois da resposta, mesmo com placas no histórico, não volta', () => {
    const e = { ...estadoDe(PERSONAS.bruno), historico: h };
    expect(maquinasAPerguntar(e)).toHaveLength(3);
    const depois = responderMaquinas(e, [], dia(5));
    expect(maquinasAPerguntar(depois)).toEqual([]);
    expect(depois.historico).toEqual(h);
  });
  it('a máquina só com placas de antes não é chamada de "1ª vez"', () => {
    expect(textoPrimeiraVez(h, 'puxada-frente', { localId: 'l1' })).toMatch(/^Agora a carga desta máquina é em quilos/);
    const comDor = [sessao(0, [{ exId: 'puxada-frente', series: [{ ...placa(6), dor: 4 }] }], 'l1')];
    expect(textoPrimeiraVez(comDor, 'puxada-frente', { localId: 'l1' })).toMatch(/houve dor: comece mais leve/);
  });
});

describe('trocar sempre (selecao.troca-sempre)', () => {
  const e = estadoDe(PERSONAS.bruno);
  const d = programaDe(e)!.dias[0]!;
  const x = d.exercicios.find((y) => y.alternativas.some((a) => !d.exercicios.some((z) => z.exId === a)))!;
  const [a, b] = x.alternativas.filter((y) => !d.exercicios.some((z) => z.exId === y));
  it('a alternativa fica na vaga, com as mesmas séries; o treino já começado segue como estava; voltar devolve o programa', () => {
    const t = trocarSempre(e, d.id, x.exId, a!, dia(2));
    const vaga = programaDe(t)!.dias[0]!.exercicios[d.exercicios.indexOf(x)]!;
    expect(vaga).toMatchObject({ exId: a, series: x.series, rir: x.rir });
    expect(vaga.alternativas).toContain(x.exId);
    expect(programaDe(t, { inicio: dia(1) })).toEqual(programaDe(e));
    expect(t.programa).toBe(e.programa);
    expect(soNesteTreino(t, d.id, x.exId, a!)).toEqual(e);
    expect(programaDe(voltarAoDoPrograma(t, d.id, a!, dia(3)))).toEqual(programaDe(e));
  });
  it('mudar ou desfazer uma troca antiga com o treino aberto não mexe nesse treino; a linha encerrada sai no treino seguinte', () => {
    const t = trocarSempre(e, d.id, x.exId, a!, dia(1));
    const aberto = iniciarSessao(t, dia(2), d.id);
    const doTreino = programaDe(aberto, { inicio: dia(2) });
    for (const depois of [trocarSempre(aberto, d.id, a!, x.exId, dia(3)), voltarAoDoPrograma(aberto, d.id, a!, dia(3)), ...(b ? [trocarSempre(aberto, d.id, a!, b, dia(3))] : [])]) {
      expect(programaDe(depois, { inicio: dia(2) })).toEqual(doTreino);
      expect(programaDe(depois)).not.toEqual(doTreino);
      const { sessaoAtual: _, ...fechado } = depois;
      void _;
      expect(iniciarSessao(fechado, dia(4), d.id).trocasSempre?.some((y) => y.ate) ?? false).toBe(false);
    }
    // "Só neste treino" devolve a troca que o toque tinha encerrado
    expect(soNesteTreino(trocarSempre(aberto, d.id, a!, x.exId, dia(3)), d.id, a!, x.exId)).toEqual(aberto);
    if (b) expect(soNesteTreino(trocarSempre(aberto, d.id, a!, b, dia(3)), d.id, a!, b)).toEqual(aberto);
  });
  it('a tela só diz "também nos próximos" se o programa tem mesmo a alternativa, e só oferece o que faz efeito', () => {
    expect(trocaNosProximos(e, d.id, x.exId, a!, dia(2))).toBe('pode');
    expect(trocaNosProximos(trocarSempre(e, d.id, x.exId, a!, dia(2)), d.id, x.exId, a!, dia(2))).toBe('sempre');
    expect(trocaNosProximos(e, d.id, x.exId, 'nao-existe', dia(2))).toBe('nao');
  });
  it('a vaga trocada explica o exercício que entrou, com o lembrete da dor e o tempo dele', () => {
    const p = programaDe(e)!;
    const alt = POR_ID[a!]!;
    const comDor = comTrocasSempre(p, [{ diaId: d.id, sai: x.exId, entra: a! }], { respostas: {}, dores: [{ articulacao: alt.articulacoes[0]!, nota: 2 }] } as never);
    const novo = comDor.dias[0]!;
    const vaga = novo.exercicios.find((y) => y.exId === a)!;
    expect(vaga.tipo).toBe(alt.tipo);
    expect(vaga.porque.map((q) => q.regraId)).toEqual(['selecao.troca-sempre', 'seguranca.dor.programa']);
    expect(novo.minutosEstimados).toBe(minutos(novo.exercicios, colchaoDe(p)));
  });
  it('uma alternativa que o programa não oferece (dor, equipamento, "evitar") não entra', () => {
    const p = programaDe(e)!;
    expect(comTrocasSempre(p, [{ diaId: d.id, sai: x.exId, entra: 'nao-existe' }])).toEqual(p);
    const fora = { ...p, dias: p.dias.map((y) => ({ ...y, exercicios: y.exercicios.map((z) => ({ ...z, alternativas: [] })) })) };
    expect(comTrocasSempre(fora, [{ diaId: d.id, sai: x.exId, entra: a! }])).toEqual(fora);
  });
});

describe('a hora de cada série e a versão 11', () => {
  it('o treino esquecido aberto acaba na última série', () => {
    const s = { ...sessao(0, [{ exId: 'supino-reto', series: [{ carga: { tipo: 'kg' as const, kg: 10 }, reps: 10, em: dia(0, 10) }] }]), inicio: dia(0, 9), fim: dia(2, 9) };
    expect(resumoSessao(s).minutos).toBe(60);
  });
  it('versão 10 → 11: nada muda além da versão, e as placas continuam placas', () => {
    const antigo = { ...estadoDe(PERSONAS.bruno), versao: 10, historico: [sessao(0, [{ exId: 'cadeira-extensora', series: [placa(45)] }])] };
    const r = migrar(antigo);
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado).toEqual({ ...antigo, versao: VERSAO_ESTADO });
  });
});
