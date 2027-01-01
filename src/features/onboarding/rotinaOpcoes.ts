// As opções da rotina, comuns ao cadastro (Rotina.tsx) e a "Ajustes" (RotinaEmAjustes.tsx).
export const DIAS = [2, 3, 4, 5, 6] as const;
export type Dia = (typeof DIAS)[number];
/** Minutos por toque (R1); "outro" abre o campo numérico. Nada vem marcado. */
export const MINUTOS = [30, 45, 60, 75, 90] as const;
export type OpcaoMinutos = (typeof MINUTOS)[number] | 'outro';
export const minutosValidos = (m: number | undefined) => m !== undefined && Number.isInteger(m) && m >= 20 && m <= 150;
