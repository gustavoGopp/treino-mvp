import { expect, test } from './base';
import { ana } from './jornada';
import { semToquePequeno } from './toque';

// A aba Exercícios (visual novo, parte B): todos os exercícios do app, com busca e grupo muscular, e a volta do guia ao
// mesmo lugar da lista.
test('busca sem acento, filtra pelo grupo, abre o guia e volta ao mesmo lugar', async ({ page }) => {
  await ana(page);
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Exercícios' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Exercícios' })).toBeVisible();
  const lista = page.locator('.lista-de-exercicios li');
  await expect(lista).toHaveCount(171);
  await expect(page.getByText('171 exercícios', { exact: true })).toBeVisible();
  // só as linhas perto da tela pedem o desenho: são 171
  expect(await page.locator('.lista-de-exercicios .miniatura :is(svg, img)').count()).toBeLessThan(40);
  await expect(page.getByText(/, no seu programa$/).first()).toBeVisible();
  await semToquePequeno(page);

  const busca = page.getByRole('searchbox', { name: 'Buscar exercício' });
  await busca.fill('elevacao lateral');
  await expect(lista.first()).toContainText(/Elevação lateral/);
  await busca.fill('zzz');
  await expect(page.getByText('Nenhum exercício com esse nome.')).toBeVisible();
  await busca.fill('');

  await page.getByRole('button', { name: 'Costas', exact: true }).click();
  const deCostas = await lista.count();
  expect(deCostas).toBeGreaterThan(5);
  expect(deCostas).toBeLessThan(171);
  const ultimo = lista.nth(deCostas - 1);
  await ultimo.scrollIntoViewIfNeeded();
  const nome = (await ultimo.locator('b').innerText()).trim();
  const altura = await page.evaluate(() => window.scrollY);
  expect(altura).toBeGreaterThan(200);
  await ultimo.getByRole('link').click();
  await expect(page).toHaveURL(/\/guia\//);
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport(); // o guia abre do começo, e não na altura da lista
  // as setas do guia não perdem o caminho de volta
  await page.getByRole('button', { name: 'Próximo exercício' }).click();
  await page.getByRole('link', { name: 'Voltar aos exercícios' }).click();
  await expect(lista).toHaveCount(deCostas);
  await expect(page.getByRole('button', { name: 'Costas', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(nome, { exact: true })).toBeInViewport();
  // e esse lugar vale uma volta só: pela barra de baixo, a lista começa do alto
  await page.evaluate(() => window.scrollTo(0, 0));
  const barra = page.getByRole('navigation', { name: 'Seções' });
  await barra.getByRole('link', { name: 'Semana' }).click();
  await expect(page).toHaveURL(/\/semana$/);
  await barra.getByRole('link', { name: 'Exercícios' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Exercícios' })).toBeInViewport();
});

test('sem programa, a lista leva ao começo', async ({ page }) => {
  await page.goto('/exercicios');
  await expect(page.getByRole('button', { name: 'Começar', exact: true })).toBeVisible();
});
