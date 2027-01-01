import { expect, type Page } from '../base';

/** Muda os dias da semana em Ajustes e toca em "Atualizar": o programa salvo troca, e o de antes vai para as cópias. */
export async function mudarDiasEAtualizar(page: Page, dias = '4') {
  await page.goto('/comecar/rotina?de=dados');
  await page.getByRole('radio', { name: new RegExp(`^${dias}`) }).first().check({ force: true });
  await page.getByRole('button', { name: /^(Salvar|Continuar|Pronto)/ }).click();
  await page.goto('/programa');
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await expect(page.getByText('Programa atualizado com as regras novas.')).toBeVisible();
  // a frase aparece antes de a gravação terminar; quem grava direto no aparelho logo depois perdia o programa novo
  await expect.poll(() => page.evaluate(() => localStorage.getItem('treino-mvp:estado-pendente'))).toBeNull();
}

/** O que está guardado numa chave do aparelho. */
export const guardado = <T>(page: Page, chave: string) =>
  page.evaluate(async (k) => {
    const db = await new Promise<IDBDatabase>((ok, erro) => {
      const r = indexedDB.open('keyval-store');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
    return new Promise<unknown>((ok) => {
      const r = db.transaction('keyval').objectStore('keyval').get(k);
      r.onsuccess = () => ok(r.result);
    });
  }, chave) as Promise<T>;

/** Grava uma chave no aparelho; espera a transação fechar (docs/verificacao/lista.md, item 14). */
export const guardar = (page: Page, chave: string, valor: unknown) =>
  page.evaluate(
    async ([k, v]) => {
      const db = await new Promise<IDBDatabase>((ok, erro) => {
        const r = indexedDB.open('keyval-store');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => erro(r.error);
      });
      await new Promise<void>((ok) => {
        const t = db.transaction('keyval', 'readwrite');
        if (v === undefined) t.objectStore('keyval').delete(k as string);
        else t.objectStore('keyval').put(v, k as string);
        t.oncomplete = () => ok();
      });
    },
    [chave, valor] as const,
  );
