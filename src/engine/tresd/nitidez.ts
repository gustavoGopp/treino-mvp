// Quantos pontos a pessoa em 3D usa por ponto de tela, e quando o celular não dá conta (01/01/2027). Contas puras, sem tela.

/** Os do aparelho, até 3; um degrau abaixo, um terço a menos; no fim, 1. */
export const pontosPorNivel = (daTela: number, nivel: number) => {
  const cheio = Math.min(daTela, 3);
  return nivel === 0 ? cheio : nivel === 1 ? Math.min(cheio, Math.max(1, cheio / 1.5)) : Math.min(cheio, 1);
};

/**
 * Conta os quadros lentos (menos de 22 por segundo). Devolve `true` quando a lentidão dura: 20 em até 45 quadros.
 * O engasgo curto de abrir uma tela não conta; antes, ele baixava a nitidez pelo resto do uso.
 */
export function medidorDeLentidao() {
  let quadros = 0;
  let lentos = 0;
  return (dt: number) => {
    quadros++;
    if (dt > 0.045) lentos++;
    const pesado = lentos >= 20;
    if (pesado || quadros >= 45) quadros = lentos = 0;
    return pesado;
  };
}
