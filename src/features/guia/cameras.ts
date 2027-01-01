import type { NomeDaCamera } from '../../engine/tresd/tipos';

const NOMES: [NomeDaCamera, string][] = [
  ['canto', 'Diagonal'],
  ['lado', 'Lado'],
  ['frente', 'Frente'],
  ['tras', 'Costas'],
  ['cima', 'Cima'],
];
/** Os quatro botões de ângulo, que cabem numa linha. O de cima só entra (no lugar das costas) quando é nele que um erro se mostra. */
export const camerasNaTela = (atual: string) => NOMES.filter(([c]) => c !== (atual === 'cima' ? 'tras' : 'cima'));

/** O ângulo com que cada aba abre, para marcar o botão certo (a mesma conta do palco, engine/tresd/palco.ts). */
export function cameraDoModo(modo: string, ficha: { errors: { titulo: string; view: string }[] }, tituloDoErro?: string): NomeDaCamera {
  if (modo === 'traj') return 'lado';
  if (modo !== 'err') return 'canto';
  const vista = ficha.errors.find((e) => e.titulo === tituloDoErro)?.view;
  return vista === 'lateral' ? 'lado' : vista === 'cima' ? 'cima' : vista === 'frontal' || vista === 'frente' ? 'frente' : 'canto';
}
