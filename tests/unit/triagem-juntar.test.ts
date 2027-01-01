import { describe, expect, it } from 'vitest';
import { avaliarTriagem, respostasNenhuma, type Triagem } from '../../src/domain/triagem';
import { triagemMaisCautelosa } from '../../src/domain/triagem/juntar';

const t = (sins: string[] = [], resto: Partial<Triagem> = {}): Triagem => ({ respostas: { ...respostasNenhuma(), ...Object.fromEntries(sins.map((s) => [s, true])) }, ...resto });
const ok = { controlada: 'sim', restricao: false } as const;

describe('triagemMaisCautelosa', () => {
  const casos: Triagem[] = [
    t(),
    t(['peito']),
    t(['coracao'], { liberacaoConfirmada: true }),
    t(['osteoarticular'], { dores: [{ articulacao: 'ombro', nota: 7 }] }),
    t(['osteoarticular'], { dores: [{ articulacao: 'joelho' }, { articulacao: 'ombro', nota: 2 }] }),
    t([], { pressao: ok }),
    t(['medicamento'], { pressao: { ...ok, soRemedioDaPressao: true } }),
    t(['medicamento'], { pressao: { controlada: 'nao-sei', restricao: true, soRemedioDaPressao: false } }),
    t(['medicamento']),
  ];
  it('nunca fica menos cautelosa que nenhuma das duas, e a ordem não importa', () => {
    for (const a of casos)
      for (const b of casos) {
        const r = avaliarTriagem(triagemMaisCautelosa(a, b));
        expect(r).toEqual(avaliarTriagem(triagemMaisCautelosa(b, a)));
        for (const x of [a, b].map(avaliarTriagem)) {
          if (x.bloqueado) expect(r.bloqueado).toBe(true);
          else if (!r.bloqueado) expect(r.regioesExcluidas).toEqual(expect.arrayContaining(x.regioesExcluidas));
          if (x.cuidadosPressao && !r.bloqueado) expect(r.cuidadosPressao).toBe(true);
        }
      }
  });
  it('a mesma triagem nas duas não muda nada', () => {
    for (const a of casos) expect(avaliarTriagem(triagemMaisCautelosa(a, a))).toEqual(avaliarTriagem(a));
  });
  it('a liberação só vale se as duas com algum "sim" a têm; fica a data mais antiga', () => {
    const a = { ...t(['coracao'], { liberacaoConfirmada: true }), liberacaoConfirmadaEm: '2026-12-10T00:00:00.000Z' };
    const b = { ...a, liberacaoConfirmadaEm: '2026-12-01T00:00:00.000Z' };
    expect(triagemMaisCautelosa(a, b).liberacaoConfirmadaEm).toBe(b.liberacaoConfirmadaEm);
    expect(triagemMaisCautelosa(a, t(['coracao'])).liberacaoConfirmada).toBeUndefined();
  });
});
