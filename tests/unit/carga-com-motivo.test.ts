import { describe, expect, it } from 'vitest';
import { noticiaDoTreino } from '../../src/domain/acompanhamento/evolucao';
import { sugerirProgressao, type Alvo, type Carga, type OpcoesCarga, type SessaoExercicio } from '../../src/domain/progressao';
import { metaDoExercicio, metaEmPalavras, repsIniciais, sugestaoDoExercicio, type ExercicioFeito, type OpcoesSugestao, type Sessao } from '../../src/domain/sessao';
import type { Inventario } from '../../src/domain/taxonomia/equipamentos';
import { dia } from './apoio-treino';

// A entrega "carga com motivo" (docs/revisoes/carga-com-motivo/README.md; aprovada pelo Gustavo em 28/12/2026). Cada caso
// sai de uma linha das tabelas de exemplos. Pessoas e números fictícios.

const kg = (k: number): Carga => ({ tipo: 'kg', kg: k });
const placa = (p: number): Carga => ({ tipo: 'placa', placa: p });
const alvo: Alvo = { reps: [6, 10], rir: [1, 2] };
const halter = (...lista: number[]): OpcoesCarga => ({ tipo: 'halter', lista });
const s = (c: Carga, reps: number[], rir = 1, extra: Partial<SessaoExercicio> = {}): SessaoExercicio => ({ series: reps.map((r) => ({ carga: c, reps: r, rir })), ...extra });

describe('regra A: o peso seguinte precisa caber (progressao.salto-grande)', () => {
  it('de 5 para 6 kg: 12 na 1ª série não basta; 14 sim', () => {
    expect(sugerirProgressao([s(kg(5), [12, 10, 9])], alvo, halter(4, 5, 6))).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
    expect(sugerirProgressao([s(kg(5), [13, 11, 10])], alvo, halter(4, 5, 6)).acao).toBe('manter');
    expect(sugerirProgressao([s(kg(5), [14, 11, 10])], alvo, halter(4, 5, 6))).toMatchObject({ acao: 'subir', proxima: kg(6) });
    expect(sugerirProgressao([s(kg(5), [14, 11, 10], 0)], alvo, halter(4, 5, 6)).acao).toBe('manter');
  });
  it('de 10 para 12 kg: 11 em todas, duas vezes, não basta', () => {
    const h = [s(kg(10), [11, 11, 11]), s(kg(10), [11, 11, 11])];
    expect(sugerirProgressao(h, alvo, halter(8, 10, 12))).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
  });
  it('kettlebell de 12 para 16 kg, faixa de 8 a 15: 21 na 1ª série', () => {
    const kb: OpcoesCarga = { tipo: 'kettlebell', lista: [8, 12, 16] };
    const a: Alvo = { reps: [8, 15], rir: [1, 2] };
    expect(sugerirProgressao([s(kg(12), [20, 18, 17])], a, kb).acao).toBe('manter');
    expect(sugerirProgressao([s(kg(12), [21, 18, 17])], a, kb)).toMatchObject({ acao: 'subir', proxima: kg(16) });
  });
  it('ninguém espera mais de 30 repetições, se o salto é de até metade do peso ou de até 2 kg', () => {
    const a: Alvo = { reps: [12, 20], rir: [1, 2] };
    expect(sugerirProgressao([s(kg(2), [29, 27, 26])], a, halter(1, 2, 3)).acao).toBe('manter');
    expect(sugerirProgressao([s(kg(2), [30, 27, 26])], a, halter(1, 2, 3))).toMatchObject({ acao: 'subir', proxima: kg(3) });
    expect(sugerirProgressao([s(kg(1), [30, 27, 26])], a, halter(1, 2, 3))).toMatchObject({ acao: 'subir', proxima: kg(2) });
    // 5 → 10 kg: o app nunca sugere sozinho
    expect(sugerirProgressao([s(kg(5), [30, 30, 30])], alvo, halter(5, 10)).acao).toBe('manter');
  });
  it('saltos de até 10% e cargas sem kg conhecido seguem como antes', () => {
    expect(sugerirProgressao([s(kg(10), [12, 10, 9])], alvo, halter(10, 11, 12))).toMatchObject({ acao: 'subir', proxima: kg(11) });
    expect(sugerirProgressao([s(placa(2), [12, 10, 9])], alvo, { tipo: 'polia' })).toMatchObject({ acao: 'subir', proxima: placa(3) });
  });
  it('quem a regra segura também recebe o aviso de "sem melhora"', () => {
    const h = Array.from({ length: 4 }, () => s(kg(10), [11, 11, 11]));
    expect(sugerirProgressao(h, alvo, halter(8, 10, 12), 4)).toMatchObject({ acao: 'estagnado', parado: true });
  });
});

describe('regra B: sobrar demais não impede de subir (progressao.subir, progressao.carga-leve)', () => {
  it('no topo em dois treinos, com 3 ou 4 sobrando: sobe; antes, nunca subia', () => {
    for (const rir of [3, 4]) {
      expect(sugerirProgressao([s(kg(10), [10, 10, 10], rir)], alvo, halter(10, 11)).acao).toBe('manter');
      expect(sugerirProgressao([s(kg(10), [10, 10, 10], rir), s(kg(10), [10, 10, 10], rir)], alvo, halter(10, 11))).toMatchObject({ acao: 'subir', proxima: kg(11) });
    }
    expect(sugerirProgressao([s(kg(10), [16, 16, 16], 4)], alvo, halter(10, 11))).toMatchObject({ acao: 'subir', proxima: kg(11) });
  });
  it('o treino que pediu mais reserva não conta', () => {
    const fora = { reservaMaior: true as const };
    const h = [s(kg(10), [10, 10, 10], 4, fora), s(kg(10), [10, 10, 10], 4, fora)];
    expect(sugerirProgressao(h, alvo, halter(10, 11)).acao).toBe('manter');
  });
});

const inv: Inventario = { halteres_fixos: { minKg: 1, maxKg: 14, passoKg: 1 }, banco_reto: {}, estacao_polia_dupla: { placas: 15 } } as Inventario;
const de2em2: Inventario = { ...inv, halteres_fixos: { minKg: 2, maxKg: 20, passoKg: 2 } } as Inventario;
const de5em5: Inventario = { ...inv, halteres_fixos: { minKg: 5, maxKg: 10, passoKg: 5 } } as Inventario;
const supino = { exId: 'supino-reto', ...alvo, series: 3 };
const feito = (c: Carga | Carga[], reps: number[], rir = 1, extra: Partial<ExercicioFeito> = {}): ExercicioFeito => ({ exId: supino.exId, series: reps.map((r, i) => ({ carga: Array.isArray(c) ? c[i]! : c, reps: r, rir })), ...extra });
const treino = (n: number, e: ExercicioFeito, extra: Partial<Sessao> = {}): Sessao => ({ id: `s${n}`, diaId: 'a', semana: 1, inicio: dia(n), fim: dia(n, 11), exercicios: [e], ...extra });
const diz = (h: Sessao[], i: Inventario = inv, o: OpcoesSugestao = {}, x = supino) => {
  const m = metaDoExercicio(h, x, i, o);
  return m && metaEmPalavras(m, x.exId);
};

describe('a meta do dia em números (progressao.manter)', () => {
  it('+1 repetição na primeira série abaixo do topo, com a última vez embaixo', () => {
    expect(diz([treino(0, feito(kg(10), [10, 9, 8]))])).toEqual({ hoje: 'Hoje: 10 kg. Busque 10, 10, 8.', apoio: 'Última vez: 10, 9, 8.' });
    expect(diz([treino(0, feito(kg(10), [8, 7, 6]))])?.hoje).toBe('Hoje: 10 kg. Busque 9, 7, 6.');
    expect(diz([treino(0, feito(kg(10), [8, 8, 8], 4))])?.hoje).toBe('Hoje: 10 kg. Busque 9, 8, 8.');
  });
  it('no topo pela 1ª vez: repetir para subir; na 2ª, a carga nova e o mínimo da faixa', () => {
    const topo = (n: number) => treino(n, feito(kg(10), [10, 10, 10]));
    expect(diz([topo(0)])).toEqual({ hoje: 'Hoje: 10 kg. Repita 10, 10, 10 para ir a 11 kg.', apoio: 'Última vez: 10, 10, 10.' });
    expect(diz([topo(0), topo(3)])).toEqual({ hoje: 'Hoje: 11 kg. Busque 6 ou mais.', apoio: 'Última vez, com 10 kg: 10, 10, 10.' });
  });
  it('a carga nova pesou: volta à anterior e diz por quê; depois, lembra que pesou', () => {
    const h = [treino(0, feito(kg(10), [10, 10, 10])), treino(3, feito(kg(11), [5, 4, 4]))];
    expect(diz(h)).toEqual({ hoje: 'Hoje: 10 kg.', apoio: '11 kg ainda pesou.' });
    expect(diz([...h, treino(6, feito(kg(10), [10, 10, 10]))])).toEqual({ hoje: 'Hoje: 10 kg. Busque 11, 10, 10.', apoio: '11 kg pesou há pouco.' });
  });
  it('o peso seguinte está longe: diz quantas repetições faltam', () => {
    expect(diz([treino(0, feito(kg(10), [10, 10, 10]))], de2em2)).toEqual({ hoje: 'Hoje: 10 kg. Busque 11, 10, 10.', apoio: 'Para ir a 12 kg: 14 na 1ª série.' });
    expect(diz([treino(0, feito(kg(10), [12, 10, 9]))], de2em2)).toEqual({ hoje: 'Hoje: 10 kg. Busque 13, 10, 9.', apoio: 'Para ir a 12 kg: 14 na 1ª série.' });
    // chegou às 14, mas sem sobrar nada: diz a reserva, e não pede mais
    expect(diz([treino(0, feito(kg(10), [14, 10, 9], 0))], de2em2)).toEqual({ hoje: 'Hoje: 10 kg. Repita 14, 10, 9, com 1 ou 2 sobrando.', apoio: 'Para ir a 12 kg: 14 na 1ª série, com 1 sobrando.' });
    expect(diz([treino(0, feito(kg(5), [12, 11, 10]))], de5em5)).toEqual({ hoje: 'Hoje: 5 kg. Busque 13, 11, 10.', apoio: '10 kg é um salto grande demais.' });
  });
  it('sem sobrar nada: repetir com a reserva, sem pedir mais', () => {
    expect(diz([treino(0, feito(kg(10), [10, 9, 8], 0))])).toEqual({ hoje: 'Hoje: 10 kg. Repita 10, 9, 8, com 1 ou 2 sobrando.', apoio: 'Última vez: 10, 9, 8.' });
  });
  it('abaixo do mínimo em dois treinos: carga menor e o mínimo da faixa', () => {
    const h = [treino(0, feito(kg(10), [5, 5, 4])), treino(3, feito(kg(10), [5, 4, 4]))];
    expect(diz(h)).toEqual({ hoje: 'Hoje: 9 kg. Busque 6 ou mais.', apoio: 'Última vez, com 10 kg: 5, 4, 4.' });
  });
  it('a carga baixou no meio: todas com a da 1ª, sem número por série', () => {
    expect(diz([treino(0, feito([kg(10), kg(8), kg(8)], [10, 10, 10]))])).toEqual({ hoje: 'Hoje: 10 kg. Faça todas com essa carga.', apoio: '' });
  });
  it('menos séries hoje: mostra só as que vão ser feitas; mais séries: as que têm passado', () => {
    const h = [treino(0, feito(kg(10), [10, 9, 8]))];
    expect(diz(h, inv, {}, { ...supino, series: 2 })).toEqual({ hoje: 'Hoje: 10 kg. Busque 10, 10.', apoio: 'Última vez: 10, 9.' });
    expect(diz(h, inv, {}, { ...supino, series: 4 })?.hoje).toBe('Hoje: 10 kg. Busque 10, 10, 8.');
    // a série que falta para o topo não será feita hoje: nada a mais para pedir
    expect(diz([treino(0, feito(kg(10), [10, 10, 8]))], inv, {}, { ...supino, series: 2 })?.hoje).toBe('Hoje: 10 kg. Repita 10, 10.');
  });
  it('peso do corpo segue a regra própria: 1ª no topo e as outras até 2 abaixo (progressao.criterio-degrau)', () => {
    const flexao = { exId: 'flexao', reps: [8, 15] as [number, number], rir: [1, 2] as [number, number], series: 3 };
    const h = (reps: number[]) => [treino(0, { exId: 'flexao', series: reps.map((r) => ({ carga: { tipo: 'degrau', degrau: 0 }, reps: r, rir: 1 })) })];
    expect(diz(h([15, 14, 13]), {}, {}, flexao)).toEqual({ hoje: 'Hoje: peso do corpo. Repita 15, 14, 13 para subir a dificuldade.', apoio: 'Última vez: 15, 14, 13.' });
    expect(diz(h([15, 12, 11]), {}, {}, flexao)?.hoje).toBe('Hoje: peso do corpo. Busque 15, 13, 11.');
  });
  it('sem meta: 1ª vez, dor, parada por segurança, semana leve e volta de uma pausa', () => {
    const h = [treino(0, feito(kg(10), [10, 9, 8]))];
    expect(diz([])).toBeUndefined();
    expect(diz([treino(0, { ...feito(kg(10), [10, 9, 8]), series: feito(kg(10), [10, 9, 8]).series.map((x) => ({ ...x, dor: 4 })) })])).toBeUndefined();
    expect(diz([treino(0, feito(kg(10), [10, 9, 8], 1, { interrompido: true }))])).toBeUndefined();
    expect(diz(h, inv, { semanaLeve: true })).toBeUndefined();
    expect(diz(h, inv, { semMeta: true })).toBeUndefined();
    expect(diz(h, inv, { bloco: { inicio: dia(40), reducao: 0.1 } })).toBeUndefined();
  });
});

describe('a regra B e os treinos que não contam', () => {
  const sobrou = (n: number, extra: Partial<Sessao> = {}) => treino(n, feito(kg(10), [10, 10, 10], 4), extra);
  it('dois treinos normais com 4 sobrando: sobe', () => {
    expect(sugestaoDoExercicio([sobrou(0), sobrou(3)], supino, inv)).toMatchObject({ acao: 'subir', proxima: kg(11) });
  });
  it('as semanas que pedem mais reserva (iniciante, volta de pausa) não contam', () => {
    const h = [sobrou(0), sobrou(3)];
    expect(sugestaoDoExercicio(h, supino, inv, { semanasDeReserva: 1 }).acao).toBe('manter');
    expect(sugestaoDoExercicio([...h, sobrou(7, { semana: 2 }), sobrou(10, { semana: 2 })], supino, inv, { semanasDeReserva: 1 }).acao).toBe('subir');
  });
  it('a volta de 14 dias ou mais parado não conta', () => {
    expect(sugestaoDoExercicio([sobrou(0), sobrou(15)], supino, inv).acao).toBe('manter');
  });
  it('o treino seguinte ao de uma dor de 3 ou mais não conta', () => {
    const dor = treino(0, { ...feito(kg(10), [10, 10, 10]), series: feito(kg(10), [10, 10, 10]).series.map((x) => ({ ...x, dor: 4 })) });
    const leve = (n: number) => treino(n, feito(kg(8), [16, 16, 16], 4));
    expect(sugestaoDoExercicio([dor, leve(3)], supino, inv).acao).toBe('manter');
    expect(sugestaoDoExercicio([dor, leve(3), leve(6)], supino, inv).acao).toBe('subir');
  });
});

describe('o número já preenchido em cada série', () => {
  const h = [treino(0, feito(kg(10), [10, 9, 8]))];
  it('abre com o que foi feito na mesma série da última vez, e não com a última série', () => {
    expect([0, 1, 2].map((i) => repsIniciais(h, supino, inv, {}, kg(10), h[0]!.exercicios[0]!.series.slice(0, i)))).toEqual([10, 9, 8]);
  });
  it('a 4ª série, que não existia, abre com o número da 3ª', () => {
    expect(repsIniciais(h, supino, inv, {}, kg(10), feito(kg(10), [10, 10, 9]).series)).toBe(8);
  });
  it('carga nova: a 1ª abre no mínimo da faixa, e as outras com a série de hoje', () => {
    const topo = [treino(0, feito(kg(10), [10, 10, 10])), treino(3, feito(kg(10), [10, 10, 10]))];
    expect(repsIniciais(topo, supino, inv, {}, kg(11), [])).toBe(6);
    expect(repsIniciais(topo, supino, inv, {}, kg(11), feito(kg(11), [8]).series)).toBe(8);
  });
  it('trocou a carga na hora: a série seguinte abre com a de hoje', () => {
    expect(repsIniciais(h, supino, inv, {}, kg(7), feito(kg(7), [14]).series)).toBe(14);
  });
  it('voltou à carga anterior: o que foi feito com ela', () => {
    const volta = [treino(0, feito(kg(10), [10, 10, 9])), treino(3, feito(kg(11), [5, 4, 4]))];
    expect(sugestaoDoExercicio([treino(0, feito(kg(10), [10, 10, 9])), treino(3, feito(kg(11), [5, 4, 4]))], supino, inv).acao).toBe('voltar');
    expect(repsIniciais(volta, supino, inv, {}, kg(10), feito(kg(10), [10, 10]).series)).toBe(9);
  });
  it('1ª vez: o mínimo da faixa', () => {
    expect(repsIniciais([], supino, inv, {}, undefined, [])).toBe(6);
  });
});

describe('o fim do treino com uma notícia', () => {
  const local = () => undefined;
  const nota = (h: Sessao[]) => noticiaDoTreino(h, h.at(-1)!.id, local);
  it('repetições a mais com a mesma carga', () => {
    expect(nota([treino(0, feito(kg(10), [10, 9, 8])), treino(3, feito(kg(10), [10, 10, 8]))])).toMatchObject({ exId: 'supino-reto', texto: 'Supino reto com halteres: 1 repetição a mais que na última vez.' });
    expect(nota([treino(0, feito(kg(10), [10, 9, 8])), treino(3, feito(kg(10), [10, 10, 10]))])?.texto).toMatch(/3 repetições a mais/);
  });
  it('a carga que subiu vem antes das repetições', () => {
    const rosca = (reps: number[]): ExercicioFeito => ({ ...feito(kg(8), reps), exId: 'rosca-alternada' });
    const h = [treino(0, feito(kg(10), [10, 10, 10])), treino(3, feito(kg(11), [7, 7, 6]))];
    h[0]!.exercicios.unshift(rosca([8, 8, 8]));
    h[1]!.exercicios.unshift(rosca([12, 12, 12]));
    expect(nota(h)?.texto).toBe('Supino reto com halteres: subiu para 11 kg.');
  });
  it('carga maior que ficou pesada demais não é notícia boa', () => {
    expect(nota([treino(0, feito(kg(10), [10, 10, 10])), treino(3, feito(kg(11), [3, 2, 2]))])).toBeUndefined();
  });
  it('sem frase: dor de 3 ou mais no exercício', () => {
    const comDor = { ...feito(kg(11), [8, 8, 8]), series: feito(kg(11), [8, 8, 8]).series.map((x) => ({ ...x, dor: 3 })) };
    expect(nota([treino(0, feito(kg(10), [10, 10, 10])), treino(3, comDor)])).toBeUndefined();
  });
  it('sem frase: nada melhorou, 1ª vez, parada por segurança, semana leve, volta de pausa', () => {
    const antes = treino(0, feito(kg(10), [10, 9, 8]));
    const mais = feito(kg(10), [10, 10, 10]);
    expect(nota([antes, treino(3, feito(kg(10), [9, 9, 8]))])).toBeUndefined();
    expect(nota([antes])).toBeUndefined();
    expect(nota([antes, treino(3, { ...mais, interrompido: true })])).toBeUndefined();
    expect(nota([antes, treino(3, mais, { semanaLeve: true })])).toBeUndefined();
    expect(nota([antes, treino(30, mais)])).toBeUndefined();
    expect(nota([antes, treino(3, mais, { encerradaPorAlerta: true })])).toBeUndefined();
  });
  it('compara só as séries que os dois treinos têm: fazer uma série a mais não vira repetição a mais', () => {
    expect(nota([treino(0, feito(kg(10), [10, 9])), treino(3, feito(kg(10), [10, 9, 8]))])).toBeUndefined();
  });
});
