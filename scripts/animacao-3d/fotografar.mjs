// Fotografa o palco 3D do app de verdade (src/engine/tresd/palco.ts), servido pelo Vite, no Chromium dos testes.
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

/** Abre o palco num quadro de largura × altura. `foto` recebe o que mostrar e devolve a imagem em base64. */
export async function abrirEstudio(largura, altura, { escala = 1, abas = 1 } = {}) {
  const vite = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three'] } });
  await vite.listen();
  const caminho = '/opt/pw-browsers/chromium';
  const navegador = await chromium.launch({ ...(existsSync(caminho) ? { executablePath: caminho } : {}), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const erros = [];
  const paginas = await Promise.all(
    Array.from({ length: abas }, async () => {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala });
      pagina.on('pageerror', (e) => erros.push(e.message));
      pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
      const base = `http://localhost:${vite.httpServer.address().port}`;
      await pagina.route('**/estudio', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="p" style="position:relative;width:100vw;height:100vh"></div><style>canvas{width:100%;height:100%;display:block}</style>' }));
      await pagina.goto(`${base}/estudio`);
      await pagina.evaluate(async () => {
        const m = await import('/src/engine/tresd/palco.ts');
        const palco = await m.oPalco();
        // só o corpo e o aparelho, num quadrado; a sombra (meio transparente) não conta para o tamanho
        const recortar = (tela, lado) => {
          const c = document.createElement('canvas');
          [c.width, c.height] = [tela.width, tela.height];
          const x = c.getContext('2d');
          x.drawImage(tela, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height).data;
          let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
          for (let i = 0; i < d.length / 4; i++)
            if (d[i * 4 + 3] > 200) {
              const [a, b] = [i % c.width, Math.floor(i / c.width)];
              [x0, y0, x1, y1] = [Math.min(x0, a), Math.min(y0, b), Math.max(x1, a), Math.max(y1, b)];
            }
          const n = Math.max(x1 - x0, y1 - y0) * 1.1;
          const r = document.createElement('canvas');
          r.width = r.height = lado;
          const y = r.getContext('2d');
          y.imageSmoothingQuality = 'high';
          y.drawImage(c, (x0 + x1 - n) / 2, (y0 + y1 - n) / 2, n, n, 0, 0, lado, lado);
          return r.toDataURL('image/webp', 0.8);
        };
        // o = { id, modo, erro, camera, u: o ponto do 1º trecho em movimento (0 a 1), fundo }
        globalThis.fotografar = async (o) => {
          const mov = await m.movimentoDe(o.id);
          const F = mov.c.fases;
          const i = F.findIndex((f) => f.tipo !== 'pausa');
          const f = F[i];
          const ini = F.slice(0, i).reduce((s, x) => s + x.dur, 0);
          // o instante em que o movimento chega ao ponto pedido
          const alvo = (o.u ?? 1) * mov.c.passos;
          let t = ini;
          for (let k = 0; k <= 200; k++) {
            const q = ini + (f.dur * k) / 200.001;
            if (Math.abs(mov.instante(q).x - alvo) < Math.abs(mov.instante(t).x - alvo)) t = q;
          }
          let quadro;
          const sair = palco.mostrar(document.getElementById('p'), { mov, arrastar: false, ritmo: 1, passo: () => ({ t: o.t ?? t, modo: o.modo ?? 'tec', erro: o.erro ?? '', camera: o.camera ?? null, tocando: true, etiquetas: false }), aoDesenhar: (q) => (quadro = q) });
          palco.desenhar(0);
          palco.giro.salta = true;
          palco.desenhar(0);
          const url = o.recorte ? recortar(palco.tela, o.recorte) : palco.tela.toDataURL('image/png');
          sair();
          return [url.slice(url.indexOf(',') + 1), quadro];
        };
      });
      return pagina;
    }),
  );
  return {
    erros,
    /** Fotografa a lista, repartida entre as abas; `cada(o, imagem, quadro)` recebe uma por vez. */
    async fotos(lista, cada) {
      const fila = [...lista];
      await Promise.all(
        paginas.map(async (p) => {
          for (let o = fila.shift(); o; o = fila.shift()) {
            const [b64, quadro] = await p.evaluate((x) => globalThis.fotografar(x), o);
            await cada(o, Buffer.from(b64, 'base64'), quadro);
          }
        }),
      );
    },
    async fechar() {
      await navegador.close();
      await vite.close();
    },
  };
}
