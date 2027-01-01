import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect as esperar, test, type Page } from './base';
import { abrirGuiaCompleto, ana, folhaPronta } from './jornada';

// O movimento com a pessoa em 3D (docs/animacao-3d.md). Sem placa de vídeo, como nestes testes, o app usa o desenho do
// Boneco, e é o que os outros testes de tela conferem. Aqui o 3D é ligado à força, e o navegador faz a conta no processador.
test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

// montar o corpo e o desenho das luzes no processador leva alguns segundos; num celular, a placa de vídeo faz
const expect = esperar.configure({ timeout: 20_000 });
// No GitHub, o teste que monta o palco duas vezes levou 30,5 s, com tudo certo, e estourou o limite de 30 s (01/01/2027; aqui, 11 s):
// só tirar a placa esperou 10,9 s pelo desenho feito no processador. O rastro mostra cada passo andando até o fim.
test.describe.configure({ timeout: 90_000 });

const ligar3d = (page: Page) => page.addInitScript(() => localStorage.getItem('treino-mvp:boneco-3d') ?? localStorage.setItem('treino-mvp:boneco-3d', 'sempre'));
const abrirTreino = async (page: Page) => {
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
};
/** Quantos pontos da tela do palco têm desenho: o palco em branco dá zero. */
const pintados = (page: Page, onde: string) =>
  page.locator(`${onde} canvas`).evaluate((c: HTMLCanvasElement) => {
    const copia = document.createElement('canvas');
    [copia.width, copia.height] = [60, 60];
    const x = copia.getContext('2d')!;
    // a cópia só vale no mesmo quadro em que o palco desenhou
    return new Promise<number>((ok) => {
      let n = 0;
      const ver = () => {
        x.drawImage(c, 0, 0, 60, 60);
        const d = x.getImageData(0, 0, 60, 60).data;
        const cheios = d.filter((v, i) => i % 4 === 3 && v > 0).length;
        if (cheios || ++n > 60) ok(cheios);
        else requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    });
  });

test('com placa de vídeo, a pessoa em 3D aparece na série, no "Como fazer" e no guia, sem nada barrado nem erro', async ({ page }) => {
  const problemas: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problemas.push(m.text()));
  page.on('pageerror', (e) => problemas.push(e.message));
  await ligar3d(page);
  await ana(page);
  // as listas usam a imagem parada do exercício
  await expect.poll(() => page.locator('.miniatura.em3d img').first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await abrirTreino(page);
  await expect(page.locator('.palco-repouso .palco3d[data-pronto]')).toBeVisible();
  expect(await pintados(page, '.palco-repouso')).toBeGreaterThan(100);

  await page.getByRole('button', { name: /^Como fazer: ampliar/ }).click();
  await folhaPronta(page);
  const folha = page.getByRole('dialog', { name: 'Como fazer' });
  await expect(folha.locator('.palco3d[data-pronto]')).toBeVisible();
  // um palco só para o app inteiro: ele muda de lugar, e não se multiplica
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(folha.getByRole('group', { name: 'Ângulo' }).getByRole('button')).toHaveText(['Diagonal', 'Lado', 'Frente', 'Costas']);
  await folha.getByRole('button', { name: 'Costas' }).click();
  await expect(folha.getByRole('button', { name: 'Costas' })).toHaveAttribute('aria-pressed', 'true');
  await folha.getByRole('button', { name: 'Músculos' }).click();
  await expect(folha.locator('[data-etiqueta]').first()).toBeVisible();
  await folha.getByRole('button', { name: 'Trajetória' }).click();
  await expect(folha.locator('.angulo3d text')).toHaveText(/^\d+°$/);
  await folha.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.locator('.palco-repouso .palco3d[data-pronto]')).toBeVisible();

  await abrirGuiaCompleto(page);
  await expect(page.locator('.stage .palco3d[data-pronto]')).toBeVisible();
  expect(problemas).toEqual([]);
});

// Os ids dos erros no texto e no motor são diferentes em 58 exercícios; pelo id, a aba Erros mostrava o movimento certo.
test('a aba Erros do guia aponta onde está o erro também quando o texto e o motor dão nomes diferentes a ele', async ({ page }) => {
  await ligar3d(page);
  await page.goto('/guia/abdominal-declinado');
  await expect(page.locator('.stage .palco3d[data-pronto]')).toBeVisible();
  // a pessoa nasce na resolução da tela do celular (até 3 pontos por ponto); antes, o teto era 2
  const nitidez = await page.locator('.stage canvas').evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth / window.devicePixelRatio);
  expect(nitidez).toBeGreaterThan(0.98);
  await page.getByRole('button', { name: 'Erros', exact: true }).click();
  await expect(page.locator('.stage [data-etiqueta="erro"]')).toHaveText('aqui');
});

test('se o movimento em 3D não baixa, o desenho do Boneco entra no lugar', async ({ page }) => {
  await ligar3d(page);
  await page.route('**/assets/goblet-*.bin', (r) => r.abort());
  await page.goto('/guia/goblet');
  await expect(page.locator('.stage svg path').first()).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('se a rede para no meio, o desenho do Boneco entra depois de 12 s', async ({ page }) => {
  await ligar3d(page);
  await page.route('**/assets/musculos-*.bin', () => new Promise(() => undefined));
  await page.goto('/guia/goblet');
  await expect(page.locator('.stage .espera3d')).toBeVisible();
  await expect(page.locator('.stage svg path').first()).toBeVisible();
});

test('"Voltar à posição inicial" volta mesmo, com o guia em 3D tocando', async ({ page }) => {
  await ligar3d(page);
  await page.goto('/guia/goblet');
  await expect(page.locator('.stage .palco3d[data-pronto]')).toBeVisible();
  // na Trajetória, o número é quanto a junta que mais mexe dobrou: em pé, quase nada
  await page.getByRole('button', { name: 'Trajetória', exact: true }).click();
  const graus = async () => parseInt((await page.locator('.angulo3d text').textContent()) || '0', 10);
  await expect.poll(graus).toBeGreaterThan(60);
  await page.getByRole('button', { name: /posição inicial/ }).click();
  await expect.poll(graus).toBeLessThan(15);
});

test('se o sistema tira a placa de vídeo com o palco fora da tela, o 3D volta na próxima vez', async ({ page }) => {
  await ligar3d(page);
  await ana(page);
  await abrirTreino(page);
  await expect(page.locator('.palco-repouso .palco3d[data-pronto]')).toBeVisible();
  await page.locator('.palco-repouso canvas').evaluate((c: HTMLCanvasElement) => ((window as unknown as { palco: HTMLCanvasElement }).palco = c));
  await page.getByRole('link', { name: /^Voltar ao início/ }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { palco: HTMLCanvasElement }).palco.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await page.getByText('Continuar o treino em andamento').click();
  await expect(page.locator('.palco-repouso .palco3d[data-pronto]')).toBeVisible();
  expect(await pintados(page, '.palco-repouso')).toBeGreaterThan(100);
});

// No GitHub, com a máquina lenta, "saiu da tela" e "voltou" chegavam juntos quando o palco mudava de lugar, e a pessoa ficava
// parada para sempre (01/01/2027, PR 19). Aqui todo aviso do palco vem com um "saiu" antes.
test('quando "saiu da tela" e "voltou" chegam juntos, a pessoa em 3D segue em movimento', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.IntersectionObserver;
    window.IntersectionObserver = class extends Original {
      constructor(f: IntersectionObserverCallback, o?: IntersectionObserverInit) {
        super((es, io) => f(es.flatMap((e) => (e.target.tagName === 'CANVAS' ? [{ ...e, target: e.target, isIntersecting: false }, e] : [e])), io), o);
      }
    };
  });
  await ligar3d(page);
  await page.goto('/guia/goblet');
  await expect(page.locator('.stage .palco3d[data-pronto]')).toBeVisible();
  await page.getByRole('button', { name: 'Trajetória', exact: true }).click();
  const graus = async () => parseInt((await page.locator('.angulo3d text').textContent()) || '0', 10);
  await expect.poll(graus).toBeGreaterThan(60);
});

test('quem prefere o Boneco escolhe em "Ajustes", e pode voltar ao 3D', async ({ page }) => {
  await ligar3d(page);
  await ana(page);
  await page.goto('/dados');
  const opcao = (name: string) => page.getByRole('radiogroup', { name: 'Estilo do Boneco' }).getByRole('radio', { name, exact: true });
  await expect(opcao('3D')).toBeChecked();
  await opcao('Manequim').check();
  await page.goto('/guia/goblet');
  await expect(page.locator('.stage svg path').first()).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('começado o treino, os movimentos em 3D dos outros exercícios do dia são baixados, para abrir mesmo se a rede cair', async ({ page }) => {
  await ligar3d(page);
  const baixados = new Set<string>();
  page.on('requestfinished', (r) => r.url().match(/\/assets\/(.+)-[^-]+\.bin$/)?.[1] && baixados.add(r.url()));
  await ana(page);
  await abrirTreino(page);
  await expect(page.locator('.palco-repouso .palco3d[data-pronto]')).toBeVisible();
  // os dois arquivos do corpo e mais de um exercício
  await expect.poll(() => baixados.size, { timeout: 20_000 }).toBeGreaterThanOrEqual(6);
});

// O 3D vem à parte do pacote inicial (orcamento.spec.ts). Medido em 01/01/2027: 148 kB de biblioteca e palco, 1,24 MB do
// corpo (uma vez só, e fica guardado) e, em média, 17 kB por exercício.
test('o peso do 3D: a biblioteca, o corpo e os exercícios ficam no tamanho medido', () => {
  const arquivos = readdirSync('dist/assets');
  const bytes = (f: string) => readFileSync(`dist/assets/${f}`).length;
  const js = arquivos.filter((f) => /^(palco|Palco3d|Movimento3d)-.*\.js$/.test(f));
  expect(js.length).toBeGreaterThan(0);
  expect(js.reduce((s, f) => s + gzipSync(readFileSync(`dist/assets/${f}`)).length, 0) / 1000).toBeLessThan(155);
  expect(arquivos.filter((f) => /^(gente|musculos)-.*\.bin$/.test(f)).reduce((s, f) => s + bytes(f), 0) / 1000).toBeLessThan(1300);
  const exercicios = arquivos.filter((f) => /\.bin$/.test(f) && !/^(gente|musculos)-/.test(f));
  expect(exercicios).toHaveLength(171);
  expect(exercicios.reduce((s, f) => s + bytes(f), 0) / exercicios.length / 1000).toBeLessThan(20);
});
