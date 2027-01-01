import { describe, expect, it } from 'vitest';
import { marcasDaSemana } from '../../src/domain/acompanhamento/evolucao';
import { noticiaDoTreino } from '../../src/domain/acompanhamento/noticia';
import type { Carga, SerieRegistrada } from '../../src/domain/progressao';
import { calibracaoNaSessao, sugestaoDoExercicio, type ExercicioFeito, type Sessao } from '../../src/domain/sessao';
import { ficaNaTroca, interromperExercicio, terminarSessao, trocarExercicio, voltarAoTreino } from '../../src/features/treino/durante';
import type { Estado } from '../../src/storage/esquema';
import { PERSONAS } from '../personas';
import { dia } from './apoio-treino';

// Defeito achado em 28/12/2026: o exercício encerrado por dor acima de 5 voltava, no treino seguinte, com "Hoje: mesma
// carga"; o encerrado por formigamento, pontada ou estalo (sem nota) seguia a dupla progressão e podia subir a carga.
// Pessoas e números fictícios.

const inv = PERSONAS.bruno!.inventario;
const kg = (k: number): Carga => ({ tipo: 'kg', kg: k });
const pilha = (kg: number): Carga => ({ tipo: 'pilha', kg });
const series = (carga: Carga, reps: number, extra: Partial<SerieRegistrada> = {}): SerieRegistrada[] => Array.from({ length: 3 }, () => ({ carga, reps, rir: 1, ...extra }));
const treino = (n: number, e: ExercicioFeito, extra: Partial<Sessao> = {}): Sessao => ({ id: `s${n}`, diaId: 'a', semana: 1, inicio: dia(n), fim: dia(n, 11), exercicios: [e], ...extra });
const supino = { exId: 'supino-reto', reps: [6, 10] as [number, number], rir: [1, 2] as [number, number] };
const puxada = { exId: 'puxada-barra-reta', reps: [8, 12] as [number, number], rir: [1, 2] as [number, number] };

describe('o treino depois de um exercício parado por segurança (seguranca.dor.escala, seguranca.alerta.musculoesqueletico)', () => {
  it('o sinal sem nota (formigamento, pontada) não deixa a carga subir: a saída é a alternativa', () => {
    const topo = { exId: puxada.exId, series: series(pilha(25), 12) };
    // sem o sinal, dois treinos no topo da faixa mandam subir
    expect(sugestaoDoExercicio([treino(0, topo), treino(3, topo)], puxada, inv)).toMatchObject({ acao: 'subir', proxima: pilha(30) });
    const s = sugestaoDoExercicio([treino(0, topo), treino(3, { ...topo, interrompido: true })], puxada, inv);
    expect(s).toMatchObject({ acao: 'interromper', regraId: 'seguranca.alerta.musculoesqueletico', maisLeve: pilha(20) });
    expect(s).not.toHaveProperty('proxima');
    expect(s.motivo).toMatch(/use a alternativa.*procure avaliação profissional/);
  });

  it('o sinal antes da 1ª série também vale no treino seguinte', () => {
    const h = [treino(0, { exId: supino.exId, series: series(kg(10), 10) }), treino(3, { exId: supino.exId, series: [], interrompido: true })];
    expect(sugestaoDoExercicio(h, supino, inv)).toMatchObject({ acao: 'interromper', maisLeve: kg(8) });
  });

  it('o sinal na 1ª vez do exercício, sem carga nenhuma registrada: a alternativa, sem inventar carga', () => {
    const s = sugestaoDoExercicio([treino(0, { exId: supino.exId, series: [], interrompido: true })], supino, inv);
    expect(s.acao).toBe('interromper');
    expect(s).not.toHaveProperty('maisLeve');
  });

  it('dor acima de 5: a carga da volta é 10 a 20% menor; no halter mais leve, não há carga menor', () => {
    const com = (k: number) => [treino(0, { exId: supino.exId, series: series(kg(k), 10, { dor: 7 }), interrompido: true })];
    expect(sugestaoDoExercicio(com(10), supino, inv)).toMatchObject({ acao: 'interromper', regraId: 'seguranca.dor.escala', maisLeve: kg(8) });
    expect(sugestaoDoExercicio(com(1), supino, inv)).not.toHaveProperty('maisLeve');
  });

  it('a parada numa máquina de outro local também conta', () => {
    const h = [
      treino(0, { exId: puxada.exId, series: series(pilha(25), 10) }, { localId: 'local-1' }),
      treino(3, { exId: puxada.exId, series: series(pilha(45), 10), interrompido: true }, { localId: 'local-2' }),
    ];
    // a carga da volta sai da máquina daqui, nunca da placa da outra
    expect(sugestaoDoExercicio(h, puxada, inv, { local: { localId: 'local-1' } })).toMatchObject({ acao: 'interromper', maisLeve: pilha(20) });
  });

  it('o aviso fica enquanto a pessoa usa a alternativa, e acaba quando ela faz o exercício de novo sem parar', () => {
    const parou = [treino(0, { exId: supino.exId, series: series(kg(10), 10), interrompido: true })];
    const alternativa = treino(3, { exId: 'flexao', noLugarDe: supino.exId, series: series({ tipo: 'degrau', degrau: 0 }, 10) });
    expect(sugestaoDoExercicio([...parou, alternativa], supino, inv).acao).toBe('interromper');
    const voltou = treino(6, { exId: supino.exId, series: series(kg(8), 10) });
    expect(sugestaoDoExercicio([...parou, alternativa, voltou], supino, inv).acao).not.toBe('interromper');
  });
});

describe('o fim do treino não comemora o exercício parado (acompanhamento.evolucao)', () => {
  const antes = treino(0, { exId: puxada.exId, series: series(pilha(25), 12) });
  const semLocal = () => undefined;
  const marcas = (e: Partial<ExercicioFeito>) => {
    const h = [antes, treino(3, { exId: puxada.exId, series: series(pilha(30), 12), ...e })];
    return [noticiaDoTreino(h, 's3', semLocal) ? 1 : 0, marcasDaSemana(h, dia(3, 12), 0, semLocal).length];
  };
  it('nem notícia nem recorde no exercício encerrado ou com dor acima de 5', () => {
    expect(marcas({})).toEqual([1, 1]);
    expect(marcas({ interrompido: true })).toEqual([0, 0]);
    expect(marcas({ series: series(pilha(30), 12, { dor: 6 }) })).toEqual([0, 0]);
  });
});

describe('achados da revisão independente (28/12/2026)', () => {
  const aberto = (exercicios: ExercicioFeito[]) => ({ historico: [treino(0, { exId: puxada.exId, series: series(pilha(25), 12) })], sessaoAtual: { id: 's3', diaId: 'a', semana: 1, inicio: dia(3), exercicios } }) as unknown as Estado;

  it('trocar pela alternativa antes da 1ª série não apaga a parada', () => {
    const parado = interromperExercicio(aberto([{ exId: puxada.exId, series: [] }, { exId: supino.exId, series: [] }]), 0);
    const trocado = trocarExercicio(parado, 0, 'remada-curvada');
    expect(trocado.sessaoAtual!.exercicios.map((e) => e.exId)).toEqual([puxada.exId, 'remada-curvada', supino.exId]);
    const depois = terminarSessao(trocado, dia(3, 11));
    expect(sugestaoDoExercicio(depois.historico, puxada, inv)).toMatchObject({ acao: 'interromper', maisLeve: pilha(20) });
  });
  it('sem dor e sem série, a troca continua no lugar do exercício', () => {
    expect(trocarExercicio(aberto([{ exId: puxada.exId, series: [] }]), 0, 'remada-curvada').sessaoAtual!.exercicios.map((e) => e.exId)).toEqual(['remada-curvada']);
    expect(ficaNaTroca({ exId: 'x', series: [], dorSemSerie: 2 })).toBe(false);
    expect(ficaNaTroca({ exId: 'x', series: [], dorSemSerie: 3 })).toBe(true);
  });

  it('a redução parte da carga em que doeu, e não da 1ª série', () => {
    const de = (...cargas: [number, number?][]) => [treino(0, { exId: supino.exId, series: cargas.map(([k, dor]) => ({ carga: kg(k), reps: 8, rir: 1, ...(dor ? { dor } : {}) })), interrompido: true })];
    expect(sugestaoDoExercicio(de([10], [8]), supino, inv).maisLeve).toEqual(kg(6));
    expect(sugestaoDoExercicio(de([1], [2]), supino, inv).maisLeve).toEqual(kg(1));
    expect(sugestaoDoExercicio(de([10], [8, 7], [10]), supino, inv).maisLeve).toEqual(kg(6));
    // doeu um pouco no 10, baixou para 8 e parou no 8, por um sinal sem nota
    expect(sugestaoDoExercicio(de([10, 3], [8]), supino, inv).maisLeve).toEqual(kg(6));
  });

  it('uma nota baixa sem fazer série não encerra o aviso', () => {
    const h = (dorSemSerie: number) => [treino(0, { exId: puxada.exId, series: series(pilha(25), 12), interrompido: true }), treino(3, { exId: puxada.exId, series: [], dorSemSerie })];
    for (const n of [1, 3]) expect(sugestaoDoExercicio(h(n), puxada, inv).acao).toBe('interromper');
  });

  it('com o exercício repetido no mesmo treino, vale a parada', () => {
    const s = { ...treino(0, { exId: supino.exId, series: series(kg(10), 10), interrompido: true }) };
    expect(sugestaoDoExercicio([{ ...s, exercicios: [...s.exercicios, { exId: supino.exId, series: series(kg(10), 10) }] }], supino, inv).acao).toBe('interromper');
    const parouNo8 = { exId: supino.exId, series: series(kg(8), 8), interrompido: true as const };
    expect(sugestaoDoExercicio([{ ...s, exercicios: [parouNo8, { exId: supino.exId, series: series(kg(10), 10) }] }], supino, inv).maisLeve).toEqual(kg(6));
  });

  it('na volta de uma pausa longa, vale a carga mais leve das duas regras', () => {
    const h = [treino(0, { exId: puxada.exId, series: series(pilha(100), 10), interrompido: true })];
    const bloco = { inicio: dia(200), reducao: 0.2, calibrar: true };
    expect(sugestaoDoExercicio(h, puxada, inv, { bloco }).maisLeve).toEqual(pilha(80));
    expect(sugestaoDoExercicio(h, puxada, inv).maisLeve).toEqual(pilha(85)); // 20 − 15%; até 31/12/2026, era 1 placa a menos (19)
  });

  it('depois de uma parada, a calibração não sobe a carga, e o texto não fala em volta de pausa', () => {
    const leve = [{ carga: kg(8), reps: 10, rir: 4, calibracao: true }];
    expect(calibracaoNaSessao([], supino, inv, leve).ultima!.acao).toBe('subir');
    expect(calibracaoNaSessao([], supino, inv, leve, { soDesce: 'parada' }).ultima).toMatchObject({ acao: 'manter', proxima: kg(8), motivo: 'Hoje a carga não sobe. Mantenha.' });
    // o 3º acerto termina a calibração, e nem assim a carga volta à da parada
    const acerto = (k: number, reps: number, rir: number) => ({ carga: kg(k), reps, rir, calibracao: true });
    const antes = [treino(0, { exId: supino.exId, series: [acerto(8, 16, 4), acerto(10, 12, 2)], interrompido: true })];
    expect(calibracaoNaSessao(antes, supino, inv, [acerto(8, 16, 4)]).ultima!.proxima).toEqual(kg(10));
    expect(calibracaoNaSessao(antes, supino, inv, [acerto(8, 16, 4)], { soDesce: 'parada' }).ultima).toMatchObject({ acao: 'manter', proxima: kg(8) });
  });

  it('"Toquei sem querer" reabre só o exercício que o sinal encerrou', () => {
    const antes = interromperExercicio(aberto([{ exId: puxada.exId, series: series(pilha(25), 12) }, { exId: supino.exId, series: [] }]), 1);
    const fim = terminarSessao(interromperExercicio(antes, 0), dia(3, 11), true, 'cauda-equina');
    expect(sugestaoDoExercicio(fim.historico, puxada, inv).acao).toBe('interromper');
    expect(voltarAoTreino(fim, 's3', dia(3, 11), 0).sessaoAtual).toEqual(antes.sessaoAtual);
    // na dupla (tempo.superserie), o sinal encerra os dois, e a volta reabre os dois
    const limpo = aberto([{ exId: puxada.exId, series: series(pilha(25), 12) }, { exId: supino.exId, series: [] }]);
    const daDupla = terminarSessao([0, 1].reduce(interromperExercicio, limpo), dia(3, 11), true, 'cauda-equina');
    expect(voltarAoTreino(daDupla, 's3', dia(3, 11), [0, 1]).sessaoAtual).toEqual(limpo.sessaoAtual);
  });
});
