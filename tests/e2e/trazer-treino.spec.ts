import { expect, test, type Page } from '@playwright/test';
import { ana, experiencia, folhaPronta, rotina, triagemNenhuma } from './jornada';

// "Trazer o meu treino" (01/01/2027; docs/revisoes/trazer-o-meu-treino), pela interface. O treino é inventado.
const TREINO = `Segunda: peito e tríceps
supino 4x10
crucifixo 3x12
tríceps na corda 4x12
pullover 3x12

Quarta: costas e bíceps
puxada na frente 4x10
remada baixa 4x10
rosca direta

Sexta: pernas
agachamento livre 4x8-12
leg press 4x12
cadeira extensora 3x15`;

const titulo = (page: Page, name: string | RegExp) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

async function conferir(page: Page) {
  await page.getByRole('textbox', { name: 'O seu treino' }).fill(TREINO);
  await expect(page.getByText('10 exercícios em 3 treinos')).toBeVisible();
  await page.getByRole('button', { name: 'Conferir' }).click();
  await titulo(page, 'Entendi assim');
}

test('no cadastro: a pessoa conta o treino, confere, vê o que falta e usa com os ajustes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);
  await experiencia(page, '6 meses a 2 anos', /^Estou treinando/, 'Sim', 'Intermediário', 'Sim, quero trazer o meu');
  await titulo(page, 'Conte o seu treino');
  await expect(page.getByRole('button', { name: 'Conferir' })).toBeDisabled();
  await conferir(page);

  // "supino" e "rosca direta" têm mais de um jeito: o app pergunta; o pullover ele ainda não tem
  await expect(page.getByText(/Falta você me dizer/)).toBeVisible();
  await page.getByRole('region', { name: 'Segunda' }).getByRole('button', { name: /Supino.*barra/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Pullover: o app ainda não tem' })).toBeVisible();

  // fechar o app no meio não perde o que foi contado
  await page.reload();
  await titulo(page, 'Entendi assim');
  await page.getByRole('button', { name: 'Está certo' }).click();

  // os dias vieram do treino: segue dos minutos
  await titulo(page, 'Quantos minutos por treino?');
  await page.getByRole('button', { name: '60 min' }).click();
  await titulo(page, 'Priorizar algum grupo?');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /^Academia/ }).click();
  await page.getByRole('button', { name: 'Ver como está o meu treino' }).click();

  await expect(page.getByRole('heading', { name: 'O que eu mudaria' })).toBeVisible();
  await expect(page.getByText('Fora da conta, porque o app não tem: pullover.')).toBeVisible();
  const ajustes = page.getByRole('region', { name: 'O que eu mudaria' }).getByRole('switch');
  const n = await ajustes.count();
  expect(n).toBeGreaterThan(1);
  await ajustes.first().click();
  await expect(ajustes.first()).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('group', { name: /os seus pesos/ }).getByRole('button', { name: 'Subiram' }).click();
  await expect(page.getByText(/Peso subindo é um bom sinal/)).toBeVisible();
  await page.getByRole('button', { name: n - 1 === 1 ? 'Usar com 1 ajuste' : `Usar com ${n - 1} ajustes` }).click();

  await titulo(page, 'Seu treino está pronto');
  await page.getByRole('link', { name: 'Ver o treino de hoje' }).click();
  await expect(page.getByRole('tab')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: /^Segunda/ })).toBeVisible();
  // nada de "versão nova": o programa guardado é o que sai do treino dela
  await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);

  // em Ajustes, o treino trazido está lá, e mudar os minutos não o troca por outro
  await page.goto('/dados');
  await expect(page.getByRole('link', { name: /O treino que você trouxe/ })).toBeVisible();
  await page.getByRole('link', { name: /60 min/ }).click();
  await expect(page.getByRole('group', { name: 'Quantos dias por semana?' })).toHaveCount(0);
  await page.getByRole('group', { name: 'Quantos minutos por treino?' }).getByLabel('45 min').check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /^Segunda/ })).toBeVisible();
});

test('por Ajustes: escolhe da lista, usa como está, e o treino novo do app volta num toque', async ({ page }) => {
  await ana(page);
  await page.goto('/dados');
  await page.getByRole('link', { name: /Já tenho um treino/ }).click();
  await titulo(page, 'Conte o seu treino');
  await page.getByRole('button', { name: 'Escolher da lista' }).click();
  await folhaPronta(page);
  await page.getByRole('searchbox', { name: 'Buscar exercício' }).fill('agachamento goblet');
  await page.getByRole('dialog').getByRole('listitem').first().getByRole('button').click();
  await titulo(page, 'O seu treino');
  await page.getByRole('button', { name: 'Mais vezes: Treino A' }).click();
  await expect(page.getByText('2 vezes por semana')).toBeVisible();
  await page.getByRole('button', { name: 'Está certo' }).click();
  await titulo(page, /^Faltam séries em/);
  for (let k = await page.getByRole('switch', { checked: true }).count(); k > 0; k--) await page.getByRole('switch', { checked: true }).first().click();
  await page.getByRole('button', { name: 'Usar o meu como está' }).click();
  await expect(page.getByRole('tab')).toHaveCount(2);

  await page.goto('/dados');
  await expect(page.getByRole('button', { name: /Voltar a como estava/ })).toBeVisible();
  await page.getByRole('link', { name: /O treino que você trouxe/ }).click();
  await page.getByRole('button', { name: 'Prefiro um treino novo' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeAttached();
  await page.goto('/dados');
  await expect(page.getByRole('link', { name: /Já tenho um treino/ })).toBeVisible();
});

test('refazendo o cadastro, "Não, monte um para mim" tira o treino trazido, e ele volta pelas cópias', async ({ page }) => {
  await ana(page);
  await page.goto('/trazer?passo=contar');
  await page.getByRole('textbox', { name: 'O seu treino' }).fill('agachamento goblet 4x10\nflexão de braço 3x10');
  await page.getByRole('button', { name: 'Conferir' }).click();
  await page.getByRole('button', { name: 'Está certo' }).click();
  await page.getByRole('button', { name: /^Usar/ }).click();
  await expect(page.getByRole('heading', { name: 'Treino A' })).toBeVisible();
  await page.goto('/trazer?de=cadastro');
  await page.getByRole('button', { name: 'Não, monte um para mim' }).click();
  await titulo(page, 'Quantos dias por semana?');
  await page.goto('/dados');
  await expect(page.getByRole('link', { name: /Já tenho um treino/ })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar a como estava' }).click();
  await folhaPronta(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Voltar a este programa' }).first().click();
  await expect(page.getByRole('status')).toHaveText('Programa de antes de volta.');
  await page.goto('/dados');
  await expect(page.getByRole('link', { name: /O treino que você trouxe/ })).toBeVisible();
});

test('mais de 7 treinos por semana: pede para diminuir antes de seguir', async ({ page }) => {
  await ana(page);
  await page.goto('/trazer?passo=contar');
  await page.getByRole('textbox', { name: 'O seu treino' }).fill('Cada treino 3x na semana\nTreino A\nsupino 4x10\nTreino B\nremada baixa 4x10\nTreino C\nleg press 4x10');
  await page.getByRole('button', { name: 'Conferir' }).click();
  await expect(page.getByText(/São 9 treinos por semana/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Está certo' })).toBeDisabled();
  await page.getByRole('button', { name: 'Menos vezes: Treino A' }).click();
  await page.getByRole('button', { name: 'Menos vezes: Treino B' }).click();
  await expect(page.getByRole('button', { name: 'Está certo' })).toBeEnabled();
});

test('"nunca treinei" não passa pela pergunta do treino', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);
  await experiencia(page, 'Nunca treinei', null);
  await rotina(page);
});
