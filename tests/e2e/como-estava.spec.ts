import { comHistorico } from './apoio/historico';
import { guardado, guardar, mudarDiasEAtualizar } from './apoio/copias';
import { expect, test, type Page } from './base';
import { criterios } from './criterios';
import { ana, folhaPronta } from './jornada';

// Não perder o treino (01/01/2027): as cópias automáticas do aparelho e o "Voltar a como estava". Persona fictícia Ana.
type Guardado = { versao: number; programa?: { programa: { dias: { exercicios: { exId: string }[] }[] } }; historico: { id: string }[] };
const programaDe = (e: Guardado) => e.programa!.programa.dias.map((d) => d.exercicios.map((x) => x.exId));
const abrir = async (page: Page) => {
  await page.goto('/dados');
  await page.getByRole('button', { name: 'Voltar a como estava' }).click();
  await folhaPronta(page);
  return page.getByRole('dialog', { name: 'Voltar a como estava' });
};

test('depois de "Atualizar" e de sair da tela, o programa de antes volta, e os treinos feitos ficam', async ({ page }) => {
  await ana(page);
  const antes = await guardado<Guardado>(page, 'estado');
  await mudarDiasEAtualizar(page);
  await comHistorico(page, [{ dia: 0, quando: '2026-10-27T13:00:00.000Z' }]);
  expect(programaDe(await guardado<Guardado>(page, 'estado'))).not.toEqual(programaDe(antes));

  const folha = await abrir(page);
  await expect(folha).toContainText('Programa de antes');
  await folha.getByRole('button', { name: 'Voltar a este programa' }).click();
  await expect(page.getByRole('status')).toHaveText('Programa de antes de volta.');
  await expect.poll(async () => programaDe(await guardado<Guardado>(page, 'estado'))).toEqual(programaDe(antes));
  const agora = await guardado<Guardado>(page, 'estado');
  expect(agora.historico).toHaveLength(1);

  await expect(page.getByRole('button', { name: 'Desfazer a troca' })).toBeInViewport();
  await page.getByRole('button', { name: 'Desfazer a troca' }).click();
  await expect.poll(async () => programaDe(await guardado<Guardado>(page, 'estado'))).not.toEqual(programaDe(antes));
});

test('com o que evitar mudado, o programa de antes não é oferecido, e a tela diz por quê', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/restricoes');
  await page.locator('.linha-evitar').first().click();
  await page.getByRole('button', { name: /^(Salvar|Continuar)/ }).click();
  await expect(page).toHaveURL(/\/programa/);
  const folha = await abrir(page);
  await expect(folha).toContainText('Suas respostas ou o equipamento mudaram depois dele.');
  await expect(folha.getByRole('button', { name: 'Voltar a este programa' })).toHaveCount(0);
});

test('trazer uma cópia antiga: desfaz na hora ou, depois de recarregar, em "Voltar a como estava"', async ({ page }) => {
  await ana(page);
  const vazia = await guardado<Guardado>(page, 'estado');
  await comHistorico(page, [
    { dia: 0, quando: '2026-10-27T13:00:00.000Z' },
    { dia: 1, quando: '2026-10-29T13:00:00.000Z' },
  ]);
  const trazer = async () => {
    await page.goto('/dados');
    await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
    await folhaPronta(page);
    const texto = JSON.stringify({ app: 'treino-mvp', exportadoEm: '2026-10-20T10:00:00.000Z', estado: vazia });
    await page.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
    await page.getByRole('button', { name: 'Importar dados' }).click();
    await expect.poll(async () => (await guardado<Guardado>(page, 'estado')).historico.length).toBe(0);
  };
  await trazer();
  await page.getByRole('button', { name: 'Desfazer a troca' }).click();
  await expect.poll(async () => (await guardado<Guardado>(page, 'estado')).historico.length).toBe(2);

  await trazer();
  await page.reload();
  const folha = await abrir(page);
  await folha.getByRole('listitem').filter({ hasText: '2 treinos' }).first().getByRole('button', { name: 'Voltar a esta cópia' }).click();
  await expect.poll(async () => (await guardado<Guardado>(page, 'estado')).historico.length).toBe(2);
});

test('o app abriu vazio, mas há treinos na reserva: as boas-vindas avisam, e Ajustes os traz de volta', async ({ page }) => {
  await ana(page);
  await comHistorico(page, [{ dia: 0, quando: '2026-10-27T13:00:00.000Z' }]);
  const e = await guardado<Guardado>(page, 'estado');
  await page.goto('/termos');
  await guardar(page, 'estado-ilegivel', e);
  await guardar(page, 'estado', undefined);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Recuperar em Ajustes' })).toBeVisible();
  await criterios(page);
  await page.getByRole('link', { name: 'Recuperar em Ajustes' }).click();
  await page.getByRole('button', { name: 'Voltar a como estava' }).click();
  await folhaPronta(page);
  await page.getByRole('listitem').filter({ hasText: 'não conseguia ler' }).getByRole('button', { name: 'Voltar a esta cópia' }).click();
  await expect.poll(async () => (await guardado<Guardado | undefined>(page, 'estado'))?.historico.length).toBe(1);
  await page.goto('/');
  await expect(page).toHaveURL(/\/programa/);
});

test('apagar todos os dados apaga as cópias automáticas', async ({ page }) => {
  await ana(page);
  await mudarDiasEAtualizar(page);
  await expect.poll(async () => (await guardado<unknown[] | undefined>(page, 'copias-antes'))?.length).toBeGreaterThan(0);
  await page.goto('/dados');
  await page.getByRole('button', { name: 'Apagar todos os dados' }).click();
  await page.getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByText('Dados apagados deste aparelho.')).toBeVisible();
  for (const chave of ['estado', 'estado-ilegivel', 'copias-antes']) expect(await guardado(page, chave)).toBeUndefined();
});

test('sem espaço para guardar os dados de hoje, trazer uma cópia não troca nada e diz por quê', async ({ page }) => {
  await ana(page);
  await comHistorico(page, [{ dia: 0, quando: '2026-10-27T13:00:00.000Z' }]);
  const e = await guardado<Guardado>(page, 'estado');
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (v: unknown, k?: IDBValidKey) {
      if (k === 'copias-antes') throw new DOMException('cheio', 'QuotaExceededError');
      return put.call(this, v, k);
    };
  });
  await page.goto('/dados');
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  const texto = JSON.stringify({ app: 'treino-mvp', exportadoEm: '2026-10-20T10:00:00.000Z', estado: { ...e, historico: [] } });
  await page.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
  await page.getByRole('button', { name: 'Importar dados' }).click();
  await expect(page.getByText(/Não deu para guardar os dados de hoje antes da troca/)).toBeVisible();
  expect((await guardado<Guardado>(page, 'estado')).historico).toHaveLength(1);
});

test('apagar tudo logo depois de uma troca: a troca não traz nada de volta', async ({ page }) => {
  await ana(page);
  await mudarDiasEAtualizar(page);
  const folha = await abrir(page);
  await folha.getByRole('button', { name: 'Voltar a este programa' }).click();
  await expect(page.getByRole('status')).toHaveText('Programa de antes de volta.');
  // Os toques são dados de uma vez, sem esperar a troca terminar.
  await page.evaluate(async () => {
    const botao = (t: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === t);
    botao('Desfazer a troca')!.click();
    botao('Apagar todos os dados')!.click();
    while (!botao('Apagar tudo')) await new Promise((r) => requestAnimationFrame(r));
    botao('Apagar tudo')!.click();
  });
  await expect(page.getByText('Dados apagados deste aparelho.')).toBeVisible();
  for (const chave of ['estado', 'copias-antes']) expect(await guardado(page, chave)).toBeUndefined();
});
