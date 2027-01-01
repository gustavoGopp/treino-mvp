import { avaliar, type Avaliacao } from '../avaliador';
import { POR_ID, regiaoDoMusculo, type Musculo } from '../biblioteca';
import { contextoDeSelecao, NOME_MUSCULO_CURTO, volumePorMusculo, type Perfil } from '../gerador';
import { FUNCOES } from '../gerador/funcoes';
import { LIMITE_DO_DIA, VOLUME } from '../regras';
import type { Inventario } from '../taxonomia/equipamentos';
import { avaliarTriagem } from '../triagem';
import { foraDeHoje, semanaDe, type DiaProprio } from './programa';

// A avaliação do treino que a pessoa trouxe (docs/revisoes/trazer-o-meu-treino). Quem julga é o avaliador do app
// (avaliador.gravidade), com as mesmas regras do gerador; aqui só se procuram as poucas mudanças que mais ajudam, sempre
// pondo (um exercício ou séries) e nunca tirando o que a pessoa faz. Ela liga e desliga cada uma.

export type Ajuste = {
  tipo: 'por' | 'mais';
  diaId: string;
  exId: string;
  /** As séries que entram. */
  series: number;
  /** O músculo que pediu o ajuste. */
  musculo: Musculo;
  /** `falta`: um músculo abaixo do mínimo ou um desequilíbrio; `alem`: outro movimento para um músculo que já cresce. */
  grupo: 'falta' | 'alem';
};

const MAX_FALTA = 10;
const MAX_ALEM = 4;

/** O avaliador do app sobre o treino da pessoa. O equipamento não vira alerta: se ela faz o exercício, ela tem onde. */
export function avaliarProprio(dias: DiaProprio[], perfil: Perfil, inventario: Inventario): Avaliacao {
  const a = avaliar({ dias: semanaDe(dias).map((d) => ({ ...d, exercicios: d.exercicios.map(({ exId, series }) => ({ exId, series })) })) }, perfil, inventario);
  return { ...a, achados: a.achados.filter((x) => x.tipo !== 'equipamento') };
}

/** O treino com os ajustes ligados. Não muda o original. */
export function aplicarAjustes(dias: DiaProprio[], ajustes: Ajuste[]): DiaProprio[] {
  return dias.map((d) => {
    const exercicios = d.exercicios.map((x) => ({ ...x }));
    for (const a of ajustes.filter((x) => x.diaId === d.id)) {
      const x = exercicios.find((y) => y.exId === a.exId);
      if (x) x.series += a.tipo === 'mais' ? a.series : 0;
      else if (a.tipo === 'por') exercicios.push({ exId: a.exId, series: a.series });
    }
    return { ...d, exercicios };
  });
}

/** Quanto falta: as séries abaixo do mínimo pesam mais, depois os equilíbrios, depois a variedade (ordem do projeto). */
function quantoFalta(a: Avaliacao): number {
  const volume = a.musculos.reduce((t, m) => t + 10 * Math.max(0, m.piso - m.series), 0);
  return a.achados.reduce((t, x) => {
    if (x.tipo === 'coxa' || x.tipo === 'empurrar-puxar') return t + 3;
    return x.tipo === 'obrigatorio' || x.tipo === 'funcoes' ? t + x.itens.length : t;
  }, volume);
}

/** Os músculos que cada grupo de ajuste procura, pelos achados do avaliador. */
function musculosDe(a: Avaliacao, grupo: Ajuste['grupo']): Musculo[] {
  const de = (...tipos: string[]) => a.achados.filter((x) => tipos.includes(x.tipo));
  if (grupo === 'alem') return [...new Set(de('obrigatorio', 'funcoes').flatMap((x) => x.musculos))];
  const r = a.musculos.filter((m) => m.series < m.piso).map((m) => m.musculo);
  if (de('coxa').length) r.push(a.musculos.find((m) => m.musculo === 'posteriores')!.series <= a.musculos.find((m) => m.musculo === 'quadriceps')!.series ? 'posteriores' : 'quadriceps');
  if (de('empurrar-puxar').length) r.push('costas', 'ombro_posterior');
  return [...new Set(r)];
}

export function ajustesPara(dias: DiaProprio[], perfil: Perfil, inventario: Inventario): Ajuste[] {
  const ctx = contextoDeSelecao(perfil, inventario, avaliarTriagem(perfil.triagem));
  const { min, max } = VOLUME.seriesPorExercicio;
  const volumeDoDia = (d: DiaProprio) => volumePorMusculo(d.exercicios.map((x) => ({ ex: POR_ID[x.exId]!, series: x.series })));
  let ajustes: Ajuste[] = [];

  /** O melhor exercício possível de cada função do músculo, pela escolha do gerador. */
  const opcoesDe = (m: Musculo, d: DiaProprio) =>
    FUNCOES.filter((f) => f.musculo === m).flatMap((f) => {
      const nivel = f.niveis.findIndex((ids) => ids.some((id) => ctx.naFuncao(f, id)));
      const ex = nivel < 0 ? undefined : ctx.escolher(f, nivel, (id) => d.exercicios.some((x) => x.exId === id), new Map())?.ex;
      return ex?.musculos.primarios.includes(m) ? [ex.id] : [];
    });

  const candidatos = (agora: DiaProprio[], m: Musculo, grupo: Ajuste['grupo']): Ajuste[] => {
    const regiao = regiaoDoMusculo(m);
    const treina = (d: DiaProprio, vale: (x: Musculo) => boolean) => d.exercicios.some((x) => POR_ID[x.exId]!.musculos.primarios.some(vale));
    // um músculo entra num dia da mesma região (o abdômen, em qualquer um); primeiro, no dia que já o treina
    const possiveis = agora.filter((d) => regiao === 'core' || treina(d, (x) => regiaoDoMusculo(x) === regiao));
    const ordem = [...possiveis.filter((d) => treina(d, (x) => x === m)), ...possiveis.filter((d) => !treina(d, (x) => x === m))];
    const base = { musculo: m, grupo };
    const mais = ordem.flatMap((d) =>
      d.exercicios
        .filter((x) => POR_ID[x.exId]!.musculos.primarios.includes(m) && ctx.possivel.has(x.exId))
        .flatMap((x) => Array.from({ length: Math.max(0, max - x.series) }, (_, i): Ajuste => ({ tipo: 'mais', diaId: d.id, exId: x.exId, series: i + 1, ...base }))),
    );
    const por = ordem.flatMap((d) => opcoesDe(m, d).flatMap((exId) => Array.from({ length: max - min + 1 }, (_, i): Ajuste => ({ tipo: 'por', diaId: d.id, exId, series: min + i, ...base }))));
    return grupo === 'falta' ? [...mais, ...por] : por.filter((a) => a.series === min);
  };

  /** Cabe nos minutos, nas 10 séries por músculo no treino e nas 20 da semana (volume.sessao.teto; volume.semanal.teto-padrao). */
  const cabe = (depois: DiaProprio[], a: Ajuste, av: Avaliacao) => {
    if (av.minutos.some((x) => x.diaId.startsWith(`${a.diaId}.`) && x.minutos > av.orcamento)) return false;
    const ex = POR_ID[a.exId]!;
    const tocados = [...ex.musculos.primarios, ...ex.musculos.secundarios];
    const dia = volumeDoDia(depois.find((d) => d.id === a.diaId)!);
    return tocados.every((m) => (dia[m] ?? 0) <= VOLUME.sessaoTeto && (av.musculos.find((x) => x.musculo === m)?.series ?? 0) <= VOLUME.teto);
  };

  const procurar = (grupo: Ajuste['grupo'], limite: number) => {
    while (ajustes.length < limite) {
      const agora = aplicarAjustes(dias, ajustes);
      const hoje = avaliarProprio(agora, perfil, inventario);
      const falta = quantoFalta(hoje);
      let melhor: Ajuste | undefined;
      let ganho = 0;
      for (const m of musculosDe(hoje, grupo))
        for (const a of candidatos(agora, m, grupo)) {
          const depois = aplicarAjustes(agora, [a]);
          const av = avaliarProprio(depois, perfil, inventario);
          const g = falta - quantoFalta(av);
          if (g > ganho + 1e-9 && cabe(depois, a, av)) {
            ganho = g;
            melhor = a;
          }
        }
      if (!melhor) return;
      // mais séries num exercício que um ajuste acabou de pôr: é o mesmo ajuste
      const novo = melhor;
      const junto = ajustes.find((x) => x.diaId === novo.diaId && x.exId === novo.exId);
      ajustes = junto ? ajustes.map((x) => (x === junto ? { ...x, series: x.series + novo.series } : x)) : [...ajustes, novo];
    }
  };
  if (dias.length === 0) return [];
  procurar('falta', MAX_FALTA);
  procurar('alem', ajustes.length + MAX_ALEM);
  return ajustes;
}

/** O treino sem o que fica de fora hoje (dor acima de 5 ou pedido para evitar): é o que conta na avaliação. */
export function semForaDeHoje(dias: DiaProprio[], perfil: Perfil, inventario: Inventario): DiaProprio[] {
  const ctx = contextoDeSelecao(perfil, inventario, avaliarTriagem(perfil.triagem));
  return dias.flatMap((d) => {
    const exercicios = d.exercicios.filter((x) => !foraDeHoje(x.exId, perfil, ctx));
    return exercicios.length ? [{ ...d, exercicios }] : [];
  });
}

/** O que passa do que rende, para informar: nada disto muda o treino sozinho. */
export type Sobra = { tipo: 'sessao' | 'semana' | 'exercicio' | 'tempo'; itens: string[] };
export function oQueSobra(dias: DiaProprio[], a: Avaliacao): Sobra[] {
  const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
  const sessao = dias.flatMap((d) => {
    const v = volumePorMusculo(d.exercicios.map((x) => ({ ex: POR_ID[x.exId]!, series: x.series })));
    const passam = a.musculos.filter((m) => (v[m.musculo] ?? 0) > VOLUME.sessaoTeto).map((m) => `${NOME_MUSCULO_CURTO[m.musculo]} (${num(v[m.musculo]!)})`);
    return passam.length ? [`${d.nome}: ${passam.join(', ')}`] : [];
  });
  const semana = a.musculos.filter((m) => m.series > VOLUME.teto).map((m) => `${NOME_MUSCULO_CURTO[m.musculo]} (${num(m.series)})`);
  const exercicio = [...new Set(dias.flatMap((d) => d.exercicios.filter((x) => x.series > VOLUME.seriesPorExercicio.max).map((x) => POR_ID[x.exId]!.nome.toLowerCase())))];
  const tempo = dias.flatMap((d) => {
    const m = a.minutos.find((x) => x.diaId === `${d.id}.1`)?.minutos ?? 0;
    return m > a.orcamento * LIMITE_DO_DIA ? [`${d.nome}: cerca de ${Math.round(m)} min`] : [];
  });
  const todas: Sobra[] = [
    { tipo: 'sessao', itens: sessao },
    { tipo: 'semana', itens: semana },
    { tipo: 'exercicio', itens: exercicio },
    { tipo: 'tempo', itens: tempo },
  ];
  return todas.filter((s) => s.itens.length);
}
