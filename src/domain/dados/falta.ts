/** O que falta na cópia, em palavras, para o fim do treino. */
export function textoFaltaNaCopia(faltam: number, temCopia: boolean): string {
  if (!temCopia) return 'Você ainda não tem uma cópia dos seus treinos.';
  if (faltam === 0) return 'Sua última cópia tem todos os treinos.';
  return faltam === 1 ? 'Falta 1 treino na sua última cópia.' : `Faltam ${faltam} treinos na sua última cópia.`;
}
