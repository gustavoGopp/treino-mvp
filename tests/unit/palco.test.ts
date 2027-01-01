import { describe, expect, it } from 'vitest';
import { exerciciosPrevistos } from '../../src/domain/regras';
import { palcoDaRota } from '../../src/features/app/palco';
import { cenaDoLugar } from '../../src/features/onboarding/lugares';

// O começo do app (01/01/2027; docs/revisoes/abertura/README.md): o que decide a cor, a cena e a previsão de exercícios.
describe('a cor do começo do app, por endereço', () => {
  it('o cadastro é escuro e o fim dele é verde', () => {
    for (const r of ['triagem', 'nivel', 'rotina', 'inventario']) expect(palcoDaRota(`/comecar/${r}`, '')).toBe('noite');
    expect(palcoDaRota('/locais/novo', '?de=cadastro')).toBe('noite');
    expect(palcoDaRota('/pronto', '')).toBe('dia');
  });
  it('as mesmas telas abertas por Ajustes, e a abertura de quem já tem programa, seguem a cor de sempre', () => {
    expect(palcoDaRota('/comecar/rotina', '?de=dados')).toBeUndefined();
    expect(palcoDaRota('/locais/novo', '')).toBeUndefined();
    for (const r of ['/', '/programa', '/comecar/restricoes', '/dados', '/treino']) expect(palcoDaRota(r, '')).toBeUndefined();
  });
});

describe('a cena do lugar', () => {
  it('segue o lugar mais parecido com o que foi marcado', () => {
    expect(cenaDoLugar(undefined)).toBe('corpo');
    expect(cenaDoLugar({})).toBe('corpo');
    expect(cenaDoLugar({ leg_press: {} } as never)).toBe('academia');
    expect(cenaDoLugar({ multifuncional: {} } as never)).toBe('condominio');
    expect(cenaDoLugar({ banco_reto: {} } as never)).toBe('casa');
  });
});

describe('"Cerca de N exercícios por treino", no cadastro (tempo.exercicios-do-iniciante)', () => {
  it('conta o limite do iniciante de 3 dias, e só nele', () => {
    expect(exerciciosPrevistos('iniciante', 3, 60)).toBe(6);
    expect(exerciciosPrevistos('intermediario', 3, 60)).toBe(exerciciosPrevistos('iniciante', 4, 60));
    expect(exerciciosPrevistos('intermediario', 3, 60)).toBeGreaterThan(6);
    expect(exerciciosPrevistos('iniciante', 3, 75)).toBeGreaterThan(6);
  });
});
