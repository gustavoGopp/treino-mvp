import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BIBLIOTECA } from '../../src/domain/biblioteca';
import { gerarPrograma, type Programa } from '../../src/domain/gerador';
import { exportarJson, importarJson, nomeDoArquivo } from '../../src/storage/arquivo';
import { estadoSchema, estadoVazio, perfilDe, primeiroPassoPendente, VERSAO_ESTADO, type Estado } from '../../src/storage/esquema';
import { acertarIds } from '../../src/storage/ids';
import { migrar, MIGRACOES, type Migracao } from '../../src/storage/migracao';
import { capacidades } from '../../src/domain/taxonomia/equipamentos';
import { avaliarTriagem } from '../../src/domain/triagem';
import { PERSONAS, type Persona } from '../personas';

const DATA = '2026-10-31T12:00:00.000Z';

/** O mesmo estado no formato de antes do R1b (versão 5 ou anterior): um inventário só, no topo. */
function antesDosLocais(e: Estado): Record<string, unknown> {
  const { locais, ...resto } = JSON.parse(JSON.stringify(e)) as Estado;
  return { ...resto, ...(locais?.[0] ? { inventario: locais[0].inventario } : {}) };
}
const inv = (e: Estado) => e.locais![0]!.inventario;

/** Estado completo montado a partir de uma persona fictícia, como se ela tivesse feito o onboarding. */
function estadoDe(p: Persona): Estado {
  const { perfil } = p;
  const r = gerarPrograma(perfil, p.inventario);
  if (r.status !== 'ok') throw new Error('persona bloqueada');
  return {
    versao: VERSAO_ESTADO,
    avisoAceitoEm: DATA,
    triagem: perfil.triagem,
    nivel: { respostas: { tempoContinuo: '6-24m', semanasParado: perfil.semanasParado, tecnica: 'sim' }, escolhido: perfil.nivel },
    rotina: {
      diasSemana: perfil.diasSemana,
      ...(perfil.divisao ? { divisao: perfil.divisao } : {}),
      minutosSessao: perfil.minutosSessao,
      prioridades: perfil.prioridades,
    },
    locais: [{ id: 'local-1', nome: 'Meu local', inventario: p.inventario }],
    restricoes: { evitarExercicios: perfil.evitarExercicios, evitarEquipamentos: perfil.evitarEquipamentos },
    programa: { programa: r.programa, geradoEm: DATA },
    historico: [
      {
        id: 's1',
        diaId: r.programa.dias[0]!.id,
        semana: 1,
        inicio: DATA,
        fim: DATA,
        exercicios: [{ exId: r.programa.dias[0]!.exercicios[0]!.exId, series: [{ carga: { tipo: 'kg', kg: 10 }, reps: 10, rir: 2 }] }],
      },
    ],
  };
}

describe('esquema do estado', () => {
  it.each(Object.keys(PERSONAS))('aceita o estado completo e o programa gerado para %s', (nome) => {
    const e = estadoDe(PERSONAS[nome as keyof typeof PERSONAS]);
    expect(estadoSchema.parse(e)).toEqual(e);
  });

  it('remonta o mesmo perfil que gerou o programa', () => {
    for (const p of Object.values(PERSONAS)) expect(perfilDe(estadoDe(p))).toEqual(p.perfil);
  });

  it('perfil fica nulo enquanto falta um passo, e o passo pendente segue a ordem do onboarding', () => {
    const e = estadoDe(PERSONAS.ana);
    expect(primeiroPassoPendente(estadoVazio())?.id).toBe('aviso');
    expect(primeiroPassoPendente({ ...e, rotina: undefined })?.id).toBe('rotina');
    expect(perfilDe({ ...e, triagem: undefined })).toBeNull();
    expect(primeiroPassoPendente(e)).toBeNull();
    // lote 3 do redesign: o equipamento é o último passo; o "Tudo certo?" saiu
    expect(primeiroPassoPendente({ ...e, locais: undefined })?.id).toBe('inventario');
    // M6 (pedido 11): no 1º cadastro, respostas guardadas que pausam o programa deixam a triagem pendente; com o
    // cadastro feito, não (a pausa aparece na tela do programa); a liberação antiga continua valendo.
    const comSim = { respostas: { ...e.triagem!.respostas, peito: true } };
    expect(primeiroPassoPendente({ ...e, triagem: comSim, nivel: undefined })?.id).toBe('triagem');
    expect(primeiroPassoPendente({ ...e, triagem: { ...comSim, liberacaoConfirmada: true }, nivel: undefined })?.id).toBe('nivel');
    expect(primeiroPassoPendente({ ...e, triagem: comSim })).toBeNull();
  });

  it('pedido 5 do redesign: sem "algo a evitar", o perfil sai com as listas vazias, sem versão nova do estado', () => {
    const e = estadoDe(PERSONAS.ana);
    const sem = perfilDe({ ...e, restricoes: undefined })!;
    expect(sem.evitarExercicios).toEqual([]);
    expect(sem.evitarEquipamentos).toEqual([]);
    expect(primeiroPassoPendente({ ...e, restricoes: undefined })).toBeNull();
    expect(gerarPrograma(sem, inv(e)).status).toBe('ok');
    // quem já tem "algo a evitar" guardado continua igual
    const com = perfilDe({ ...e, restricoes: { evitarExercicios: ['stiff'], evitarEquipamentos: [] } })!;
    expect(com.evitarExercicios).toEqual(['stiff']);
  });

  it('guarda a liberação da triagem só com a data, e a repassa ao gerador', () => {
    const e = estadoDe(PERSONAS.ana);
    const triagem = { ...e.triagem!, respostas: { ...e.triagem!.respostas, coracao: true }, liberacaoConfirmada: true, liberacaoConfirmadaEm: DATA };
    const perfil = perfilDe({ ...e, triagem })!;
    expect(perfil.triagem.liberacaoConfirmada).toBe(true);
    expect(gerarPrograma(perfil, inv(e)).status).toBe('ok');
  });
});

describe('migração', () => {
  it('rejeita dados sem versão, de versão mais nova ou fora do formato', () => {
    expect(migrar(null)).toMatchObject({ ok: false });
    expect(migrar([])).toMatchObject({ ok: false });
    expect(migrar({})).toMatchObject({ ok: false, erro: expect.stringContaining('versão') });
    expect(migrar({ versao: VERSAO_ESTADO + 1 })).toMatchObject({ ok: false, erro: expect.stringContaining('mais nova') });
    expect(migrar({ versao: VERSAO_ESTADO, historico: [], rotina: { diasSemana: 7, minutosSessao: 50, prioridades: [] } })).toMatchObject({
      ok: false,
      erro: expect.stringContaining('rotina.diasSemana'),
    });
  });

  it('aplica as migrações em sequência até a versão atual', () => {
    // Cenário fictício: a versão 1 guardava "aceite"; a 2 renomeia para "avisoAceitoEm"; a 3 cria "ajustes".
    const migracoes: Record<number, Migracao> = {
      1: ({ aceite, ...resto }) => ({ ...resto, avisoAceitoEm: aceite }),
      2: (anterior) => ({ ...anterior, historico: [], ajustes: { recolhido: false } }),
    };
    const v3 = estadoSchema.extend({ versao: z.literal(3) }) as unknown as typeof estadoSchema;
    expect(migrar({ versao: 1, aceite: DATA }, migracoes, 3, v3)).toEqual({
      ok: true,
      estado: { versao: 3, avisoAceitoEm: DATA, historico: [], ajustes: { recolhido: false } },
    });
    expect(migrar({ versao: 2, avisoAceitoEm: DATA }, migracoes, 3, v3)).toMatchObject({ ok: true, estado: { ajustes: { recolhido: false } } });
    expect(migrar({ versao: 1, aceite: DATA }, {}, 3, v3)).toMatchObject({ ok: false, erro: expect.stringContaining('versão 1') });
  });

  it('versão 1 (antes do M5) ganha o histórico vazio e continua com o programa', () => {
    const e = estadoDe(PERSONAS.ana);
    const { historico, ...v1 } = antesDosLocais(e);
    void historico;
    const r = migrar({ ...v1, versao: 1 });
    expect(r).toEqual({ ok: true, estado: { ...e, historico: [] } });
  });

  it('versão 2 (antes do R0b) vira a atual sem inventar divisão: a rotina e o programa salvo ficam iguais', () => {
    const e = estadoDe(PERSONAS.bruno);
    // Programa salvo antes do R0b: sem divisaoId nem funcao nas vagas.
    const { divisaoId, ...programaAntigo } = e.programa!.programa;
    void divisaoId;
    const antigo = {
      ...e,
      versao: 2,
      programa: { ...e.programa!, programa: { ...programaAntigo, dias: programaAntigo.dias.map((d) => ({ ...d, exercicios: d.exercicios.map(({ funcao, ...x }) => (void funcao, x)) })) } },
    };
    const r = migrar({ ...antesDosLocais(antigo as Estado), versao: 2 });
    expect(r).toEqual({ ok: true, estado: { ...antigo, versao: VERSAO_ESTADO } });
    if (!r.ok) return;
    expect(r.estado.rotina!.divisao).toBeUndefined();
    expect(perfilDe(r.estado)!.divisao).toBeUndefined();
  });

  it('versão 3 → 4 (R0c): a polia simples regulável vira "altura: regulavel"; a fixa fica sem altura, sem inventar', () => {
    const e = estadoDe(PERSONAS.ana);
    const v3 = (alturaRegulavel: boolean) => ({
      ...antesDosLocais(e),
      versao: 3,
      inventario: { ...inv(e), polia_simples: { alturaRegulavel, placas: 12 } },
    });
    const regulavel = migrar(v3(true));
    expect(regulavel).toMatchObject({ ok: true, estado: { versao: VERSAO_ESTADO, locais: [{ inventario: { polia_simples: { altura: 'regulavel', placas: 12 } } }] } });
    if (regulavel.ok) {
      expect(inv(regulavel.estado).polia_simples).toEqual({ altura: 'regulavel', placas: 12 });
      expect([...capacidades(inv(regulavel.estado))]).toEqual(expect.arrayContaining(['polia', 'polia_alta', 'polia_baixa']));
    }
    const fixa = migrar(v3(false));
    expect(fixa.ok && inv(fixa.estado).polia_simples).toEqual({ placas: 12 });
    // Até a pessoa dizer a altura, a polia fixa só dá "polia", que nenhum exercício pede (exatamente como na versão 3).
    if (fixa.ok) {
      const caps = capacidades(inv(fixa.estado));
      expect(caps.has('polia')).toBe(true);
      expect(caps.has('polia_alta') || caps.has('polia_baixa')).toBe(false);
    }
    // Sem polia simples, nada muda.
    expect(migrar({ ...antesDosLocais(e), versao: 3 })).toEqual({ ok: true, estado: e });
  });

  it('versão 4 → 5 (R1): a dor vai para um lugar só, a triagem, sem inventar nota nem resposta', () => {
    const e = estadoDe(PERSONAS.bruno);
    const v4 = {
      ...antesDosLocais(e),
      versao: 4,
      triagem: { respostas: { ...e.triagem!.respostas, osteoarticular: true }, regioes: ['joelho', 'ombro'] },
      restricoes: { ...e.restricoes, dores: [{ articulacao: 'ombro', intensidade: 4 }, { articulacao: 'lombar', intensidade: 7 }] },
    };
    const r = migrar(v4);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Joelho: só na triagem, sem nota (continua excluído, como antes). Ombro: a nota de "Restrições" vem junto.
    // Lombar: só em "Restrições", com a nota dela. A resposta osteoarticular não muda.
    expect(r.estado.triagem).toEqual({
      respostas: { ...e.triagem!.respostas, osteoarticular: true },
      dores: [{ articulacao: 'joelho' }, { articulacao: 'lombar', nota: 7 }, { articulacao: 'ombro', nota: 4 }],
    });
    expect(r.estado.restricoes).toEqual({ evitarExercicios: e.restricoes!.evitarExercicios, evitarEquipamentos: e.restricoes!.evitarEquipamentos });
    const t = avaliarTriagem(perfilDe(r.estado)!.triagem);
    expect(t.regioesExcluidas).toEqual(['joelho', 'lombar']);
    expect(t.regioesDorLeve).toEqual(['ombro']);
    // Quem não tinha dor nenhuma continua sem dor, e a resposta "não" fica "não".
    const semDor = migrar({ ...antesDosLocais(e), versao: 4, restricoes: { ...e.restricoes, dores: [] } });
    expect(semDor.ok && semDor.estado.triagem).toEqual(e.triagem);
    // Dor só em "Restrições", com "não" na pergunta osteoarticular: a nota segue valendo, e a resposta não é trocada.
    const soRestricoes = migrar({ ...antesDosLocais(e), versao: 4, restricoes: { ...e.restricoes, dores: [{ articulacao: 'punho', intensidade: 2 }] } });
    expect(soRestricoes.ok && soRestricoes.estado.triagem).toEqual({ ...e.triagem, dores: [{ articulacao: 'punho', nota: 2 }] });
  });

  it('versão 3 guarda a divisão escolhida e aceita 6 dias; ela chega ao gerador pelo perfil', () => {
    const e = estadoDe(PERSONAS.carla);
    const comDivisao: Estado = { ...e, rotina: { ...e.rotina!, diasSemana: 6, divisao: 'si-3x' } };
    expect(migrar(JSON.parse(JSON.stringify(comDivisao)))).toEqual({ ok: true, estado: comDivisao });
    expect(perfilDe(comDivisao)).toMatchObject({ diasSemana: 6, divisao: 'si-3x' });
    const r = gerarPrograma(perfilDe(comDivisao)!, inv(comDivisao));
    expect(r.status === 'ok' && r.programa.divisaoId).toBe('si-3x');
    expect(migrar({ ...JSON.parse(JSON.stringify(e)), rotina: { ...e.rotina, divisao: 'abcdef' } })).toMatchObject({ ok: false });
  });

  it('versão 5 → 6 (R1b): o inventário vira o 1º local, "Meu local", sem perder nenhum atributo e sem inventar nada', () => {
    for (const p of Object.values(PERSONAS)) {
      const e = estadoDe(p);
      const v5 = { ...antesDosLocais(e), versao: 5 } as unknown as Record<string, unknown> & { inventario: unknown };
      const r = migrar(v5);
      expect(r).toEqual({ ok: true, estado: e });
      if (!r.ok) continue;
      expect(r.estado.locais).toEqual([{ id: 'local-1', nome: 'Meu local', inventario: v5.inventario }]);
      // Todos os atributos do inventário, sem tirar nem pôr.
      expect(r.estado.locais![0]!.inventario).toStrictEqual(v5.inventario);
      // Nada inventado: sem principal, sem último local, sem preferência; as sessões antigas ficam sem local.
      expect(r.estado.localPrincipalId).toBeUndefined();
      expect(r.estado.ultimoLocalId).toBeUndefined();
      expect(r.estado.preferidos).toBeUndefined();
      expect(r.estado.historico.every((s) => s.localId === undefined)).toBe(true);
      // O programa sai igual, montado para o 1º local.
      const g = gerarPrograma(perfilDe(r.estado)!, inv(r.estado));
      const semHash = ({ entradasHash, ...p }: { entradasHash: string }) => (void entradasHash, p);
      expect(g.status === 'ok' && semHash(g.programa)).toEqual(semHash(e.programa!.programa));
    }
    // Quem ainda não tinha cadastrado o equipamento continua sem local.
    const { inventario, ...semInv } = antesDosLocais(estadoDe(PERSONAS.ana));
    void inventario;
    const r = migrar({ ...semInv, versao: 5 });
    expect(r.ok && r.estado.locais).toBeUndefined();
    expect(r.ok && primeiroPassoPendente(r.estado)?.id).toBe('inventario');
  });

  it('um arquivo exportado na versão 5 é importado já com o 1º local', () => {
    const e = estadoDe(PERSONAS.carla);
    const arquivo = JSON.stringify({ app: 'treino-mvp', exportadoEm: DATA, estado: { ...antesDosLocais(e), versao: 5 } });
    expect(importarJson(arquivo)).toEqual({ ok: true, estado: e });
  });

  it('dois locais, preferência e local da sessão passam pela exportação e voltam iguais', () => {
    const e: Estado = {
      ...estadoDe(PERSONAS.bruno),
      locais: [
        { id: 'local-1', nome: 'Prédio', inventario: PERSONAS.bruno.inventario },
        { id: 'local-2', nome: 'Academia do bairro', inventario: { halteres_fixos: { minKg: 2, maxKg: 30, passoKg: 2 }, barra_fixa: {} } },
      ],
      localPrincipalId: 'local-1',
      ultimoLocalId: 'local-2',
      preferidos: { agachar: 'leg-press' },
    };
    e.historico = e.historico.map((s) => ({ ...s, localId: 'local-2', exercicios: s.exercicios.map((x) => ({ ...x, series: x.series.map((y) => ({ ...y, calibracao: true })) })) }));
    expect(importarJson(exportarJson(e, DATA))).toEqual({ ok: true, estado: e });
    // Ids de local repetidos são recusados.
    expect(migrar({ ...e, locais: [e.locais![0], e.locais![0]] })).toMatchObject({ ok: false });
  });

  it('versão 6 → 7 (R2): nada é inventado; nenhum "hoje foi", nenhuma semana leve, nenhuma resposta e nenhuma margem de tempo', () => {
    for (const p of Object.values(PERSONAS)) {
      const e = estadoDe(p);
      const r = migrar({ ...JSON.parse(JSON.stringify(e)), versao: 6 });
      expect(r).toEqual({ ok: true, estado: e });
      if (!r.ok) continue;
      expect(r.estado.semanaLeve).toBeUndefined();
      expect(r.estado.respostas).toBeUndefined();
      expect(r.estado.margemTempo).toBeUndefined();
      expect(r.estado.historico.every((s) => s.hojeFoi === undefined && s.semanaLeve === undefined)).toBe(true);
    }
    // Um arquivo exportado na versão 6 entra igual.
    const e = estadoDe(PERSONAS.ana);
    const arquivo = JSON.stringify({ app: 'treino-mvp', exportadoEm: DATA, estado: { ...JSON.parse(JSON.stringify(e)), versao: 6 } });
    expect(importarJson(arquivo)).toEqual({ ok: true, estado: e });
  });

  it('o "hoje foi", a semana leve, as respostas e a margem de tempo passam pela exportação e voltam iguais', () => {
    const e: Estado = {
      ...estadoDe(PERSONAS.bruno),
      semanaLeve: { inicio: DATA },
      respostas: { revisaoMetaEm: DATA, voltaLongaEm: DATA, semanaLeveEm: DATA, tempoEm: DATA },
      margemTempo: 0.25,
    };
    e.historico = e.historico.map((s) => ({ ...s, hojeFoi: 'pesado', semanaLeve: true }));
    expect(importarJson(exportarJson(e, DATA))).toEqual({ ok: true, estado: e });
    expect(migrar({ ...e, margemTempo: 2 })).toMatchObject({ ok: false });
    expect(migrar({ ...e, historico: [{ ...e.historico[0], hojeFoi: 'cansado' }] })).toMatchObject({ ok: false });
  });

  it('na versão atual, devolve o estado validado', () => {
    const e = estadoDe(PERSONAS.bruno);
    expect(migrar(JSON.parse(JSON.stringify(e)))).toEqual({ ok: true, estado: e });
  });
});

describe('exportação e importação', () => {
  it('exportar e importar devolve o mesmo estado', () => {
    for (const p of Object.values(PERSONAS)) {
      const e = estadoDe(p);
      expect(importarJson(exportarJson(e, DATA))).toEqual({ ok: true, estado: e });
    }
  });

  it('recusa arquivo que não é JSON, de outro app ou com item fora da taxonomia', () => {
    expect(importarJson('{')).toMatchObject({ ok: false, erro: expect.stringContaining('JSON') });
    expect(importarJson(JSON.stringify({ app: 'outro', estado: {} }))).toMatchObject({ ok: false, erro: expect.stringContaining('treino-mvp') });
    const e = { ...estadoDe(PERSONAS.ana), locais: [{ id: 'local-1', nome: 'Meu local', inventario: { halteres_fixos: { minKg: 1, maxKg: 12, passoKg: 1 }, nave_espacial: {} } }] };
    expect(importarJson(JSON.stringify({ app: 'treino-mvp', estado: e }))).toMatchObject({ ok: false });
  });

  it('dá ao arquivo um nome com a data', () => {
    expect(nomeDoArquivo(new Date(DATA))).toBe('treino-mvp-2026-10-31.json');
  });
});

// Um estado da versão 7 de verdade: gravado pelo app de 12/11/2026 (persona fictícia Bruno, 2 treinos, uma nota de dor,
// o objetivo e o "Agora não" da semana leve), antes de a versão 8 existir.
const estadoV7 = () => JSON.parse(readFileSync('tests/unit/fixtures/estado-v7.json', 'utf8')) as Record<string, unknown> & { versao: number };

describe('versão 7 → 8 (auditoria de 12/11/2026)', () => {
  it('o estado antigo é lido inteiro: programa, histórico, objetivo e respostas ficam como estavam', () => {
    const antigo = estadoV7();
    expect(antigo.versao).toBe(7);
    const r = migrar(antigo);
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado.versao).toBe(VERSAO_ESTADO);
    const { versao: _a, ...antes } = antigo;
    const { versao: _b, ...depois } = r.estado;
    void _a;
    void _b;
    // desde 23/11/2026, o exercício do programa salvo sem animação ganha a da biblioteca (storage/ids.ts); só isso muda
    const ganharam: string[] = [];
    const programaAntes = (antes as { programa: { programa: { dias: { exercicios: { exId: string; animacaoId: string | null }[] }[] } } }).programa.programa;
    programaAntes.dias.forEach((d, i) =>
      d.exercicios.forEach((x, j) => {
        const agora = depois.programa!.programa.dias[i]!.exercicios[j]!.animacaoId;
        if (x.animacaoId !== agora) {
          expect(x.animacaoId).toBeNull();
          expect(agora).toBe(BIBLIOTECA.find((b) => b.id === x.exId)!.animacaoId);
          ganharam.push(x.exId);
          x.animacaoId = agora;
        }
      }),
    );
    expect(ganharam.length).toBeGreaterThan(0);
    expect(depois).toEqual(antes);
    expect(r.estado.rotina?.objetivo).toBe('forca');
    expect(r.estado.respostas?.semanaLeveEm).toBe('2026-10-09T12:00:00.000Z');
    expect(r.estado.historico).toHaveLength(2);
  });

  it('o programa antigo gerado com a margem pessoal de tempo passa a dizer isso; o gerado com a padrão, não', () => {
    const antigo = estadoV7() as unknown as Record<string, unknown> & { programa: { programa: Programa } };
    // gerado com a margem padrão, e a pessoa aceitou a margem depois, sem atualizar o programa: nada a marcar
    const semAtualizar = migrar({ ...antigo, margemTempo: 0.3 });
    if (!semAtualizar.ok) throw new Error(semAtualizar.erro);
    expect(semAtualizar.estado.programa!.programa.margemTempo).toBeUndefined();
    // gerado com a margem pessoal (como o app da versão 7 fazia, sem guardar a margem no programa)
    const r = gerarPrograma({ ...PERSONAS.bruno.perfil, semanasParado: 0, margemTempo: 0.3 }, PERSONAS.bruno.inventario);
    if (r.status !== 'ok') throw new Error('persona bloqueada');
    const { margemTempo: _m, ...comoNaV7 } = r.programa;
    void _m;
    const comMargem = migrar({ ...antigo, margemTempo: 0.3, programa: { ...antigo.programa, programa: comoNaV7 } });
    if (!comMargem.ok) throw new Error(comMargem.erro);
    expect(comMargem.estado.programa!.programa.margemTempo).toBe(0.3);
    expect(comMargem.estado.programa!.programa).toEqual(r.programa);
  });

  it('um app da versão 7 recusa o dado da 8 em vez de regravá-lo sem os campos novos', () => {
    const r = migrar({ ...estadoV7(), versao: 8 }, MIGRACOES, 7);
    expect(r).toEqual({ ok: false, erro: expect.stringMatching(/versão mais nova/) });
  });

  it('a nota de dor antes da 1ª série cabe no esquema novo, de 1 a 10', () => {
    const r = migrar(estadoV7());
    if (!r.ok) throw new Error(r.erro);
    const comNota = (dorSemSerie: number) => {
      const e = structuredClone(r.estado);
      e.historico[0]!.exercicios[0] = { ...e.historico[0]!.exercicios[0]!, series: [], interrompido: true, dorSemSerie };
      return estadoSchema.safeParse(e).success;
    };
    expect(comNota(7)).toBe(true);
    expect(comNota(0)).toBe(false);
    expect(comNota(11)).toBe(false);
  });
});

// Auditoria de 12/11/2026: um id de exercício fora da biblioteca deixava o estado inteiro ilegível.
describe('ids de exercício que saíram da biblioteca (storage/ids.ts)', () => {
  const base = () => {
    const r = migrar(estadoV7());
    if (!r.ok) throw new Error(r.erro);
    return structuredClone(r.estado) as Estado & Record<string, unknown>;
  };

  it('o estado continua legível: o registro do exercício desconhecido fica guardado à parte, na própria sessão', () => {
    const e = base();
    const sessao = e.historico[0]!;
    const feito = sessao.exercicios[0]!;
    const conhecido = sessao.exercicios[1]!.exId;
    sessao.exercicios[0] = { ...feito, exId: 'exercicio-que-saiu' };
    sessao.exercicios[1] = { ...sessao.exercicios[1]!, noLugarDe: 'exercicio-que-saiu' };
    e.restricoes = { evitarExercicios: ['exercicio-que-saiu', conhecido], evitarEquipamentos: [] };
    e.preferidos = { 'funcao-a': 'exercicio-que-saiu', 'funcao-b': conhecido };
    e.programa!.programa.dias[0]!.exercicios[0]!.alternativas.push('exercicio-que-saiu');
    const r = migrar(e);
    if (!r.ok) throw new Error(r.erro);
    const lida = r.estado.historico[0]!;
    expect(lida.exercicios.map((x) => x.exId)).not.toContain('exercicio-que-saiu');
    expect(lida.exercicios).toHaveLength(sessao.exercicios.length - 1);
    expect(lida.foraDaBiblioteca).toEqual([{ ...feito, exId: 'exercicio-que-saiu' }]);
    expect(lida.exercicios[0]).not.toHaveProperty('noLugarDe');
    expect(r.estado.restricoes!.evitarExercicios).toEqual([conhecido]);
    expect(r.estado.preferidos).toEqual({ 'funcao-b': conhecido });
    expect(r.estado.programa!.programa.dias[0]!.exercicios[0]!.alternativas).not.toContain('exercicio-que-saiu');
    // ler de novo não muda mais nada, e o que ficou à parte continua lá
    expect(migrar(r.estado)).toEqual({ ok: true, estado: r.estado });
  });

  it('se o programa salvo prescreve o exercício desconhecido, ele sai; o histórico e o cadastro ficam', () => {
    const e = base();
    e.programa!.programa.dias[0]!.exercicios[0]!.exId = 'exercicio-que-saiu';
    const r = migrar(e);
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado.programa).toBeUndefined();
    expect(r.estado.historico).toEqual(e.historico);
    expect(r.estado.rotina).toEqual(e.rotina);
  });

  it('o id renomeado troca para o novo em todo lugar, sem perder nada', () => {
    const e = base();
    const feito = e.historico[0]!.exercicios[0]!;
    // o id da animação é outro campo (o nome do desenho no motor) e não muda com o id do exercício
    const texto = JSON.stringify(e).replaceAll(`"${feito.exId}"`, '"nome-antigo"').replaceAll('"animacaoId":"nome-antigo"', `"animacaoId":"${feito.exId}"`);
    const bruto = JSON.parse(texto) as Record<string, unknown>;
    const lido = acertarIds(bruto, { 'nome-antigo': feito.exId });
    expect(lido).toEqual(JSON.parse(JSON.stringify(e)));
    expect(estadoSchema.safeParse(lido).success).toBe(true);
  });

  // 23/11/2026: o programa gerado antes de 22/11 guardava "sem animação" em 81 exercícios, e o guia não aparecia neles
  // até a pessoa tocar em "Atualizar". Ao abrir, a animação de hoje entra; nenhum exercício nem série muda.
  it('o exercício do programa salvo sem animação ganha a da biblioteca, e nada mais muda', () => {
    const e = estadoSchema.parse(estadoDe(PERSONAS.ana));
    const antes = JSON.parse(JSON.stringify(e)) as Estado;
    const doPrograma = antes.programa!.programa.dias.flatMap((d) => d.exercicios);
    expect(doPrograma.length).toBeGreaterThan(2);
    for (const x of doPrograma) x.animacaoId = null;
    const r = migrar(antes as unknown as Record<string, unknown>);
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado).toEqual(e);
    // a animação que já está guardada não é trocada, nem a de um id que a biblioteca não anima
    const comOutra = JSON.parse(JSON.stringify(e)) as Estado;
    comOutra.programa!.programa.dias[0]!.exercicios[0]!.animacaoId = 'outra-animacao';
    const lido = acertarIds(comOutra as unknown as Record<string, unknown>, {}, undefined, new Map()) as unknown as Estado;
    expect(lido.programa!.programa.dias[0]!.exercicios[0]!.animacaoId).toBe('outra-animacao');
    const semNenhuma = acertarIds(antes as unknown as Record<string, unknown>, {}, undefined, new Map()) as unknown as Estado;
    expect(semNenhuma.programa!.programa.dias.flatMap((d) => d.exercicios).every((x) => x.animacaoId === null)).toBe(true);
  });
});

describe('versão 8 → 9 (sessão "treino para todos", pacote 5; decisão do Gustavo em 16/11/2026)', () => {
  /** O estado como o app da versão 8 o guardava: o programa gerado com o cadastro, sem dizer o nível. */
  const estadoV8 = (persona = PERSONAS.bruno) => {
    const base = estadoSchema.parse(estadoDe(persona));
    const r = gerarPrograma(perfilDe(base)!, base.locais![0]!.inventario);
    if (r.status !== 'ok') throw new Error('persona bloqueada');
    const { nivel: _n, ...semNivel } = r.programa;
    void _n;
    return { v8: { ...base, versao: 8, programa: { programa: semNivel, geradoEm: '2026-11-10T12:00:00.000Z', localId: base.locais![0]!.id } } as Record<string, unknown>, gerado: r.programa, base };
  };

  it('o programa gerado com o cadastro de agora passa a dizer o nível, e fica igual ao que o app geraria hoje', () => {
    for (const persona of [PERSONAS.bruno, PERSONAS.ana, PERSONAS.carla]) {
      const { v8, gerado, base } = estadoV8(persona);
      const r = migrar(v8);
      if (!r.ok) throw new Error(r.erro);
      expect(r.estado.versao).toBe(VERSAO_ESTADO);
      expect(r.estado.programa!.programa.nivel).toBe(base.nivel!.escolhido);
      // igual ao programa de hoje: ninguém vê "há uma versão nova" só por causa do campo novo
      expect(r.estado.programa!.programa).toEqual(gerado);
      // e nada mais mudou
      const { programa: _p, versao: _v, ...resto } = r.estado;
      const { programa: _q, versao: _w, ...antes } = base;
      void [_p, _v, _q, _w];
      expect(resto).toEqual(antes);
    }
  });

  it('nada é inventado: se o cadastro mudou depois do programa, o programa fica sem nível (vale a janela de antes)', () => {
    const { v8, base } = estadoV8();
    const outroNivel = base.nivel!.escolhido === 'avancado' ? 'intermediario' : 'avancado';
    const r = migrar({ ...v8, nivel: { ...base.nivel!, escolhido: outroNivel } });
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado.versao).toBe(VERSAO_ESTADO);
    expect(r.estado.programa!.programa.nivel).toBeUndefined();
    // também quando muda a rotina (os minutos), e não o nível
    const s = migrar({ ...v8, rotina: { ...base.rotina!, minutosSessao: base.rotina!.minutosSessao === 60 ? 45 : 60 } });
    if (!s.ok) throw new Error(s.erro);
    expect(s.estado.programa!.programa.nivel).toBeUndefined();
  });

  it('sem programa guardado, só a versão muda; o programa que já diz o nível não é tocado', () => {
    const { v8, gerado } = estadoV8();
    const { programa: _p, ...semPrograma } = v8;
    void _p;
    const r = migrar(semPrograma);
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado.versao).toBe(VERSAO_ESTADO);
    expect(r.estado.programa).toBeUndefined();
    const comNivel = migrar({ ...v8, programa: { ...(v8.programa as object), programa: { ...gerado, nivel: 'iniciante' } } });
    if (!comNivel.ok) throw new Error(comNivel.erro);
    expect(comNivel.estado.programa!.programa.nivel).toBe('iniciante');
  });

  it('um app da versão 8 recusa o dado da 9, e o esquema recusa um nível que não existe', () => {
    const { v8, gerado } = estadoV8();
    expect(migrar({ ...v8, versao: 9 }, MIGRACOES, 8)).toEqual({ ok: false, erro: expect.stringMatching(/versão mais nova/) });
    const invalido = migrar({ ...v8, versao: 9, programa: { ...(v8.programa as object), programa: { ...gerado, nivel: 'mestre' } } });
    expect(invalido.ok).toBe(false);
  });
});

describe('versão 9 → 10 (lote M6, a triagem; ok do Gustavo em 22/11/2026)', () => {
  // Um estado da versão 9 como o app o gravava: as 9 respostas de sempre, sem o seguimento da pressão.
  const v9 = (triagem: Record<string, unknown>) => ({ ...estadoDe(PERSONAS.ana), versao: 9, triagem }) as Record<string, unknown>;
  const nao = PERSONAS.ana.perfil.triagem.respostas;

  it('nada muda além da versão: as respostas, a liberação antiga por caixinha e o programa ficam como estavam', () => {
    const antigo = v9({ respostas: { ...nao, coracao: true }, liberacaoConfirmada: true, liberacaoConfirmadaEm: DATA });
    const r = migrar(antigo);
    if (!r.ok) throw new Error(r.erro);
    expect(r.estado).toEqual({ ...antigo, versao: VERSAO_ESTADO });
    // o "sim" antigo em "coração ou pressão alta" segue como coração, e a liberação de quem já a tinha continua valendo
    expect(avaliarTriagem(perfilDe(r.estado)!.triagem)).toMatchObject({ bloqueado: false, motivos: ['coracao'], cuidadosPressao: false });
    // sem a liberação, continua bloqueando
    const sem = migrar(v9({ respostas: { ...nao, coracao: true } }));
    if (!sem.ok) throw new Error(sem.erro);
    expect(avaliarTriagem(perfilDe(sem.estado)!.triagem).bloqueado).toBe(true);
  });

  it('quem não tem pressão alta fica com o mesmo resumo das entradas: ninguém vê "versão nova" por causa do M6', () => {
    const r = migrar(v9({ respostas: nao }));
    if (!r.ok) throw new Error(r.erro);
    expect(perfilDe(r.estado)).toEqual(PERSONAS.ana.perfil);
    expect(Object.keys(r.estado.triagem!.respostas)).not.toContain('pressao');
  });

  it('um app da versão 9 recusa o estado da versão 10, em vez de jogar fora o "sim" da pressão', () => {
    const novo = { ...estadoDe(PERSONAS.ana), triagem: { respostas: nao, pressao: { controlada: 'nao', restricao: false } } };
    expect(estadoSchema.safeParse(novo).success).toBe(true);
    expect(migrar(novo as Record<string, unknown>, MIGRACOES, 9)).toEqual({ ok: false, erro: expect.stringMatching(/versão mais nova/) });
  });

  it('o seguimento da pressão é guardado e chega ao perfil; resposta fora das opções é recusada', () => {
    const pressao = { controlada: 'sim' as const, restricao: false, soRemedioDaPressao: true };
    const e = { ...estadoDe(PERSONAS.ana), triagem: { respostas: { ...nao, medicamento: true }, pressao } };
    expect(estadoSchema.parse(e).triagem?.pressao).toEqual(pressao);
    expect(perfilDe(e)!.triagem.pressao).toEqual(pressao);
    expect(estadoSchema.safeParse({ ...e, triagem: { respostas: nao, pressao: { controlada: 'talvez', restricao: false } } }).success).toBe(false);
  });
});
