import type { Musculo } from '../biblioteca';
import type { DiaPrograma, Programa } from '../gerador';
import { diaLocal, proximoDia, segundaDaSemana, semanaLocal, treinoFeito, type Sessao } from '../sessao';
import { dataLocal, seriesEfetivas, volumePrescrito, type ResumoDaSemana } from './semana';

// O corpo da semana (visual novo, parte B, 01/01/2027): os números são os de acompanhamento.semana (séries efetivas contra
// a meta), sem conta nova; aqui eles só se arrumam por dia e por semana, para a tela desenhar.

export type DiaDaSemana = {
  /** AAAA-MM-DD, no calendário da pessoa. */
  data: string;
  hoje: boolean;
  /** Os treinos do dia (o nome no programa de hoje; 'Treino' se aquele dia já saiu do programa). Vazio: não treinou. */
  treinos: string[];
  musculos: Musculo[];
};
export type SemanaDoCorpo = { segunda: string; domingo: string; esta: boolean; feitos: number; dias: DiaDaSemana[]; series: Partial<Record<Musculo, number>> };

/** Esta semana e as anteriores (até `quantas`), da mais antiga a esta; começa na semana do primeiro treino. */
export function ultimasSemanas(programa: Programa, historico: Sessao[], hojeIso: string, fusoMin = 0, quantas = 4): SemanaDoCorpo[] {
  const hoje = diaLocal(hojeIso, fusoMin);
  const esta = semanaLocal(hoje);
  const treinos = historico.filter(treinoFeito).map((s) => ({ s, dia: diaLocal(s.inicio, fusoMin) }));
  const primeira = treinos.length ? Math.min(...treinos.map((t) => semanaLocal(t.dia))) : esta;
  const nomes = Object.fromEntries(programa.dias.map((d) => [d.id, d.nome]));
  const semanas: SemanaDoCorpo[] = [];
  for (let w = Math.min(esta, Math.max(primeira, esta - quantas + 1)); w <= esta; w++) {
    const segunda = segundaDaSemana(w);
    const dela = treinos.filter((t) => semanaLocal(t.dia) === w);
    semanas.push({
      segunda: dataLocal(segunda),
      domingo: dataLocal(segunda + 6),
      esta: w === esta,
      feitos: dela.length,
      series: seriesEfetivas(dela.map((t) => t.s)),
      dias: Array.from({ length: 7 }, (_, i) => {
        const doDia = dela.filter((t) => t.dia === segunda + i).map((t) => t.s);
        const series = seriesEfetivas(doDia);
        return {
          data: dataLocal(segunda + i),
          hoje: segunda + i === hoje,
          treinos: doDia.map((s) => nomes[s.diaId] ?? 'Treino'),
          // meia série (o músculo que só ajudou) não é treino daquele músculo: a mesma régua do estado "ainda não treinou"
          musculos: (Object.keys(series) as Musculo[]).filter((m) => series[m]! >= 1),
        };
      }),
    });
  }
  return semanas;
}

/** O próximo treino da rotação e os músculos que ele leva até a meta desta semana. Sem treino faltando, não há próximo. */
export function proximoNaSemana(programa: Programa, dias: DiaPrograma[], historico: Sessao[], r: Pick<ResumoDaSemana, 'feitos' | 'planejados' | 'musculos'>): { nome: string; completa: Musculo[] } | null {
  if (r.feitos >= r.planejados) return null;
  const id = proximoDia(programa, historico).id;
  const dia = dias.find((d) => d.id === id) ?? programa.dias[0]!;
  const soma = volumePrescrito([dia]);
  return { nome: dia.nome, completa: r.musculos.filter((m) => m.feitas < m.meta && m.feitas + (soma[m.musculo] ?? 0) >= m.meta - 1e-9).map((m) => m.musculo) };
}

/** Os treinos que ainda faltam nesta semana e trabalham o músculo. */
export function aindaEntraEm(dias: DiaPrograma[], r: Pick<ResumoDaSemana, 'treinos'>, m: Musculo): string[] {
  const ids = new Set(r.treinos.filter((t) => !t.feito).map((t) => t.diaId));
  return dias.filter((d) => ids.has(d.id) && (volumePrescrito([d])[m] ?? 0) >= 1).map((d) => d.nome);
}
