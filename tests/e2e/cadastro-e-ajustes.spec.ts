import { expect, test } from './base';
import { ana, marcarItem, verOTreino } from './jornada';

// Visual novo, parte C (01/01/2027): o cadastro, "Ajustes" em blocos e "O que evitar" desenhado.

test('o fim do cadastro diz o que foi montado, e leva ao treino de hoje', async ({ page }) => {
  await ana(page);
  await page.goto('/pronto');
  await expect(page.getByText(/^3 treinos por semana, de \d+ a \d+ min cada, com prioridade em pernas e glúteos\.$/)).toBeVisible();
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
  // o que saiu fica ali, desmarcado, para desfazer um toque errado; some ao trocar de filtro
  await expect(marcados.getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Marcados (1)' }).click();
  await expect(marcados.getByRole('listitem')).toHaveCount(1);
});

test('equipamento, item por item: marcar o primeiro não troca a grade', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/inventario');
  for (const item of ['Halteres fixos', 'Banco reto']) await marcarItem(page, item, false);
  await page.getByRole('button', { name: 'Corpo livre' }).click();
  const grade = page.getByRole('list', { name: 'Halteres e anilhas' });
  await expect(grade).toBeVisible();
  await grade.getByLabel('Halteres fixos', { exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(grade.getByLabel('Halteres de montar', { exact: true })).toBeVisible();
});

test('com um treino aberto, o fim do cadastro não mostra o programa antigo como se fosse o novo', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar/ }).click();
  await page.goto('/pronto');
  await expect(page.getByRole('heading', { name: 'Seu treino está pronto' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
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
