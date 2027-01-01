// Uma folha de conferência: várias fotos do palco 3D lado a lado.
// Uso: node scripts/animacao-3d/folha.mjs <saida.png> <id[:modo[:erro[:camera[:u]]]]> ...
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { abrirEstudio } from './fotografar.mjs';

const [saida, ...pedidos] = process.argv.slice(2);
const N = Number(process.env.N ?? 260);
const COLUNAS = Number(process.env.COLUNAS ?? 8);
const lista = pedidos.map((p, i) => {
  const [id, modo, erro, camera, u] = p.split(':');
  return { i, id, modo: modo || 'tec', erro: erro || '', camera: camera || null, u: u ? Number(u) : 1, nome: p };
});
const estudio = await abrirEstudio(N, N, { abas: 3 });
const imagens = [];
await estudio.fotos(lista, (o, img) => (imagens[o.i] = `<figure><img src="data:image/png;base64,${img.toString('base64')}"><figcaption>${o.nome}</figcaption></figure>`));
await estudio.fechar();
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: COLUNAS * N, height: 100 } });
await p.setContent(`<style>body{margin:0;background:#e3eeea;display:grid;grid-template-columns:repeat(${COLUNAS},${N}px);font:12px sans-serif}figure{margin:0}img{display:block;width:${N}px}</style>${imagens.join('')}`);
writeFileSync(saida, await p.screenshot({ fullPage: true }));
await b.close();
console.log(estudio.erros.length ? [...new Set(estudio.erros)].join('\n').slice(0, 2000) : 'sem erro');
