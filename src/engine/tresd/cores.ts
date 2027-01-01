// Os grupos musculares do app no corpo 3D: as partes da malha, a cor e o nome de cada um, e onde a etiqueta se prende
// (o osso, um ponto do corpo em repouso, em mm, e o deslocamento na tela, em px). As cores são as da "Ficha": uma por
// grupo muscular.
export interface Grupo3d {
  partes: number[];
  cor: string;
  nome: string;
  osso: number;
  ponto: [number, number, number];
  tela: [number, number];
}
const g = (partes: number[], cor: string, nome: string, osso: number, ponto: [number, number, number], tela: [number, number]): Grupo3d => ({ partes, cor, nome, osso, ponto, tela });
export const GRUPOS: Record<string, Grupo3d> = {
  quadriceps: g([2], '#ff7439', 'Quadríceps', 3, [105, -150, 610], [-60, -60]),
  // a parte 20 é o pedaço do glúteo que fica por baixo da roupa; só aparece aceso
  gluteo: g([3, 4, 20], '#b2cf2c', 'Glúteos', 0, [110, 10, 790], [30, -20]),
  adutores: g([5], '#ffa94d', 'Parte interna da coxa', 3, [40, -90, 640], [-70, 30]),
  posteriores: g([6], '#a78bfa', 'Posterior da coxa', 3, [85, 0, 600], [30, 20]),
  panturrilha: g([7], '#38c6d9', 'Panturrilha', 4, [80, -20, 270], [30, 0]),
  peitoral: g([8], '#1fae63', 'Peito', 1, [40, -205, 1200], [-90, -50]),
  deltAnt: g([9], '#f2b21b', 'Frente do ombro', 6, [185, -120, 1290], [30, -40]),
  triceps: g([10], '#ee5fa0', 'Tríceps', 6, [200, -20, 1180], [30, 20]),
  deltLat: g([11], '#f2b21b', 'Lado do ombro', 6, [215, -70, 1280], [34, -30]),
  deltPost: g([12], '#f2b21b', 'Parte de trás do ombro', 6, [190, 0, 1280], [30, -34]),
  biceps: g([13], '#ee5fa0', 'Bíceps', 6, [195, -110, 1150], [30, -20]),
  antebraco: g([14], '#f59ac4', 'Antebraço', 7, [230, -80, 960], [30, 10]),
  dorsal: g([15], '#3f8cff', 'Costas', 1, [90, 40, 1100], [30, 10]),
  trapMedInf: g([16], '#6aa8ff', 'Meio das costas', 1, [40, 45, 1220], [-40, -50]),
  trapSup: g([17], '#6aa8ff', 'Trapézio', 1, [60, 0, 1370], [-50, -50]),
  abdomen: g([18], '#dfb56c', 'Abdômen', 15, [30, -190, 1000], [-80, -30]),
  obliquos: g([19], '#cfa055', 'Lateral do abdômen', 15, [130, -120, 960], [30, 0]),
};
/** Partes da malha: 0 é osso; de 1 a 20, músculos. */
export const PARTES = 21;
export const COR_DO_OSSO = '#f3ead6';
export const COR_DO_MUSCULO = '#8fa9a1';
/** As partes que a camiseta cobre: com uma delas acesa, a camiseta fica clara para o músculo aparecer. */
export const SOB_A_CAMISETA = [8, 15, 16, 17];
/** Cores do aparelho: [na cena, no cartaz]; a chave é a cor com que o motor do app desenha a peça. */
export const COR_DA_PECA: Record<string, [string, string]> = {
  '#3F3AA8': ['#1b4f46', '#c9582a'],
  '#474D56': ['#b7c5c0', '#ffd2b8'],
  '#262A2F': ['#23302d', '#b64d23'],
  '#AEB4BC': ['#9fb0aa', '#ffe3d3'],
  '#8C939D': ['#dfe8e4', '#ffe3d3'],
  '#646B75': ['#3a4a46', '#a3421c'],
  '#202327': ['#1c2422', '#a3421c'],
  '#7F868F': ['#2f5f57', '#c9582a'],
  '#34383E': ['#26302e', '#a3421c'],
  '#2F3339': ['#1c2422', '#a3421c'],
  '#5A6069': ['#8f9d98', '#ffd2b8'],
  '#2B2780': ['#ff7d45', '#fff8f2'],
  '#211D66': ['#ff7d45', '#fff8f2'],
  '#bola': ['#8fc3b4', '#ffd2b8'],
  elastico: ['#ff7d45', '#fff8f2'],
};
