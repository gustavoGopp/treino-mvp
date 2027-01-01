import { describe, expect, it } from 'vitest';
import { itensDoTreino, duplaDe, motivoSeparado, parDe, proximoIndice, rodadaDe, ultimaFeita, vezDe, aposSerie, type SoltosDaDupla } from '../../src/domain/sessao/dupla';
import type { SerieRegistrada } from '../../src/domain/progressao';
import type { Sessao } from '../../src/domain/sessao';
import { bruno } from '../personas';
import { estadoDe, POR_ID } from './apoio-treino';

// A dupla conduzida (tempo.superserie; docs/revisoes/dupla-conduzida, aprovada pelo Gustavo em 31/12/2026): faz um, faz o
// outro e só então descansa. O Bruno (fictício), com 45 minutos, abre o Superior A com o supino (4 séries) e a puxada (3).

const programa = estadoDe({ ...bruno, perfil: { ...bruno.perfil, minutosSessao: 45 } }).programa!.programa;
const dia = programa.dias.find((d) => d.nome === 'Superior A')!;
const [A, B] = [dia.exercicios[0]!, dia.exercicios[1]!];
const serie: SerieRegistrada = { carga: { tipo: 'kg', kg: 10 }, reps: 8, rir: 2 };
type Feito = Sessao['exercicios'][number];
const feitos = (n: number[], muda: (l: Feito[]) => Feito[] = (l) => l) =>
  itensDoTreino(muda(dia.exercicios.map((x, i) => ({ exId: x.exId, series: Array.from({ length: n[i] ?? 0 }, () => serie) }))), dia.exercicios);
const NENHUM: SoltosDaDupla = { separados: [], pulados: [] };
const sempreFez = { jaFez: () => true, soltos: NENHUM };

describe('tempo.superserie: a tela conduz a dupla', () => {
  it('o caso usado aqui é uma dupla com séries diferentes', () => {
    expect(A.supersetCom).toBe(B.exId);
    expect([A.series, B.series]).toEqual([4, 3]);
  });

  it('a ordem de um treino inteiro: um, o outro, descanso; a série que sobra vai sozinha, com o descanso dela', () => {
    const n = [0, 0];
    const passos: string[] = [];
    let i = vezDe(feitos(n), [0, 1]);
    for (let k = 0; k < 7; k++) {
      n[i]!++;
      const r = aposSerie(feitos(n), [0, 1], i);
      passos.push(`${i === 0 ? 'A' : 'B'}${n[i]}${r.descanso === null ? '' : ` descansa ${r.descanso}`}`);
      i = r.indice;
    }
    expect(passos).toEqual(['A1', 'B1 descansa 105', 'A2', 'B2 descansa 105', 'A3', 'B3 descansa 105', 'A4 descansa 105']);
    expect(n).toEqual([4, 3]);
  });

  it('o descanso é o maior dos dois quando a rodada fecha, e o próprio quando a série é sozinha', () => {
    const curto = feitos([1, 1]).map((t, k) => (k === 1 ? { ...t, x: { ...t.x, descansoSeg: 60 } } : t));
    expect(aposSerie(curto, [0, 1], 1).descanso).toBe(105);
    const sobraDoCurto = feitos([2, 3]).map((t, k) => (k === 0 ? { ...t, x: { ...t.x, series: 2 } } : k === 1 ? { ...t, x: { ...t.x, descansoSeg: 60 } } : t));
    expect(aposSerie(sobraDoCurto, [0, 1], 1).descanso).toBe(60);
  });

  it('a rodada conta pelo exercício mais curto; na série que sobra não há rodada', () => {
    expect(rodadaDe(feitos([0, 0]), [0, 1])).toEqual({ n: 1, de: 3 });
    expect(rodadaDe(feitos([1, 0]), [0, 1])).toEqual({ n: 1, de: 3 });
    expect(rodadaDe(feitos([2, 2]), [0, 1])).toEqual({ n: 3, de: 3 });
    expect(rodadaDe(feitos([3, 3]), [0, 1])).toBeNull();
  });

  it('ao reabrir no meio da rodada, a vez é do exercício que falta nela', () => {
    expect(vezDe(feitos([1, 0]), [0, 1])).toBe(1);
    expect(vezDe(feitos([1, 1]), [0, 1])).toBe(0);
    expect(vezDe(feitos([3, 3]), [0, 1])).toBe(0);
    expect(vezDe(feitos([4, 2]), [0, 1])).toBe(1);
  });

  it('"Desfazer a última série" acha a última feita da dupla, e não a do exercício aberto', () => {
    expect(ultimaFeita(feitos([1, 0]), [0, 1])).toBe(0);
    expect(ultimaFeita(feitos([1, 1]), [0, 1])).toBe(1);
    expect(ultimaFeita(feitos([4, 3]), [0, 1])).toBe(0);
    expect(ultimaFeita(feitos([0, 0]), [0, 1])).toBeNull();
    // fora da ordem da lista, vale a ordem em que as séries foram salvas; a de outro exercício não conta
    const [a, b, c] = feitos([]).map((t) => t.feito.exId) as [string, string, string];
    expect(ultimaFeita(feitos([1, 1]), [0, 1], [b, a])).toBe(0);
    expect(ultimaFeita(feitos([1, 1]), [0, 1], [b, a, c])).toBe(0);
    expect(ultimaFeita(feitos([0, 1]), [0, 1], [a])).toBe(1);
  });

  it('os dois lados acham o mesmo par, e quem não tem dupla não acha nenhum', () => {
    const t = feitos([]);
    expect([parDe(t, 0), parDe(t, 1), parDe(t, 2)]).toEqual([1, 0, null]);
    expect(duplaDe(t, 0, sempreFez)).toEqual([0, 1]);
    expect(duplaDe(t, 1, sempreFez)).toEqual([0, 1]);
  });
});

describe('quando os dois vão separados', () => {
  it('regra A: quem nunca fez um dos dois faz um de cada vez no treino inteiro', () => {
    const t = feitos([1, 0]);
    expect(duplaDe(t, 0, { ...sempreFez, jaFez: (id) => id !== B.exId })).toBeNull();
    expect(motivoSeparado(t, 0, { ...sempreFez, jaFez: (id) => id !== B.exId })).toBe('primeira-vez');
    expect(motivoSeparado(t, 0, sempreFez)).toBeNull();
  });
  it('"Fazer separado" vale para os dois, comece por onde começar', () => {
    const o = { ...sempreFez, soltos: { ...NENHUM, separados: [B.exId] } };
    expect([duplaDe(feitos([]), 0, o), duplaDe(feitos([]), 1, o)]).toEqual([null, null]);
    expect(motivoSeparado(feitos([]), 0, o)).toBe('escolha');
  });
  it('separados: ao terminar um, vem o outro; ao terminar os dois, vem o exercício depois da dupla', () => {
    expect(proximoIndice(feitos([4, 0]), 0, NENHUM)).toBe(1);
    expect(proximoIndice(feitos([1, 3]), 1, NENHUM)).toBe(0);
    expect(proximoIndice(feitos([4, 3]), 0, NENHUM)).toBe(2);
    expect(proximoIndice(feitos([4, 3]), 1, NENHUM)).toBe(2);
  });
  it('o que parou por segurança noutro treino e foi pulado hoje não é dado como "ficou faltando"', () => {
    const t = feitos([0, 3, 4, 4, 4, 4, 4, 4]);
    const fim = t.length - 1;
    expect(proximoIndice(t, fim, NENHUM)).toBe(0);
    expect(proximoIndice(t, fim, NENHUM, (y) => y === t[0])).not.toBe(0);
  });
  it('pulou um: o outro segue sozinho, e a tela não volta para o pulado', () => {
    const soltos = { ...NENHUM, pulados: [A.exId] };
    expect(duplaDe(feitos([1, 0]), 1, { ...sempreFez, soltos })).toBeNull();
    expect(proximoIndice(feitos([1, 0]), 0, soltos)).toBe(1);
    expect(proximoIndice(feitos([1, 3]), 1, soltos)).toBe(2);
  });
  it('um encerrado por dor: o outro segue sozinho, mesmo se o que ficou é o 1º', () => {
    const t = feitos([1, 1], (l) => l.map((x, i) => (i === 1 ? { ...x, interrompido: true } : x)));
    expect(duplaDe(t, 0, sempreFez)).toBeNull();
    expect(proximoIndice(t, 1, NENHUM)).toBe(0);
    expect(proximoIndice(feitos([4, 1], (l) => l.map((x, i) => (i === 1 ? { ...x, interrompido: true } : x))), 0, NENHUM)).toBe(2);
  });
  const tudo = dia.exercicios.map((x) => x.series);
  it('com tudo feito não há próximo', () => {
    const t = feitos(tudo);
    expect(proximoIndice(t, t.length - 1, NENHUM)).toBeNull();
  });
  it('no fim da lista, o próximo é o que ficou para trás; os já feitos no caminho são saltados', () => {
    const faltaO3 = feitos(tudo.map((n, k) => (k === 2 ? 0 : n)));
    expect(proximoIndice(faltaO3, faltaO3.length - 1, NENHUM)).toBe(2);
    expect(proximoIndice(faltaO3, 2, NENHUM)).toBeNull();
    const faltamDois = feitos(tudo.map((n, k) => (k === 2 || k === 4 ? 0 : n)));
    expect(proximoIndice(faltamDois, 2, NENHUM)).toBe(4);
  });
});

describe('a troca pela alternativa', () => {
  const trocar = (i: number, alt: string, guarda: boolean) => (l: Feito[]) => {
    const nova: Feito = { exId: alt, noLugarDe: l[i]!.exId, series: [] };
    return guarda ? [...l.slice(0, i + 1), nova, ...l.slice(i + 1)] : l.map((x, k) => (k === i ? nova : x));
  };
  const musculos = (id: string) => POR_ID[id]!.musculos.primarios;
  const altDaPuxada = B.alternativas.find((a) => !musculos(a).some((m) => musculos(A.exId).includes(m)))!;

  it('a alternativa entra na dupla', () => {
    expect(duplaDe(feitos([], trocar(1, altDaPuxada, false)), 0, sempreFez)).toEqual([0, 1]);
  });
  it('se o que saiu já tinha série, ele fica na lista e a dupla passa por cima dele', () => {
    const t = feitos([1, 1], trocar(1, altDaPuxada, true));
    expect(duplaDe(t, 0, sempreFez)).toEqual([0, 2]);
    expect(parDe(t, 1)).toBeNull();
    expect(proximoIndice(feitos([4, 1], trocar(1, altDaPuxada, true)), 0, { ...NENHUM, pulados: [altDaPuxada] })).toBe(3);
  });
  it('se a alternativa treina o mesmo músculo do outro, ficam separados', () => {
    const doPeito = Object.keys(POR_ID).find((id) => id !== A.exId && musculos(id).includes('peito'))!;
    const t = feitos([], trocar(1, doPeito, false));
    expect(duplaDe(t, 0, sempreFez)).toBeNull();
    expect(motivoSeparado(t, 0, sempreFez)).toBe('mesmo-musculo');
  });
});

describe('programa antigo, com o par longe na lista', () => {
  it('não vira dupla: os dois vão separados, na ordem da lista', () => {
    const [a, b, ...resto] = dia.exercicios;
    const lista = [a!, resto[0]!, b!, ...resto.slice(1)];
    const t = itensDoTreino(lista.map((x) => ({ exId: x.exId, series: [] })), lista);
    expect(parDe(t, 0)).toBeNull();
    expect(proximoIndice(t, 0, NENHUM)).toBe(1);
  });
});
