// O motor do app, empacotado para o Node com uma troca só: no lugar do gerador que desenha o aparelho em SVG
// (src/engine/novo/realista/base.mjs) entra ./cena3d.mjs, que guarda a forma 3D de cada peça. O movimento, as medidas
// e os aparelhos são os mesmos do app.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const ENTRADA = `
import { EXERCICIOS, CORPOS, duracao, instante } from './src/engine/novo/app';
import { resolver, poseEmPe } from './src/engine/novo/esqueleto';
import { equipamentoRealista } from './src/engine/novo/equipamento';
import { VISTAS } from './src/engine/novo/desenho';
/** As peças do aparelho num quadro, em 3D (cm). */
const aparelho = (q, id) => (q.pecas ? equipamentoRealista(q.pecas, VISTAS.quina, 'claro', id).itens.map((i) => ({ ...i.g3, peca: i.pp?.peca })).filter((g) => g.p || g.fio || g.esfera || g.placa) : null);
export { EXERCICIOS, CORPOS, duracao, instante, resolver, poseEmPe, aparelho };
`;
const cena3d = {
  name: 'cena-em-3d',
  setup(b) {
    b.onResolve({ filter: /(realista|\.)\/base\.mjs$/ }, (a) =>
      a.importer.endsWith('cena3d.mjs') ? undefined : { path: fileURLToPath(new URL('./cena3d.mjs', import.meta.url)) },
    );
  },
};
const { outputFiles } = await build({
  stdin: { contents: ENTRADA, resolveDir: RAIZ, loader: 'ts' },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  plugins: [cena3d],
});
export const MOTOR = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
