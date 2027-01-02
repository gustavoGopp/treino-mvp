import { describe, expect, it } from 'vitest';
import { POR_ID } from '../../src/domain/biblioteca';
import { gerarPrograma, prescricaoDaSemana, type Perfil, type Programa } from '../../src/domain/gerador';
import { diaNoLocal } from '../../src/domain/locais';
import { baseSugerida, possivelNoLocal } from '../../src/domain/locais/base';
import { inventarioDoKit } from '../../src/domain/taxonomia/atalhos';
import { hojeDoEstado } from '../../src/features/treino/acoes';
import { montarPor, sugestaoDeBase } from '../../src/features/locais/base';
import type { SerieRegistrada } from '../../src/domain/progressao';
import { historicoDoExercicio, sugestaoDoExercicio } from '../../src/domain/sessao';
import type { Inventario } from '../../src/domain/taxonomia/equipamentos';
import { diaDoTreino, iniciarSessao, opcoesDaCarga } from '../../src/features/treino/acoes';
import { podeVoltarAoTreino, registrarSerie, terminarSessao, voltarAoTreino } from '../../src/features/treino/durante';
import { estadoSchema, estadoVazio, porQueNaoApagarLocal, semLocal, VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { bruno, brunoAcademiaDoBairro, carla, LOCAIS_DO_BRUNO, PERSONAS } from '../personas';

// local.treino-do-dia, progressao.troca-equivalente e selecao.preferencia nas trocas (R1b; pesquisa-v2/09).

const ok = (perfil: Perfil, inv: Inventario): Programa => {
  const r = gerarPrograma(perfil, inv);
  if (r.status !== 'ok') throw new Error('bloqueado');
  return r.programa;
};
const programaBruno = ok(bruno.perfil, bruno.inventario);
const superiorA = (semana = 3) => prescricaoDaSemana(programaBruno, semana).find((d) => d.nome === 'Superior A')!;

describe('local.treino-do-dia: o Bruno faz o Superior A na academia do bairro', () => {
  const { dia, trocas } = diaNoLocal(superiorA(), bruno.perfil, brunoAcademiaDoBairro);

  it('cada exercício de polia troca pelo equivalente possível ali, com o motivo verdadeiro', () => {
    expect(trocas.map((t) => [t.vaga, t.entrou])).toEqual([
      ['puxada-barra-reta', 'barra-fixa'],
      ['remada-baixa', 'remada-apoiada'],
      ['triceps-frances', 'triceps-frances-halter'],
      ['crucifixo-polia', 'crucifixo-halteres'],
      // (até a ligação das 81 animações, em 22/11/2026, o dia terminava no face pull, que ali trocava pelo crucifixo inverso;
      // hoje o programa já traz o crucifixo inverso, que dá para fazer nos dois lugares)
    ]);
    expect(trocas[0]!.motivo).toBe('aqui não tem polia alta: puxada ajoelhado na polia alta com barra reta → barra fixa');
    expect(trocas.every((t) => t.regraId === 'local.treino-do-dia')).toBe(true);
  });

  it('a prescrição da vaga fica (séries, RIR, descanso); as repetições são as do exercício que entrou', () => {
    for (const t of trocas) {
      const vaga = superiorA().exercicios.find((x) => x.exId === t.vaga)!;
      const entrou = dia.exercicios.find((x) => x.exId === t.entrou)!;
      expect({ series: entrou.series, rir: entrou.rir, descanso: entrou.descansoSeg }).toEqual({ series: vaga.series, rir: vaga.rir, descanso: vaga.descansoSeg });
      expect(entrou.reps).toEqual(POR_ID[t.entrou!]!.faixaReps);
      expect(entrou.noLugarDe).toBe(t.vaga);
      expect(entrou.porque[0]!.regraId).toBe('local.treino-do-dia');
    }
  });

  it('o que é possível ali não muda; as alternativas são só as do local', () => {
    // todo exercício do programa que é possível na academia do bairro fica como estava, menos as alternativas
    const ficam = superiorA().exercicios.filter((x) => possivelNoLocal(x.exId, brunoAcademiaDoBairro));
    expect(ficam.map((x) => x.exId)).toContain('supino-reto');
    expect(ficam.length + trocas.length).toBe(superiorA().exercicios.length);
    for (const original of ficam) {
      const aqui = dia.exercicios.find((x) => x.exId === original.exId)!;
      expect(aqui, original.exId).toBeDefined();
      expect(aqui.noLugarDe).toBeUndefined();
      // o par da supersérie acompanha a troca: aponta sempre para um exercício que está no dia
      expect({ ...aqui, alternativas: [], supersetCom: undefined }, original.exId).toEqual({ ...original, alternativas: [], supersetCom: undefined });
      if (aqui.supersetCom) expect(dia.exercicios.map((x) => x.exId)).toContain(aqui.supersetCom);
    }
    for (const x of dia.exercicios) for (const a of x.alternativas) expect(possivelNoLocal(a, brunoAcademiaDoBairro), `${x.exId} → ${a}`).toBe(true);
  });

  it('no próprio local do programa, nada muda', () => {
    for (const d of prescricaoDaSemana(programaBruno, 3)) {
      const r = diaNoLocal(d, bruno.perfil, bruno.inventario);
      expect(r.trocas).toEqual([]);
      expect(r.dia.exercicios).toEqual(d.exercicios);
    }
  });

  it('snapshot: os 4 dias do Bruno na academia do bairro (revisado)', () => {
    const resumo = prescricaoDaSemana(programaBruno, 3).map((d) => {
      const r = diaNoLocal(d, bruno.perfil, brunoAcademiaDoBairro);
      return { dia: `${d.nome}: ${r.dia.exercicios.map((x) => `${x.exId} ${x.series}×${x.reps.join('–')}`).join(' | ')}`, trocas: r.trocas.map((t) => t.motivo), avisos: r.avisos.map((a) => a.texto) };
    });
    expect(resumo).toMatchSnapshot();
  });
});

describe('sem equivalente no local (selecao.dia-sem-principal)', () => {
  it('primeiro outro movimento do mesmo músculo; se nada, a vaga sai com o motivo; nunca um dia sem exercício principal', () => {
    const soBarra: Inventario = { barra_fixa: {} };
    for (const d of prescricaoDaSemana(programaBruno, 3)) {
      const r = diaNoLocal(d, bruno.perfil, soBarra);
      expect(r.dia.exercicios.some((x) => x.padrao !== 'core')).toBe(true);
      for (const t of r.trocas.filter((x) => !x.entrou)) expect(r.avisos.some((a) => a.texto.includes(t.motivo))).toBe(true);
      // o que entrou no lugar treina o mesmo músculo principal da vaga, e é possível só com a barra fixa
      for (const t of r.trocas.filter((x) => x.entrou)) {
        // o motivo diz a verdade sobre o que entrou: o mesmo músculo principal da vaga ou, sem ele, "outro músculo do dia"
        const mesmoMusculo = POR_ID[t.entrou!]!.musculos.primarios.some((m) => POR_ID[t.vaga]!.musculos.primarios.includes(m));
        expect(/outro músculo do dia/.test(t.motivo), `${d.nome}: ${t.vaga} → ${t.entrou}`).toBe(!mesmoMusculo);
        if (/mesmo músculo, outro movimento/.test(t.motivo)) expect(mesmoMusculo).toBe(true);
        expect(possivelNoLocal(t.entrou!, soBarra), t.entrou).toBe(true);
      }
      expect(r.trocas.length).toBeGreaterThan(0);
    }
  });
  it('motivo verdadeiro: quando o único equivalente possível já está no treino de hoje, o aviso diz isso (auditoria, achado 10)', () => {
    // Sem a remada sem banco e a rosca martelo (catálogo completo, 04/11/2026), que dão outro equivalente só com halteres:
    // assim o cenário do achado 10 continua o mesmo. Com elas, a remada sem banco entra no lugar da remada baixa (a remada
    // do Superior A desde o pacote 2, 15/11/2026: a ordem de referência da função; antes, a remada apoiada).
    const soHalteres: Inventario = { halteres_fixos: { minKg: 2, maxKg: 20, passoKg: 2 } };
    const base: Perfil = { ...carla.perfil, nivel: 'intermediario', diasSemana: 4, divisao: 'si-2x', minutosSessao: 60, prioridades: [] };
    const supBase = ok(base, carla.inventario).dias.find((d) => d.nome === 'Superior A')!;
    // (qual das duas remadas com halter entra depende do desempate: as duas têm animação desde 04/11/2026)
    expect(['remada-unilateral-sem-banco', 'remada-curvada-halteres']).toContain(diaNoLocal(supBase, base, soHalteres).trocas.find((t) => t.vaga === 'remada-baixa')!.entrou);
    // Também sem a abertura em T e o crucifixo invertido sentado (R5-CL, 07/11/2026), outros equivalentes do ombro de trás.
    const perfil: Perfil = { ...base, evitarExercicios: ['remada-unilateral-sem-banco', 'rosca-martelo', 'abertura-t-deitado', 'crucifixo-invertido-sentado'] };
    const sup = ok(perfil, carla.inventario).dias.find((d) => d.nome === 'Superior A')!;
    const { trocas } = diaNoLocal(sup, perfil, soHalteres);
    // A remada curvada entra no lugar da puxada; a vaga da remada baixa não tem outra remada possível ali.
    const remada = trocas.find((t) => t.vaga === 'remada-baixa')!;
    expect(remada.motivo).toContain('o único equivalente possível aqui (remada curvada com halteres) já está no treino de hoje');
    expect(remada.motivo).not.toContain('nenhum equivalente');
    // Desde o R5-CL (07/11/2026), a vaga da remada (a apoiada até o pacote 2; hoje, a baixa) recebe a rosca (com a rosca concentrada, o dia tem outra rosca
    // possível), e o crucifixo invertido curvado fica livre para a vaga do ombro de trás (antes, ele entrava na da remada
    // e a do ombro de trás ficava de fora).
    // Desde a ligação das 81 animações (22/11/2026), o dia tem a rosca Scott, que ali troca pela rosca alternada, e o
    // ombro de trás é o voador invertido. A vaga da remada recebe o crucifixo invertido curvado (outro músculo do dia), e
    // a do voador invertido fica de fora, com o motivo verdadeiro: o único equivalente já entrou no treino de hoje.
    expect(remada.entrou).toBe('crucifixo-invertido-curvado');
    const ombroDeTras = trocas.find((t) => t.vaga === 'voador-invertido')!;
    expect(ombroDeTras.entrou).toBeUndefined();
    expect(ombroDeTras.motivo).toContain('o único equivalente possível aqui (crucifixo invertido curvado com halteres) já está no treino de hoje');
    // Sem equivalente nenhum ali, o texto antigo continua: nenhum crucifixo de peito é possível só com halteres.
    expect(trocas.find((t) => t.vaga === 'voador')!.motivo).toContain('nenhum equivalente de crucifixo');
  });
});

describe('segurança e preferência nas trocas', () => {
  it('dor acima de 5 no ombro: nenhum exercício que carrega o ombro entra no dia, em nenhum local', () => {
    const perfil: Perfil = { ...bruno.perfil, triagem: { respostas: { ...bruno.perfil.triagem.respostas, osteoarticular: true }, dores: [{ articulacao: 'ombro', nota: 7 }] } };
    const p = ok(perfil, bruno.inventario);
    for (const inv of [bruno.inventario, brunoAcademiaDoBairro, carla.inventario])
      for (const d of p.dias) {
        const r = diaNoLocal(d, perfil, inv);
        for (const x of r.dia.exercicios) expect(POR_ID[x.exId]!.articulacoes, x.exId).not.toContain('ombro');
      }
  });

  it('Carla num local sem rack: sem preferência entra o leg press (ordem de referência da função); com "prefiro o hack", o hack', () => {
    const semRack: Inventario = { ...carla.inventario };
    delete semRack.rack_de_agachamento;
    delete semRack.smith;
    const p = ok(carla.perfil, carla.inventario);
    const inferior = p.dias.find((d) => d.exercicios.some((x) => x.exId === 'agachamento-barra'))!;
    const sem = diaNoLocal(inferior, carla.perfil, semRack);
    expect(sem.trocas.find((t) => t.vaga === 'agachamento-barra')).toMatchObject({ entrou: 'leg-press', motivo: expect.stringContaining('aqui não tem rack de agachamento') });
    // Até o pacote 2 (15/11/2026), o empate era alfabético: entrava o hack, e a preferência do exemplo era o leg press.
    const com = diaNoLocal(inferior, { ...carla.perfil, preferidos: { agachar: 'hack' } }, semRack);
    const x = com.dia.exercicios.find((y) => y.noLugarDe === 'agachamento-barra')!;
    expect(x.exId).toBe('hack');
    expect(x.porque.some((q) => q.regraId === 'selecao.preferencia')).toBe(true);
  });

  it('a dor acima de 5 no joelho tira o leg press preferido também na troca', () => {
    const perfil: Perfil = {
      ...carla.perfil,
      preferidos: { agachar: 'leg-press' },
      triagem: { respostas: { ...carla.perfil.triagem.respostas, osteoarticular: true }, dores: [{ articulacao: 'joelho', nota: 7 }] },
    };
    const p = ok(carla.perfil, carla.inventario);
    for (const d of p.dias) expect(diaNoLocal(d, perfil, carla.inventario).dia.exercicios.some((x) => x.exId === 'leg-press')).toBe(false);
  });
});

// ——— Persona com 2 locais: o mesmo dia nos dois, e a progressão continua ———

const T = (dia: number) => `2026-11-${String(dia).padStart(2, '0')}T10:00:00.000Z`;
function estadoBruno(): Estado {
  return {
    versao: VERSAO_ESTADO,
    triagem: bruno.perfil.triagem,
    nivel: { respostas: { tempoContinuo: '6-24m', semanasParado: 0, tecnica: 'sim' }, escolhido: bruno.perfil.nivel },
    rotina: { diasSemana: bruno.perfil.diasSemana, minutosSessao: bruno.perfil.minutosSessao, prioridades: bruno.perfil.prioridades },
    restricoes: { evitarExercicios: [], evitarEquipamentos: bruno.perfil.evitarEquipamentos },
    locais: LOCAIS_DO_BRUNO,
    programa: { programa: ok({ ...bruno.perfil, semanasParado: 0 }, bruno.inventario), geradoEm: T(1), localId: 'local-1' },
    historico: [],
  };
}
/** Faz o treino inteiro: em cada exercício, as séries pedidas, com a carga dada por exercício. */
function treinar(e: Estado, agora: string, fim: string, localId: string, carga: (exId: string) => SerieRegistrada): Estado {
  let s = iniciarSessao(e, agora, 'superior-a', localId);
  s.sessaoAtual!.exercicios.forEach((x, i) => {
    const d = diaDoTreino(s, s.sessaoAtual!)!.dia.exercicios.find((y) => y.exId === x.exId)!;
    for (let n = 0; n < d.series; n++) s = registrarSerie(s, i, carga(x.exId));
  });
  return terminarSessao(s, fim);
}
const serieDe = (exId: string): SerieRegistrada =>
  POR_ID[exId]!.carga === 'polia' ? { carga: { tipo: 'pilha', kg: 25 }, reps: 12, rir: 2 } : POR_ID[exId]!.carga === 'peso-corpo' ? { carga: { tipo: 'degrau', degrau: 0 }, reps: 8, rir: 2 } : { carga: { tipo: 'kg', kg: 10 }, reps: 10, rir: 2 };

describe('progressao.troca-equivalente: o Bruno no prédio e na academia do bairro', () => {
  const e0 = estadoBruno();
  const diaId = e0.programa!.programa.dias[0]!.id;
  it('o dia é o Superior A', () => expect(diaId).toBe('superior-a'));

  const e1 = treinar(e0, T(2), T(2).replace('10:00', '11:00'), 'local-1', serieDe);
  const e2 = treinar(e1, T(9), T(9).replace('10:00', '11:00'), 'local-2', serieDe);

  it('o mesmo dia nos dois locais; na academia do bairro, as trocas ficam registradas com o exercício do programa', () => {
    expect(e2.historico.map((s) => [s.diaId, s.localId])).toEqual([
      ['superior-a', 'local-1'],
      ['superior-a', 'local-2'],
    ]);
    expect(e2.historico[1]!.exercicios.filter((x) => x.noLugarDe).map((x) => [x.noLugarDe, x.exId])).toEqual([
      ['puxada-barra-reta', 'barra-fixa'],
      ['remada-baixa', 'remada-apoiada'],
      ['triceps-frances', 'triceps-frances-halter'],
      ['crucifixo-polia', 'crucifixo-halteres'],
      // (até a ligação das 81 animações, em 22/11/2026, o dia terminava no face pull, que ali trocava pelo crucifixo inverso;
      // hoje o programa já traz o crucifixo inverso, que dá para fazer nos dois lugares)
    ]);
    expect(e2.ultimoLocalId).toBe('local-2');
  });

  it('o supino com halteres, repetido, continua a progressão normal na academia do bairro (kg é kg)', () => {
    const x = diaDoTreino(e1, { id: T(9), inicio: T(9), diaId, localId: 'local-2' })!.dia.exercicios.find((y) => y.exId === 'supino-reto')!;
    const s = sugestaoDoExercicio(e1.historico, x, brunoAcademiaDoBairro, opcoesDaCarga(e1, { id: T(9), inicio: T(9), localId: 'local-2' }));
    expect(s.acao).not.toBe('calibrar');
    expect(historicoDoExercicio(e2.historico, 'supino-reto')).toHaveLength(2);
  });

  it('a barra fixa, 1ª vez, começa pela calibração; o exercício da polia, de volta ao prédio, segue de onde parou', () => {
    const barra = diaDoTreino(e1, { id: T(9), inicio: T(9), diaId, localId: 'local-2' })!.dia.exercicios.find((y) => y.exId === 'barra-fixa')!;
    expect(sugestaoDoExercicio(e1.historico, barra, brunoAcademiaDoBairro, opcoesDaCarga(e1, { id: T(9), inicio: T(9), localId: 'local-2' })).acao).toBe('calibrar');
    const puxada = e2.programa!.programa.dias[0]!.exercicios.find((y) => y.exId === 'puxada-barra-reta')!;
    const s = sugestaoDoExercicio(e2.historico, puxada, bruno.inventario, opcoesDaCarga(e2, { id: T(16), inicio: T(16), localId: 'local-1' }));
    expect(s.acao).not.toBe('calibrar');
    expect(s.proxima ?? { tipo: 'pilha', kg: 25 }).toMatchObject({ tipo: 'pilha' });
  });

  it('máquina de outro local: a puxada feita no prédio, numa polia de outra academia, recomeça pela calibração', () => {
    const e = { ...e2, locais: [...e2.locais!, { id: 'local-3', nome: 'Academia', inventario: carla.inventario }] };
    const puxada = e.programa!.programa.dias[0]!.exercicios.find((y) => y.exId === 'puxada-barra-reta')!;
    const s = sugestaoDoExercicio(e.historico, puxada, carla.inventario, opcoesDaCarga(e, { id: T(16), inicio: T(16), localId: 'local-3' }));
    expect(s.acao).toBe('calibrar');
    expect(s.motivo).toMatch(/1ª vez nesta máquina neste local/);
    expect(s.motivo).not.toMatch(/placa \d/);
    // O histórico do prédio continua inteiro.
    expect(historicoDoExercicio(e.historico, 'puxada-barra-reta')).toHaveLength(1);
    expect(historicoDoExercicio(e.historico, 'puxada-barra-reta', { localId: 'local-1', localPadrao: 'local-1' })).toHaveLength(1);
  });

  it('a 1ª vez de um exercício equivalente diz qual a pessoa já faz, sem mostrar a carga dele', () => {
    const barra = diaDoTreino(e1, { id: T(9), inicio: T(9), diaId, localId: 'local-2' })!.dia.exercicios.find((y) => y.exId === 'barra-fixa')!;
    const s = sugestaoDoExercicio(e1.historico, barra, brunoAcademiaDoBairro, opcoesDaCarga(e1, { id: T(9), inicio: T(9), localId: 'local-2' }));
    expect(s.motivo).toMatch(/^Você já faz puxada ajoelhado na polia alta com barra reta/);
    expect(s.motivo).not.toMatch(/placa|kg/);
  });
});

// ——— Propriedades ———

describe('propriedades (R1b)', () => {
  const inventarios: [string, Inventario][] = [
    ...Object.entries(PERSONAS).map(([n, p]) => [n, p.inventario] as [string, Inventario]),
    ['academia do bairro', brunoAcademiaDoBairro],
    ['nada', {}],
  ];

  it('nenhum exercício do dia exige equipamento que o local não tem; todo dia tem exercício principal quando algum é possível', () => {
    for (const p of Object.values(PERSONAS)) {
      const prog = ok(p.perfil, p.inventario);
      for (const [nome, inv] of inventarios)
        for (const semana of [1, 3])
          for (const d of prescricaoDaSemana(prog, semana)) {
            const r = diaNoLocal(d, p.perfil, inv);
            // O que a pessoa pediu para evitar também não conta como equipamento do local.
            const semEvitar = Object.fromEntries(Object.entries(inv).filter(([k]) => !(p.perfil.evitarEquipamentos as string[]).includes(k))) as Inventario;
            for (const x of r.dia.exercicios) expect(possivelNoLocal(x.exId, semEvitar), `${p.nome} em ${nome}: ${x.exId}`).toBe(true);
            expect(r.dia.exercicios.some((x) => x.padrao !== 'core'), `${p.nome} em ${nome}: ${d.nome}`).toBe(true);
            expect(new Set(r.dia.exercicios.map((x) => x.exId)).size).toBe(r.dia.exercicios.length);
          }
    }
  });

  it('trocar de local nunca apaga nem mistura o histórico: cada exercício guarda exatamente as séries dele', () => {
    const locais = ['local-1', 'local-2'];
    let e = estadoBruno();
    const feitas = new Map<string, number>();
    for (let k = 0; k < 8; k++) {
      const local = locais[(k * 7) % 3 === 0 ? 1 : 0]!; // sequência irregular, determinística
      const antes = e.historico.length;
      const copia = structuredClone(e.historico);
      e = treinar(e, T(2 + k), T(2 + k).replace('10:00', '11:00'), local, (exId) => ({ ...serieDe(exId), reps: 8 + k }));
      expect(e.historico).toHaveLength(antes + 1);
      for (const x of e.historico.at(-1)!.exercicios) feitas.set(x.exId, (feitas.get(x.exId) ?? 0) + x.series.length);
      // Nenhuma sessão anterior mudou.
      expect(e.historico.slice(0, antes)).toEqual(copia);
    }
    for (const [exId, n] of feitas) {
      const h = historicoDoExercicio(e.historico, exId);
      expect(h.flatMap((s) => s.series)).toHaveLength(n);
      // Nas máquinas, o histórico por local é a parte de cada local, e as partes somam o todo.
      const porLocal = locais.map((l) => historicoDoExercicio(e.historico, exId, { localId: l, localPadrao: 'local-1' }).flatMap((s) => s.series).length);
      const maquina = ['polia', 'maquina', 'anilha', 'assistida'].includes(POR_ID[exId]!.carga);
      if (maquina) expect(porLocal.reduce((a, b) => a + b, 0)).toBe(n);
      else expect(porLocal).toEqual([n, n]);
    }
  });
});

// Pacote D2 (22/11/2026): não havia como apagar um local.
describe('apagar um local (porQueNaoApagarLocal, semLocal)', () => {
  const base = (): Estado => ({
    ...estadoVazio(),
    locais: [
      { id: 'local-1', nome: 'Casa', inventario: {} },
      { id: 'local-2', nome: 'Trabalho', inventario: { banco_reto: {} } },
    ],
  });
  it('o único local e o principal não se apagam', () => {
    expect(porQueNaoApagarLocal({ ...base(), locais: [base().locais![0]!] }, 'local-1')).toMatch(/único local/);
    expect(porQueNaoApagarLocal(base(), 'local-1')).toMatch(/principal/);
    expect(porQueNaoApagarLocal({ ...base(), localPrincipalId: 'local-2' }, 'local-2')).toMatch(/principal/);
    expect(semLocal(base(), 'local-1')).toEqual(base());
  });
  it('o outro local apaga, e o último local lembrado deixa de apontar para ele', () => {
    const e = { ...base(), ultimoLocalId: 'local-2' };
    expect(porQueNaoApagarLocal(e, 'local-2')).toBeNull();
    const depois = semLocal(e, 'local-2');
    expect(depois.locais!.map((l) => l.id)).toEqual(['local-1']);
    expect(depois.ultimoLocalId).toBeUndefined();
    expect(estadoSchema.safeParse(depois).success).toBe(true);
    // o lembrado que não é o apagado fica
    expect(semLocal({ ...base(), ultimoLocalId: 'local-1' }, 'local-2').ultimoLocalId).toBe('local-1');
  });
  it('o local do treino aberto e o local para o qual o programa foi montado não se apagam', () => {
    const sessao = { id: 's1', diaId: 'a', semana: 1, inicio: '2026-11-01T10:00:00.000Z', localId: 'local-2', exercicios: [] };
    expect(porQueNaoApagarLocal({ ...base(), sessaoAtual: sessao }, 'local-2')).toMatch(/treino aberto/);
    // o programa foi montado para o local-2, e depois o principal passou a ser o local-1
    const comPrograma = { ...base(), localPrincipalId: 'local-1', programa: { localId: 'local-2' } } as unknown as Estado;
    expect(porQueNaoApagarLocal(comPrograma, 'local-2')).toMatch(/montado para este local/);
  });
  it('um local que não existe não muda nada', () => {
    expect(porQueNaoApagarLocal(base(), 'local-9')).toMatch(/não existe/);
    expect(semLocal(base(), 'local-9')).toEqual(base());
  });
});

// Pacote D2 (22/11/2026; decisão do Gustavo, a saída C do pedido 7): o toque errado num sinal de alerta se desfaz.
describe('"Toquei sem querer": voltar ao treino encerrado por um sinal de alerta', () => {
  const aberto = (): Estado => ({
    ...estadoVazio(),
    sessaoAtual: { id: 's1', diaId: 'a', semana: 1, inicio: '2026-11-22T10:00:00.000Z', exercicios: [{ exId: 'goblet', series: [{ carga: { tipo: 'kg', kg: 6 }, reps: 10, rir: 3 }] }] },
  });
  const fim = '2026-11-22T10:20:00.000Z';
  const encerrado = terminarSessao(aberto(), fim, true);
  it('dentro de 15 minutos, o treino volta a ficar aberto, com as séries, e o encerramento sai do histórico', () => {
    expect(podeVoltarAoTreino(encerrado, 's1', '2026-11-22T10:21:00.000Z')).toBe(true);
    const depois = voltarAoTreino(encerrado, 's1', '2026-11-22T10:35:00.000Z');
    expect(depois).toEqual(aberto());
    expect(estadoSchema.safeParse(depois).success).toBe(true);
  });
  it('depois de 15 minutos, ou com outro treino no meio, nada muda', () => {
    expect(voltarAoTreino(encerrado, 's1', '2026-11-22T10:35:01.000Z')).toBe(encerrado);
    expect(voltarAoTreino(encerrado, 'outro', '2026-11-22T10:21:00.000Z')).toBe(encerrado);
    const comOutroAberto = { ...encerrado, sessaoAtual: { ...aberto().sessaoAtual!, id: 's2' } };
    expect(podeVoltarAoTreino(comOutroAberto, 's1', '2026-11-22T10:21:00.000Z')).toBe(false);
  });
  it('quem terminou antes da hora também volta, com as séries que tinha', () => {
    const normal = terminarSessao(aberto(), fim);
    expect(podeVoltarAoTreino(normal, 's1', '2026-11-22T10:21:00.000Z')).toBe(true);
    expect(podeVoltarAoTreino(normal, 's1', '2026-11-22T10:35:01.000Z')).toBe(false);
    const volta = voltarAoTreino(normal, 's1', '2026-11-22T10:21:00.000Z');
    expect(volta.sessaoAtual).toEqual(aberto().sessaoAtual);
    expect(volta.historico).toEqual(aberto().historico);
  });
  it('o sinal de atendimento urgente também se desfaz, e a marca dele não fica no treino reaberto', () => {
    const urgente = terminarSessao(aberto(), fim, true, 'cauda-equina');
    expect(voltarAoTreino(urgente, 's1', '2026-11-22T10:25:00.000Z').sessaoAtual).toEqual(aberto().sessaoAtual);
  });
});

describe('local.base: um programa só, montado pelo local mais completo', () => {
  const predio = { id: 'local-1', nome: 'Prédio', inventario: inventarioDoKit('condominio') };
  const academia = { id: 'local-2', nome: 'Academia', inventario: inventarioDoKit('academia') };
  const casa = { id: 'local-3', nome: 'Casa', inventario: inventarioDoKit('casa') };
  const perfil: Perfil = { ...bruno.perfil, evitarEquipamentos: [], evitarExercicios: [] };

  it('sugere a academia a quem tem o programa do prédio, e nada a quem já está nela', () => {
    expect(baseSugerida([predio, academia], 'local-1', perfil)).toBe('local-2');
    expect(baseSugerida([predio, academia], 'local-2', perfil)).toBeNull();
    expect(baseSugerida([casa, predio, academia], 'local-3', perfil)).toBe('local-2');
  });
  it('lugares parecidos, um lugar só ou uma base que não existe: nenhuma sugestão', () => {
    expect(baseSugerida([predio, casa], 'local-1', perfil)).toBeNull();
    expect(baseSugerida([predio, casa], 'local-3', perfil)).toBeNull();
    expect(baseSugerida([predio, { ...predio, id: 'local-9' }], 'local-1', perfil)).toBeNull();
    expect(baseSugerida([predio], 'local-1', perfil)).toBeNull();
    expect(baseSugerida([predio, academia], 'local-7', perfil)).toBeNull();
  });

  const e0: Estado = { ...estadoBruno(), locais: [predio, academia], programa: { programa: ok({ ...perfil, semanasParado: 0 }, predio.inventario), geradoEm: T(1), localId: 'local-1' } };
  const alternado = [2, 4, 9, 11, 16].reduce((e, d, i) => {
    let s = iniciarSessao(e, T(d), undefined, i % 2 ? 'local-2' : 'local-1');
    s.sessaoAtual!.exercicios.forEach((x, n) => (s = registrarSerie(s, n, serieDe(x.exId))));
    return terminarSessao(s, T(d).replace('10:00', '11:00'));
  }, e0);

  it('trocar a base na 3ª semana mantém a semana, a fila dos treinos e o histórico', () => {
    expect(sugestaoDeBase(alternado)?.id).toBe('local-2');
    const depois = montarPor(alternado, 'local-2', T(17));
    expect(depois.programa!.localId).toBe('local-2');
    expect(depois.historico).toBe(alternado.historico);
    expect(hojeDoEstado(depois, T(17))!.semana).toBe(hojeDoEstado(alternado, T(17))!.semana);
    expect(hojeDoEstado(depois, T(17))!.semana).toBe(3);
    expect(iniciarSessao(depois, T(17)).sessaoAtual!.diaId).toBe(iniciarSessao(alternado, T(17)).sessaoAtual!.diaId);
    expect(sugestaoDeBase(depois)).toBeUndefined();
  });
  it('com um treino aberto, o programa não muda no meio dele', () => {
    const aberto = iniciarSessao(alternado, T(18));
    const depois = montarPor(aberto, 'local-2', T(18));
    expect(depois.programa).toBe(aberto.programa);
    expect(depois.localPrincipalId).toBe('local-2');
  });
  it('com a triagem pausando o programa, nada a sugerir', () => {
    const triagem = { ...alternado.triagem!, respostas: { ...alternado.triagem!.respostas, peito: true } };
    expect(sugestaoDeBase({ ...alternado, triagem })).toBeUndefined();
  });
  it('sem nenhum local, nada a sugerir', () => expect(sugestaoDeBase(estadoVazio())).toBeUndefined());
});
