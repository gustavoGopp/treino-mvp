// Leva a malha do corpo (corpo.json e corpo.bin, feitos por corpo/exporta.py e corpo/alonga.py) para os dois arquivos que o
// app baixa: gente.bin (a pessoa vestida) e musculos.bin (músculos e ossos). Nenhum ponto é tirado: os triângulos são
// postos numa ordem em que os vizinhos ficam juntos, e cada número vira a diferença para o anterior (./arquivo.mjs).
// Uso: node scripts/animacao-3d/empacotar-corpo.mjs <pasta com corpo.json e corpo.bin>
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const pasta = process.argv[2];
if (!pasta) throw new Error('diga a pasta com corpo.json e corpo.bin');
const meta = JSON.parse(readFileSync(`${pasta}/corpo.json`, 'utf8'));
const b = readFileSync(`${pasta}/corpo.bin`);
const B = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

/** Os triângulos numa ordem em que cada um encosta no anterior sempre que dá. */
function emOrdem(f) {
  const n = f.length / 3;
  const deV = new Map();
  for (let i = 0; i < f.length; i++) (deV.get(f[i]) ?? deV.set(f[i], []).get(f[i])).push((i / 3) | 0);
  const feito = new Uint8Array(n);
  const out = [];
  const fila = [];
  for (let s = 0; s < n; s++) {
    if (feito[s]) continue;
    fila.push(s);
    while (fila.length) {
      const t = fila.pop();
      if (feito[t]) continue;
      feito[t] = 1;
      out.push(f[t * 3], f[t * 3 + 1], f[t * 3 + 2]);
      for (let k = 0; k < 3; k++) for (const x of deV.get(f[t * 3 + k])) if (!feito[x]) fila.push(x);
    }
  }
  return out;
}

const partes = [];
let total = 0;
const guarda = (valores) => {
  const ini = total;
  partes.push(valores);
  total += valores.length;
  return ini;
};
const zz = (v) => ((v << 1) ^ (v >> 15)) & 65535;
const dif = (a, x) => zz(((a - x) << 16) >> 16);

function malha(d, aberta) {
  const f0 = new Uint32Array(B, d.f, d.t * 3);
  const f = emOrdem(f0);
  // os pontos, na ordem em que aparecem nos triângulos
  const novo = new Int32Array(d.n).fill(-1);
  const velho = [];
  const idx = f.map((v) => {
    if (novo[v] < 0) {
      novo[v] = velho.length;
      velho.push(v);
    }
    return novo[v];
  });
  if (velho.length > 65535) throw new Error('pontos demais para um índice de 16 bits');
  const coluna = (arr, k, passo) => velho.map((v) => arr[v * passo + k]);
  const emDif = (c) => c.map((v, i) => dif(v, i ? c[i - 1] : 0));
  const p = new Int16Array(B, d.p, d.n * 3);
  const no = new Int8Array(B, d.no, d.n * 4);
  const o = { n: velho.length, t: f.length / 3, liso: d.liso };
  o.p = guarda([0, 1, 2].flatMap((k) => emDif(coluna(p, k, 3))));
  o.no = guarda([0, 1, 2].flatMap((k) => emDif(coluna(no, k, 4))));
  for (const k of ['bi', 'bw']) o[k] = guarda([0, 1, 2, 3].flatMap((c) => emDif(coluna(new Uint8Array(B, d[k], d.n * 4), c, 4))));
  o.g = guarda(emDif(coluna(new Uint8Array(B, d.g, d.n), 0, 1)));
  if (d.c != null) o.c = guarda([0, 1, 2].flatMap((c) => emDif(coluna(new Uint8Array(B, d.c, d.n * 4), c, 4))));
  let topo = 0;
  o.f = guarda(
    idx.map((v) => {
      const r = topo - v;
      if (v === topo) topo++;
      return zz((r << 16) >> 16);
    }),
  );
  // a mão aberta: a diferença para a mão fechada
  if (aberta != null) {
    const a = new Int16Array(B, aberta, d.n * 3);
    o.a = guarda([0, 1, 2].flatMap((k) => velho.map((v) => dif(a[v * 3 + k], p[v * 3 + k]))));
  }
  return o;
}
function grava(nome, monta) {
  partes.length = 0;
  total = 0;
  const j = Buffer.from(JSON.stringify(monta()));
  const t = Buffer.alloc(4);
  t.writeUInt32LE(j.length);
  const alto = Buffer.alloc(total);
  const baixo = Buffer.alloc(total);
  let i = 0;
  for (const l of partes) for (const v of l) ((alto[i] = v >> 8), (baixo[i++] = v & 255));
  const saida = gzipSync(Buffer.concat([t, j, alto, baixo]), { level: 9 });
  writeFileSync(new URL(`../../src/engine/tresd/corpo/${nome}.bin`, import.meta.url), saida);
  console.log(nome, saida.length);
}
grava('gente', () => ({ J: meta.J, malhas: Object.fromEntries(Object.entries(meta.gente).map(([k, d]) => [k, malha(d, k === 'pele' ? meta.aberta : null)])) }));
grava('musculos', () => ({ malhas: { musculos: malha(meta.musculos), ossos: malha(meta.ossos) } }));
