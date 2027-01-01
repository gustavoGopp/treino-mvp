// As imagens paradas dos exercícios (public/miniaturas/<id>.webp), para as listas e para a espera do palco 3D: o fim do
// movimento, no ângulo em que o exercício abre, recortado em volta do desenho e com o fundo transparente.
// Uso: node scripts/animacao-3d/miniaturas.mjs [id id ...]
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { abrirEstudio } from './fotografar.mjs';

const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('src/engine/tresd/dados').map((f) => f.replace('.bin', ''));
mkdirSync('public/miniaturas', { recursive: true });
const estudio = await abrirEstudio(720, 720, { abas: 3 });
let bytes = 0;
await estudio.fotos(
  ids.map((id) => ({ id, recorte: 360 })),
  (o, img) => {
    bytes += img.length;
    writeFileSync(`public/miniaturas/${o.id}.webp`, img);
  },
);
await estudio.fechar();
if (estudio.erros.length) throw new Error([...new Set(estudio.erros)].join('\n'));
console.log(`${ids.length} imagens, ${Math.round(bytes / 1000)} kB`);
