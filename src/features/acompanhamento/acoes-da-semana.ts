import type { Estado } from '../../storage/esquema';
import { comProgramaNovo } from '../app/estado';
import { comResposta } from './acoes';

// As ações que só a aba Semana e o fim do treino usam: ficam fora do pacote da 1ª tela.

/** Revisão da meta aceita: o programa é gerado de novo com menos dias, e a divisão volta a ser a recomendada. */
export function aceitarMenosDias(e: Estado, dias: 2 | 3 | 4 | 5, agora: string): Estado {
  if (!e.rotina) return e;
  const { divisao, ...rotina } = e.rotina;
  void divisao;
  return comProgramaNovo(comResposta({ ...e, rotina: { ...rotina, diasSemana: dias }, ajustes: undefined }, 'revisaoMetaEm', agora), agora);
}

/** "Manter": o programa não muda, e a oferta some por 4 semanas. */
export const manterDias = (e: Estado, agora: string): Estado => comResposta(e, 'revisaoMetaEm', agora);

/** O toque opcional do fim do treino: um toque marca, tocar de novo desfaz (nada vem marcado). */
export function marcarHojeFoi(e: Estado, sessaoId: string, valor: 'leve' | 'normal' | 'pesado'): Estado {
  return {
    ...e,
    historico: e.historico.map((s) => {
      if (s.id !== sessaoId) return s;
      if (s.hojeFoi === valor) {
        const { hojeFoi, ...resto } = s;
        void hojeFoi;
        return resto;
      }
      return { ...s, hojeFoi: valor };
    }),
  };
}
