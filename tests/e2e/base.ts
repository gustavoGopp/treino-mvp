import { test as base, expect, type Locator, type Page } from '@playwright/test';

// A base dos testes de tela. Desde 22/11/2026, na 1ª vez da pessoa num exercício o guia grande abre sozinho, com o botão
// "Entendi" (ideia B do estudo da tela do treino). As personas dos testes são sempre de 1ª vez; então, como uma pessoa
// faria, todo teste toca em "Entendi" quando a folha aparece no caminho, e segue. O teste que confere a própria folha
// (treino.spec.ts) desliga isto com `page.removeLocatorHandler(botaoEntendi(page))`.
// (pela classe: o aviso de instalar no iPhone também tem um botão "Entendi", que é outro)
export const botaoEntendi = (page: Page) => page.locator('.folha button.entendi');

/** Liga o toque automático em "Entendi" numa página (a base já liga na página de cada teste; páginas abertas à mão chamam isto). */
export async function tocarEmEntendi(page: Page) {
  await page.addLocatorHandler(botaoEntendi(page), async (botao) => {
    // espera a folha terminar de subir, para o toque não cair no meio do movimento
    await page.locator('.folha').last().evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    // e o tempo de ler: o app ignora o 2º toque seguido no mesmo lugar (TOQUE_DUPLO em Treino.tsx), como depois de "Próximo exercício"
    await page.waitForTimeout(550);
    await botao.click();
  });
}

/**
 * Ao fechar uma folha, o app tira do histórico o passo dela (voltar.ts), com um "voltar" que leva alguns milissegundos. Um
 * `page.goto` ou `page.reload` nesse instante era cancelado por ele (net::ERR_ABORTED). Ninguém digita um endereço tão rápido: o teste espera.
 */
async function semPassoPendente(page: Page) {
  const ir = page.goto.bind(page);
  const recarregar = page.reload.bind(page);
  const esperar = () => page.waitForFunction(() => !!document.querySelector('.folha') || !(window.history.state as { folha?: boolean } | null)?.folha);
  page.goto = async (endereco, opcoes) => {
    if (page.url().startsWith('http')) await esperar();
    return ir(endereco, opcoes);
  };
  page.reload = async (opcoes) => {
    await esperar();
    return recarregar(opcoes);
  };
}

export const test = base.extend<{ entendi: void }>({
  entendi: [
    async ({ page }, usar) => {
      await tocarEmEntendi(page);
      await semPassoPendente(page);
      await usar();
    },
    { auto: true },
  ],
});
export { expect, type Locator, type Page };
