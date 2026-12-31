import { RIR } from '../regras';
import { colchaoDe, minutos, type Programa } from './index';

// seguranca.triagem.pressao: com a pressão alta controlada, o treino pede sempre 2 a 3 repetições sobrando, ou mais, e não
// tem drop set (aprovado pelo Gustavo em 31/12/2026). Vale na leitura do programa guardado, e não na geração: quem já
// tem um programa recebe o cuidado na hora, sem gerar de novo e sem mudança nos dados guardados.

/** A reserva pedida com o cuidado: 0 a 1 e 1 a 2 viram 2 a 3; o que já pede mais fica como está. */
export const reservaDaPressao = (rir: [number, number]): [number, number] => {
  const menor = Math.max(RIR.pressaoMin, rir[0]);
  return [menor, Math.max(rir[1], menor === rir[0] ? rir[1] : menor + 1)];
};

/** O pedaço do aviso de "Para caber no tempo" que fala do drop set. */
const AVISO_DROP = 'drop set na última série de alguns isoladores (conta como 2 séries)';

const feitos = new WeakMap<Programa, Programa>();

/** O programa com os cuidados. A série do drop set volta a ser duas séries normais: as séries da semana não mudam. */
export function comCuidadosDaPressao(programa: Programa): Programa {
  const pronto = feitos.get(programa);
  if (pronto) return pronto;
  const novo: Programa = {
    ...programa,
    dias: programa.dias.map((d) => {
      const exercicios = d.exercicios.map((x) => {
        const { dropSet, ...resto } = x;
        return {
          ...resto,
          series: dropSet ? x.series + 1 : x.series,
          rir: reservaDaPressao(x.rir),
          // "termine com 1 a 2 de reserva" contradiria o cuidado
          porque: x.porque.filter((q) => q.regraId !== 'rir.carga-baixa'),
        };
      });
      const semDrop = d.exercicios.some((x) => x.dropSet);
      return { ...d, exercicios, ...(semDrop ? { minutosEstimados: minutos(exercicios, colchaoDe(programa)) } : {}) };
    }),
    avisos: programa.avisos.flatMap((a) => {
      if (!a.texto.includes(AVISO_DROP)) return [a];
      const texto = a.texto.replace(`${AVISO_DROP}, `, '').replace(`, ${AVISO_DROP}`, '');
      return texto.includes(AVISO_DROP) ? [] : [{ ...a, texto }];
    }),
  };
  feitos.set(programa, novo);
  return novo;
}
