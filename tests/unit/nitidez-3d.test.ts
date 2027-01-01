import { describe, expect, it } from 'vitest';
import { medidorDeLentidao, pontosPorNivel } from '../../src/engine/tresd/nitidez';

describe('nitidez da pessoa em 3D', () => {
  it('começa na resolução da tela, até 3 pontos por ponto', () => {
    expect([1, 1.5, 2, 2.625, 3, 4].map((d) => pontosPorNivel(d, 0))).toEqual([1, 1.5, 2, 2.625, 3, 3]);
  });
  it('cada degrau tira pontos em toda tela com mais de 1, e o último é 1', () => {
    for (const d of [1.5, 2, 2.625, 3, 4]) {
      expect(pontosPorNivel(d, 1)).toBeLessThan(pontosPorNivel(d, 0));
      expect(pontosPorNivel(d, 2)).toBe(1);
    }
    expect([0, 1, 2].map((n) => pontosPorNivel(1, n))).toEqual([1, 1, 1]);
  });
  const quedas = (dts: number[]) => {
    const medir = medidorDeLentidao();
    return dts.filter((dt) => medir(dt)).length;
  };
  it('o engasgo de abrir a tela não baixa a nitidez, nem o modo de economia, com 30 quadros por segundo', () => {
    expect(quedas([...Array<number>(12).fill(0.1), ...Array<number>(300).fill(0.016)])).toBe(0);
    expect(quedas(Array<number>(300).fill(0.033))).toBe(0);
  });
  it('a lentidão que dura baixa: toda lenta em 20 quadros, e metade lenta em até 45', () => {
    expect(quedas(Array<number>(20).fill(0.1))).toBe(1);
    expect(quedas(Array.from({ length: 45 }, (_, i) => (i % 2 ? 0.06 : 0.016)))).toBe(1);
  });
});
