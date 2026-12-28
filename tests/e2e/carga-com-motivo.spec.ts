import { comHistorico, type SessaoFeita } from './apoio/historico';
import { expect, test, type Page } from './base';
import { ana, proximoExercicio, terminarTreino } from './jornada';
import { semToquePequeno } from './toque';

// A entrega "carga com motivo" (docs/revisoes/carga-com-motivo; 28/12/2026) na tela: a meta em números, as repetições já
// preenchidas e o fim do treino com uma notícia. A Ana é fictícia: supino reto de 6 a 10, halteres de 1 em 1 kg. É a
// fase de aprendizado, que pede 3 ou 4 sobrando.
test.use({ timezoneId: 'America/Sao_Paulo' });
const feitos = (...supinos: [number, number, number?][][]): SessaoFeita[] =>
  supinos.map((supino, i) => ({ dia: 0, quando: `2026-10-${26 + i * 3}T13:00:00.000Z`, series: { 'supino-reto': supino } }));

const print = async (page: Page, nome: string, inteira = false) => {
  if (process.env.PRINTS) await page.screenshot({ path: `reports/carga-${nome}.png`, fullPage: inteira });
};
async function noSupino(page: Page) {
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A' }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
}
const reps = (page: Page) => page.getByRole('group', { name: 'Repetições' }).locator('output');
async function serie(page: Page, sobrando = '3') {
  await page.getByRole('radio', { name: sobrando, exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  const pular = page.getByRole('button', { name: 'Pular' });
  if (await pular.isVisible()) await pular.click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-05T15:00:00.000Z'));
  await ana(page);
});

test('a meta em números, cada série já com o que foi feito nela e, no fim, uma notícia', async ({ page }) => {
  await comHistorico(page, feitos([[10, 8, 3], [10, 7, 3]]));
  await page.goto('/programa');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A' }).click();
  // no 1º exercício, a linha do aquecimento continua junto da meta
  await expect(page.getByText(/^Hoje: 10 kg\. Repita 10, .* com 3 ou 4 sobrando\.$/)).toBeVisible();
  await expect(page.getByText(/^Aqueça antes/)).toBeVisible();
  await proximoExercicio(page);
  await expect(page.getByText('Hoje: 10 kg. Busque 9, 7.')).toBeVisible();
  await expect(page.getByText('Última vez: 8, 7.')).toBeVisible();
  // a meta fica só no texto: o campo abre com o que foi feito
  await expect(reps(page)).toHaveText('8');
  await print(page, 'meta');
  await semToquePequeno(page);

  // outra carga: a meta some; de volta, ela volta
  await page.getByLabel('Carga', { exact: true }).selectOption('9');
  await expect(page.getByText('Hoje: 10 kg.', { exact: true })).toBeVisible();
  await expect(page.getByText(/Busque/)).toHaveCount(0);
  await page.getByLabel('Carga', { exact: true }).selectOption('10');
  await page.getByRole('button', { name: 'Mais uma repetição', exact: true }).click();
  await serie(page);

  await expect(page.getByText('Busque 7 nesta série.')).toBeVisible();
  await expect(reps(page)).toHaveText('7');
  await serie(page);
  await terminarTreino(page);
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'O que mudou hoje' })).toContainText('Supino reto com halteres: 1 repetição a mais que na última vez.');
  await print(page, 'fim', true);
  await semToquePequeno(page);
});

test('a carga sobe: a nova já vem escolhida, com o mínimo da faixa e o motivo embaixo', async ({ page }) => {
  await comHistorico(page, feitos([[10, 10], [10, 10]], [[10, 10], [10, 10]]));
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await noSupino(page);
  await expect(page.getByText('Hoje: 11 kg. Busque 6 ou mais.')).toBeVisible();
  await expect(page.getByText('Última vez, com 10 kg: 10, 10.')).toBeVisible();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('11');
  await expect(reps(page)).toHaveText('6');
  await print(page, 'sobe');
});

test('o peso seguinte está longe: a tela diz quantas repetições faltam', async ({ page }) => {
  await comHistorico(page, [{ dia: 0, quando: '2026-11-03T13:00:00.000Z', series: { 'supino-reto': [[5, 12, 3], [5, 10, 3]] } }]);
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await noSupino(page);
  await expect(page.getByText('Hoje: 5 kg. Busque 13, 10.')).toBeVisible();
  await expect(page.getByText('Para ir a 6 kg: 14 na 1ª série.')).toBeVisible();
  await print(page, 'longe');
});

test('sem reserva, a tela pede para repetir com ela; e o fim do treino junta o que fica igual', async ({ page }) => {
  await comHistorico(page, feitos([[10, 8, 0], [10, 7, 0]], [[10, 9, 0], [10, 8, 0]]));
  await page.goto('/treino/fim');
  await expect(page.getByRole('region', { name: 'O que mudou hoje' })).toContainText('Supino reto com halteres: 2 repetições a mais que na última vez.');
  const lista = page.getByRole('region', { name: 'Próxima vez' }).getByRole('listitem');
  await expect(lista.filter({ hasText: 'Supino reto com halteres' })).toContainText('10 kg, repetindo 9, 8');
  await expect(lista.last()).toHaveText(/^Os outros \d+\s*mesma carga$/);
  await print(page, 'fim-junta', true);

  await page.goto('/programa');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await noSupino(page);
  await expect(page.getByText('Hoje: 10 kg. Repita 9, 8, com 3 ou 4 sobrando.')).toBeVisible();
});

test('com dor de 3 a 5 anotada, a tela para de pedir as repetições de antes', async ({ page }) => {
  await comHistorico(page, feitos([[8, 10, 3], [8, 8, 3]]));
  await page.goto('/programa');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await noSupino(page);
  await expect(page.getByText(/^Hoje: 8 kg\. Busque/)).toBeVisible();
  await page.getByRole('radio', { name: '3', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: '4', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 4');
  await expect(page.getByText(/nesta série\.$/)).toHaveCount(0);
});

test('na volta de 16 dias parado, o fim do treino não promete uma carga que não vem', async ({ page }) => {
  const topo = (rir: number): [number, number, number][] => [[10, 10, rir], [10, 10, rir]];
  await comHistorico(page, [
    // 4 semanas de treino (a fase de aprendizado já passou), 16 dias parado e a volta, com 3 ou 4 sobrando, como pedido (o normal dela é 2 ou 3)
    { dia: 1, quando: '2026-09-28T13:00:00.000Z', semana: 1 },
    { dia: 1, quando: '2026-10-05T13:00:00.000Z', semana: 2 },
    { dia: 1, quando: '2026-10-12T13:00:00.000Z', semana: 3 },
    { dia: 0, quando: '2026-10-19T13:00:00.000Z', semana: 4, series: { 'supino-reto': topo(1) } },
    { dia: 0, quando: '2026-11-04T13:00:00.000Z', semana: 5, series: { 'supino-reto': topo(4) } },
  ]);
  await page.goto('/treino/fim');
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('sobe para');
});
