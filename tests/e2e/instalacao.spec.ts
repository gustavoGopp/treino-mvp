import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { expect, test } from './base';

// A instalação que deixa o app pronto sem rede (public/sw-instalar.js). Em 01/01/2027, no endereço do app, a 1ª visita
// levava 147 s, porque mais de mil arquivos pequenos eram baixados um de cada vez. O teste conta os pedidos em vez do
// tempo: é o número de idas à rede que faz a demora, e ele não muda com a velocidade da máquina.
const TIPOS: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const POLITICA = "script-src 'self'";

/** O app publicado (dist), num servidor que anota o que foi pedido. */
async function servir(semPacote = false) {
  const pedidos: string[] = [];
  const servidor = createServer((q, r) => {
    const caminho = new URL(q.url!, 'http://x').pathname;
    pedidos.push(caminho);
    if (semPacote && caminho === '/instalacao-pacote.json') return void r.writeHead(404).end();
    const arquivo = extname(caminho) ? caminho : '/index.html';
    readFile(join('dist', arquivo)).then(
      (corpo) => r.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', 'content-security-policy': POLITICA }).end(corpo),
      () => r.writeHead(404).end(),
    );
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  return {
    pedidos,
    url: `http://localhost:${(servidor.address() as { port: number }).port}/`,
    fechar: () => {
      servidor.closeAllConnections();
      servidor.close();
    },
  };
}

for (const semPacote of [false, true]) {
  test(semPacote ? 'sem o pacote, a instalação só demora mais, e guarda tudo igual' : 'a 1ª visita traz o app inteiro em poucos pedidos, e guarda tudo', async ({ page }) => {
    test.setTimeout(90_000);
    const s = await servir(semPacote);
    try {
      await page.goto(s.url);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      const lista = JSON.parse(await readFile('dist/instalacao.json', 'utf8')) as string[];
      expect(lista.length).toBeGreaterThan(1000);
      const guardados = await page.evaluate(async () => {
        const cofre = await caches.open((await caches.keys()).find((c) => c.includes('precache'))!);
        return Promise.all((await cofre.keys()).map(async (q) => {
          const r = (await cofre.match(q))!;
          return { arquivo: new URL(q.url).pathname.slice(1), tipo: r.headers.get('content-type'), politica: r.headers.get('content-security-policy'), texto: q.url.endsWith('.js') ? await r.text() : '' };
        }));
      });
      const porNome = new Map(guardados.map((g) => [g.arquivo, g]));
      for (const a of lista) {
        const g = porNome.get(a);
        expect(g?.texto === (await readFile(`dist/${a}`, 'utf8')), a).toBe(true);
        expect(g!.tipo, a).toContain('text/javascript');
        expect(g!.politica, a).toBe(POLITICA); // o Worker do Boneco segue a política que vem com o arquivo dele
      }
      const js = s.pedidos.filter((p) => p.startsWith('/assets/') && p.endsWith('.js')).length;
      if (semPacote) expect(js).toBeGreaterThan(1000);
      else expect(js, 'idas à rede por arquivo do app').toBeLessThan(250);
    } finally {
      s.fechar();
    }
  });
}

test('numa versão nova, com a maior parte no aparelho, o pacote não é baixado de novo', async ({ page }) => {
  test.setTimeout(90_000);
  const s = await servir();
  try {
    await page.goto(s.url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    // como numa atualização: 3 em cada 10 arquivos mudaram, e a instalação roda outra vez
    await page.evaluate(async () => {
      const cofre = await caches.open((await caches.keys()).find((c) => c.includes('precache'))!);
      const js = (await cofre.keys()).filter((q) => q.url.endsWith('.js'));
      await Promise.all(js.filter((_, i) => i % 10 < 3).map((q) => cofre.delete(q)));
      await (await navigator.serviceWorker.getRegistration())!.unregister();
    });
    s.pedidos.length = 0;
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    expect(s.pedidos).toContain('/instalacao.json');
    expect(s.pedidos).not.toContain('/instalacao-pacote.json');
    const faltam = await page.evaluate(async (lista) => {
      const cofre = await caches.open((await caches.keys()).find((c) => c.includes('precache'))!);
      const tem = new Set((await cofre.keys()).map((q) => new URL(q.url).pathname.slice(1)));
      return lista.filter((a) => !tem.has(a));
    }, JSON.parse(await readFile('dist/instalacao.json', 'utf8')) as string[]);
    expect(faltam).toEqual([]);
  } finally {
    s.fechar();
  }
});
