import { POR_ID } from '../biblioteca';
import {
  colchaoDe,
  comObjetivoForca,
  contextoDeSelecao,
  fases,
  hashDasEntradas,
  lembretesDeDor,
  metasDoPerfil,
  minutos,
  prescrever,
  textoDor,
  volumePorMusculo,
  type ContextoDeSelecao,
  type DiaPrograma,
  type Perfil,
  type Resultado,
} from '../gerador';
import { FUNCOES, funcoesDoExercicio } from '../gerador/funcoes';
import { r, TEMPO } from '../regras';
import type { Inventario } from '../taxonomia/equipamentos';
import { avaliarTriagem } from '../triagem';

// O programa feito do treino que a pessoa trouxe (docs/revisoes/trazer-o-meu-treino): os exercícios, a ordem e as séries são
// dela; a reserva, o descanso e a progressão são os do app. Este arquivo vai no pacote da 1ª tela: fica pequeno, e a
// leitura e a avaliação moram nos outros.

export type ExercicioProprio = {
  exId: string;
  series: number;
  /** As repetições que ela disse; ausente = a faixa do app. */
  reps?: [number, number];
};
/** `vezes`: quantas vezes por semana a pessoa faz este treino. */
export type DiaProprio = { id: string; nome: string; vezes: number; exercicios: ExercicioProprio[] };

export const MEU_TREINO = 'O meu treino';

/** A semana, na ordem em que os treinos se alternam (A, B, A, B): cada um entra tantas vezes quantas a pessoa o faz. */
export const semanaDe = (dias: DiaProprio[]): DiaProprio[] =>
  Array.from({ length: Math.max(0, ...dias.map((d) => d.vezes)) }, (_, i) => i + 1).flatMap((n) =>
    dias.filter((d) => d.vezes >= n).map((d) => ({ ...d, id: `${d.id}.${n}`, nome: d.vezes > 1 ? `${d.nome} ${n}` : d.nome })),
  );

/**
 * Só saem os que carregam uma região com dor acima de 5 (seguranca.dor.programa) e os que a pessoa pediu para evitar: o
 * exercício, ou o aparelho sem o qual ele não sai. O que o equipamento cadastrado nunca permitiu fica: se ela o faz, tem onde.
 */
export function foraDeHoje(exId: string, perfil: Perfil, ctx: Pick<ContextoDeSelecao, 'regioesExcluidas' | 'caps' | 'capsOriginais'>): 'dor' | 'evitado' | undefined {
  const e = POR_ID[exId]!;
  const da = (caps: ContextoDeSelecao['caps']) => e.requer.some((g) => g.every((c) => caps.has(c)));
  if (e.articulacoes.some((a) => ctx.regioesExcluidas.includes(a))) return 'dor';
  return perfil.evitarExercicios.includes(exId) || (da(ctx.capsOriginais) && !da(ctx.caps)) ? 'evitado' : undefined;
}

/** "3 de 10" é chegar a 10: a faixa começa 2 antes, para a carga poder subir (progressao.subir). "8 a 12" fica como está. */
const faixaDita = ([a, b]: [number, number]): [number, number] => [a === b ? Math.max(1, b - 2) : a, b];

export function montarProprio(dias: DiaProprio[], perfil: Perfil, inventario: Inventario): Resultado {
  const triagem = avaliarTriagem(perfil.triagem);
  if (triagem.bloqueado) return { status: 'bloqueado', triagem };
  const ctx = contextoDeSelecao(perfil, inventario, triagem);
  const colchao = colchaoDe(perfil);
  const fora = { dor: new Set<string>(), evitado: new Set<string>() };
  const prontos = semanaDe(dias).flatMap((d): DiaPrograma[] => {
    const ditas = new Set(d.exercicios.filter((x) => x.reps).map((x) => x.exId));
    const daPessoa = d.exercicios.flatMap(({ exId, series, reps }) => {
      const e = POR_ID[exId]!;
      const motivo = foraDeHoje(exId, perfil, ctx);
      if (motivo) {
        fora[motivo].add(e.nome.toLowerCase());
        return [];
      }
      const f = funcoesDoExercicio(exId)[0] ?? FUNCOES[0]!;
      const x = prescrever(e, f, Math.max(0, f.niveis.findIndex((n) => n.includes(exId))), series, ctx, lembretesDeDor(e, triagem, true));
      // os motivos da escolha são do gerador; aqui quem escolheu foi a pessoa
      const porque = [{ regraId: r('avaliador.gravidade'), texto: 'Está no treino que você trouxe.' }, ...x.porque.filter((q) => !/^(selecao|equipamento)\./.test(q.regraId))];
      return [{ ...x, ...(reps ? { reps: faixaDita(reps) } : {}), porque }];
    });
    // o objetivo "ficar mais forte" vale onde ela não disse as repetições; o iniciante segue como na hipertrofia
    const exercicios = perfil.objetivo === 'forca' && perfil.nivel !== 'iniciante' ? comObjetivoForca(daPessoa, (x) => ditas.has(x.exId)) : daPessoa;
    return exercicios.length ? [{ id: d.id, nome: d.nome, exercicios, minutosEstimados: minutos(exercicios, colchao) }] : [];
  });
  const avisos = [
    ...(fora.dor.size
      ? [{
          regraId: r('seguranca.dor.programa'),
          texto: `Por causa da dor ${ctx.regioesExcluidas.map((a) => textoDor(a, triagem.dores.find((d) => d.articulacao === a)?.nota)).join(' e ')}, ficam de fora: ${[...fora.dor].join(', ')}. Procure avaliação profissional. Quando a dor baixar, atualize a nota na triagem.`,
        }]
      : []),
    ...(fora.evitado.size ? [{ regraId: r('avaliador.gravidade'), texto: `Você pediu para evitar, e ficam de fora: ${[...fora.evitado].join(', ')}.` }] : []),
  ];
  if (!prontos.length) return { status: 'sem-exercicio', triagem, aviso: avisos[0] ?? { regraId: r('avaliador.gravidade'), texto: 'O seu treino está sem nenhum exercício.' } };
  return {
    status: 'ok',
    triagem,
    programa: {
      versao: 1,
      entradasHash: hashDasEntradas(perfil, inventario),
      nivel: perfil.nivel,
      divisao: MEU_TREINO,
      dias: prontos,
      volumeSemanal: volumePorMusculo(prontos.flatMap((d) => d.exercicios.map((x) => ({ ex: POR_ID[x.exId]!, series: x.series })))),
      metas: metasDoPerfil(perfil.nivel, perfil.prioridades),
      // quem já faz este treino não passa pela fase de aprendizado; a volta de uma pausa continua valendo
      fases: fases(perfil.nivel === 'iniciante' ? { ...perfil, nivel: 'intermediario' } : perfil),
      avisos,
      porque: [{ regraId: r('avaliador.gravidade'), texto: 'Os exercícios e as séries são os do treino que você trouxe. A reserva, o descanso e a hora de subir a carga são os do app.' }],
      regioesExcluidas: ctx.regioesExcluidas,
      ...(perfil.margemTempo !== undefined && perfil.margemTempo !== TEMPO.colchao ? { margemTempo: perfil.margemTempo } : {}),
    },
  };
}
