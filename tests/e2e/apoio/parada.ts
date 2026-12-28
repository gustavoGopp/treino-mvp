import { expect, type Page } from '@playwright/test';
import { proximoExercicio, terminarTreino } from '../jornada';

// A Ana (fictícia) tem o supino reto nos dias A e B: para no A e o reencontra no B.
export async function pararNoSupino(page: Page, sinal: string | number) {
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
  await page.getByLabel('Carga', { exact: true }).selectOption('10');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: String(sinal), exact: true }).click();
  await page.keyboard.press('Escape');
  await terminarTreino(page);
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
}
export async function supinoDoDiaSeguinte(page: Page) {
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: 'Supino reto com halteres' })).toBeVisible();
}
