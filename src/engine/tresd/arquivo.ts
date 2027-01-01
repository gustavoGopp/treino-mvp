// Lê os arquivos do palco 3D (a malha do corpo e o movimento de cada exercício). O formato, e quem grava, está em
// scripts/animacao-3d/arquivo.mjs: um cabeçalho em JSON e números de 16 bits, cada um guardado como a diferença para o
// anterior, tudo comprimido com gzip.

export interface Arquivo<C> {
  cabecalho: C;
  /** As diferenças, ainda sem somar. */
  numeros: Int16Array;
}

/** O navegador sabe abrir o gzip? (Safari desde o 16.4; sem isso, o app usa o desenho de antes.) */
export const sabeAbrir = () => typeof DecompressionStream !== 'undefined';

export async function baixar<C>(url: string): Promise<Arquivo<C>> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`o arquivo do palco 3D não baixou (${r.status})`);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const tamanho = new DataView(b).getUint32(0, true);
  const cabecalho = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, tamanho))) as C;
  const bytes = new Uint8Array(b, 4 + tamanho);
  const n = bytes.length / 2;
  const numeros = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const z = (bytes[i]! << 8) | bytes[n + i]!;
    numeros[i] = (z >>> 1) ^ -(z & 1);
  }
  return { cabecalho, numeros };
}

/** [onde começa, quantos pontos do movimento, quantos números em cada ponto]. */
export type Ref = [ini: number, pontos: number, porPonto: number];

/** Uma tabela pronta para ler: `le(ponto, coluna)`. */
export class Tabela {
  readonly pontos: number;
  readonly porPonto: number;
  private readonly v: Int16Array;
  constructor(numeros: Int16Array, [ini, pontos, porPonto]: Ref) {
    this.pontos = pontos;
    this.porPonto = porPonto;
    this.v = new Int16Array(pontos * porPonto);
    for (let c = 0; c < porPonto; c++) {
      let soma = 0;
      for (let i = 0; i < pontos; i++) this.v[c * pontos + i] = soma = ((soma + numeros[ini + c * pontos + i]!) << 16) >> 16;
    }
  }
  le(ponto: number, coluna: number): number {
    return this.v[coluna * this.pontos + Math.min(ponto, this.pontos - 1)]!;
  }
  /** O valor entre dois pontos vizinhos; `x` vai de 0 ao último ponto. */
  entre(x: number, coluna: number): number {
    if (this.pontos === 1) return this.v[coluna]!;
    const i = Math.min(Math.floor(x), this.pontos - 2);
    const a = this.v[coluna * this.pontos + i]!;
    return a + (this.v[coluna * this.pontos + i + 1]! - a) * (x - i);
  }
}
