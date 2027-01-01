import { test } from '@playwright/test';
import { ana, escolherPeso, fizASerie, lerAntesDeTocar, mudarReps, seguirDoDescanso, terminarTreino } from '../../tests/e2e/jornada';

// GIF do treino com o app (persona fictícia Ana).
test('sessão da Ana', async ({ page }) => {
  await ana(page);
  const p = (ms = 700) => page.waitForTimeout(ms);
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A' }).click();
  await p(1200);
  await escolherPeso(page, '8');
  await p();
  await mudarReps(page, 2);
  await p();
  await fizASerie(page, '2');
  await p(2200);
  await seguirDoDescanso(page).click();
  await p();
  await fizASerie(page, '1');
  await p(1200);
  await seguirDoDescanso(page).click();
  await lerAntesDeTocar(page);
  await terminarTreino(page);
  await p(2500);
});
