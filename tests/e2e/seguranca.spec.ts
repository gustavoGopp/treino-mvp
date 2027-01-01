import type { Page } from '@playwright/test';
import { comHistorico } from './apoio/historico';
import { semPassarDaMargem, semTextoCortado } from './criterios';
import { expect, test } from './base';
import { ana, folhaPronta, lerAntesDeTocar, proximoExercicio } from './jornada';
import { semToquePequeno } from './toque';

// A entrega de segurança (31/12/2026): docs/revisoes/seguranca-do-treino/README.md. A Ana é fictícia.

const irAoSupino = async (page: Page) => {
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
};
const nota = async (page: Page, n: number) => {
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: String(n), exact: true }).click();
};
const serie = async (page: Page, kg: string, sobra = '3') => {
  await page.getByLabel('Carga', { exact: true }).selectOption(kg);
  await page.getByRole('radio', { name: sobra, exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
};

test('dor de 3 a 5: a próxima série já vem mais leve, e a orientação continua na volta ao exercício', async ({ page }) => {
  await ana(page);
  await irAoSupino(page);
  await serie(page, '10');
  await nota(page, 4);
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('8');
  // a pessoa pode voltar à de antes
  await page.getByLabel('Carga', { exact: true }).selectOption('10');

  const orientacao = page.getByRole('alert').filter({ hasText: 'Reduza a carga em 10–20%' });
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toHaveCount(0);
  await expect(orientacao).toHaveCount(0);
  await page.getByRole('button', { name: /^Mais opções/ }).click();
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
  await expect(orientacao).toBeVisible();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('8');
});

test('dor antes da 1ª série: a carga da 1ª cai uma vez só', async ({ page }) => {
  await ana(page);
  await comHistorico(page, [{ dia: 0, quando: new Date(Date.now() - 3 * 86_400_000).toISOString() }]);
  await irAoSupino(page);
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('10');
  await nota(page, 4);
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('8');
  await page.getByRole('radio', { name: '3', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 4');
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('8');
});

test('nota 8 por engano e depois 2: a tela diz que vale a 8, e "Errei a nota" reabre o exercício', async ({ page }) => {
  await ana(page);
  await irAoSupino(page);
  await serie(page, '10');
  await nota(page, 8);
  await page.keyboard.press('Escape');
  await expect(page.getByText('Exercício encerrado.')).toBeVisible();
  await nota(page, 2);
  const alerta = page.getByRole('alert');
  await expect(alerta).toContainText('Pare este exercício e use a alternativa.');
  await expect(alerta).toContainText('Vale a maior nota deste exercício hoje: 8.');
  await expect(alerta).not.toContainText('Pode seguir');
  await semToquePequeno(page);
  // a ida ao guia não tira a saída
  await page.getByRole('link', { name: 'Ver como fazer' }).click();
  await expect(page).toHaveURL(/\/guia\//);
  await page.goBack();
  await page.getByRole('button', { name: 'Errei a nota' }).click();
  await expect(page.getByText('Exercício encerrado.')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 2');
  await expect(page.getByRole('region', { name: /^Série 2/ })).toBeVisible();
});

test('"Errei a nota" na folha da troca: a nota sai, e a folha pede a certa; a próxima série fecha a janela', async ({ page }) => {
  await ana(page);
  await irAoSupino(page);
  await serie(page, '10');
  await nota(page, 8);
  await page.getByRole('dialog').getByRole('button', { name: 'Errei a nota' }).click();
  const folha = page.getByRole('dialog', { name: 'O que você sentiu?' });
  await expect(folha).toBeVisible();
  await folha.getByRole('button', { name: '3', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 3');
  await expect(page.getByRole('button', { name: 'Errei a nota' })).toBeVisible();
  await page.getByRole('radio', { name: '3', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('2ª');
  await expect(page.getByRole('button', { name: 'Errei a nota' })).toHaveCount(0);
});

for (const [largura, altura] of [[390, 844], [360, 640], [1280, 800]] as const)
  test(`"Senti algo" a ${largura} × ${altura}: o sinal do coração vem primeiro, a nota logo abaixo e o aviso no fim`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await ana(page);
    await page.getByRole('button', { name: /^Começar o treino/ }).click();
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await folhaPronta(page);
    const folha = page.getByRole('region', { name: 'Senti algo' });
    const botoes = await folha.getByRole('button').allTextContents();
    expect(botoes.slice(0, 2)).toEqual(['Tontura, dor no peito, falta de ar ou coração irregular', '0']);
    await expect(folha.getByRole('button', { name: /^Tontura/ })).toBeInViewport({ ratio: 1 });
    await expect(folha).toContainText('Depois do treino: urina escura, ou dor muscular muito forte com inchaço, pede atendimento médico logo.');
    await semToquePequeno(page);
    await semTextoCortado(page);
    // no computador, a faixa do título da folha avança 15,5 px por desenho (margem negativa): a régua é da tela estreita
    if (largura < 720) await semPassarDaMargem(page);
  });

test('volta de 22 dias: a tela diz por que o treino é leve, e quem vai até o fim ouve para parar antes', async ({ page }) => {
  await ana(page);
  const ha = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  await comHistorico(page, [{ dia: 1, quando: ha(25), semana: 1 }, { dia: 2, quando: ha(22), semana: 1 }]);
  await expect(page.getByText('Volta leve: cerca de metade das séries nesta semana, para o corpo se readaptar.')).toBeVisible();
  await irAoSupino(page);
  await page.getByRole('radio', { name: '0', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await expect(page.getByRole('region', { name: 'Descanso' })).toContainText('Pare antes na próxima: deixe 3 a 4 sobrando.');
  // a única série do dia: "Pular" já leva ao próximo exercício, e a dica continua em quem a recebeu
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toHaveCount(0);
  await lerAntesDeTocar(page);
  await page.getByRole('button', { name: /^Mais opções/ }).click();
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  await expect(page.locator('.registro-bloco')).toContainText('Pare antes na próxima: deixe 3 a 4 sobrando.');
  await expect(page.getByText(/Carga certa/)).toHaveCount(0);
});

test('pressão alta controlada: todo exercício pede pelo menos 2 sobrando, no programa já guardado', async ({ page }) => {
  await ana(page);
  // o programa guardado já existe; só a resposta de saúde muda, como em quem refez a triagem
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open('keyval-store');
      r.onsuccess = () => ok(r.result);
    });
    const loja = () => db.transaction('keyval', 'readwrite').objectStore('keyval');
    type E = { triagem: { pressao?: unknown }; programa: { programa: { fases: unknown[]; dias: { exercicios: { rir: number[]; dropSet?: boolean; series: number }[] }[] } } };
    const e = await new Promise<E>((ok) => {
      const r = loja().get('estado');
      r.onsuccess = () => ok(r.result as E);
    });
    e.triagem.pressao = { controlada: 'sim', restricao: false };
    e.programa.programa.fases = [];
    for (const d of e.programa.programa.dias) for (const x of d.exercicios) x.rir = [0, 1];
    Object.assign(e.programa.programa.dias[0]!.exercicios[0]!, { series: 1, dropSet: true });
    await new Promise<void>((ok) => {
      const r = loja().put(e, 'estado');
      r.transaction!.oncomplete = () => ok();
    });
  });
  await page.goto('/programa');
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await expect(page.getByText('Série 1 de 2')).toBeVisible();
  await expect(page.getByText(/drop set/i)).toHaveCount(0);
  await expect(page.getByText('2 ou 3', { exact: false }).first()).toBeVisible();
});

// Achados da revisão independente (31/12/2026).
test('a nota de dor nunca sobe a carga que a pessoa já tinha baixado, e "Errei a nota" devolve a de antes', async ({ page }) => {
  await ana(page);
  await irAoSupino(page);
  await serie(page, '10');
  await page.getByRole('button', { name: 'Pular' }).click();
  const carga = page.getByLabel('Carga', { exact: true });
  await lerAntesDeTocar(page);
  await page.getByRole('radio', { name: '4 ou mais' }).check();
  await nota(page, 4);
  await expect(carga).toHaveValue('8');
  await expect(page.getByRole('radio', { name: '4 ou mais' })).toBeChecked();
  await page.getByRole('button', { name: 'Errei a nota' }).click();
  await page.keyboard.press('Escape');
  await expect(carga).toHaveValue('10');
  await carga.selectOption('6');
  for (const n of [2, 4]) {
    await nota(page, n);
    await expect(carga).toHaveValue('6');
  }
});

test('parada por formigamento depois de uma nota 4: na volta ao exercício, a tela manda parar, e não reduzir', async ({ page }) => {
  await ana(page);
  await irAoSupino(page);
  await serie(page, '10');
  await nota(page, 4);
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('button', { name: 'Formigamento ou dormência', exact: true }).click();
  await page.keyboard.press('Escape');
  await proximoExercicio(page);
  await page.getByRole('button', { name: /^Mais opções/ }).click();
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  const alerta = page.getByRole('alert');
  await expect(alerta).toContainText('Pare este exercício e use a alternativa. Se o sintoma continuar, procure avaliação profissional.');
  await expect(alerta).not.toContainText('Reduza');
});
