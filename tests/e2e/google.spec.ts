import type { Browser } from '@playwright/test';
import { guardado } from './apoio/copias';
import { Google } from './apoio/google';
import { comHistorico } from './apoio/historico';
import { expect, test, tocarEmEntendi, type Page } from './base';
import { criterios } from './criterios';
import { ana, folhaPronta } from './jornada';

// "Entrar com Google" com um Google de mentira (apoio/google.ts). Cada contexto do navegador é um aparelho. Persona fictícia Ana.
type Guardado = { historico: { id: string }[] };
test.use({ serviceWorkers: 'block' });
const treinosDe = async (page: Page) => (await guardado<Guardado | undefined>(page, 'estado'))?.historico.length ?? 0;
const DOIS = [
  { dia: 0, quando: '2026-10-27T13:00:00.000Z' },
  { dia: 1, quando: '2026-10-29T13:00:00.000Z' },
];
const folhaDo = (page: Page) => page.getByRole('dialog', { name: 'Google Drive' });
async function entrar(page: Page) {
  await page.goto('/dados');
  await page.getByRole('button', { name: /^Entrar com Google/ }).click();
  await folhaPronta(page);
  await page.getByRole('button', { name: 'Aceitar e entrar com Google' }).click();
}
async function outroAparelho(browser: Browser, g: Google) {
  const c = await browser.newContext({ ...test.info().project.use, serviceWorkers: 'block' });
  await g.ligar(c);
  const page = await c.newPage();
  await tocarEmEntendi(page);
  return page;
}

test('o que foi feito num aparelho aparece no outro, e a autorização vem antes', async ({ page, context, browser }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  await comHistorico(page, DOIS);
  await page.goto('/dados');
  await page.getByRole('button', { name: /^Entrar com Google/ }).click();
  await folhaPronta(page);
  // o texto que o Gustavo aprovou, palavra por palavra
  await expect(page.getByRole('dialog')).toContainText(
    'Se você entrar com Google, o app guarda uma cópia do seu cadastro, dos seus treinos, das notas de dor e das respostas de saúde no seu Google Drive, numa pasta que só o app abre. Os dados vão para o Google, que pode guardá-los fora do Brasil. Quem mantém o app não recebe esses dados. Ficam guardadas também as cópias dos últimos 7 dias de uso. Você pode sair e apagar tudo quando quiser.',
  );
  await criterios(page);
  expect(g.acoes).toEqual([]);
  await page.getByRole('button', { name: 'Aceitar e entrar com Google' }).click();
  await expect(folhaDo(page)).toContainText('Atualizado em');
  await expect(page).toHaveURL(/\/dados$/);
  await criterios(page);
  expect(g.treinos()).toBe(2);

  const dois = await outroAparelho(browser, g);
  await dois.goto('/');
  await criterios(dois);
  await dois.getByRole('link', { name: 'Já uso o app: entrar com Google' }).click();
  await dois.getByRole('button', { name: 'Aceitar e entrar com Google' }).click();
  await dois.getByRole('link', { name: 'Ver meu treino' }).click();
  await expect(dois.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  await expect.poll(() => treinosDe(dois)).toBe(2);
  await dois.context().close();
});

test('sem internet o app segue normal, e atualiza quando ela volta', async ({ page, context }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  await context.route('**/api/google**', (r) => r.abort());
  await comHistorico(page, DOIS);
  await page.goto('/dados');
  await expect(page.getByRole('button', { name: /Sem internet/ })).toBeVisible();
  expect(await treinosDe(page)).toBe(2);
  await context.unroute('**/api/google**');
  await g.ligar(context);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => g.treinos()).toBe(2);
});

test('permissão recusada, Drive cheio e permissão retirada: a tela diz o que houve, e nada se perde', async ({ page, context }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  g.negar = true;
  await entrar(page);
  await expect(page.getByRole('alert')).toContainText('O Google não deu a permissão');
  g.negar = false;
  g.cheio = true;
  await page.getByRole('button', { name: 'Aceitar e entrar com Google' }).click();
  await expect(folhaDo(page)).toContainText('Seu Google Drive está cheio');
  g.cheio = false;
  await page.getByRole('button', { name: 'Atualizar agora' }).click();
  await expect(folhaDo(page)).toContainText('Atualizado em');
  g.dentro.clear();
  await page.goto('/dados');
  await page.getByRole('button', { name: /Entre de novo/ }).click();
  await folhaPronta(page);
  await criterios(page);
  await page.getByRole('button', { name: 'Aceitar e entrar com Google' }).click();
  await expect(folhaDo(page)).toContainText('Atualizado em');
});

test('os termos e "Entenda o treino" dizem o que vai para o Google', async ({ page }) => {
  await page.goto('/termos#google');
  await expect(page.getByRole('heading', { name: 'Entrar com Google' })).toBeVisible();
  await expect(page.locator('blockquote')).toContainText('Quem mantém o app não recebe esses dados.');
  await criterios(page);
});

test('um link de fora com "google=ok" não liga nada', async ({ page, context }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  await page.goto('/dados?google=ok');
  await expect(page.getByRole('alert')).toContainText('Não deu para entrar');
  expect(g.acoes).toEqual([]);
});

test('os treinos do Drive podem ser de outra pessoa: o app pergunta antes de juntar', async ({ page, context, browser }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  await comHistorico(page, DOIS);
  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  const dois = await outroAparelho(browser, g);
  await ana(dois);
  await comHistorico(dois, [{ dia: 0, quando: '2026-10-28T13:00:00.000Z' }]);
  await entrar(dois);
  await expect(folhaDo(dois)).toContainText('Estes treinos são da mesma pessoa?');
  await expect(folhaDo(dois)).toContainText('Neste Google Drive há 2 treinos; neste aparelho, 1 treino.');
  await criterios(dois);
  expect(g.treinos()).toBe(2);
  await dois.getByRole('button', { name: 'São meus: juntar' }).click();
  await expect.poll(() => g.treinos()).toBe(3);
  await expect.poll(() => treinosDe(dois)).toBe(3);
  await dois.context().close();
});

test('sair, apagar do Drive e apagar tudo', async ({ page, context }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  await comHistorico(page, DOIS);
  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  await page.getByRole('button', { name: 'Sair do Google neste aparelho' }).click();
  await expect(page.getByRole('button', { name: /^Entrar com Google/ })).toBeVisible();
  expect(g.dentro.size).toBe(0);
  expect(g.treinos()).toBe(2);

  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  await page.getByRole('button', { name: 'Apagar do Google Drive' }).click();
  await criterios(page);
  await page.getByRole('button', { name: 'Apagar do Google Drive' }).click();
  await expect(page.getByRole('button', { name: /^Entrar com Google/ })).toBeVisible();
  expect(g.arquivos.size).toBe(0);
  expect(g.acoes).toContain('desligar-todos');
  expect(await treinosDe(page)).toBe(2);

  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Apagar todos os dados' }).click();
  await expect(page.getByRole('dialog')).toContainText('A cópia no seu Google Drive continua lá.');
  await page.getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByText('Dados apagados deste aparelho.')).toBeVisible();
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(await treinosDe(page)).toBe(0);
  expect(g.treinos()).toBe(2);
});

test('voltar a um dia anterior guardado no Drive', async ({ page, context }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  await comHistorico(page, DOIS);
  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  const atual = [...g.arquivos.values()][0]!;
  g.arquivos.set('dia', { name: 'dia-2026-10-30.json', texto: JSON.stringify({ ...JSON.parse(atual.texto), em: '2026-10-30T10:00:00.000Z' }), v: 1 });
  await page.getByRole('button', { name: 'Ver os dias anteriores' }).click();
  await criterios(page);
  await page.getByRole('button', { name: 'Voltar a este dia' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dados de volta.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Desfazer a troca' })).toBeVisible();
});

test('o arquivo errado, desfeito na hora, não chega ao Drive', async ({ page, context }) => {
  const g = new Google();
  await g.ligar(context);
  await ana(page);
  const deOutro = await guardado<object>(page, 'estado');
  await comHistorico(page, DOIS);
  await entrar(page);
  await expect(folhaDo(page)).toContainText('Atualizado em');
  await page.getByRole('button', { name: 'Fechar' }).click();
  const pedidos = g.acoes.length + [...g.arquivos.values()][0]!.v;
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  const texto = JSON.stringify({ app: 'treino-mvp', exportadoEm: '2026-10-20T10:00:00.000Z', estado: { ...deOutro, historico: [{ id: 'alheio', diaId: 'x', semana: 1, inicio: '2026-10-19T10:00:00.000Z', fim: '2026-10-19T11:00:00.000Z', exercicios: [] }] } });
  await page.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
  await page.getByRole('button', { name: 'Importar dados' }).click();
  await expect(page.getByRole('button', { name: /Atualiza quando você sair de Ajustes/ })).toBeVisible();
  expect(g.acoes.length + [...g.arquivos.values()][0]!.v).toBe(pedidos);
  await page.getByRole('button', { name: 'Desfazer a troca' }).click();
  await expect.poll(() => treinosDe(page)).toBe(2);
  await page.getByRole('link', { name: 'Treino', exact: true }).click();
  const antes = g.acoes.length;
  await page.goto('/dados');
  await expect(page.getByRole('button', { name: /^Google Drive Atualizado em/ })).toBeVisible();
  expect(g.acoes.length).toBeGreaterThan(antes);
  expect([...g.arquivos.values()].map((a) => a.texto).join()).not.toContain('alheio');
  expect(g.treinos()).toBe(2);
});

test.describe('iPhone com o app na tela de início', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
  test('entra pelo código, sem sair do app', async ({ page, context }) => {
    const g = new Google();
    g.esperas = 1000;
    await g.ligar(context);
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await ana(page);
    await entrar(page);
    await expect(page.getByRole('dialog')).toContainText('ABCD-EFGH');
    await expect(page.getByRole('link', { name: 'Abrir a página do Google' })).toHaveAttribute('href', 'https://www.google.com/device');
    await criterios(page);
    // o iPhone fechou o app enquanto a pessoa estava na página do Google: o código continua valendo
    await page.goto('/dados');
    g.esperas = 1;
    await page.getByRole('button', { name: /^Entrar com Google/ }).click();
    await expect(folhaDo(page)).toContainText('Atualizado em');
    expect(g.acoes.filter((a) => a === 'codigo')).toHaveLength(1);
    expect(g.treinos()).toBe(0);
    expect(g.arquivos.size).toBe(1);
  });
});
