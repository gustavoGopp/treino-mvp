import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from './base';
import { semContrasteBaixo } from './contraste';
import { ana, entenda, folhaPronta } from './jornada';
import { semToquePequeno } from './toque';

// R5c, abrir para família e amigos: a tela de erro com saída, a última cópia, o armazenamento negado, os termos,
// o aviso de instalar no iPhone e o "Como ler o seu treino". A caixa de consentimento da foto está em foto.spec.ts.

async function conferir(page: Page) {
  await semToquePequeno(page);
  await semContrasteBaixo(page);
}

test('erro forçado numa tela: mostra a saída, exporta os dados dali, avisa o problema e volta ao tentar de novo', async ({ page }) => {
  await ana(page);
  await page.evaluate(() => sessionStorage.setItem('treino-teste-erro', '1'));
  await page.goto('/programa');
  await expect(page.getByRole('heading', { name: 'Algo deu errado nesta tela' })).toBeVisible();
  await expect(page.getByText(/^Versão /)).toBeVisible();
  for (const tema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await conferir(page);
  }

  // O export lê o armazenamento direto, sem o app de pé.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar meus dados' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^treino-mvp-\d{4}-\d{2}-\d{2}\.json$/);
  const arquivo = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(arquivo.app).toBe('treino-mvp');
  expect(arquivo.estado.programa.programa.dias.length).toBeGreaterThan(0);
  await expect(page.getByRole('status').filter({ hasText: 'Arquivo exportado' })).toBeVisible();

  // Sem e-mail no build, o aviso mostra o texto para copiar: versão, aparelho e tela, sem dado de saúde.
  await page.getByRole('button', { name: 'Avisar um problema' }).click();
  const texto = page.getByLabel('Informações do problema');
  await expect(texto).toContainText('Versão:');
  await expect(texto).toContainText('Tela: /programa');
  await expect(texto).toContainText('Erro: Error: Erro de teste da tela de erro');
  const conteudo = await texto.innerText();
  for (const proibido of ['triagem', 'Pernas', 'halter', 'dor']) expect(conteudo.toLowerCase()).not.toContain(proibido.toLowerCase());

  await page.evaluate(() => sessionStorage.removeItem('treino-teste-erro'));
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
});

test('Ajustes: a última cópia, o armazenamento negado, os termos e o canal de problema', async ({ page }) => {
  await ana(page);
  await page.goto('/dados');
  await expect(page.getByText('Última cópia: nenhuma cópia ainda')).toBeVisible();
  // No Chromium sem interação, o pedido de armazenamento persistente é negado: o app avisa (dados.persistente).
  const persistente = await page.evaluate(() => navigator.storage.persisted());
  // estudo dos textos (13/11/2026): o aviso é uma linha com a ação; a explicação inteira fica no "por quê?"
  if (!persistente) {
    const aviso = page.getByRole('note').filter({ hasText: 'Este navegador pode apagar seus dados.' });
    await expect(aviso).toContainText('Guarde uma cópia.');
    await aviso.getByRole('button', { name: 'por quê?' }).click();
    const porque = page.getByRole('dialog', { name: 'O navegador e os seus dados' });
    await expect(porque).toContainText('Este navegador não garantiu guardar seus dados de forma permanente:');
    await page.keyboard.press('Escape');
    await expect(porque).toBeHidden();
  }
  // redesign, lote 5: a cópia abre numa folha a partir da linha "Guardar uma cópia"
  await page.getByRole('button', { name: /^Guardar uma cópia/ }).click();
  await folhaPronta(page);
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar meus dados (JSON)' }).click()]);
  await expect(page.getByText('Última cópia: hoje')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Última cópia: hoje')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Avisar um problema' })).toBeVisible();
  await conferir(page);

  await page.getByRole('link', { name: 'Termos de uso e privacidade' }).click();
  await expect(page.getByRole('heading', { name: 'Termos de uso e privacidade' })).toBeVisible();
  await expect(page.getByText(/^Versão 3, de 01\/01\/2027\.$/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A foto do equipamento' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Seus direitos' })).toBeVisible();
  for (const tema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await conferir(page);
  }
});

// 01/01/2027, a pedido do Gustavo: "O app orienta, não diagnostica", "o que o app não faz" e a linha dos dados saíram da
// abertura. Nenhum dos três some do app: os termos, com o link logo abaixo do "Começar", dizem tudo antes do 1º toque, e
// "Entenda o treino" guarda o aviso com a fonte.
test('boas-vindas: o aviso de segurança e a privacidade ficam nos termos, a um toque, e em "Entenda o treino"', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/não diagnostica|ficam só neste celular/)).toHaveCount(0);
  await page.getByRole('link', { name: 'termos de uso e o aviso de privacidade' }).click();
  await expect(page.getByRole('heading', { name: 'Termos de uso e privacidade' })).toBeVisible();
  const naoFaz = page.getByRole('region', { name: 'O que o app não faz' });
  await expect(naoFaz).toContainText('O app não diagnostica e não substitui um médico ou um profissional de Educação Física');
  await expect(naoFaz).toContainText('Se sentir dor, tontura ou mal-estar, pare e procure avaliação.');
  await expect(page.getByText(/Anthropic/).first()).toBeVisible();
  await page.getByRole('link', { name: 'Início' }).click();
  await expect(page.getByRole('button', { name: 'Começar', exact: true })).toBeVisible();
  await ana(page);
  const seguranca = await entenda(page, 'Segurança');
  await expect(seguranca).toContainText('É uma ferramenta de orientação, não uma prescrição.');
  await expect(seguranca.locator('.selo').first()).toBeVisible();
});

// Estudo dos textos (13/11/2026, decisão do Gustavo): o vocabulário fica fechado, a um toque (antes abria sozinho até o
// 1º treino). O que o teste confere continua: antes do 1º treino, as definições estão ali, com a linha da iniciante.
// Sessão de textos (16/11/2026, decisão do Gustavo): "Como ler o seu treino" saiu do início e está em "Entenda o treino".
/** O desenho da cena, lido do <canvas>; vazio enquanto a imagem não chegou. */
const cenaPintada = (page: Page) =>
  page.locator('canvas').first().evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    return d.some((v, i) => i % 4 === 3 && v > 200) ? c.toDataURL() : '';
  });

test('boas-vindas: a pessoa em 3D se mexe, e o botão de pausar a para', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Treine onde estiver, com o que tiver' })).toBeVisible();
  await expect.poll(() => cenaPintada(page)).not.toBe('');
  const quadro = await cenaPintada(page);
  await expect.poll(() => cenaPintada(page)).not.toBe(quadro);
  await page.getByRole('button', { name: 'Parar o movimento' }).click();
  await expect(page.getByRole('button', { name: 'Continuar o movimento' })).toBeVisible();
  await page.evaluate(() => new Promise((ok) => setTimeout(ok, 100)));
  const parado = await cenaPintada(page);
  await page.evaluate(() => new Promise((ok) => setTimeout(ok, 700)));
  expect(await cenaPintada(page)).toBe(parado);
  for (const tema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await conferir(page);
  }
});

test('boas-vindas com movimento reduzido: a pessoa aparece parada', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect.poll(() => cenaPintada(page)).not.toBe('');
  const quadro = await cenaPintada(page);
  await page.evaluate(() => new Promise((ok) => setTimeout(ok, 700)));
  expect(await cenaPintada(page)).toBe(quadro);
  await expect(page.getByRole('button', { name: /o movimento$/ })).toHaveCount(0);
});

test('boas-vindas sem as imagens: a tela segue inteira e o "Começar" funciona', async ({ page }) => {
  let pedidos = 0;
  await page.route('**/abertura/hero.webp', (r) => {
    pedidos++;
    return r.abort();
  });
  await page.goto('/');
  await expect.poll(() => pedidos).toBeGreaterThan(0);
  // a que não baixou não é pedida de novo a cada quadro
  await page.evaluate(() => new Promise((ok) => setTimeout(ok, 1000)));
  expect(pedidos).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toBeVisible();
});

test('quem já tem programa não vê o escuro da abertura ao abrir o app', async ({ page }) => {
  await ana(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __palcos: string[] };
    w.__palcos = [];
    new MutationObserver(() => w.__palcos.push(document.documentElement.dataset.palco ?? '')).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-palco'] });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __palcos: string[] }).__palcos)).toEqual([]);
});

for (const [largura, altura] of [[320, 568], [360, 640], [375, 667], [390, 664], [360, 740], [412, 839]] as const)
  test(`boas-vindas a ${largura} × ${altura}: o título, o "Começar" e os termos ficam à vista, sem rolar`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Começar', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('link', { name: 'termos de uso e o aviso de privacidade' })).toBeInViewport();
    expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight])).toEqual([true, true]);
  });

test('as definições do treino ficam em "Entenda o treino", fora do início', async ({ page }) => {
  await ana(page);
  await expect(page.getByText('Como ler o seu treino')).toHaveCount(0);
  const comoLer = await entenda(page, 'Como ler o treino');
  await expect(comoLer.getByText('Série', { exact: true })).toBeVisible();
  await expect(comoLer.getByText('RIR', { exact: true })).toBeVisible();
  // A Ana é iniciante: a linha da fase de aprendizado aparece.
  await expect(comoLer.getByText('As primeiras semanas')).toBeVisible();
});

test.describe('iPhone no Safari, sem instalar', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });

  test('o aviso de instalar aparece até o "Entendi" e não volta', async ({ page }) => {
    await page.goto('/');
    const aviso = page.getByRole('region', { name: 'Instale o app para não perder seus dados' });
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText('Adicionar à Tela de Início');
    await conferir(page);
    // ele vem depois da 1ª tela, sem cobrir a pessoa: o "Começar" à vista, e o começo do aviso também
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole('button', { name: 'Começar', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(aviso).toBeInViewport();
    const [acaba, comeca] = [(await page.locator('.termos-linha').boundingBox())!, (await aviso.boundingBox())!];
    expect(comeca.y).toBeGreaterThanOrEqual(acaba.y + acaba.height - 1);
    await aviso.getByRole('button', { name: 'Entendi' }).click();
    await expect(aviso).toBeHidden();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Começar', exact: true })).toBeVisible();
    await expect(aviso).toBeHidden();
  });
});

test('no Android o aviso de instalar no iPhone não aparece', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Começar', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Instale o app para não perder seus dados' })).toHaveCount(0);
});
