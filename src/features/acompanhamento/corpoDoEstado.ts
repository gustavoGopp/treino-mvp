import { aindaEntraEm, proximoNaSemana, ultimasSemanas } from '../../domain/acompanhamento/corpo';
import type { ResumoDaSemana } from '../../domain/acompanhamento/semana';
import type { Musculo } from '../../domain/biblioteca';
import { hojeNoPrograma } from '../../domain/sessao';
import { programaDe, type Estado } from '../../storage/esquema';

/** O que a tela da semana desenha além do resumo: as últimas semanas, o próximo treino e onde cada músculo ainda entra. */
export function corpoDoEstado(e: Estado, r: ResumoDaSemana, agora: string, fusoMin = 0) {
  const programa = programaDe(e)!;
  const { dias } = hojeNoPrograma(programa, e.historico, agora, { fusoMin, ...(e.semanaLeve ? { semanaLeve: e.semanaLeve } : {}) });
  return {
    semanas: ultimasSemanas(programa, e.historico, agora, fusoMin),
    proximo: proximoNaSemana(programa, dias, e.historico, r),
    aindaEm: (m: Musculo) => aindaEntraEm(dias, r, m),
    metas: programa.metas,
  };
}
