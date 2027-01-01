import { expect, test } from './base';

// Redesign (06/11/2026): a letra vem do próprio app, sem pedido a outro endereço (docs/revisoes/redesign/agente-5-cor.md).
// Antes eram 3 pedidos ao Google Fonts por visita (docs/revisoes/redesign/medidas.md).
// Ficha de treino (01/01/2027): Gabarito nos títulos e nos números, Figtree no texto, servidas do mesmo jeito.
test('as letras Gabarito e Figtree carregam do próprio app, sem pedido externo', async ({ page, baseURL }) => {
  const externos: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL!) && !r.url().startsWith('data:')) externos.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const carregada = await page.evaluate(async () => {
    await document.fonts.ready;
    for (const letra of ['Gabarito', 'Figtree']) await document.fonts.load(`700 17px "${letra}"`, 'Série 12 kg ç ã é');
    const prontas: string[] = [];
    document.fonts.forEach((f) => {
      if (f.status === 'loaded') prontas.push(f.family.replace(/"/g, ''));
    });
    return [...new Set(prontas)].sort();
  });
  expect(carregada, 'as letras do app carregaram').toEqual(['Figtree', 'Gabarito']);
  expect(externos, 'pedidos a outros endereços').toEqual([]);
});
