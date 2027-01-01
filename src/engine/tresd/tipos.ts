import type { Ref } from './arquivo';

// O que o arquivo de um exercício traz (quem grava: scripts/animacao-3d/exercicio.mjs).

export type NomeDaCamera = 'canto' | 'lado' | 'frente' | 'tras' | 'cima';
export type Modo3d = 'tec' | 'err' | 'mus' | 'traj';
export interface Fase3d {
  nome: string;
  tipo: 'pausa' | 'exc' | 'conc';
  dur: number;
  tempo: string;
  respira: string;
  /** O trecho do movimento por onde a fase anda, e em que ponta dele começa e termina (0 = a primeira, 1 = a última). */
  trecho: number;
  de: number;
  ate: number;
}
/** [os sólidos: forma e posição; as esferas: cor, raio; os cabos: cor, largura, quantos há em cada ponto; as faixas: quantos pedaços há em cada ponto] */
export type Pecas3d = [[number, Ref][], [string, number, Ref][], [string, number, Ref, number[]?][], [number[], Ref] | null];
export interface Trecho3d {
  /** 17 ossos: o giro de cada um (4 números) e depois a posição de cada um (3 números). */
  ossos: Ref;
  /** Em que pontos o giro de cada osso vai com o sinal trocado (por que lado a pele dobra). */
  sinal?: string[];
  /** A mão esquerda e a direita: aberta ou fechada. */
  maos: string | string[];
  angulo: Ref;
  pecas: Pecas3d;
}
/** Uma peça sólida: o contorno (cm), se a quina é viva, redonda ou macia, a cor e o comprimento. */
export type Forma3d = [contorno: [number, number][], quina: 0 | 1 | 2, cor: string, comprimento: number];
export interface Cabecalho3d {
  id: string;
  fases: Fase3d[];
  passos: number;
  centro: [number, number, number];
  tamanho: [number, number, number];
  cameras: Record<NomeDaCamera, [giro: number, altura: number]>;
  musculos: [string, 'p' | 's'][];
  junta: { nome: string; ossos: [vertice: number, a: number, b: number] };
  erros: { id: string; titulo: string; camera: NomeDaCamera; osso: number }[];
  linhas: Ref[];
  modos: Record<string, Trecho3d[]>;
  formas: Forma3d[];
}
