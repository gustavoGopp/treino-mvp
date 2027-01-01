import { expect, test, type Page } from './base';
import { marcarItem, minutosPorTreino, seguirDoDescanso, sobreOPrograma, triagemNenhuma } from './jornada';

// Sessão de equipamento mínimo: o caminho de quem não tem nada, do cadastro ao 1º treino. Persona fictícia Elisa
// (tests/personas): iniciante, 3 dias de 30 min, sem prioridade, "Corpo livre" (nenhum equipamento).
const grupo = (page: Page, nome: string | RegExp) => page.getByRole('group', { name: nome });

test('Corpo livre: sem nada marcado, o programa sai só com o peso do corpo, diz o que falta sem sugerir compra e o 1º treino registra por degrau', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);

  await expect(page.getByRole('heading', { name: 'Experiência', exact: true })).toBeVisible();
  await grupo(page, /sem parar/).getByLabel('Menos de 6 meses').check();
  await grupo(page, /treinando agora/).getByLabel(/^Estou treinando/).check();
  await grupo(page, /confiança na técnica/).getByLabel(/^Sim/).check();
  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(page.getByRole('heading', { name: 'Rotina', exact: true })).toBeVisible();
  await grupo(page, /Quantos dias/).getByLabel('3 dias').check();
  await minutosPorTreino(page, '30');
  await page.getByRole('button', { name: 'Continuar' }).click();

  // O 4º atalho: a escolha explícita de treinar sem equipamento (equipamento.atalhos). Nada vem pré-marcado.
  await expect(page.getByRole('heading', { name: 'Onde você treina?' })).toBeVisible();
  const corpoLivre = page.getByRole('button', { name: /^(✓ )?Corpo livre$/ });
  await expect(corpoLivre).toHaveAttribute('aria-pressed', 'false');
  // Mesmo com algo marcado antes, o toque desmarca tudo.
  await marcarItem(page, 'Step');
  await corpoLivre.click();
  await expect(corpoLivre).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.grade-2').getByLabel('Step', { exact: true })).not.toBeChecked();
  await expect(page.getByText(/Sem equipamento: o programa usa o chão, uma parede e uma cadeira firme/)).toBeVisible();
  // lote 3 do redesign: o equipamento gera o programa (o "Tudo certo?" saiu)
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();

  // Sem nada para puxar, a divisão é de corpo todo, e o aviso diz o que falta, sem sugerir compra.
  for (const dia of ['Corpo todo A', 'Corpo todo B', 'Corpo todo C']) await expect(page.getByRole('tab', { name: dia, exact: true })).toBeVisible();
  const sobre = await sobreOPrograma(page);
  await expect(sobre.getByText(/Sem algo para puxar ou levantar: costas, ombro lateral e bíceps ficam sem exercício/)).toBeVisible();
  await expect(sobre.getByText(/compr/i)).toHaveCount(0);
  await page.goto('/programa');

  // A flexão de joelho deslizante cobre os posteriores da coxa sem equipamento.
  const painel = page.getByRole('tabpanel');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await expect(painel.getByRole('button', { name: /Flexão de joelho deslizando/ })).toBeVisible();

  // O 1º treino: sem kg, a carga é o degrau da escada do próprio exercício.
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A' }).click();
  await expect(page).toHaveURL(/\/treino$/);
  await expect(page.getByRole('heading', { name: 'Agachamento com o peso do corpo' })).toBeVisible();
  await page.getByRole('button', { name: /^Dificuldade/ }).click();
  const dificuldades = page.getByRole('dialog', { name: 'Qual dificuldade?' });
  expect(await dificuldades.locator('.opcao-ajuste').allTextContents()).toEqual(['Mais repetições', 'Descida de 3 s', 'Pausa de 2 s embaixo', '1,5 repetição (desce, sobe até a metade, desce de novo e sobe)', 'Subida no step, uma perna de cada vez, com descida de 3 s (sem step: 1,5 repetição com descida de 3 s)']);
  await dificuldades.getByRole('button', { name: 'Mais repetições' }).click();
  const registro = page.getByRole('region', { name: /^Série \d/ });
  await registro.getByRole('button', { name: 'Fiz a série' }).click();
  await page.getByRole('radio', { name: '2', exact: true }).check();
  // frontend novo: depois da série vem o descanso em tela cheia, que já diz qual é a próxima; "Pular" volta ao registro
  await expect(page.getByRole('region', { name: 'Descanso' })).toContainText(/A seguir, série 2 de/);
  await seguirDoDescanso(page).click();
  await expect(page.getByRole('region', { name: /^Série 2/ })).toBeVisible();
});
