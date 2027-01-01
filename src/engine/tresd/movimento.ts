import { Tabela } from './arquivo';
import type { Arquivo } from './arquivo';
import type { Cabecalho3d, Fase3d, Pecas3d, Trecho3d } from './tipos';

// O movimento de um exercício, pronto para a tela: em que ponto ele está num instante e onde está cada osso.

export const OSSOS = 17;
export interface Instante3d {
  fase: Fase3d;
  trecho: number;
  /** O ponto do trecho, de 0 ao número de passos (pode cair entre dois pontos). */
  x: number;
  /** Quanto o músculo aceso brilha: mais na subida da carga, menos na volta (ilustrativo, não é medida). */
  brilho: number;
}
/** Parte e chega parado, com um sino de velocidade no meio (o mesmo perfil do motor do app). */
const suave = (x: number) => x * x * x * (10 - 15 * x + 6 * x * x);

export interface TrechoPronto {
  ossos: Tabela;
  sinal?: string[];
  maos: string | string[];
  angulo: Tabela;
  pecas: Pecas3d;
}

export class Movimento {
  readonly c: Cabecalho3d;
  /** A duração de uma volta (s). */
  readonly T: number;
  readonly numeros: Int16Array;
  private readonly prontos = new Map<string, TrechoPronto[]>();
  constructor({ cabecalho, numeros }: Arquivo<Cabecalho3d>) {
    this.c = cabecalho;
    this.numeros = numeros;
    this.T = cabecalho.fases.reduce((s, f) => s + f.dur, 0);
  }
  tabela(r: Trecho3d['ossos']): Tabela {
    return new Tabela(this.numeros, r);
  }
  /** Os trechos do movimento certo (erro vazio) ou de um erro; um erro desconhecido mostra o certo. */
  trechos(erro: string): TrechoPronto[] {
    const id = erro in this.c.modos ? erro : '';
    let t = this.prontos.get(id);
    if (!t) this.prontos.set(id, (t = this.c.modos[id]!.map((x) => ({ ...x, ossos: this.tabela(x.ossos), angulo: this.tabela(x.angulo) }))));
    return t;
  }
  instante(t: number): Instante3d {
    const { fases, passos } = this.c;
    let x = ((t % this.T) + this.T) % this.T;
    let i = 0;
    while (i < fases.length - 1 && x >= fases[i]!.dur) x -= fases[i++]!.dur;
    const fase = fases[i]!;
    const tau = Math.min(1, x / fase.dur);
    const p = fase.tipo === 'pausa' ? fase.de : fase.de + (fase.ate - fase.de) * Math.min(1, suave(tau));
    const brilho = fase.tipo === 'conc' ? 0.6 + 0.4 * Math.sin(Math.PI * Math.min(tau * 1.1, 1)) : fase.tipo === 'exc' ? 0.35 + 0.2 * tau : 0.45;
    return { fase, trecho: fase.trecho, x: p * passos, brilho };
  }
}

/** A pose num ponto do trecho: 7 números por osso (giro w, x, y, z e posição em mm). */
export function pose(t: TrechoPronto, x: number, saida: Float32Array): Float32Array {
  const T = t.ossos;
  const sinal = t.sinal?.[Math.round(x)];
  for (let o = 0; o < OSSOS; o++) {
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const v = T.entre(x, o * 4 + k);
      saida[o * 7 + k] = v;
      n += v * v;
    }
    n = (sinal?.[o] === '1' ? -1 : 1) / (Math.sqrt(n) || 1);
    for (let k = 0; k < 4; k++) saida[o * 7 + k]! *= n;
    for (let k = 0; k < 3; k++) saida[o * 7 + 4 + k] = T.entre(x, OSSOS * 4 + o * 3 + k) / 8;
  }
  return saida;
}
