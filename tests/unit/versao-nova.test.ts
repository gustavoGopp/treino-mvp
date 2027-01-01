import { describe, expect, it } from 'vitest';
import { podeTrocarDeVersao } from '../../src/features/app/VersaoNova';

describe('a versão nova espera a hora certa', () => {
  const base = { treinoAberto: false, folhaAberta: false };
  it('entra no início, no programa e na semana', () => {
    for (const caminho of ['/', '/programa', '/semana']) expect(podeTrocarDeVersao({ ...base, caminho })).toBe(true);
  });
  it('não entra com treino aberto, com uma folha aberta nem numa tela que se preenche', () => {
    expect(podeTrocarDeVersao({ ...base, treinoAberto: true, caminho: '/programa' })).toBe(false);
    expect(podeTrocarDeVersao({ ...base, folhaAberta: true, caminho: '/programa' })).toBe(false);
    for (const caminho of ['/treino', '/resumo', '/dados', '/rotina']) expect(podeTrocarDeVersao({ ...base, caminho })).toBe(false);
  });
});
