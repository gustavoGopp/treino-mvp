// O formato dos arquivos do palco 3D: [tamanho do cabeçalho, em 4 bytes][cabeçalho em JSON][números em 16 bits], tudo
// comprimido com gzip. Os números vão por coluna (o mesmo valor em todos os pontos do movimento, um depois do outro), a
// diferença para o anterior, com o byte de cima separado do de baixo: assim o que quase não muda comprime bem.
// Quem lê no app é src/engine/tresd/arquivo.ts.
import { gunzipSync, gzipSync } from 'node:zlib';

/** linhas: uma por ponto do movimento, todas com o mesmo tanto de números inteiros. */
export function colunas(linhas) {
  const n = linhas.length;
  const k = linhas[0]?.length ?? 0;
  const out = new Int32Array(n * k);
  let p = 0;
  for (let c = 0; c < k; c++) for (let i = 0; i < n; i++) out[p++] = linhas[i][c] - (i ? linhas[i - 1][c] : 0);
  return out;
}

export class Numeros {
  partes = [];
  total = 0;
  /** Guarda uma tabela e devolve [onde começa, quantos pontos, quantos números por ponto]. */
  poe(linhas) {
    for (const l of linhas) for (const v of l) if (!(Math.abs(v) < 32768)) throw new Error(`número que não cabe em 16 bits: ${v}`);
    const d = colunas(linhas);
    const ref = [this.total, linhas.length, linhas[0]?.length ?? 0];
    this.partes.push(d);
    this.total += d.length;
    return ref;
  }
  bytes() {
    const alto = Buffer.alloc(this.total);
    const baixo = Buffer.alloc(this.total);
    let p = 0;
    for (const d of this.partes)
      for (const v of d) {
        // a conta dá a volta em 16 bits, como no app; em zigue-zague, os negativos pequenos também viram números pequenos
        const w = (v << 16) >> 16;
        const z = ((w << 1) ^ (w >> 15)) & 65535;
        alto[p] = z >> 8;
        baixo[p++] = z & 255;
      }
    return Buffer.concat([alto, baixo]);
  }
}

export function fechar({ cabecalho, numeros }) {
  const j = Buffer.from(JSON.stringify(cabecalho));
  const t = Buffer.alloc(4);
  t.writeUInt32LE(j.length);
  return gzipSync(Buffer.concat([t, j, numeros.bytes()]), { level: 9 });
}
export const abrir = (b) => gunzipSync(b);
