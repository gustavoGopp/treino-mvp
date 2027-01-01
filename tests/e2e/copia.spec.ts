import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { comHistorico } from './apoio/historico';
import { expect, test } from './base';
import { criterios } from './criterios';
import { ana, folhaPronta } from './jornada';

// A cópia segura (31/12/2026, caminho escolhido pelo Gustavo): guardar pelo compartilhar do celular e ver o que uma
// cópia traz antes de trocar os dados. Persona fictícia Ana.
const TREINOS = [
  { dia: 0, quando: '2026-10-27T13:00:00.000Z' },
  { dia: 1, quando: '2026-10-29T13:00:00.000Z' },
];
const AVISO = 'O arquivo leva cargas, dores anotadas e as respostas de saúde. Mande só para você.';

/** Põe um compartilhar de mentira, que aceita só os tipos do navegador (o .json fica de fora) e guarda o que recebeu. */
const comCompartilhar = (page: Page, erro?: string) =>
  page.addInitScript((nomeDoErro) => {
    const w = window as unknown as { __copias: { nome: string; tipo: string; texto: string; chaves: string[] }[] };
    w.__copias = [];
    navigator.canShare = (d?: ShareData) => !!d?.files?.length && d.files.every((f) => f.type === 'text/plain' || f.type === 'image/png');
    navigator.share = async (d?: ShareData) => {
      if (nomeDoErro) throw new DOMException('não', nomeDoErro);
      const f = d!.files![0]!;
      w.__copias.push({ nome: f.name, tipo: f.type, texto: await f.text(), chaves: Object.keys(d!) });
    };
  }, erro);
const copias = (page: Page) => page.evaluate(() => (window as unknown as { __copias: { nome: string; tipo: string; texto: string; chaves: string[] }[] }).__copias);
const ultima = (page: Page) => page.evaluate(() => localStorage.getItem('treino-ultima-copia'));

test('no fim do treino, manda a cópia pelo celular; ela volta em Meus dados, com a data e os treinos à vista', async ({ page }) => {
  await comCompartilhar(page);
  await ana(page);
  await comHistorico(page, TREINOS);
  await page.goto('/treino/fim');
  const copia = page.getByRole('region', { name: 'Cópia de segurança' });
  await expect(copia).toContainText('Você ainda não tem uma cópia dos seus treinos. Mande para o seu Drive, iCloud ou WhatsApp.');
  await expect(copia).toContainText(AVISO);
  await criterios(page);
  await copia.getByRole('button', { name: 'Guardar uma cópia' }).click();
  await expect(copia.getByRole('status')).toHaveText('Cópia mandada. Confira se ela chegou.');
  await expect(copia).toContainText('Sua última cópia tem todos os treinos.');
  const [mandada] = await copias(page);
  expect(mandada).toMatchObject({ tipo: 'text/plain', chaves: ['files'] });
  expect(mandada!.nome).toMatch(/^treino-mvp-\d{4}-\d{2}-\d{2}\.txt$/);

  // o aparelho perde os treinos, e a cópia mandada (.txt) os traz de volta
  await comHistorico(page, []);
  await page.goto('/dados');
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  const folha = page.getByRole('dialog', { name: 'Trazer uma cópia' });
  await folha.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: mandada!.nome, mimeType: 'text/plain', buffer: Buffer.from(mandada!.texto) });
  await expect(folha).toContainText(/Cópia de \d{2}\/\d{2}\/\d{4}, com 2 treinos\. Neste aparelho: nenhum treino\./);
  await criterios(page);
  await folha.getByRole('button', { name: 'Importar dados' }).click();
  await expect(page.getByRole('status')).toHaveText('Dados importados.');
  expect(await ultima(page)).toBe((JSON.parse(mandada!.texto) as { exportadoEm: string }).exportadoEm);
  await page.goto('/treino/fim');
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
});

test('quem desiste de compartilhar não ganha uma cópia que não existe', async ({ page }) => {
  await comCompartilhar(page, 'AbortError');
  await ana(page);
  await comHistorico(page, TREINOS);
  let baixou = false;
  page.on('download', () => (baixou = true));
  await page.goto('/dados');
  await page.getByRole('button', { name: /^Guardar uma cópia/ }).click();
  await folhaPronta(page);
  const folha = page.getByRole('dialog', { name: 'Guardar uma cópia' });
  await expect(folha).toContainText(AVISO);
  await criterios(page);
  await folha.getByRole('button', { name: 'Guardar uma cópia' }).click();
  await expect(folha.getByRole('status')).toHaveText('A cópia não foi mandada.');
  await expect(folha).toContainText('Última cópia: nenhuma cópia ainda');
  await expect(folha).toBeVisible();
  expect(await ultima(page)).toBeNull();
  expect(baixou).toBe(false);
});

test('se o compartilhar recusa o arquivo, a cópia é baixada', async ({ page }) => {
  await comCompartilhar(page, 'NotAllowedError');
  await ana(page);
  await comHistorico(page, TREINOS);
  await page.goto('/treino/fim');
  const copia = page.getByRole('region', { name: 'Cópia de segurança' });
  const [arquivo] = await Promise.all([page.waitForEvent('download'), copia.getByRole('button', { name: 'Guardar uma cópia' }).click()]);
  expect(arquivo.suggestedFilename()).toMatch(/\.json$/);
  expect((JSON.parse(await readFile(await arquivo.path(), 'utf8')) as { estado: { historico: unknown[] } }).estado.historico).toHaveLength(2);
  await expect(copia.getByRole('status')).toContainText('Arquivo exportado.');
});

test('um arquivo errado diz o erro ao ser escolhido, e fechar a folha o esquece', async ({ page }) => {
  await ana(page);
  await page.goto('/dados');
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  const folha = page.getByRole('dialog', { name: 'Trazer uma cópia' });
  await folha.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: 'lista.txt', mimeType: 'text/plain', buffer: Buffer.from('pão, leite') });
  await expect(folha.getByRole('alert')).toContainText('Seus dados atuais não foram alterados.');
  await page.keyboard.press('Escape');
  await expect(folha).toBeHidden();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await expect(folha).toContainText('Nenhum arquivo escolhido.');
});

test('toque duplo: com o compartilhar já aberto, nada é baixado e a data não muda', async ({ page }) => {
  await comCompartilhar(page, 'InvalidStateError');
  await ana(page);
  await comHistorico(page, TREINOS);
  let baixou = false;
  page.on('download', () => (baixou = true));
  await page.goto('/treino/fim');
  const copia = page.getByRole('region', { name: 'Cópia de segurança' });
  await copia.getByRole('button', { name: 'Guardar uma cópia' }).click();
  await expect(copia).toContainText('Você ainda não tem uma cópia dos seus treinos.');
  expect(await ultima(page)).toBeNull();
  expect(baixou).toBe(false);
});

const TRES = [...TREINOS, { dia: 2, quando: '2026-10-31T13:00:00.000Z' }];
const lembrete = (page: Page) => page.getByRole('region', { name: 'Guarde uma cópia dos seus treinos' });

test('o lembrete do início manda a cópia; quem desiste continua com os botões; "Agora não" esconde', async ({ page }) => {
  await comCompartilhar(page);
  await ana(page);
  await comHistorico(page, TRES);
  await expect(lembrete(page)).toContainText(AVISO);
  await criterios(page);
  // desiste
  await page.evaluate(() => {
    const w = window as unknown as { __certo: typeof navigator.share };
    w.__certo = navigator.share;
    navigator.share = async () => {
      throw new DOMException('não', 'AbortError');
    };
  });
  await lembrete(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(lembrete(page).getByRole('status')).toContainText('A cópia não foi mandada.');
  expect(await ultima(page)).toBeNull();
  // manda
  await page.evaluate(() => {
    navigator.share = (window as unknown as { __certo: typeof navigator.share }).__certo;
  });
  await lembrete(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cópia mandada.' })).toBeVisible();
  expect(await copias(page)).toHaveLength(1);
  // sem cópia de novo: "Agora não" esconde, também depois de recarregar
  await page.evaluate(() => localStorage.removeItem('treino-ultima-copia'));
  await page.reload();
  await lembrete(page).getByRole('button', { name: 'Agora não' }).click();
  await expect(lembrete(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Meus dados' })).toBeVisible();
  await expect(lembrete(page)).toBeHidden();
});

test.describe('sem o cache do app', () => {
  // o arquivo precisa vir da rede para o teste poder barrá-lo; desregistrar o service worker no meio travava
  test.use({ serviceWorkers: 'block' });
  test('se o arquivo do lembrete não vem, o início abre do mesmo jeito', async ({ page }) => {
    await ana(page);
    let barrados = 0;
    await page.route('**/LembreteCopia-*.js', (r) => {
      barrados += 1;
      return r.abort();
    });
    await comHistorico(page, TRES);
    await expect.poll(() => barrados).toBeGreaterThan(0);
    await expect(page.getByRole('link', { name: 'Meus dados' })).toBeVisible();
    await expect(page.getByText('Algo deu errado')).toHaveCount(0);
  });
});

test('trazer: mostra o treino em andamento que se perderia; cópia com data no futuro não vira "última cópia"', async ({ page }) => {
  await ana(page);
  await comHistorico(page, TREINOS);
  await page.goto('/dados');
  await page.getByRole('button', { name: /^Guardar uma cópia/ }).click();
  await folhaPronta(page);
  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar meus dados (JSON)' }).click()]);
  const copia = JSON.parse(await readFile(await arquivo.path(), 'utf8')) as { exportadoEm: string; estado: { historico: Record<string, unknown>[]; sessaoAtual?: unknown } };
  const aberto = copia.estado.historico.pop()!;
  delete aberto.fim;
  copia.estado.sessaoAtual = aberto;
  copia.exportadoEm = '2099-01-01T12:00:00.000Z';
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  const folha = page.getByRole('dialog', { name: 'Trazer uma cópia' });
  await folha.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) });
  await expect(folha).toContainText('com 1 treino e 1 em andamento. Neste aparelho: 2 treinos.');
  await folha.getByRole('button', { name: 'Importar dados' }).click();
  await expect(page.getByRole('status')).toHaveText('Dados importados.');
  expect(await ultima(page)).toBeNull();
});
