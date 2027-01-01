import { describe, expect, it } from 'vitest';
import { comCuidadosDaPressao, reservaDaPressao } from '../../src/domain/gerador/pressao';
import { seriesDeVolume, type Programa } from '../../src/domain/gerador';
import { cargaDepoisDaDor, type OpcoesCarga } from '../../src/domain/progressao';
import { avaliarTriagem } from '../../src/domain/triagem';
import { hojeDoEstado, iniciarSessao } from '../../src/features/treino/acoes';
import { desfazerNota, gravarSintoma, interromperExercicio, juntarNota, MINUTOS_PARA_CORRIGIR_A_NOTA, registrarSerie } from '../../src/features/treino/durante';
import { programaDe as programaDoEstado, type Estado } from '../../src/storage/esquema';
import { PERSONAS } from '../personas';
import { dia, estadoDe, serieTipica } from './apoio-treino';

// A entrega de segurança (31/12/2026): docs/revisoes/seguranca-do-treino/README.md.

const comPressao = (e: Estado): Estado => ({ ...e, triagem: { ...e.triagem!, respostas: { ...e.triagem!.respostas }, pressao: { controlada: 'sim', restricao: false } } });

describe('pressão alta controlada (seguranca.triagem.pressao)', () => {
  it('a reserva pedida vai a 2 a 3, e o que já pede mais fica', () => {
    expect([[0, 1], [1, 2], [2, 3], [3, 4]].map((r) => reservaDaPressao(r as [number, number]))).toEqual([[2, 3], [2, 3], [2, 3], [3, 4]]);
  });

  it('em todas as personas, em qualquer semana: pelo menos 2 sobrando, sem drop set e com as mesmas séries que contam', () => {
    for (const p of Object.values(PERSONAS)) {
      const e = comPressao(estadoDe(p));
      if (!avaliarTriagem(e.triagem!).cuidadosPressao) continue;
      const guardado = e.programa!.programa;
      const copia = JSON.stringify(guardado);
      const lido = programaDoEstado(e)!;
      const contam = (x: Programa) => x.dias.map((d) => d.exercicios.reduce((t, y) => t + seriesDeVolume(y), 0));
      expect(contam(lido)).toEqual(contam(guardado));
      for (const n of [0, 30])
        for (const x of hojeDoEstado(e, dia(n))!.dias.flatMap((d) => d.exercicios)) {
          expect(x.rir[0]).toBeGreaterThanOrEqual(2);
          expect(x.dropSet).toBeUndefined();
        }
      // o programa guardado não muda
      expect(JSON.stringify(guardado)).toBe(copia);
    }
  });

  it('tira o drop set, devolve a série e corrige o aviso de tempo', () => {
    const base = estadoDe(PERSONAS.bruno).programa!.programa;
    const [d, ...resto] = base.dias;
    const drop = 'drop set na última série de alguns isoladores (conta como 2 séries)';
    const prog: Programa = {
      ...base,
      dias: [{ ...d!, exercicios: d!.exercicios.map((x, i) => (i === 0 ? { ...x, series: 2, dropSet: true } : x)) }, ...resto],
      avisos: [`Para caber no tempo: ${drop}, menos séries.`, `Para caber no tempo: menos exercícios, ${drop}.`, `Para caber no tempo: ${drop}. As séries da semana não mudam: não precisa fazer nada.`].map((texto) => ({ regraId: 'tempo.corte', texto })),
    };
    const lido = comCuidadosDaPressao(prog);
    expect(lido.dias[0]!.exercicios[0]).toMatchObject({ series: 3 });
    expect(lido.dias[0]!.exercicios[0]!.dropSet).toBeUndefined();
    expect(lido.avisos.map((a) => a.texto)).toEqual(['Para caber no tempo: menos séries.', 'Para caber no tempo: menos exercícios.']);
  });

  it('sem pressão alta, o programa é o guardado', () => {
    const e = estadoDe(PERSONAS.bruno);
    expect(programaDoEstado(e)).toBe(e.programa!.programa);
  });
});

describe('a carga depois da dor (seguranca.dor.escala)', () => {
  const pilha = (kg: number) => ({ tipo: 'pilha' as const, kg });
  const maquina: OpcoesCarga = { tipo: 'maquina' };

  it('de 3 a 5, 20 kg vira 16; fora disso, nada', () => {
    const halter: OpcoesCarga = { tipo: 'halter', lista: [12, 14, 16, 18, 20] };
    expect(cargaDepoisDaDor(4, { tipo: 'kg', kg: 20 }, halter)).toEqual({ tipo: 'kg', kg: 16 });
    for (const n of [0, 2, 6]) expect(cargaDepoisDaDor(n, { tipo: 'kg', kg: 20 }, halter)).toBeUndefined();
    expect(cargaDepoisDaDor(4, { tipo: 'kg', kg: 12 }, halter)).toBeUndefined();
  });

  it('na máquina, o múltiplo de 5 kg mais perto de 15% a menos, sempre abaixo; 45 vira 40 (exemplo aprovado em 31/12/2026)', () => {
    expect([45, 100, 20, 10].map((n) => cargaDepoisDaDor(4, pilha(n), maquina))).toEqual([pilha(40), pilha(85), pilha(15), pilha(5)]);
    expect(cargaDepoisDaDor(4, pilha(5), maquina)).toBeUndefined();
    for (let n = 30; n <= 300; n += 2.5) {
      const queda = 1 - (cargaDepoisDaDor(4, pilha(n), maquina) as { kg: number }).kg / n;
      expect(queda, `${n} kg`).toBeGreaterThanOrEqual(0.08);
      expect(queda, `${n} kg`).toBeLessThanOrEqual(0.24);
    }
  });

});

describe('"Errei a nota"', () => {
  const T = 1_000_000;
  /** Dá as notas em seguida, como a tela faz, e devolve o estado e as notas de agora do 1º exercício. */
  const dar = (e: Estado, ...notas: number[]) => {
    let n = undefined as ReturnType<typeof juntarNota> | undefined;
    for (const x of notas) {
      n = juntarNota(n, e.sessaoAtual!.exercicios[0]!, x, T);
      e = gravarSintoma(e, x, [0]);
    }
    return { e, n: n! };
  };
  const aberto = () => iniciarSessao(estadoDe(PERSONAS.bruno), dia(0));
  const comSerie = () => registrarSerie(aberto(), 0, serieTipica('supino-reto'));

  it('8 e depois 2: vale 8 até desfazer; desfeito, o exercício reabre com 2', () => {
    const { e, n } = dar(comSerie(), 8, 2);
    expect(e.sessaoAtual!.exercicios[0]).toMatchObject({ interrompido: true, series: [{ dor: 8 }] });
    const { estado, restam } = desfazerNota(e, 0, n);
    expect(restam).toEqual([2]);
    expect(estado.sessaoAtual!.exercicios[0]!.interrompido).toBeUndefined();
    expect(estado.sessaoAtual!.exercicios[0]!.series[0]!.dor).toBe(2);
  });
  it('4 e depois 8: desfazer deixa o 4', () => {
    const { e, n } = dar(comSerie(), 4, 8);
    expect(desfazerNota(e, 0, n).estado.sessaoAtual!.exercicios[0]!.series[0]!.dor).toBe(4);
  });
  it('uma nota só: o treino volta a ser o de antes, com ou sem série', () => {
    for (const antes of [comSerie(), aberto()]) {
      const { e, n } = dar(antes, 8);
      expect(desfazerNota(e, 0, n)).toEqual({ estado: antes, restam: [] });
    }
  });
  it('a parada e a dor de antes não são desfeitas', () => {
    const antes = interromperExercicio(gravarSintoma(comSerie(), 3, [0]), 0);
    const { e, n } = dar(antes, 7);
    expect(desfazerNota(e, 0, n).estado).toEqual(antes);
  });
  it('depois de outra série, ou de 15 minutos, as notas de antes não entram mais', () => {
    const { e, n } = dar(comSerie(), 8);
    const depois = registrarSerie(e, 0, serieTipica('supino-reto'));
    expect(desfazerNota(depois, 0, n).estado).toBe(depois);
    expect(juntarNota(n, depois.sessaoAtual!.exercicios[0]!, 2, T).notas).toEqual([2]);
    expect(juntarNota(n, e.sessaoAtual!.exercicios[0]!, 2, T + MINUTOS_PARA_CORRIGIR_A_NOTA * 60_000).notas).toEqual([2]);
  });
});
