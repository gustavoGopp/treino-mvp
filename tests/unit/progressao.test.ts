import { metaDoDia } from '../../src/domain/progressao/meta';
import { describe, expect, it } from 'vitest';
import { haCargaMenor, proximaCarga, serieEfetiva, sugerirProgressao, sugerirSemanaLeve, type Carga, type SessaoExercicio } from '../../src/domain/progressao';

const kg = (k: number): Carga => ({ tipo: 'kg', kg: k });
const sessao = (c: Carga, reps: number[], rir = 1, extra: Partial<SessaoExercicio['series'][number]> = {}): SessaoExercicio => ({
  series: reps.map((r) => ({ carga: c, reps: r, rir, ...extra })),
});
const alvo = { reps: [8, 12] as [number, number], rir: [1, 2] as [number, number] };
const halter = { tipo: 'halter' as const, lista: [8, 9, 10, 12, 14, 16, 18] };

describe('dupla progressão', () => {
  it('sem histórico: manter', () => expect(sugerirProgressao([], alvo, halter).acao).toBe('manter'));
  it('dentro da faixa: manter e buscar +1 repetição', () => {
    expect(sugerirProgressao([sessao(kg(10), [10, 9, 9])], alvo, halter)).toMatchObject({ acao: 'manter', regraId: 'progressao.manter' });
  });
  it('topo da faixa em 2 sessões seguidas: subir para o próximo halter', () => {
    const h = [sessao(kg(20), [12, 12, 12]), sessao(kg(20), [12, 12, 12])];
    expect(sugerirProgressao(h, alvo, { tipo: 'halter', lista: [20, 22] })).toMatchObject({ acao: 'subir', proxima: kg(22), regraId: 'progressao.subir' });
  });
  // Auditoria de 12/11/2026: o topo conferia a carga só na 1ª série (20 kg × 12, depois 14 kg × 12 e 14 kg × 12, duas
  // vezes, sugeria 22 kg). Decisão do Gustavo: a carga vale em todas as séries; série mais leve não conta como topo.
  it('série mais leve que a 1ª não conta como topo: não sobe', () => {
    const mista = (): SessaoExercicio => ({ series: [20, 14, 14].map((k) => ({ carga: kg(k), reps: 12, rir: 1 })) });
    const s = sugerirProgressao([mista(), mista()], alvo, { tipo: 'halter', lista: [14, 20, 22] });
    expect(s).toEqual({ acao: 'manter', motivo: 'Para subir, faça todas as séries com a carga de 20 kg: a série mais leve não conta como topo da faixa.', regraId: 'progressao.subir' });
    // uma sessão mista e outra inteira na carga também não bastam: são 2 sessões seguidas com a carga em todas
    expect(sugerirProgressao([mista(), sessao(kg(20), [12, 12, 12])], alvo, { tipo: 'halter', lista: [14, 20, 22] }).acao).toBe('manter');
    // série mais pesada que a 1ª não atrapalha: o topo foi feito com pelo menos a carga da 1ª
    const maisPesada = (): SessaoExercicio => ({ series: [20, 22, 22].map((k) => ({ carga: kg(k), reps: 12, rir: 1 })) });
    expect(sugerirProgressao([maisPesada(), maisPesada()], alvo, { tipo: 'halter', lista: [20, 22, 24] })).toMatchObject({ acao: 'subir', proxima: kg(22) });
  });
  it('no peso do corpo, a série num degrau mais fácil também não conta como topo', () => {
    const degrau = (d: number): Carga => ({ tipo: 'degrau', degrau: d });
    const mista = (): SessaoExercicio => ({ series: [2, 1, 1].map((d) => ({ carga: degrau(d), reps: 12, rir: 1 })) });
    const o = { tipo: 'peso-corpo' as const, degraus: ['a', 'b', 'c', 'd'] };
    expect(sugerirProgressao([mista(), mista()], alvo, o).acao).toBe('manter');
    const inteira = (): SessaoExercicio => ({ series: [2, 2, 2].map((d) => ({ carga: degrau(d), reps: 12, rir: 1 })) });
    expect(sugerirProgressao([inteira(), inteira()], alvo, o).acao).toBe('subir');
  });
  it('topo em uma sessão só: ainda manter', () => {
    expect(sugerirProgressao([sessao(kg(10), [11, 10, 10]), sessao(kg(10), [12, 12, 12])], alvo, halter).acao).toBe('manter');
  });
  it('repetições com amplitude encurtada não contam', () => {
    const h = [sessao(kg(10), [12, 12, 12]), sessao(kg(10), [12, 12, 12], 1, { amplitudeCompleta: false })];
    expect(sugerirProgressao(h, alvo, halter).acao).toBe('manter');
  });
  it('as quedas do drop set ficam fora da progressão (tempo.drop-set)', () => {
    const h = [sessao(kg(10), [12, 12, 12]), sessao(kg(10), [12, 12, 12])];
    const comQuedas = h.map((x) => ({ series: x.series.map((y, i) => (i === 2 ? { ...y, quedas: [{ carga: kg(8), reps: 8 }, { carga: kg(6), reps: 6 }] } : y)) }));
    expect(sugerirProgressao(comQuedas, alvo, halter)).toEqual(sugerirProgressao(h, alvo, halter));
  });
  // 28/12/2026 (carga com motivo): antes, 13 em todas bastava para ir de 8 a 10 kg (+25%), e a conta dá 5 repetições lá.
  it('salto acima de 10%: o peso novo precisa caber no mínimo da faixa', () => {
    const h = [sessao(kg(8), [12, 12, 12]), sessao(kg(8), [12, 12, 12])];
    const s = sugerirProgressao(h, alvo, { tipo: 'halter', lista: [8, 10] });
    expect(s).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
    const h2 = [sessao(kg(8), [13, 13, 13]), sessao(kg(8), [13, 13, 13])];
    expect(sugerirProgressao(h2, alvo, { tipo: 'halter', lista: [8, 10] })).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
    expect(sugerirProgressao([sessao(kg(8), [18, 15, 14])], alvo, { tipo: 'halter', lista: [8, 10] })).toMatchObject({ acao: 'subir', proxima: kg(10) });
  });
  // Auditoria de 12/11/2026: com um degrau só acima da carga, o texto mandava subir dois.
  it('carga leve demais com um degrau só acima: sobe esse degrau e o texto diz "um degrau"', () => {
    const h = [sessao(kg(20), [15, 14, 14])];
    const s = sugerirProgressao(h, alvo, { tipo: 'halter', lista: [18, 20, 21] });
    expect(s).toMatchObject({ acao: 'subir', proxima: kg(21), regraId: 'progressao.carga-leve' });
    expect(s.motivo).toBe('A carga está leve demais para a faixa: suba um degrau.');
    // com dois degraus acima e o salto dentro do limite, continua mandando subir dois
    const dois = sugerirProgressao(h, alvo, { tipo: 'halter', lista: [20, 21, 22, 24] });
    expect(dois).toMatchObject({ acao: 'subir', proxima: kg(22) });
    expect(dois.motivo).toBe('A carga está leve demais para a faixa: suba dois degraus.');
  });
  it('carga leve demais: 2 incrementos, se o salto total ficar em até ~10%', () => {
    const fina = { tipo: 'halter' as const, lista: [20, 21, 22, 24] };
    expect(sugerirProgressao([sessao(kg(20), [15, 13, 12])], alvo, fina)).toMatchObject({ acao: 'subir', proxima: kg(22), regraId: 'progressao.carga-leve' });
  });
  it('carga leve demais com salto grande: 1 incremento só (auditoria, achado 3; antes, 9 → 12 kg, +33%)', () => {
    expect(sugerirProgressao([sessao(kg(9), [15, 13, 12])], alvo, halter)).toMatchObject({ acao: 'subir', proxima: kg(10), regraId: 'progressao.carga-leve' });
  });
  describe('sem vaivém (auditoria do treino, achado 3)', () => {
    const faixa = { reps: [6, 10] as [number, number], rir: [1, 2] as [number, number] };
    it('halteres de 2 em 2 kg: 18 kg × 12 sobe para 20, e não para 22 (+22%)', () => {
      const op = { tipo: 'halter' as const, lista: [16, 18, 20, 22, 24] };
      expect(sugerirProgressao([sessao(kg(18), [12, 11, 10])], faixa, op)).toMatchObject({ acao: 'subir', proxima: kg(20) });
    });
    it('máquina: na carga leve, 5 kg por vez', () => {
      const p = (n: number): Carga => ({ tipo: 'pilha', kg: n * 5 });
      const op = { tipo: 'maquina' as const };
      expect(sugerirProgressao([sessao(p(8), [17, 16, 15], 0)], { reps: [10, 15], rir: [0, 1] }, op)).toMatchObject({ acao: 'subir', proxima: p(9) });
    });
    // 28/12/2026 (carga com motivo): antes, 23 × 5 kg mandava ir a 10 kg, e a tentativa voltava a cada 7 treinos.
    it('só 2 pares (5 e 10 kg): não sugere os 10 kg; quem tentou por conta própria e não conseguiu volta, e segue a escada', () => {
      const op = { tipo: 'halter' as const, lista: [5, 10] };
      const h = [sessao(kg(5), [23, 22, 21]), sessao(kg(10), [0, 0, 0], 0), sessao(kg(5), [23, 22, 21])];
      expect(sugerirProgressao(h.slice(0, 1), faixa, op)).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
      expect(sugerirProgressao(h.slice(0, 2), faixa, op)).toMatchObject({ acao: 'voltar', proxima: kg(5) });
      expect(sugerirProgressao(h, faixa, op)).toMatchObject({ acao: 'manter', regraId: 'equipamento.escada-carga-leve' });
      const depois = [...h, ...Array.from({ length: 6 }, (_, i) => sessao(kg(5), [24 + i, 23, 22]))];
      expect(sugerirProgressao(depois, faixa, op)).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
    });
    it('uma carga que falhou volta a ser sugerida depois de 6 treinos, se couber', () => {
      const op = { tipo: 'halter' as const, lista: [10, 12] };
      const h = [sessao(kg(10), [14, 12, 11]), sessao(kg(12), [4, 4, 3]), sessao(kg(10), [14, 12, 11])];
      expect(sugerirProgressao(h, faixa, op)).toMatchObject({ acao: 'manter', regraId: 'equipamento.escada-carga-leve' });
      expect(sugerirProgressao([...h, ...Array.from({ length: 6 }, (_, i) => sessao(kg(10), [14 + i, 12, 11]))], faixa, op)).toMatchObject({ acao: 'subir', proxima: kg(12) });
    });
  });
  it('subiu e a 1ª série ficou abaixo do mínimo: voltar à carga anterior', () => {
    const h = [sessao(kg(10), [12, 12, 12]), sessao(kg(12), [6, 6, 5])];
    expect(sugerirProgressao(h, alvo, halter)).toMatchObject({ acao: 'voltar', proxima: kg(10), regraId: 'progressao.salto-grande' });
  });
  it('2 sessões abaixo do mínimo: reduzir 5–10%', () => {
    const h = [sessao(kg(14), [7, 6, 6]), sessao(kg(14), [7, 6, 5])];
    expect(sugerirProgressao(h, alvo, halter)).toMatchObject({ acao: 'reduzir', proxima: kg(12), regraId: 'progressao.reduzir' });
  });
  it('3 sessões sem melhora: estagnado', () => {
    const h = [sessao(kg(12), [10, 9, 9]), sessao(kg(12), [10, 9, 8]), sessao(kg(12), [9, 9, 9])];
    expect(sugerirProgressao(h, alvo, halter).acao).toBe('estagnado');
  });
  it('no topo sem dizer quantas sobraram: mantém, diz o que falta, e nunca chama de "sem melhora"', () => {
    const calada = { series: [12, 12, 12].map((reps) => ({ carga: kg(12), reps })) };
    const s = sugerirProgressao([calada, calada, calada, calada], alvo, halter);
    expect(s).toMatchObject({ acao: 'manter', motivo: 'Topo da faixa. Para a carga subir, diga quantas ainda conseguiria em cada série.' });
    expect(s.parado).toBeUndefined();
    expect(metaDoDia([calada], alvo, halter, s)).toMatchObject({ modo: 'repetir', reserva: alvo.rir });
  });
  it('sem carga maior disponível: escada de dificuldade', () => {
    const h = [sessao(kg(18), [12, 12, 12]), sessao(kg(18), [12, 12, 12])];
    expect(sugerirProgressao(h, alvo, halter)).toMatchObject({ acao: 'manter', regraId: 'equipamento.escada-carga-leve' });
  });
  it('polia: sobe 5 kg (progressao.incremento.polia; antes da versão 11, 1 placa)', () => {
    const p = (n: number): Carga => ({ tipo: 'pilha', kg: n * 5 });
    const h = [sessao(p(6), [12, 12, 12]), sessao(p(6), [12, 12, 12])];
    expect(sugerirProgressao(h, alvo, { tipo: 'polia' })).toMatchObject({ acao: 'subir', proxima: p(7) });
  });
  it('pilha: o exemplo aprovado em 31/12/2026, de 45 para 50, e um peso fora dos múltiplos sobe 5 a partir dele', () => {
    const p = (kg: number): Carga => ({ tipo: 'pilha', kg });
    for (const [de, para] of [[45, 50], [7.5, 12.5]] as const) expect(proximaCarga(p(de), 1, { tipo: 'maquina' })).toEqual(p(para));
  });
  it('o número da placa de antes da versão 11 não vira sugestão', () => {
    expect(proximaCarga({ tipo: 'placa', placa: 45 }, 1, { tipo: 'maquina' })).toBeUndefined();
    expect(proximaCarga({ tipo: 'contrapeso', placa: 5 }, 1, { tipo: 'assistida' })).toBeUndefined();
  });
  it('reserva em branco: o topo da faixa não conta para subir, e o peso fica o mesmo', () => {
    const p = (): Carga => ({ tipo: 'pilha', kg: 45 });
    const semRir = { series: [12, 12, 12].map((reps) => ({ carga: p(), reps })) };
    const s = sugerirProgressao([semRir, semRir], alvo, { tipo: 'maquina' });
    expect(s.acao).toBe('manter');
    expect(s.proxima ?? p()).toEqual(p());
  });
  it('peso do corpo: próximo degrau da escada', () => {
    const d = (n: number): Carga => ({ tipo: 'degrau', degrau: n });
    const h = [sessao(d(0), [20, 20]), sessao(d(0), [20, 20])];
    expect(sugerirProgressao(h, { reps: [8, 20], rir: [1, 2] }, { tipo: 'peso-corpo' })).toMatchObject({ acao: 'subir', proxima: d(1) });
    expect(proximaCarga(d(3), 1, { tipo: 'peso-corpo' })).toBeUndefined();
    expect(proximaCarga(d(0), -1, { tipo: 'peso-corpo' })).toBeUndefined();
  });
  it('barra sem o passo informado: degraus de 2,5 kg; a redução cai no degrau mais perto (antes, 37 kg, que não existe)', () => {
    expect(proximaCarga(kg(40), 1, { tipo: 'barra' })).toEqual(kg(42.5));
    expect(proximaCarga(kg(2.5), -1, { tipo: 'barra' })).toBeUndefined();
    const h = [sessao(kg(40), [7, 6]), sessao(kg(40), [6, 6])];
    expect(sugerirProgressao(h, alvo, { tipo: 'barra' })).toMatchObject({ acao: 'reduzir', proxima: kg(37.5) });
    // Com a menor anilha de 2 kg (passo de 4 kg a partir da barra de 20): 40 → 36.
    expect(sugerirProgressao(h, alvo, { tipo: 'barra', passoKg: 4, baseKg: 20 })).toMatchObject({ acao: 'reduzir', proxima: kg(36) });
  });
  it('a barra vazia é o piso: nunca sugere menos que o peso da barra', () => {
    const barra = { tipo: 'barra' as const, passoKg: 4, baseKg: 20 };
    expect(proximaCarga(kg(24), -1, barra)).toEqual(kg(20));
    expect(proximaCarga(kg(20), -1, barra)).toBeUndefined();
    const h = [sessao(kg(20), [7, 6]), sessao(kg(20), [6, 6])];
    expect(sugerirProgressao(h, alvo, barra)).toMatchObject({ acao: 'reduzir' });
    expect(sugerirProgressao(h, alvo, barra).proxima).toBeUndefined();
    expect(sugerirProgressao(h, alvo, barra).motivo).toContain('não há carga menor');
  });
});

describe('segurança na progressão', () => {
  it('dor > 5: interromper; dor 3–5: ajustar com carga menor', () => {
    expect(sugerirProgressao([sessao(kg(12), [10], 1, { dor: 6 })], alvo, halter).acao).toBe('interromper');
    expect(sugerirProgressao([sessao(kg(12), [10], 1, { dor: 4 })], alvo, halter)).toMatchObject({ acao: 'ajustar', proxima: kg(10) });
  });
});

describe('semana leve e série efetiva', () => {
  it('sugere só com sinal, e nunca na carência (deload.semana-leve)', () => {
    const sem = { exerciciosEstagnados: 0, pesadoNosUltimos3: 0, dorQueSeRepete: 0 };
    expect(sugerirSemanaLeve(sem).sugerir).toBe(false);
    expect(sugerirSemanaLeve({ ...sem, exerciciosEstagnados: 1, pesadoNosUltimos3: 1 }).sugerir).toBe(false);
    expect(sugerirSemanaLeve({ exerciciosEstagnados: 2, pesadoNosUltimos3: 2, dorQueSeRepete: 1 }).motivos).toHaveLength(3);
    expect(sugerirSemanaLeve({ ...sem, pesadoNosUltimos3: 2 }).sugerir).toBe(true);
    expect(sugerirSemanaLeve({ ...sem, pesadoNosUltimos3: 2, carencia: true }).sugerir).toBe(false);
    expect(sugerirSemanaLeve(sem).texto).toMatch(/^Para descansar, não para crescer\./);
  });
  it('RIR até 4 conta; acima não', () => {
    expect(serieEfetiva({ carga: kg(10), reps: 10, rir: 4 })).toBe(true);
    expect(serieEfetiva({ carga: kg(10), reps: 10, rir: 5 })).toBe(false);
  });
});

describe('tipos de carga do R0c (pesquisa-v2/08, seção 1.1)', () => {
  const anilha = (k: number): Carga => ({ tipo: 'anilha', kgPorLado: k });
  const contra = (p: number): Carga => ({ tipo: 'ajuda', kg: p * 5 });
  it('progressao.incremento.maquina-anilha: sobe o menor par de anilhas (padrão 2 kg, ou o informado)', () => {
    expect(proximaCarga(anilha(20), 1, { tipo: 'anilha' })).toEqual(anilha(22));
    expect(proximaCarga(anilha(20), 1, { tipo: 'anilha', menorAnilhaKg: 1.25 })).toEqual(anilha(21.25));
    expect(proximaCarga(anilha(2), -2, { tipo: 'anilha' })).toBeUndefined();
    const h = [sessao(anilha(20), [12, 12, 12]), sessao(anilha(20), [12, 12, 12])];
    expect(sugerirProgressao(h, alvo, { tipo: 'anilha' })).toMatchObject({ acao: 'subir', proxima: anilha(22), regraId: 'progressao.subir' });
    // abaixo do mínimo em 2 sessões: reduz para o múltiplo do passo, pelo menos 1 passo
    const baixo = [sessao(anilha(20), [6, 6]), sessao(anilha(20), [6, 6])];
    expect(sugerirProgressao(baixo, alvo, { tipo: 'anilha' })).toMatchObject({ acao: 'reduzir', proxima: anilha(18) });
  });
  it('progressao.incremento.assistido: progredir é tirar 5 kg de ajuda; mais quilo = mais fácil', () => {
    expect(proximaCarga(contra(6), 1, { tipo: 'assistida' })).toEqual(contra(5));
    expect(proximaCarga(contra(6), -1, { tipo: 'assistida' })).toEqual(contra(7));
    const h = [sessao(contra(6), [12, 12, 12]), sessao(contra(6), [12, 12, 12])];
    expect(sugerirProgressao(h, alvo, { tipo: 'assistida' })).toMatchObject({ acao: 'subir', proxima: contra(5) });
    // tirar placa e ficar pesado demais: volta à placa anterior (o sentido "mais difícil" é invertido)
    const pesado = [sessao(contra(6), [12, 12]), sessao(contra(5), [5, 5])];
    expect(sugerirProgressao(pesado, alvo, { tipo: 'assistida' })).toMatchObject({ acao: 'voltar', proxima: contra(6), regraId: 'progressao.salto-grande' });
    // dor 3–5: mais ajuda
    expect(sugerirProgressao([sessao(contra(4), [10], 1, { dor: 4 })], alvo, { tipo: 'assistida' }).proxima).toEqual(contra(5));
  });
  it('sem contrapeso para tirar: a sugestão é passar para a versão livre (barra fixa ou mergulho)', () => {
    const h = [sessao(contra(1), [12, 12, 12]), sessao(contra(1), [12, 12, 12])];
    const s = sugerirProgressao(h, alvo, { tipo: 'assistida' });
    expect(s).toMatchObject({ acao: 'subir', regraId: 'progressao.incremento.assistido' });
    expect(s.proxima).toBeUndefined();
    expect(s.motivo).toMatch(/versão livre/);
  });
  it('kettlebell: próximo peso da lista; salto acima de ~10% só quando o peso novo cabe (progressao.salto-grande)', () => {
    const kb = { tipo: 'kettlebell' as const, lista: [8, 12, 16] };
    expect(proximaCarga(kg(8), 1, kb)).toEqual(kg(12));
    const h = [sessao(kg(8), [12, 12, 12]), sessao(kg(8), [12, 12, 12])];
    expect(sugerirProgressao(h, alvo, kb)).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
    // de 8 para 12 kg (+50%), a conta pede 28; o teto é 30
    expect(sugerirProgressao([sessao(kg(8), [27, 25, 24])], alvo, kb)).toMatchObject({ acao: 'manter', regraId: 'progressao.salto-grande' });
    expect(sugerirProgressao([sessao(kg(8), [28, 25, 24])], alvo, kb)).toMatchObject({ acao: 'subir', proxima: kg(12) });
  });
});

// Auditoria de 12/11/2026: "reduza a carga" e o ajuste por dor quando não há carga menor para usar.
describe('quando não há carga menor', () => {
  const comDor = (c: Carga, dor = 4): SessaoExercicio => ({ series: [10, 10, 10].map((reps) => ({ carga: c, reps, rir: 1, dor })) });

  it('dor de 3 a 5 no halter mais leve: ajusta sem sugerir carga, e o texto não manda reduzir', () => {
    const s = sugerirProgressao([comDor(kg(8))], alvo, halter);
    expect(s.acao).toBe('ajustar');
    expect(s.proxima).toBeUndefined();
    expect(s.motivo).toBe('Dor entre 3 e 5/10, e não há carga menor aqui: encurte a amplitude ou desacelere; se não melhorar, troque pela alternativa.');
    // com carga menor, sugere a carga e manda reduzir, como antes
    const comMenor = sugerirProgressao([comDor(kg(12))], alvo, halter);
    expect(comMenor).toMatchObject({ acao: 'ajustar', proxima: kg(10) });
    expect(comMenor.motivo).toMatch(/reduza a carga/);
  });

  it('dor de 3 a 5 na placa 1 e no 1º degrau: a mesma coisa (antes, a "carga reduzida" era a própria placa 1)', () => {
    const placa = sugerirProgressao([comDor({ tipo: 'pilha', kg: 5 })], alvo, { tipo: 'maquina' });
    expect(placa.proxima).toBeUndefined();
    expect(placa.motivo).toMatch(/não há carga menor aqui/);
    const degrau = sugerirProgressao([comDor({ tipo: 'degrau', degrau: 0 })], alvo, { tipo: 'peso-corpo', degraus: ['a', 'b', 'c'] });
    expect(degrau.proxima).toBeUndefined();
    expect(degrau.motivo).toMatch(/não há carga menor aqui/);
    expect(haCargaMenor({ tipo: 'pilha', kg: 5 }, { tipo: 'maquina' })).toBe(false);
    expect(haCargaMenor({ tipo: 'pilha', kg: 10 }, { tipo: 'maquina' })).toBe(true);
    expect(haCargaMenor(kg(8), halter)).toBe(false);
    expect(haCargaMenor(kg(9), halter)).toBe(true);
  });

  it('um degrau registrado acima do fim da escada desce para o último degrau que existe', () => {
    const o = { tipo: 'peso-corpo' as const, degraus: ['a', 'b', 'c'] };
    expect(proximaCarga({ tipo: 'degrau', degrau: 6 }, -1, o)).toEqual({ tipo: 'degrau', degrau: 2 });
    expect(proximaCarga({ tipo: 'degrau', degrau: 6 }, 1, o)).toBeUndefined();
    expect(haCargaMenor({ tipo: 'degrau', degrau: 6 }, o)).toBe(true);
    expect(sugerirProgressao([comDor({ tipo: 'degrau', degrau: 6 })], alvo, o)).toMatchObject({ acao: 'ajustar', proxima: { tipo: 'degrau', degrau: 2 } });
  });

  it('estagnado sem carga menor: a lista de saídas não inclui reduzir', () => {
    const h = [sessao(kg(8), [10, 10, 10]), sessao(kg(8), [10, 10, 10]), sessao(kg(8), [10, 10, 10])];
    const s = sugerirProgressao(h, alvo, halter);
    expect(s.acao).toBe('estagnado');
    expect(s.motivo).not.toMatch(/reduza/);
    expect(s.motivo).toMatch(/alargue a faixa/);
    const comMenor = sugerirProgressao(h.map((x) => ({ series: x.series.map((y) => ({ ...y, carga: kg(10) })) })), alvo, halter);
    expect(comMenor.motivo).toMatch(/reduza 10% e reconstrua/);
  });
});

