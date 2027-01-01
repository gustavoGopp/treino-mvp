import { pararNoSupino, supinoDoDiaSeguinte } from './apoio/parada';
import { expect, test } from './base';
import { ana, lerAntesDeTocar, proximoExercicio, terminarTreino } from './jornada';

// Defeito de 28/12/2026: o app parava o exercício na hora certa e esquecia no treino seguinte ("Hoje: mesma carga", ou
// mais). A Ana (fictícia) tem o supino reto nos dias A e B: para no A e o reencontra no B.
for (const sinal of ['Formigamento ou dormência', 7]) {
  test(`depois de parar por "${sinal}", o treino seguinte oferece a alternativa em vez da carga`, async ({ page }) => {
    await ana(page);
    await pararNoSupino(page, sinal);
    await expect(page.locator('.resumo-ex', { hasText: 'Supino reto com halteres' })).toContainText('Trocar');
    await supinoDoDiaSeguinte(page);

    const aviso = page.getByRole('region', { name: 'Aviso de segurança' });
    await expect(aviso).toContainText('Na última vez, você parou este exercício por dor ou formigamento. Hoje, use a alternativa. Se continuar, procure avaliação profissional.');
    await expect(page.getByText('Hoje: mesma carga')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Série feita' })).toHaveCount(0);

    await aviso.getByRole('button', { name: 'Ver alternativas' }).click();
    await page.getByRole('region', { name: 'Trocar exercício' }).locator('.opcao-ajuste').first().click();
    await expect(aviso).toHaveCount(0);
    await expect(page.getByText('No lugar de supino reto com halteres, só neste treino.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Série feita' })).toBeVisible();
  });
}

test('quem está sem sintoma volta mais leve, e o aviso acaba depois de um treino sem parar', async ({ page }) => {
  await ana(page);
  await pararNoSupino(page, 'Formigamento ou dormência');
  await supinoDoDiaSeguinte(page);
  await page.getByRole('button', { name: 'Estou sem sintoma: fazer mais leve' }).click();
  await expect(page.getByText('Hoje: 8 kg')).toBeVisible();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('8');
  // o botão tocado some, e o foco vai para o nome do exercício
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeFocused();
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await terminarTreino(page);
  await expect(page.locator('.resumo-ex', { hasText: 'Supino reto com halteres' })).not.toContainText('Trocar');
});

test('parar antes da 1ª série e trocar pela alternativa não apaga o aviso; na volta, a carga não sobe', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: 'Formigamento ou dormência', exact: true }).click();
  await page.getByRole('region', { name: 'Trocar exercício' }).locator('.opcao-ajuste').first().click();
  await expect(page.getByText('No lugar de supino reto com halteres, só neste treino.')).toBeVisible();
  // nenhuma série no treino, mas há uma parada: guardar é a saída oferecida, e não descartar
  await page.getByRole('button', { name: /^Mais opções/ }).click();
  await page.getByRole('button', { name: 'Terminar o treino agora' }).click();
  await expect(page.getByRole('button', { name: 'Descartar este treino' })).toHaveCount(0);
  await lerAntesDeTocar(page);
  await page.getByRole('button', { name: 'Terminar o treino', exact: true }).click();
  await page.goto('/programa');
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('region', { name: 'Aviso de segurança' })).toBeVisible();
  await page.getByRole('button', { name: 'Estou sem sintoma: fazer mais leve' }).click();
  await expect(page.getByText(/^1ª vez/)).toBeVisible();
  await page.getByLabel('Carga', { exact: true }).selectOption('6');
  for (let n = 0; n < 6; n++) await page.getByRole('button', { name: 'Mais uma repetição', exact: true }).click();
  await page.getByRole('radio', { name: /^4/ }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByText('Hoje a carga não sobe. Mantenha.')).toBeVisible();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('6');
});

// Defeito de 31/12/2026: a troca do mesmo treino oferecia de novo o exercício encerrado por formigamento.
test('o exercício encerrado hoje por segurança sai da lista de troca do mesmo treino', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
  const parar = async () => {
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: 'Formigamento ou dormência', exact: true }).click();
  };
  const opcoes = page.getByRole('region', { name: 'Trocar exercício' }).locator('.opcao-ajuste');
  await parar();
  const alternativa = (await opcoes.first().textContent())!;
  await opcoes.first().click();
  await expect(page.getByRole('heading', { name: alternativa, exact: true })).toBeVisible();
  await parar();
  await expect(page.getByRole('dialog', { name: 'Trocar só neste treino por:' })).toBeVisible();
  expect(await opcoes.allTextContents()).not.toContain(alternativa);
  expect(await opcoes.allTextContents()).not.toContain('Supino reto com halteres');
});

// Defeito de 31/12/2026: em 360 px, com a letra do sistema a 125% ou mais, o botão passava da borda da tela.
test('"Senti algo" cabe inteiro em 360 px, com a letra do sistema até 200%', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 800 });
  const botao = page.getByRole('button', { name: 'Senti algo' });
  for (const letra of [100, 115, 125, 130, 150, 200]) {
    await page.evaluate((l) => (document.documentElement.style.fontSize = `${l}%`), letra);
    const m = await botao.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return { esquerda: r.left, direita: r.right, altura: r.height, cortado: e.scrollWidth - e.clientWidth, cabecalho: e.closest('header')!.scrollWidth - e.closest('header')!.clientWidth };
    });
    expect(m.esquerda, `letra a ${letra}%`).toBeGreaterThanOrEqual(0);
    expect(m.direita, `letra a ${letra}%`).toBeLessThanOrEqual(360);
    expect(m.cortado, `letra a ${letra}%`).toBeLessThanOrEqual(0);
    expect(m.cabecalho, `letra a ${letra}%`).toBeLessThanOrEqual(0);
    expect(m.altura).toBeGreaterThanOrEqual(44);
    // com uma folha aberta, ele continua à vista e ao alcance, também na segunda linha do cabeçalho
    await page.getByRole('button', { name: /^Mais opções/ }).click();
    await expect(page.getByRole('dialog', { name: 'Mais opções' })).toBeVisible();
    await botao.click({ trial: true });
    await page.keyboard.press('Escape');
  }
});
