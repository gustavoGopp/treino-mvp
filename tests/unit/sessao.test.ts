import { describe, expect, it } from 'vitest';
import { POR_ID } from '../../src/domain/biblioteca';
import { aplicarFase, fasesDeReadaptacao, gerarPrograma, minutos, prescricaoDaSemana, textoDaFase, type Programa } from '../../src/domain/gerador';
import type { Nivel } from '../../src/domain/regras';
import { proximaCarga, type Carga } from '../../src/domain/progressao';
import {
  cargaDaVolta,
  diaDaSemana,
  faseDaSemana,
  historicoDoExercicio,
  prescricaoDaVaga,
  prescricaoNoGuia,
  opcoesCarga,
  precisaAquecer,
  proximoDia,
  resumoSessao,
  semanaDoPrograma,
  sugestaoDoExercicio,
  textoCarga,
  ultimaSerie,
  type Sessao,
} from '../../src/domain/sessao';
import { PERSONAS } from '../personas';

const programaDe = (p: (typeof PERSONAS)[keyof typeof PERSONAS]): Programa => {
  const r = gerarPrograma(p.perfil, p.inventario);
  if (r.status !== 'ok') throw new Error('bloqueado');
  return r.programa;
};
const ana = PERSONAS.ana;
const prog = programaDe(ana);
const sessao = (diaId: string, inicio: string, exercicios: Sessao['exercicios'] = [], fim: string | null = inicio): Sessao => ({
  id: inicio,
  diaId,
  semana: 1,
  inicio,
  ...(fim ? { fim } : {}),
  exercicios,
});
const kg = (k: number, reps: number, rir = 2) => ({ carga: { tipo: 'kg' as const, kg: k }, reps, rir });

describe('rotação e semana', () => {
  it('sem histórico, começa no primeiro dia; depois segue a rotação e volta ao início', () => {
    const [a, b, c] = prog.dias.map((d) => d.id) as [string, string, string];
    const feita = (d: string, t: string) => sessao(d, t, [{ exId: 'supino-reto', series: [kg(8, 10)] }]);
    expect(proximoDia(prog, []).id).toBe(a);
    expect(proximoDia(prog, [feita(a, '2026-11-02T10:00:00Z')]).id).toBe(b);
    expect(proximoDia(prog, [feita(a, '2026-11-02T10:00:00Z'), feita(c, '2026-11-04T10:00:00Z')]).id).toBe(a);
  });

  it('registro.treino-feito: "Começar" e "Terminar" sem série não andam a rotação', () => {
    const [a, b] = prog.dias.map((d) => d.id) as [string, string];
    const feita = sessao(a, '2026-11-02T10:00:00Z', [{ exId: 'supino-reto', series: [kg(8, 10)] }]);
    // B começado e terminado sem nenhuma série (com os exercícios do dia na lista, vazios): o próximo continua B.
    const vazia = sessao(b, '2026-11-04T10:00:00Z', [{ exId: 'supino-reto', series: [] }]);
    expect(proximoDia(prog, [feita, vazia]).id).toBe(b);
    expect(proximoDia(prog, [vazia]).id).toBe(a);
  });

  it('sessão não terminada não conta para a rotação', () => {
    // Com série registrada: sem o fim, o dia continua sendo o próximo; terminada, a rotação anda. (Antes, o teste
    // usava uma sessão sem série nenhuma, que não andaria a rotação nem terminada.)
    const [a, b] = prog.dias.map((d) => d.id) as [string, string];
    const comSerie = [{ exId: 'supino-reto', series: [kg(8, 10)] }];
    expect(proximoDia(prog, [sessao(a, '2026-11-02T10:00:00Z', comSerie, null)]).id).toBe(a);
    expect(proximoDia(prog, [sessao(a, '2026-11-02T10:00:00Z', comSerie)]).id).toBe(b);
  });

  it('a semana conta as semanas com treino desde o início do bloco, e não o calendário (readaptacao.durante-uso)', () => {
    const h = [sessao('x', '2026-11-02T10:00:00Z', [{ exId: 'supino-reto', series: [kg(8, 10)] }])];
    expect(semanaDoPrograma([], '2026-11-02T10:00:00Z')).toBe(1);
    expect(semanaDoPrograma(h, '2026-11-08T23:00:00Z')).toBe(1);
    expect(semanaDoPrograma(h, '2026-11-09T10:00:00Z')).toBe(2);
    // Duas semanas sem treino não avançam o programa: 15 dias depois, ainda é a semana 2.
    expect(semanaDoPrograma(h, '2026-11-17T10:00:00Z')).toBe(2);
    // 21 dias ou mais: um bloco novo começa na semana 1.
    expect(semanaDoPrograma(h, '2026-11-23T10:00:00Z')).toBe(1);
  });

  it('a semana segue o calendário local (segunda a domingo) pelo fuso do aparelho', () => {
    const h = [sessao('x', '2026-11-02T10:00:00Z', [{ exId: 'supino-reto', series: [kg(8, 10)] }])];
    // Segunda 09/11 às 01:00 em UTC ainda é domingo 08/11 em Brasília (−180 min).
    expect(semanaDoPrograma(h, '2026-11-09T01:00:00Z', 0)).toBe(2);
    expect(semanaDoPrograma(h, '2026-11-09T01:00:00Z', -180)).toBe(1);
  });

  it('na fase de aprendizado (semanas 1–2) a iniciante faz menos séries que na semana 3', () => {
    const d = prog.dias[0]!.id;
    const total = (s: number) => diaDaSemana(prog, d, s).exercicios.reduce((t, x) => t + x.series, 0);
    expect(total(1)).toBeLessThan(total(3));
    expect(diaDaSemana(prog, d, 1).exercicios[0]!.rir).toEqual([3, 4]);
  });
});

describe('carga conforme o equipamento', () => {
  it('halter usa só as cargas do inventário; polia, quilo da pilha; peso do corpo e elástico, degrau', () => {
    const h = opcoesCarga('remada-unilateral-halter', ana.inventario);
    expect(h.registro).toBe('kg');
    expect(h.lista).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(opcoesCarga('crucifixo-polia-baixo', { estacao_polia_dupla: { placas: 12 } })).toMatchObject({ registro: 'pilha' });
    expect(opcoesCarga('flexao', {}).registro).toBe('degrau');
    expect(opcoesCarga('leg-press', {}).registro).toBe('anilha');
    expect(opcoesCarga('nao-existe', {}).registro).toBe('degrau');
  });

  it('texto da carga', () => {
    expect(textoCarga({ tipo: 'kg', kg: 12.5 })).toBe('12,5 kg');
    expect(textoCarga({ tipo: 'placa', placa: 4 })).toBe('placa 4');
    // R1: no degrau, a base vem antes ("peso do corpo × 12", nunca "mais repetições × 12").
    expect(textoCarga({ tipo: 'degrau', degrau: 0 })).toBe('peso do corpo');
    expect(textoCarga({ tipo: 'degrau', degrau: 1 })).toBe('peso do corpo · descida de 3 s ou pausa embaixo');
    expect(textoCarga({ tipo: 'degrau', degrau: 0 }, 'rosca-elastico')).toBe('elástico');
    expect(textoCarga({ tipo: 'degrau', degrau: 9 })).toBe('peso do corpo · degrau 10');
    // guardada por lado, mostrada pelo total (decisão do Gustavo de 22/11/2026)
    expect(textoCarga({ tipo: 'anilha', kgPorLado: 12.5 })).toBe('25 kg de anilhas');
    expect(textoCarga({ tipo: 'contrapeso', placa: 6 })).toBe('contrapeso 6');
  });

  it('os 5 tipos de carga (pesquisa-v2/08, seção 1.1): máquina com torre em quilo, máquina de anilha por lado, graviton pela ajuda em quilo, kettlebell pela lista', () => {
    expect(opcoesCarga('cadeira-extensora', { cadeira_extensora: { placas: 15 } })).toMatchObject({ registro: 'pilha' });
    // A estação do multifuncional dá as placas da torre dele.
    expect(opcoesCarga('cadeira-extensora', { multifuncional: { extensora: true, placas: 10 } })).toMatchObject({ registro: 'pilha' });
    expect(opcoesCarga('puxada-frente', { estacao_puxada: { placas: 18 } })).toMatchObject({ registro: 'pilha' });
    expect(opcoesCarga('hack', { hack: { menorAnilhaKg: 1.25 } })).toMatchObject({ registro: 'anilha', menorAnilhaKg: 1.25 });
    expect(opcoesCarga('hack', { hack: {} })).toEqual({ tipo: 'anilha', registro: 'anilha' });
    expect(opcoesCarga('barra-fixa-graviton', { graviton: { placas: 12 } })).toMatchObject({ registro: 'ajuda' });
    expect(opcoesCarga('goblet-kettlebell', { kettlebell: { pesosKg: [16, 8, 12] } })).toMatchObject({ registro: 'kg', lista: [8, 12, 16] });
    expect(opcoesCarga('remada-suspensao', { suspensao: {} }).registro).toBe('degrau');
  });

  describe('carga que existe (auditoria do treino, achado 7)', () => {
    const topo = (c: Carga) => [{ id: 's1', diaId: 'a', semana: 3, inicio: '2026-10-20T10:00:00.000Z', fim: '2026-10-20T11:00:00.000Z', exercicios: [{ exId: 'x', series: [{ carga: c, reps: 10, rir: 1 }] }] }];
    it('barra: sobe de 2 × a menor anilha, a partir do peso da barra (equipamento.menor-anilha)', () => {
      const comDois = opcoesCarga('agachamento-barra', { barra_longa: { pesoBarraKg: 20, menorAnilhaKg: 2 }, rack_de_agachamento: {} });
      expect(comDois).toMatchObject({ registro: 'kg', passoKg: 4, baseKg: 20 });
      expect(proximaCarga({ tipo: 'kg', kg: 60 }, 1, comDois)).toEqual({ tipo: 'kg', kg: 64 });
      const comCinco = opcoesCarga('agachamento-barra', { barra_longa: { menorAnilhaKg: 5 }, rack_de_agachamento: {} });
      expect(proximaCarga({ tipo: 'kg', kg: 60 }, 1, comCinco)).toEqual({ tipo: 'kg', kg: 70 });
      // Sem a resposta, vale a menor anilha padrão (2 kg) e a volta da pausa desce no múltiplo: 40 × 0,9 → 36.
      expect(cargaDaVolta({ tipo: 'kg', kg: 40 }, 0.1, opcoesCarga('agachamento-barra', { barra_longa: {}, rack_de_agachamento: {} }))).toEqual({ tipo: 'kg', kg: 36 });
      // Um registro antigo fora do passo (62,5 kg) sobe para a próxima carga que existe.
      expect(proximaCarga({ tipo: 'kg', kg: 62.5 }, 1, comDois)).toEqual({ tipo: 'kg', kg: 64 });
    });
    it('panturrilha no chão, sem halteres: registra por degrau, e um "0 kg" antigo vira o 1º degrau', () => {
      const so = { elasticos: { intensidades: 3 } };
      expect(opcoesCarga('panturrilha-chao', so).registro).toBe('degrau');
      expect(opcoesCarga('panturrilha-chao', ana.inventario)).toMatchObject({ registro: 'kg', lista: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
      const h = [0, 1].map((i) => ({ ...topo({ tipo: 'kg', kg: 0 })[0]!, id: `s${i}`, exercicios: [{ exId: 'panturrilha-chao', series: [1, 2, 3].map(() => ({ carga: { tipo: 'kg' as const, kg: 0 }, reps: 22, rir: 0 })) }] }));
      const s = sugestaoDoExercicio(h, { exId: 'panturrilha-chao', reps: [12, 20], rir: [0, 1] }, so);
      // 22 repetições com a faixa de 12 a 20: leve demais, sobe um degrau a partir do 1º (o "0 kg" antigo é o degrau 0)
      expect(s).toMatchObject({ acao: 'subir', proxima: { tipo: 'degrau', degrau: 1 }, regraId: 'progressao.carga-leve' });
    });
    it('Scott com halteres e hip thrust no smith: a carga segue o equipamento da versão possível', () => {
      expect(opcoesCarga('rosca-scott', { banco_scott: {}, halteres_fixos: { minKg: 2, maxKg: 10, passoKg: 2 } })).toMatchObject({ registro: 'kg', lista: [2, 4, 6, 8, 10] });
      expect(opcoesCarga('hip-thrust', { smith: { menorAnilhaKg: 5 }, banco_reto: {} })).toMatchObject({ registro: 'anilha', menorAnilhaKg: 5 });
      expect(opcoesCarga('hip-thrust', { barra_longa: {}, banco_reto: {} }).registro).toBe('kg');
    });
  });

  it('registro antigo em kg de uma máquina que agora usa outro tipo não quebra: a sugestão é manter, sem propor uma carga em kg', () => {
    const inv = PERSONAS.carla.inventario;
    const kgAntigo = { carga: { tipo: 'kg' as const, kg: 80 }, reps: 10, rir: 2 };
    const historico = [{ id: 's1', diaId: 'inferior', semana: 1, inicio: '2026-10-20T10:00:00.000Z', fim: '2026-10-20T11:00:00.000Z', exercicios: [{ exId: 'leg-press', series: [kgAntigo, kgAntigo] }] }];
    const s = sugestaoDoExercicio(historico, { exId: 'leg-press', reps: [8, 15], rir: [1, 2] }, inv);
    // Uma sessão só, dentro da faixa: manter, sem carga sugerida (a tela, então, não pré-preenche um kg numa máquina
    // que registra anilhas por lado; quem filtra o tipo é o Treino, coberto no e2e).
    expect(s).toEqual({ acao: 'manter', motivo: 'Mantenha a carga e busque +1 repetição.', regraId: 'progressao.manter' });
    expect(opcoesCarga('leg-press', inv).registro).toBe('anilha');
  });
});

describe('histórico e progressão', () => {
  const ex = 'remada-unilateral-halter';
  const alvo = { exId: ex, reps: [8, 12] as [number, number], rir: [1, 2] as [number, number] };

  it('sem histórico, a 1ª série calibra a carga (progressao.calibracao), sem número de outro exercício', () => {
    const s = sugestaoDoExercicio([], alvo, ana.inventario);
    expect(s).toMatchObject({ acao: 'calibrar', regraId: 'progressao.calibracao' });
    expect(s.proxima).toBeUndefined();
    expect(s.motivo).toMatch(/comece com uma carga que pareça fácil/i);
    expect(ultimaSerie([], ex)).toBeUndefined();
  });

  it('topo da faixa em 2 sessões seguidas sobe para a próxima carga que o inventário tem', () => {
    const topo = [kg(10, 12), kg(10, 12)];
    const h = [sessao('a', '2026-11-02T10:00:00Z', [{ exId: ex, series: topo }]), sessao('b', '2026-11-04T10:00:00Z', [{ exId: ex, series: topo }])];
    expect(sugestaoDoExercicio(h, alvo, ana.inventario)).toMatchObject({ acao: 'subir', proxima: { tipo: 'kg', kg: 11 } });
    expect(historicoDoExercicio(h, ex)).toHaveLength(2);
    expect(ultimaSerie(h, ex)).toEqual(kg(10, 12));
  });

  it('a alternativa feita no lugar não entra no histórico do exercício original', () => {
    const h = [sessao('a', '2026-11-02T10:00:00Z', [{ exId: 'flexao', noLugarDe: 'supino-reto-halteres', series: [kg(0, 10)] }])];
    expect(historicoDoExercicio(h, 'supino-reto-halteres')).toHaveLength(0);
    expect(historicoDoExercicio(h, 'flexao')).toHaveLength(1);
  });
});

describe('aquecimento e resumo', () => {
  it('lembra de aquecer só no primeiro multiarticular de cada região', () => {
    const dia = prog.dias[0]!;
    const marcados = dia.exercicios.map((_, i) => precisaAquecer(dia, i));
    expect(marcados[0]).toBe(true); // agachamento (inferior)
    expect(marcados.filter(Boolean)).toHaveLength(2); // + o primeiro multiarticular de cima
    expect(dia.exercicios.filter((x, i) => marcados[i] && x.tipo !== 'composto')).toHaveLength(0);
    expect(precisaAquecer(dia, 99)).toBe(false);
  });

  it('resume os exercícios e as séries feitas e a duração', () => {
    const s = sessao('a', '2026-11-02T10:00:00Z', [{ exId: 'x', series: [kg(10, 10, 2), kg(10, 10, 5)] }, { exId: 'y', series: [] }], '2026-11-02T10:47:00Z');
    // As séries efetivas têm uma conta só, a de `seriesEfetivas` (o drop set conta 2); o resumo não tem outra.
    expect(resumoSessao(s)).toEqual({ exercicios: 1, series: 2, minutos: 47 });
    expect(resumoSessao({ ...s, fim: undefined }).minutos).toBeUndefined();
  });
});

describe('guia com a prescrição da pessoa (R1)', () => {
  const programa = programaDe(PERSONAS.ana);
  const diaA = programa.dias[0]!;
  // O exemplo é o exercício da vaga de agachar do dia A: o goblet desde o pacote 2 (15/11/2026; antes, o búlgaro).
  const goblet = diaA.exercicios.find((x) => x.exId === 'goblet')!;

  it('na fase de aprendizado da Ana (semanas 1–2), o goblet vem com RIR 3–4 e menos séries; depois, o programa completo', () => {
    const s1 = prescricaoNoGuia(programa, { diaId: diaA.id, exId: 'goblet' }, 1)!;
    expect(s1.x.rir).toEqual([3, 4]);
    expect(s1.x.series).toBeLessThanOrEqual(goblet.series);
    // Menos séries: o exercício com mais séries do dia (um exercício com 2 séries a fase não reduz).
    const maior = [...diaA.exercicios].sort((a, b) => b.series - a.series)[0]!;
    expect(prescricaoNoGuia(programa, { diaId: diaA.id, exId: maior.exId }, 1)!.x.series).toBeLessThan(maior.series);
    expect(s1.x.descansoSeg).toBe(goblet.descansoSeg);
    expect(s1.fase?.regraId).toBe('iniciante.fase-aprendizado');
    const s3 = prescricaoNoGuia(programa, { diaId: diaA.id, exId: 'goblet' }, 3)!;
    expect(s3.x).toEqual(goblet);
    expect(s3.x.rir).not.toEqual([3, 4]);
  });
  it('na troca pela alternativa, vale a vaga (séries, RIR, descanso) com as repetições da alternativa', () => {
    // A 1ª alternativa do outro lado (de um lado só; o goblet é de dois): assim o lado da alternativa também é conferido,
    // como era com o búlgaro (de um lado) e a 1ª alternativa dele (de dois).
    const alt = goblet.alternativas.find((a) => POR_ID[a]!.unilateral !== goblet.unilateral)!;
    const r = prescricaoNoGuia(programa, { diaId: diaA.id, exId: alt, vaga: 'goblet' }, 1)!;
    const daVaga = prescricaoNoGuia(programa, { diaId: diaA.id, exId: 'goblet' }, 1)!.x;
    expect(r.x.exId).toBe(alt);
    // da vaga, na semana 1: as séries, a reserva e o descanso
    expect(r.x.rir).toEqual([3, 4]);
    expect(r.x.series).toBe(daVaga.series);
    expect(r.x.descansoSeg).toBe(daVaga.descansoSeg);
    // da alternativa: o nome, as repetições, o lado e a animação dela
    const naBiblioteca = POR_ID[alt]!;
    expect(r.x).toMatchObject({ nome: naBiblioteca.nome, reps: naBiblioteca.faixaReps, unilateral: naBiblioteca.unilateral, animacaoId: naBiblioteca.animacaoId });
    expect(prescricaoDaVaga(goblet, alt)).toEqual({ ...goblet, exId: alt, nome: naBiblioteca.nome, reps: naBiblioteca.faixaReps, unilateral: naBiblioteca.unilateral, animacaoId: naBiblioteca.animacaoId, alternativas: [] });
    expect(prescricaoDaVaga(goblet)).toBe(goblet);
    expect(prescricaoDaVaga(goblet, 'goblet')).toBe(goblet);
  });
  it('dia ou exercício fora do programa: sem prescrição (o guia mostra o catálogo)', () => {
    expect(prescricaoNoGuia(programa, { diaId: 'nao-existe', exId: 'goblet' }, 1)).toBeNull();
    expect(prescricaoNoGuia(programa, { diaId: diaA.id, exId: 'supino-inclinado' }, 1)).toBeNull();
  });
  it('fase da semana: aprendizado nas semanas 1–2, completo da 3 em diante; readaptação do Bruno por semana', () => {
    expect(faseDaSemana(programa, 2)?.semanas).toBe('1–2');
    expect(faseDaSemana(programa, 5)?.semanas).toBe('3+');
    const bruno = programaDe(PERSONAS.bruno);
    expect([1, 2, 3].map((s) => faseDaSemana(bruno, s)?.regraId)).toEqual(['readaptacao.semana1', 'readaptacao.semana2', 'readaptacao.semana3']);
    expect(faseDaSemana(bruno, 1)?.texto).not.toContain('última registrada');
  });
});

// 01/01/2027 (aprovado pelo Gustavo): na volta de uma pausa, 2 séries viravam 1 para quem já treinava.
describe('readaptacao.semana1: pelo menos 2 séries por exercício para quem já treinava', () => {
  const { bruno } = PERSONAS;
  const daSemana = (nivel: Nivel, dias: 3 | 5, min: number, semana: number) => {
    const g = gerarPrograma({ ...bruno.perfil, nivel, diasSemana: dias, minutosSessao: min, semanasParado: 12 }, bruno.inventario);
    if (g.status !== 'ok') throw new Error('bloqueado');
    const total = (ds: { exercicios: { series: number }[] }[]) => ds.flatMap((d) => d.exercicios).reduce((t, x) => t + x.series, 0);
    const leve = prescricaoDaSemana(g.programa, semana);
    return { menor: Math.min(...leve.flatMap((d) => d.exercicios.map((x) => x.series))), fracao: total(leve) / total(g.programa.dias), cheio: g.programa, leve };
  };
  it('intermediário e avançado: nenhum exercício com 1 série, e a semana 1 continua mais leve', () => {
    for (const nivel of ['intermediario', 'avancado'] as const)
      for (const dias of [3, 5] as const)
        for (const min of [45, 60, 90]) {
          const s1 = daSemana(nivel, dias, min, 1);
          expect(s1.menor, `${nivel} ${dias}x${min}`).toBe(2);
          expect(s1.fracao, `${nivel} ${dias}x${min}`).toBeLessThanOrEqual(0.85);
          s1.leve.forEach((d, i) => d.exercicios.forEach((x, k) => expect(x.series).toBeLessThanOrEqual(s1.cheio.dias[i]!.exercicios[k]!.series + 1)));
          expect(daSemana(nivel, dias, min, 2).menor).toBe(2);
        }
  });
  it('o iniciante fica como estava: a volta dele continua com cerca de metade das séries', () => {
    const s1 = daSemana('iniciante', 3, 60, 1);
    expect(s1.menor).toBe(1);
    expect(s1.fracao).toBeLessThan(0.67);
  });
  it('o texto da fase acompanha o nível', () => {
    const f = fasesDeReadaptacao()[0]!;
    expect(textoDaFase(f, 'intermediario')).toMatch(/^Menos séries, com pelo menos 2 por exercício, RIR 3–4/);
    expect(textoDaFase(f, 'iniciante')).toBe(f.texto);
  });
});

// Auditoria de 12/11/2026: a fase mudava as séries e os minutos do dia ficavam os do programa completo (na volta de
// uma pausa longa, a tela mostrava 51 min para um treino de cerca de 31).
describe('os minutos do dia acompanham as séries da fase', () => {
  const bruno = PERSONAS.bruno;
  const programaDe = (margemTempo?: number) => {
    const r = gerarPrograma({ ...bruno.perfil, ...(margemTempo !== undefined ? { margemTempo } : {}) }, bruno.inventario);
    if (r.status !== 'ok') throw new Error('persona bloqueada');
    return r.programa;
  };

  it('na semana 1 da volta de uma pausa, cada dia mostra os minutos das séries reduzidas', () => {
    const p = programaDe();
    const fase = fasesDeReadaptacao()[0]!;
    expect(fase.fatorSeries).toBeLessThan(1);
    const dias = aplicarFase(p.dias, fase);
    dias.forEach((d, i) => {
      expect(d.minutosEstimados).toBe(minutos(d.exercicios));
      expect(d.minutosEstimados).toBeLessThan(p.dias[i]!.minutosEstimados);
    });
    // sem fase, ou com o programa completo, nada muda (nem a identidade)
    expect(aplicarFase(p.dias, undefined)).toBe(p.dias);
    expect(prescricaoDaSemana(p, 3, fasesDeReadaptacao())).toBe(p.dias);
  });

  it('com a margem pessoal de tempo, a fase usa a mesma margem do programa', () => {
    const p = programaDe(0.3);
    expect(p.margemTempo).toBe(0.3);
    expect(programaDe().margemTempo).toBeUndefined();
    p.dias.forEach((d) => expect(d.minutosEstimados).toBe(minutos(d.exercicios, 0.3)));
    const dias = prescricaoDaSemana(p, 1, fasesDeReadaptacao());
    dias.forEach((d) => {
      expect(d.minutosEstimados).toBe(minutos(d.exercicios, 0.3));
      expect(d.minutosEstimados).not.toBe(minutos(d.exercicios));
    });
  });
});
