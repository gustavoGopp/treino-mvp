import { expect, test, type Page } from './base';
import { semToquePequeno } from './toque';
import { semContrasteBaixo } from './contraste';
import { abrirGuiaCompleto, ana, verOTreino, regioes, rotina, triagem, triagemNenhuma } from './jornada';

// Reformulação visual (design v2): em todas as telas do uso, nos dois temas, toda área de toque tem 44 px ou mais
// (CLAUDE.md) e todo texto tem o contraste mínimo da WCAG. Antes, o teste de toque cobria só as telas do R2 e o treino;
// o guia tinha de 24 a 31 controles menores que 44 px (docs/revisoes/design.md, achado 1).

async function conferir(page: Page) {
  await semToquePequeno(page);
  await semContrasteBaixo(page);
}

for (const tema of ['light', 'dark'] as const) {
  test(`todas as telas, tema ${tema === 'light' ? 'claro' : 'escuro'}: toque de 44 px e contraste`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: tema });
    await ana(page);
    await conferir(page); // Seu treino
    await page.getByRole('button', { name: /^Começar o treino/ }).click();
    await expect(page).toHaveURL(/\/treino$/);
    await conferir(page); // treino
    await abrirGuiaCompleto(page);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const modo of ['Técnica', 'Erros', 'Músculos', 'Trajetória']) {
      await page.getByRole('button', { name: modo, exact: true }).click();
      await conferir(page); // guia, em cada modo
    }
    await page.goBack();
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await conferir(page);
    await page.goto('/semana');
    await conferir(page);
    await page.goto('/exercicios');
    await conferir(page);
    await page.goto('/dados');
    await conferir(page);
    await page.goto('/locais');
    await conferir(page);
    await page.goto('/');
    await conferir(page);
  });
}

for (const tema of ['light', 'dark'] as const) {
  test(`cadastro, tema ${tema === 'light' ? 'claro' : 'escuro'}: toque de 44 px e contraste em cada passo`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: tema });
    await page.goto('/');
    await conferir(page);
    await page.getByRole('button', { name: 'Começar', exact: true }).click();
    await conferir(page); // as 10 condições
    await triagem(page, { simEm: ['Pressão alta', 'osso, articulação'] });
    await conferir(page); // as regiões do corpo
    await page.getByRole('button', { name: 'Joelho' }).click();
    await conferir(page); // a nota da dor
    await page.getByRole('button', { name: 'Voltar ao corpo' }).click();
    await regioes(page, { Ombro: 7 });
    await conferir(page); // a pressão
    await page.goto('/comecar/triagem');
    await triagemNenhuma(page);
    await page.getByRole('button', { name: 'Menos de 6 meses' }).click();
    await conferir(page); // uma pergunta em linhas
    await page.getByRole('button', { name: /^Estou treinando/ }).click();
    await page.getByRole('button', { name: 'Sim', exact: true }).click();
    await conferir(page); // nível
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Você já tem um treino?' })).toBeVisible();
    await conferir(page); // quem já treina pode trazer o treino que faz
    await page.getByRole('button', { name: 'Não, monte um para mim' }).click();
    await rotina(page);
    await page.goBack();
    await conferir(page); // prioridade, respondida
    await page.goBack();
    await conferir(page); // minutos, respondidos
    await page.goBack();
    await conferir(page); // dias, respondidos
    await page.goto('/comecar/inventario');
    await page.getByRole('button', { name: 'Academia completa' }).click();
    await conferir(page); // equipamento
    await page.getByRole('button', { name: 'Gerar meu programa' }).click();
    await verOTreino(page);
    await conferir(page); // o programa recém-gerado
  });
}

test('celular pequeno (360 px): treino e guia sem rolar de lado e sem toque pequeno', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ana(page);
  await semToquePequeno(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await semToquePequeno(page);
  await abrirGuiaCompleto(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await semToquePequeno(page);
});
