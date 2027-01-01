import { expect, test } from './base';
import { abrirExercicio, ana, escolherPeso, esperaPeso, fizASerie, folhaPronta, irAoExercicio, listaDoTreino, responderReserva, seguirDoDescanso } from './jornada';
import { semToquePequeno } from './toque';

// A lista do treino e a troca (registro.treino-feito; docs/revisoes/visual-novo). Persona fictícia Ana, Corpo todo A.
const GOBLET = 'Agachamento goblet com calcanhar elevado';
const SUPINO = 'Supino reto com halteres';
const PONTE = 'Ponte de glúteo com halter';

test('antes de começar: fazer primeiro, não fazer hoje e trocar só hoje; o treino sai assim, e o programa não muda', async ({ page }) => {
  await ana(page);
  const nomes = page.getByRole('tabpanel').locator('.cartoes-ex .cartao-ex-corpo b');
  const doPrograma = await nomes.allTextContents();
  expect(doPrograma.slice(0, 2)).toEqual([GOBLET, SUPINO]);

  await (await abrirExercicio(page, SUPINO)).getByRole('button', { name: 'Fazer primeiro' }).click();
  await expect(nomes.first()).toHaveText(SUPINO);
  await (await abrirExercicio(page, PONTE)).getByRole('button', { name: 'Não fazer hoje' }).click();
  await expect(nomes).toHaveCount(doPrograma.length - 1);
  const folha = await abrirExercicio(page, GOBLET);
  await semToquePequeno(page);
  const outra = folha.locator('.opcoes-de-troca li > button').first();
  const alternativa = (await outra.locator('b').textContent())!;
  await outra.click();
  await expect(nomes.nth(1)).toHaveText(alternativa);
  // o que se muda vale hoje, também depois de recarregar
  await page.reload();
  await expect(nomes.nth(1)).toHaveText(alternativa);

  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  const lista = (await listaDoTreino(page)).getByRole('listitem').locator('b');
  await expect(lista).toHaveText([SUPINO, alternativa, ...doPrograma.slice(3)]);
  await page.keyboard.press('Escape');
  // outro dia da semana segue como era
  await page.goto('/programa');
  await expect(page.getByRole('link', { name: 'Continuar o treino em andamento' })).toBeVisible();
});

test('"Voltar ao do programa" desfaz o que se mudou hoje', async ({ page }) => {
  await ana(page);
  const nomes = page.getByRole('tabpanel').locator('.cartoes-ex .cartao-ex-corpo b');
  const doPrograma = await nomes.allTextContents();
  await (await abrirExercicio(page, PONTE)).getByRole('button', { name: 'Não fazer hoje' }).click();
  await expect(nomes).toHaveCount(doPrograma.length - 1);
  await page.getByRole('button', { name: 'Voltar ao do programa' }).click();
  await expect(nomes).toHaveText(doPrograma);
});

test('aparelho ocupado: o exercício vai para o fim da lista, com o que já foi feito, e conta como falta', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await escolherPeso(page, '8');
  await fizASerie(page);
  await seguirDoDescanso(page).click();
  await page.getByRole('button', { name: 'Trocar', exact: true }).click();
  await folhaPronta(page);
  await page.getByRole('button', { name: /Deixar para o fim/ }).click();
  await expect(page.getByRole('heading', { name: SUPINO, level: 1 })).toBeVisible();
  const folha = await listaDoTreino(page);
  await expect(folha.getByRole('listitem').last()).toContainText(GOBLET);
  await expect(folha.getByRole('listitem').last()).toContainText(/1 de \d séries/);
  await page.keyboard.press('Escape');
  await irAoExercicio(page, 6);
  await expect(page.getByRole('heading', { name: GOBLET, level: 1 })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('8 kg × 8');
});

test('a resposta do descanso acerta o peso da próxima; em branco, ele fica; mudado à mão, não é mexido', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await escolherPeso(page, '8');
  await page.getByRole('button', { name: 'Fiz a série' }).click();
  const mudar = page.getByRole('button', { name: /^Mudar o peso da próxima série/ });
  await expect(mudar).toContainText('8 kg');
  // não sobrou nenhuma: a próxima vem mais leve
  await responderReserva(page, '0');
  await expect(mudar).not.toContainText('8 kg');
  // tocar de novo na marcada deixa em branco
  await page.getByRole('radio', { name: '0', exact: true }).click();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(mudar).toContainText('8 kg');
  // a pessoa escolhe o peso da próxima: a resposta não mexe mais nele
  await mudar.click();
  await folhaPronta(page);
  await page.getByRole('group', { name: 'Pesos' }).getByRole('button', { name: '9 kg', exact: true }).click();
  await responderReserva(page, '0');
  await expect(mudar).toContainText('9 kg');
  await seguirDoDescanso(page).click();
  await esperaPeso(page, '9');
});

test('as cores da tela: escuras por escolha, guardadas, e de volta às do celular', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await ana(page);
  const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const claro = await fundo();
  await page.goto('/dados');
  const escolher = async (nome: string) => {
    await page.getByRole('button', { name: /^Cores da tela/ }).click();
    await folhaPronta(page);
    await page.getByRole('dialog', { name: 'Cores da tela' }).getByText(nome, { exact: true }).click();
  };
  await escolher('Escuras');
  await expect.poll(fundo).not.toBe(claro);
  await page.reload();
  expect(await fundo()).not.toBe(claro);
  if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
  await escolher('Como no celular');
  await expect.poll(fundo).toBe(claro);
});
