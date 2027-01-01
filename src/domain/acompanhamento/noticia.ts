import { POR_ID } from '../biblioteca';
import { igual, valorDaCarga, type SerieRegistrada } from '../progressao';
import { cargaDaMaquina, doeuNoTreino, textoCarga, treinoFeito, treinosDeVolta, type Sessao } from '../sessao';
import { blocoAtual } from '../sessao/bloco';
import { valida } from './evolucao';

/** As semanas de volta gradual depois de uma pausa (readaptacao.semana1 e readaptacao.semana2). */
const SEMANAS_DE_VOLTA = 2;

/** A melhor notícia de um treino (acompanhamento.evolucao): o exercício e a frase. */
export type Noticia = { exId: string; texto: string };

/**
 * O fim do treino com uma notícia (28/12/2026; docs/revisoes/carga-com-motivo): a carga que a pessoa ainda não tinha feito
 * e que coube na faixa ou, sem nenhuma, o exercício com mais repetições a mais que na última vez, com a mesma carga.
 * Compara só as séries que os dois treinos têm. Sem notícia, nenhuma frase de consolo. Fora: exercício com dor de 3 ou mais
 * ou parado por segurança, hoje ou na última vez; treino encerrado por um sinal de alerta; semana leve; e a volta de uma
 * pausa. `minimoDe`: o mínimo da faixa prescrita; `voltaDoCadastro`: ver treinosDeVolta.
 */
export function noticiaDoTreino(historico: Sessao[], sessaoId: string, localDe: (s: Sessao) => string | undefined, opcoes: { minimoDe?: (exId: string) => number | undefined; voltaDoCadastro?: number } = {}): Noticia | undefined {
  const i = historico.findIndex((s) => s.id === sessaoId);
  const sessao = historico[i];
  if (!sessao || sessao.semanaLeve || sessao.encerradaPorAlerta) return undefined;
  const ate = historico.slice(0, i + 1);
  const bloco = blocoAtual(ate, sessao.inicio);
  if ((bloco.pausaDias !== undefined && sessao.semana <= SEMANAS_DE_VOLTA) || treinosDeVolta(ate, opcoes.voltaDoCadastro).has(sessao)) return undefined;
  const doeu = (s: Sessao, exId: string) => !!s.encerradaPorAlerta || doeuNoTreino(s, exId);
  const melhores = sessao.exercicios.flatMap((e) => {
    const agora = e.series.filter(valida);
    if (!agora.length || doeu(sessao, e.exId)) return [];
    const noLocal = (s: Sessao) => !cargaDaMaquina(e.exId) || localDe(s) === localDe(sessao);
    const antesDeHoje = historico.slice(0, i).filter((s) => noLocal(s) && s.exercicios.some((x) => x.exId === e.exId && (x.series.length > 0 || x.dorSemSerie !== undefined || x.interrompido)));
    if (antesDeHoje.length && doeu(antesDeHoje.at(-1)!, e.exId)) return [];
    const feitos = antesDeHoje
      .filter((s) => treinoFeito(s) && !s.semanaLeve)
      .flatMap((s) => s.exercicios.filter((x) => x.exId === e.exId))
      .map((x) => x.series.filter(valida))
      .filter((x) => x.length);
    const anterior = feitos.at(-1);
    if (!anterior) return [];
    const nome = POR_ID[e.exId]?.nome ?? e.exId;
    const carga = agora[0]!.carga;
    const minimo = opcoes.minimoDe?.(e.exId) ?? POR_ID[e.exId]?.faixaReps[0] ?? 1;
    if (carga.tipo !== anterior[0]!.carga.tipo) return [];
    if (valorDaCarga(carga) > valorDaCarga(anterior[0]!.carga) + 1e-9) {
      // voltar a um peso que já saía antes (de uma pausa, de uma redução) não é novidade
      const jaFez = feitos.some((x) => x[0]!.carga.tipo === carga.tipo && valorDaCarga(x[0]!.carga) >= valorDaCarga(carga) - 1e-9 && x[0]!.reps >= minimo);
      if (agora[0]!.reps < minimo || jaFez) return [];
      const texto = carga.tipo === 'degrau' ? 'subiu de dificuldade' : carga.tipo === 'ajuda' ? `menos ajuda: ${textoCarga(anterior[0]!.carga)} → ${textoCarga(carga)}` : `${textoCarga(anterior[0]!.carga, e.exId)} × ${anterior[0]!.reps} → ${textoCarga(carga, e.exId)} × ${agora[0]!.reps}`;
      return [{ exId: e.exId, peso: Infinity, texto: `${nome}: ${texto}.` }];
    }
    const n = Math.min(agora.length, anterior.length);
    if (![...agora.slice(0, n), ...anterior.slice(0, n)].every((x) => igual(x.carga, carga))) return [];
    const total = (l: SerieRegistrada[]) => l.slice(0, n).reduce((t, x) => t + x.reps, 0);
    const mais = total(agora) - total(anterior);
    return mais > 0 ? [{ exId: e.exId, peso: mais, texto: `${nome}: ${mais} ${mais === 1 ? 'repetição' : 'repetições'} a mais que na última vez.` }] : [];
  });
  const m = melhores.reduce<(typeof melhores)[number] | undefined>((a, b) => (!a || b.peso > a.peso ? b : a), undefined);
  return m && { exId: m.exId, texto: m.texto };
}
