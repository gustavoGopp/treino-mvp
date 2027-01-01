import { expect, test } from './base';
import { ana, marcarItem, verOTreino } from './jornada';

// Visual novo, parte C (01/01/2027): o cadastro, "Ajustes" em blocos e "O que evitar" desenhado.

test('o fim do cadastro mostra o corpo e os dias, e leva ao treino de hoje', async ({ page }) => {
  await ana(page);
  await page.goto('/pronto');
  await expect(page.getByText('3 treinos por semana')).toBeVisible();
  await expect(page.locator('.pronto li')).toHaveCount(3);
  await verOTreino(page);
});

test('sem programa, "Seu treino está pronto" não abre', async ({ page }) => {
  await page.goto('/pronto');
  await expect(page.getByRole('heading', { name: 'Seu treino está pronto' })).toHaveCount(0);
});

test('Ajustes: cada bloco mostra a escolha de hoje e abre na pergunta dela', async ({ page }) => {
  await ana(page);
  const abre = async (bloco: RegExp, pergunta: RegExp) => {
    await page.goto('/dados');
    await page.getByRole('list', { name: 'Meu plano' }).getByRole('link', { name: bloco }).click();
    await expect(page.getByRole('heading', { name: pergunta }).or(page.getByRole('group', { name: pergunta })).first()).toBeInViewport();
  };
  await abre(/3 dias/, /Quantos dias/);
  await abre(/45 min/, /Quantos minutos/);
  await abre(/Ganhar músculo/, /O que você quer agora/);
  await abre(/Divisão e foco/, /Priorizar algum grupo/);
  await abre(/O que evitar/, /O que evitar/);
  await abre(/Meus locais/, /Meus locais/);
});

test('equipamento: o que a pessoa tem fica no filtro "Marcados", e tocar de novo tira', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/inventario');
  const marcados = page.getByRole('list', { name: 'Marcados' });
  await expect(marcados.getByRole('listitem')).toHaveCount(2);
  await marcarItem(page, 'Banco reto', false);
  await expect(marcados.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Marcados (1)' })).toBeVisible();
});

test('o que evitar: o aparelho marcado sai do programa, e Ajustes conta o que foi marcado', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/restricoes');
  await page.getByRole('group', { name: 'Aparelhos' }).getByLabel('Banco reto').check();
  await page.getByRole('button', { name: 'Salvar e gerar o programa' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  await expect(page.getByText('Supino reto com halteres')).toHaveCount(0);
  await page.goto('/dados');
  await expect(page.getByRole('link', { name: /^O que evitar/ })).not.toContainText('Nada marcado');
});
