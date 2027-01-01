import { describe, expect, it } from 'vitest';
import { lerContexto, linkDoGuiaSolto, voltaSolta } from '../../src/features/guia/link';

// O guia aberto fora do treino (visual novo, parte B) volta para onde a pessoa estava, inclusive a origem da evolução.
const params = (link: string) => new URL(link, 'https://x.test').searchParams;

describe('a volta do guia aberto fora do treino', () => {
  it('da aba Exercícios e da evolução, com a origem da evolução junto', () => {
    expect(voltaSolta(params(linkDoGuiaSolto('sup', 'exercicios', 'supino-reto')))).toMatchObject({ para: '/exercicios' });
    expect(voltaSolta(params(linkDoGuiaSolto('sup', 'evolucao', 'supino-reto')))).toMatchObject({ para: '/evolucao/supino-reto' });
    expect(voltaSolta(params(linkDoGuiaSolto('sup', 'evolucao', 'supino-reto', true)))).toMatchObject({ para: '/evolucao/supino-reto?de=programa' });
  });
  it('não se confunde com o guia do treino nem com o catálogo', () => {
    expect(lerContexto(params(linkDoGuiaSolto('sup', 'evolucao', 'supino-reto', true)))).toBeNull();
    expect(voltaSolta(new URLSearchParams())).toBeNull();
    expect(voltaSolta(params('/guia/sup?de=treino&dia=a&ex=supino-reto'))).toBeNull();
  });
});
