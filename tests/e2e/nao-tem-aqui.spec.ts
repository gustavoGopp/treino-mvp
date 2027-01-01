import { expect, test, type Page } from './base';
import { semPassarDaMargem, criterios } from './criterios';
import { abrirExercicio, abrirTrocar, ana, fizASerie, folhaPronta, listaDoTreino, marcarItem, pesoSeFaltar, seguirDoDescanso } from './jornada';

// "Não tem nesta academia" (pedido do Gustavo, 01/01/2027): marcar o aparelho que falta ajusta todos os treinos, antes e
// durante o treino, com a volta num toque. Persona fictícia Ana.

const print = async (page: Page, nome: string) => {
  if (process.env.PRINTS) await page.screenshot({ path: `reports/falta-${nome}.png` });
};
const botao = (page: Page) => page.getByRole('button', { name: /^Não tem nesta academia/ });
const folha = (page: Page) => page.getByRole('dialog', { name: /^(Sem |O que não tem)/ });
const GOBLET = 'Agachamento goblet';
const nomes = (page: Page) => page.locator('.cartoes-ex li').evaluateAll((l) => l.map((x) => x.textContent ?? ''));

/** Diz o que falta (se o exercício usa mais de um aparelho) e devolve a lista do que muda. */
async function dizerQueFalta(page: Page, item: RegExp) {
  await folhaPronta(page);
  const qual = folha(page).getByRole('button', { name: item });
  if (await page.getByRole('dialog', { name: 'O que não tem aqui?' }).isVisible()) await qual.click();
  await expect(folha(page)).toHaveAccessibleName(/^Sem /);
  return folha(page).getByRole('list', { name: 'O que muda nos treinos' });
}

test('antes do treino: marcar que não tem muda todos os treinos, e Desfazer volta', async ({ page }) => {
  await ana(page, { equipamentoExtra: async (p) => void (await marcarItem(p, 'Leg press')) });
  const antes = await nomes(page);
  await abrirExercicio(page, /Leg press/);
  await print(page, '1-folha');
  await botao(page).click();
  // um aparelho só: não há o que perguntar
  const muda = await dizerQueFalta(page, /^nenhum$/);
  await expect(muda.getByRole('listitem').first()).toContainText('leg press vira');
  await print(page, '2-muda');
  await criterios(page);
  await folha(page).getByRole('button', { name: 'Ajustar os treinos' }).click();
  await expect(folha(page)).toHaveCount(0);
  await expect(page.getByText('Treinos ajustados.')).toBeVisible();
  expect((await nomes(page)).join()).not.toContain('Leg press');
  await print(page, '3-depois');
  // o programa não é montado de novo, e o app não insiste nisso
  await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  expect(await nomes(page)).toEqual(antes);
});

test('fica guardado, aparece em Meus locais, e marcar de novo devolve o exercício', async ({ page }) => {
  await ana(page);
  const antes = await nomes(page);
  await abrirExercicio(page, /Supino reto com halteres/);
  await botao(page).click();
  await dizerQueFalta(page, /^Banco reto/);
  await folha(page).getByRole('button', { name: 'Ajustar os treinos' }).click();
  await expect(page.getByText('Treinos ajustados.')).toBeVisible();
  const depois = await nomes(page);
  await page.reload();
  await expect.poll(() => nomes(page)).toEqual(depois);
  await page.goto('/locais');
  await expect(page.getByText(/Você marcou que não tem: banco reto/)).toBeVisible();
  await page.getByRole('link', { name: 'Editar Meu local' }).click();
  await expect(page.getByRole('heading', { name: 'Editar: Meu local' })).toBeVisible();
  const busca = page.getByRole('searchbox');
  if (await busca.count()) await busca.fill('banco reto');
  const item = page.getByRole('checkbox', { name: /^Banco reto/ });
  await expect(item).not.toBeChecked();
  await item.check();
  await page.getByRole('button', { name: 'Salvar local' }).click();
  await expect(page.getByText(/Você marcou que não tem/)).toHaveCount(0);
  await page.goto('/programa');
  await expect.poll(() => nomes(page)).toEqual(antes);
});

test('durante o treino: o exercício troca, Desfazer volta, e a série feita não se perde', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  const titulo = page.locator('.ex-sessao h1');
  await expect(titulo).toBeVisible();
  const original = (await titulo.textContent())!;
  await abrirTrocar(page);
  await print(page, '4-treino');
  await botao(page).click();
  await print(page, '5-qual');
  await dizerQueFalta(page, /^(Banco regulável|Halteres|Banco)/);
  await folha(page).getByRole('button', { name: 'Ajustar os treinos' }).click();
  await expect(folha(page)).toHaveCount(0);
  await expect(titulo).not.toHaveText(original);
  await print(page, '6-treino-depois');
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(titulo).toHaveText(original);
  // com uma série feita, ela continua na lista do treino, e o substituto entra depois
  await pesoSeFaltar(page, { index: 6 });
  await fizASerie(page);
  await seguirDoDescanso(page).click();
  await abrirTrocar(page);
  await botao(page).click();
  await dizerQueFalta(page, /^Halteres/);
  await folha(page).getByRole('button', { name: 'Ajustar os treinos' }).click();
  await expect(titulo).not.toHaveText(original);
  const lista = await listaDoTreino(page);
  await expect(lista).toContainText(original);
});

test('no zoom de 200%, a folha cabe na margem', async ({ page }) => {
  await ana(page);
  await page.setViewportSize({ width: 206, height: 420 });
  await abrirExercicio(page, new RegExp(GOBLET));
  await botao(page).click();
  await dizerQueFalta(page, /^Halteres/);
  await criterios(page);
  await print(page, '7-zoom');
  await semPassarDaMargem(page, {});
});
