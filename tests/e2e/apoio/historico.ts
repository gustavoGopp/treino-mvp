import type { Page } from '@playwright/test';

export type SessaoFeita = { dia: number; quando: string; semana?: number; hojeFoi?: 'leve' | 'normal' | 'pesado'; /** kg, repetições e, se não for 2, quantas sobraram */ series?: Record<string, [number, number, number?][]> };

/**
 * Grava um histórico no aparelho: cada sessão faz o dia `dia` do programa salvo, com as séries prescritas de cada
 * exercício (10 kg × 10, RIR 2; peso do corpo no 1º degrau), ou as séries dadas em `series` (kg, repetições).
 */
export async function comHistorico(page: Page, sessoes: SessaoFeita[]) {
  await page.evaluate(async (lista) => {
    const PESO_CORPO = ['ponte-gluteo', 'abdominal-chao'];
    const abrir = () =>
      new Promise<IDBDatabase>((ok, erro) => {
        const r = indexedDB.open('keyval-store');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => erro(r.error);
      });
    const db = await abrir();
    const loja = () => db.transaction('keyval', 'readwrite').objectStore('keyval');
    type Dia = { id: string; exercicios: { exId: string; series: number }[] };
    const estado = await new Promise<{ programa: { programa: { dias: Dia[] } }; historico: unknown[] }>((ok) => {
      const r = loja().get('estado');
      r.onsuccess = () => ok(r.result);
    });
    const dias = estado.programa.programa.dias;
    estado.historico = lista.map((s) => {
      const d = dias[s.dia]!;
      const fim = new Date(Date.parse(s.quando) + 50 * 60_000).toISOString();
      return {
        id: s.quando,
        diaId: d.id,
        semana: s.semana ?? 1,
        inicio: s.quando,
        fim,
        localId: 'local-1',
        ...(s.hojeFoi ? { hojeFoi: s.hojeFoi } : {}),
        exercicios: d.exercicios.map((x) => ({
          exId: x.exId,
          series: s.series?.[x.exId]
            ? s.series[x.exId]!.map(([kg, reps, rir = 2]) => ({ carga: { tipo: 'kg', kg }, reps, rir }))
            : Array.from({ length: x.series }, () => ({
                carga: PESO_CORPO.includes(x.exId) ? { tipo: 'degrau', degrau: 0 } : { tipo: 'kg', kg: 10 },
                reps: 10,
                rir: 2,
              })),
        })),
      };
    });
    await new Promise<void>((ok) => {
      const r = loja().put(estado, 'estado');
      // espera a transação fechar, não só o pedido: navegar antes disso podia perder a gravação (falha vista no GitHub em 22/11/2026)
      r.transaction!.oncomplete = () => ok();
    });
  }, sessoes);
  await page.reload();
}
