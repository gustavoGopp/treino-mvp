import { cp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { expect, test, tocarEmEntendi, type Page } from './base';
import { ana, maisOpcoes, abrirTrocar, terminarTreino } from './jornada';

// "O treino não tropeça" (31/12/2026; docs/revisoes/nao-tropeca): o que quebrava a continuidade do treino.

async function comecar(page: Page) {
  await ana(page);
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A' }).click();
  await expect(page.getByRole('button', { name: /^Série feita/ })).toBeVisible();
}
async function serie(page: Page, rir = '2') {
  const carga = page.getByLabel('Carga', { exact: true });
  if ((await carga.count()) && (await carga.evaluate((e) => e.tagName)) === 'SELECT') await carga.selectOption({ index: 3 });
  await page.getByRole('radio', { name: rir, exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
}
type Guardado = {
  sessaoAtual?: { diaId: string; exercicios: { exId: string; series: unknown[] }[] };
  programa: { programa: { dias: { id: string; exercicios: { exId: string; series: number }[] }[] } };
  historico: { exercicios: { exId: string; series: { carga: unknown; reps?: number; rir?: number }[] }[] }[];
};
/** Lê (e, com `novo`, grava) o estado guardado no aparelho. */
const guardado = (page: Page, novo?: Guardado) =>
  page.evaluate(
    (n) =>
      new Promise<Guardado>((ok, erro) => {
        const abre = indexedDB.open('keyval-store');
        abre.onerror = () => erro(new Error('não abriu'));
        abre.onsuccess = () => {
          const transacao = abre.result.transaction('keyval', n ? 'readwrite' : 'readonly');
          const loja = transacao.objectStore('keyval');
          const pedido: IDBRequest = n ? loja.put(n, 'estado') : loja.get('estado');
          transacao.oncomplete = () => {
            abre.result.close();
            ok(n ?? (pedido.result as Guardado));
          };
        };
      }),
    novo,
  );
const descanso = (page: Page) => page.getByRole('region', { name: 'Descanso' });

test('dois toques seguidos em "Pular" não marcam nada na tela que aparece embaixo do dedo', async ({ page }) => {
  await comecar(page);
  await serie(page, '1');
  await page.waitForTimeout(1100);
  const caixa = (await descanso(page).getByRole('button', { name: 'Pular' }).boundingBox())!;
  const [x, y] = [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2];
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await expect(descanso(page)).toBeHidden();
  // a reserva continua a da última série
  await expect(page.getByRole('radio', { name: '1', exact: true })).toBeChecked();
});

test('o voltar do celular fecha a folha aberta e só depois sai do treino', async ({ page }) => {
  await comecar(page);
  const folha = await maisOpcoes(page);
  await page.goBack();
  await expect(folha).toBeHidden();
  await expect(page).toHaveURL(/\/treino$/);
  // uma folha no lugar da outra: um voltar só fecha a que está aberta
  await abrirTrocar(page);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/treino$/);
  // fechada pelo botão, não sobra passo: o próximo voltar sai da tela
  await maisOpcoes(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(100);
  await page.goBack();
  await expect(page).toHaveURL(/\/programa$/);
});

test('recarregar com uma folha aberta não deixa um "voltar" que não faz nada', async ({ page }) => {
  await comecar(page);
  const antes = page.url();
  await maisOpcoes(page);
  await page.waitForFunction(() => (window.history.state as { folha?: boolean } | null)?.folha);
  await page.reload();
  await page.waitForFunction(() => !(window.history.state as { folha?: boolean } | null)?.folha);
  await expect(page).toHaveURL(antes);
  await page.goBack();
  await expect(page).not.toHaveURL(antes);
});

test('sair da tela por um botão de dentro da folha não deixa passo sobrando', async ({ page }) => {
  await comecar(page);
  await serie(page);
  await terminarTreino(page);
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
  await page.waitForTimeout(100);
  await expect(page).toHaveURL(/\/treino\/fim$/);
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
});

test('"Série feita" não sai do lugar quando a reserva é escolhida', async ({ page }) => {
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  const botao = page.getByRole('button', { name: /^Série feita/ });
  const antes = (await botao.boundingBox())!.y;
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await expect(botao).not.toHaveAttribute('aria-disabled');
  expect(Math.abs((await botao.boundingBox())!.y - antes)).toBeLessThanOrEqual(1);
});

test('no descanso, a ação principal fica no mesmo lugar e à vista a cada série, em 360 × 640', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await comecar(page);
  await serie(page);
  const acao = page.locator('.descanso-acao button');
  await expect(acao).toBeInViewport({ ratio: 1 });
  const y1 = (await acao.boundingBox())!.y;
  await expect(acao).toBeEnabled();
  await acao.click();
  await expect(descanso(page)).toContainText(/A seguir · série 3|A seguir · exercício/);
  await expect(acao).toBeInViewport({ ratio: 1 });
  expect(Math.abs((await acao.boundingBox())!.y - y1)).toBeLessThanOrEqual(1);
});

test('quando o tempo acaba, os três botões ficam, e "+15 s" ainda soma', async ({ page }) => {
  await comecar(page);
  await serie(page);
  for (let n = 0; n < 40; n++) {
    const menos = descanso(page).getByRole('button', { name: '−15 s' });
    if (await menos.isDisabled()) break;
    await menos.click();
  }
  await expect(descanso(page)).toContainText('Hora da próxima série');
  await expect(descanso(page).getByRole('button', { name: 'Ok', exact: true })).toBeVisible();
  await descanso(page).getByRole('button', { name: '+15 s' }).click();
  await expect(descanso(page).getByRole('timer')).toHaveText(/^0:1\d$/);
});

test('o som do descanso se desliga ali mesmo, e a escolha fica no aparelho', async ({ page }) => {
  await comecar(page);
  await serie(page);
  const som = descanso(page).getByRole('button', { name: 'Som do fim do descanso' });
  await expect(som).toHaveAttribute('aria-pressed', 'true');
  await som.click();
  await expect(som).toHaveText('Som desligado');
  expect(await page.evaluate(() => localStorage.getItem('treino-som-descanso'))).toBe('nao');
});

test('a troca se desfaz com um toque enquanto a alternativa não tem série', async ({ page }) => {
  await comecar(page);
  const nome = await page.locator('.ex-sessao h1').innerText();
  const trocar = await abrirTrocar(page);
  await trocar.getByRole('button').first().click();
  await expect(page.locator('.ex-sessao h1')).not.toHaveText(nome);
  await page.getByRole('button', { name: 'Desfazer a troca' }).click();
  await expect(page.locator('.ex-sessao h1')).toHaveText(nome);
  await expect(page.getByRole('button', { name: 'Desfazer a troca' })).toHaveCount(0);
});

test('quem terminou sem querer volta ao treino, com as séries que tinha', async ({ page }) => {
  await comecar(page);
  await serie(page);
  await terminarTreino(page);
  await page.getByRole('button', { name: 'Terminei sem querer. Voltar ao treino' }).click();
  await expect(page).toHaveURL(/\/treino$/);
  await expect(page.getByRole('list', { name: 'Séries feitas' }).getByRole('listitem').first()).toBeVisible();
});

test('com um exercício pulado, o fim da lista leva de volta a ele', async ({ page }) => {
  await comecar(page);
  const primeiro = await page.locator('.ex-sessao h1').innerText();
  // o 1º fica para depois; os outros são gravados como feitos, menos a última série do último
  await expect.poll(async () => !!(await guardado(page)).sessaoAtual).toBe(true);
  const e = await guardado(page);
  const dia = e.programa.programa.dias.find((d) => d.id === e.sessaoAtual!.diaId)!;
  e.sessaoAtual!.exercicios.forEach((x, i, l) => {
    const n = dia.exercicios.find((y) => y.exId === x.exId)!.series;
    // no aprendizado, a Ana faz 2 séries onde o programa tem 3: uma feita no último deixa a última por fazer
    if (i > 0) x.series = Array.from({ length: i === l.length - 1 ? 1 : n }, () => ({ carga: { tipo: 'kg', kg: 5 }, reps: 10, rir: 2 }));
  });
  const ultimo = e.sessaoAtual!.exercicios.length - 1;
  await guardado(page, e);
  await page.evaluate((indice) => {
    const aberto = 'treino-mvp:exercicio-aberto';
    localStorage.setItem(aberto, JSON.stringify({ ...(JSON.parse(localStorage.getItem(aberto)!) as object), indice }));
  }, ultimo);
  await page.reload();
  await serie(page);
  await expect(descanso(page)).toContainText(/A seguir · exercício 1 de/);
  await expect(descanso(page)).toContainText(primeiro);
  await descanso(page).getByRole('button', { name: 'Pular' }).click();
  await expect(page.locator('.ex-sessao h1')).toHaveText(primeiro);
});

// ---- os dados do treino (versão 11; ok do Gustavo em 31/12/2026)
test('com o app fechado no meio, voltam a série preenchida, o exercício aberto e o relógio do descanso', async ({ page }) => {
  await comecar(page);
  await serie(page);
  await descanso(page).getByRole('button', { name: 'Mudar', exact: true }).click();
  await page.getByRole('button', { name: 'Mais uma repetição' }).click();
  await page.getByRole('radio', { name: '3', exact: true }).check();
  const reps = await page.locator('output.valor-grande:visible').innerText();
  const nome = await page.locator('.ex-sessao h1').innerText();
  // outra aba do mesmo aparelho: a memória da aba não vem junto, como no app fechado pelo celular
  const outra = await page.context().newPage();
  await page.close();
  await outra.goto('/treino');
  await expect(descanso(outra).getByRole('timer')).toHaveText(/^\d:\d\d$/);
  await descanso(outra).getByRole('button', { name: 'Mudar', exact: true }).click();
  await expect(outra.locator('.ex-sessao h1')).toHaveText(nome);
  await expect(outra.locator('output.valor-grande:visible')).toHaveText(reps);
  await expect(outra.getByRole('radio', { name: '3', exact: true })).toBeChecked();
});

test('"Quantas ainda conseguiria?" em branco salva a série, e tocar de novo limpa a resposta', async ({ page }) => {
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  const dois = page.getByRole('radio', { name: '2', exact: true });
  await dois.click();
  await expect(dois).toBeChecked();
  await dois.click();
  await expect(dois).not.toBeChecked();
  await expect(page.getByText('Não sabe? Deixe em branco.')).toBeVisible();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await expect(descanso(page)).toBeVisible();
  await expect.poll(async () => (await guardado(page)).sessaoAtual!.exercicios[0]!.series[0]).toMatchObject({ carga: { tipo: 'kg', kg: 8 }, em: expect.any(String) as unknown });
  expect((await guardado(page)).sessaoAtual!.exercicios[0]!.series[0]).not.toHaveProperty('rir');
});

test('"Trocar sempre" deixa a alternativa no programa, e um toque volta ao de antes', async ({ page }) => {
  await comecar(page);
  const nome = await page.locator('.ex-sessao h1').innerText();
  await (await abrirTrocar(page)).getByRole('button').first().click();
  await page.getByRole('button', { name: 'Trocar sempre' }).click();
  await expect(page.getByRole('button', { name: 'Só neste treino' })).toBeVisible();
  const nova = await page.locator('.ex-sessao h1').innerText();
  await serie(page);
  await terminarTreino(page);
  await page.goto('/programa');
  await page.getByRole('tab').first().click();
  await page.getByRole('button', { name: new RegExp(`^${nova}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Voltar ao de antes' }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${nome}`) })).toBeVisible();
});

test('as máquinas anotadas antes perguntam uma vez quais números eram quilo', async ({ page }) => {
  await comecar(page);
  await serie(page);
  await terminarTreino(page);
  const e = await guardado(page);
  e.historico[0]!.exercicios = [
    { exId: 'cadeira-extensora', series: [{ carga: { tipo: 'placa', placa: 45 }, reps: 10, rir: 2 }] },
    { exId: 'puxada-frente', series: [{ carga: { tipo: 'placa', placa: 6 }, reps: 10, rir: 2 }] },
  ];
  await guardado(page, e);
  await page.goto('/programa');
  const folha = page.getByRole('dialog', { name: 'Esses números eram quilos?' });
  await expect(folha.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await folha.getByRole('checkbox', { name: /Cadeira extensora/ }).check();
  await folha.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Pronto. Nas máquinas, o app agora usa quilos.')).toBeVisible();
  await expect.poll(async () => (await guardado(page)).historico[0]!.exercicios.map((x) => x.series[0]!.carga)).toEqual([{ tipo: 'pilha', kg: 45 }, { tipo: 'placa', placa: 6 }]);
  await page.reload();
  await expect(page.getByRole('tabpanel')).toBeVisible();
  await expect(folha).toHaveCount(0);
});

// ---- a versão nova: um servidor com duas versões do app publicado (dist), como numa publicação de verdade
const TIPOS: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' };

test('a versão nova espera o treino acabar e entra na volta ao início', async ({ browser }, info) => {
  test.setTimeout(120_000);
  const pasta = info.outputPath('dist');
  await cp('dist', pasta, { recursive: true });
  let versao = 1;
  const servidor = createServer((q, r) => {
    void (async () => {
      const caminho = new URL(q.url!, 'http://x').pathname;
      const ler = async (c: string) => {
        const corpo = await readFile(join(pasta, c));
        r.writeHead(200, { 'content-type': TIPOS[extname(c)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
        // a versão 2 é o mesmo app, com outra marca no service worker e no index.html
        r.end(versao === 2 && c === '/sw.js' ? `${corpo.toString()}\n// versão 2` : versao === 2 && c === '/index.html' ? corpo.toString().replace('<head>', '<head><meta name="versao" content="2">') : corpo);
      };
      try {
        await ler(caminho === '/' ? '/index.html' : caminho);
      } catch {
        // como na hospedagem: endereço de tela devolve o index, e pedaço que não existe mais é 404
        if (extname(caminho)) r.writeHead(404).end();
        else await ler('/index.html');
      }
    })();
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const porta = (servidor.address() as { port: number }).port;
  const contexto = await browser.newContext({ ...info.project.use, baseURL: `http://localhost:${porta}` });
  try {
    const page = await contexto.newPage();
    await tocarEmEntendi(page);
    await comecar(page);
    // a própria troca de versão recarrega a página no meio da pergunta: aí ainda não há resposta
    const esperando = () =>
      page
        .evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)
        .catch((erro: Error) => {
          if (/context was destroyed|navigation/i.test(erro.message)) return undefined;
          throw erro;
        });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    versao = 2;
    await page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()));
    await expect.poll(esperando, { timeout: 60_000 }).toBe(true);
    // com o treino aberto, voltar ao app não troca nada: o treino termina com a versão em que começou
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await serie(page);
    await terminarTreino(page);
    await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
    expect(await esperando()).toBe(true);
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
    // no início, na próxima volta ao app, a versão nova entra, e o treino está guardado
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect.poll(esperando, { timeout: 20_000 }).toBe(false);
    await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
    expect((await guardado(page)).historico).toHaveLength(1);
  } finally {
    await contexto.close();
    servidor.closeAllConnections();
    servidor.close();
    await rm(pasta, { recursive: true, force: true });
  }
});
