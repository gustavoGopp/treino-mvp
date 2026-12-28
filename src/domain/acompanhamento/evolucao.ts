import { POR_ID } from '../biblioteca';
import { igual, valorDaCarga, type Carga, type SerieRegistrada } from '../progressao';
import { DOR, r } from '../regras';
import { cargaDaMaquina, dorDoExercicio, parouPorSeguranca, textoCarga, treinoFeito, type Sessao } from '../sessao';
import { blocoAtual, diaLocal, semanaLocal } from '../sessao/bloco';

// Evolução por exercício (acompanhamento.evolucao; pesquisa-v2/07, seção 5): a melhor série de cada sessão, com as marcas
// "subiu a carga" e "recorde". Sem carga máxima estimada: acima de ~12 repetições as fórmulas divergem 15 a 52 pontos
// de %, e o RIR relatado erra mais. A placa nas máquinas e o degrau no peso do corpo e no elástico, nunca um kg inventado.

export type Marca = 'subiu-a-carga' | 'recorde';
export type PontoDaEvolucao = {
  sessaoId: string;
  data: string;
  carga: Carga;
  reps: number;
  rir: number;
  marcas: Marca[];
  /** Sessão só com séries de acerto da calibração: aparece, mas não entra nas marcas. */
  acerto?: boolean;
};
export type LinhaDaEvolucao = {
  exId: string;
  /** Nas máquinas (placa, anilhas, contrapeso), a evolução é de um local: a placa de uma torre não vale na outra. */
  localId?: string;
  pontos: PontoDaEvolucao[];
  regraId: string;
};

/** A melhor de um conjunto de séries: a carga mais difícil e, nela, mais repetições. */
function melhor(series: SerieRegistrada[]): SerieRegistrada | undefined {
  return [...series].sort((a, b) => valorDaCarga(b.carga) - valorDaCarga(a.carga) || b.reps - a.reps)[0];
}

/** Séries que valem para a evolução: as de trabalho com amplitude completa (progressao.criterios-invalidos). */
const valida = (s: SerieRegistrada) => !s.calibracao && s.amplitudeCompleta !== false;

/**
 * A evolução de um exercício. `localDe` diz o local de cada sessão (as de antes do R1b, sem local, são do 1º). A
 * alternativa feita no lugar de outro exercício tem a sua própria evolução (o histórico é do exercício feito).
 */
export function evolucaoDoExercicio(historico: Sessao[], exId: string, localDe: (s: Sessao) => string | undefined): LinhaDaEvolucao[] {
  const porLocal = cargaDaMaquina(exId);
  const linhas = new Map<string, PontoDaEvolucao[]>();
  for (const s of historico.filter(treinoFeito)) {
    const feitos = s.exercicios.filter((e) => e.exId === exId);
    const series = feitos.flatMap((e) => e.series);
    if (!series.length) continue;
    const chave = porLocal ? (localDe(s) ?? '') : '';
    const lista = linhas.get(chave) ?? [];
    const boas = series.filter(valida);
    const m = melhor(boas.length ? boas : series)!;
    const anteriores = lista.filter((p) => !p.acerto);
    const marcas: Marca[] = [];
    // Exercício que parou por segurança não ganha marca (28/12/2026): o fim do treino comemorava "subiu a carga" num
    // exercício encerrado por formigamento.
    if (boas.length && anteriores.length && !feitos.some(parouPorSeguranca)) {
      const ult = anteriores.at(-1)!;
      const v = valorDaCarga(m.carga);
      if (v > valorDaCarga(ult.carga) + 1e-9) marcas.push('subiu-a-carga');
      else {
        // Recorde: mais repetições do que nunca com esta carga (ou com uma mais difícil).
        const antes = anteriores.filter((p) => valorDaCarga(p.carga) >= v - 1e-9);
        if (antes.length && m.reps > Math.max(...antes.map((p) => p.reps))) marcas.push('recorde');
      }
    }
    lista.push({ sessaoId: s.id, data: s.inicio, carga: m.carga, reps: m.reps, rir: m.rir, marcas, ...(boas.length ? {} : { acerto: true }) });
    linhas.set(chave, lista);
  }
  return [...linhas.entries()].map(([chave, pontos]) => ({ exId, ...(chave ? { localId: chave } : {}), pontos, regraId: r('acompanhamento.evolucao') }));
}

/** Uma marca da evolução (recorde ou subiu a carga) num exercício, para a semana. */
export type MarcaDoExercicio = { exId: string; localId?: string; sessaoId: string; data: string; carga: Carga; reps: number; marcas: Marca[] };

const comMarca = (exId: string, l: LinhaDaEvolucao, p: PontoDaEvolucao): MarcaDoExercicio => ({
  exId,
  ...(l.localId ? { localId: l.localId } : {}),
  sessaoId: p.sessaoId,
  data: p.data,
  carga: p.carga,
  reps: p.reps,
  marcas: p.marcas,
});

/** As semanas de volta gradual depois de uma pausa (readaptacao.semana1 e readaptacao.semana2). */
const SEMANAS_DE_VOLTA = 2;

/** A melhor notícia de um treino (acompanhamento.evolucao): o exercício e a frase. */
export type Noticia = { exId: string; texto: string };

/**
 * O fim do treino com uma notícia (28/12/2026; docs/revisoes/carga-com-motivo): a carga que subiu e coube na faixa ou, sem
 * nenhuma, o exercício com mais repetições a mais que na última vez, com a mesma carga. Compara só as séries que os dois
 * treinos têm. Sem notícia, nenhuma frase de consolo. Fora: exercício com dor de 3 ou mais ou parado por segurança, treino encerrado por um sinal
 * de alerta, semana leve e as semanas de volta de uma pausa.
 */
export function noticiaDoTreino(historico: Sessao[], sessaoId: string, localDe: (s: Sessao) => string | undefined): Noticia | undefined {
  const i = historico.findIndex((s) => s.id === sessaoId);
  const sessao = historico[i];
  if (!sessao || sessao.semanaLeve || sessao.encerradaPorAlerta) return undefined;
  const ate = historico.slice(0, i + 1);
  const bloco = blocoAtual(ate, sessao.inicio);
  if (bloco.pausaDias !== undefined && sessao.semana <= SEMANAS_DE_VOLTA) return undefined;
  const melhores = sessao.exercicios.flatMap((e) => {
    const agora = e.series.filter(valida);
    if (!agora.length || parouPorSeguranca(e) || dorDoExercicio(e) >= DOR.ajustarDe) return [];
    const noLocal = (s: Sessao) => !cargaDaMaquina(e.exId) || localDe(s) === localDe(sessao);
    const anterior = historico
      .slice(0, i)
      .filter((s) => treinoFeito(s) && !s.semanaLeve && noLocal(s))
      .flatMap((s) => s.exercicios.filter((x) => x.exId === e.exId))
      .map((x) => x.series.filter(valida))
      .filter((x) => x.length)
      .at(-1);
    if (!anterior) return [];
    const nome = POR_ID[e.exId]?.nome ?? e.exId;
    const carga = agora[0]!.carga;
    const antes = anterior[0]!.carga;
    if (carga.tipo !== antes.tipo) return [];
    if (valorDaCarga(carga) > valorDaCarga(antes) + 1e-9) {
      if (agora[0]!.reps < (POR_ID[e.exId]?.faixaReps[0] ?? 1)) return [];
      const texto = carga.tipo === 'degrau' ? 'subiu de dificuldade' : carga.tipo === 'contrapeso' ? `menos ajuda, ${textoCarga(carga)}` : `subiu para ${textoCarga(carga)}`;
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

/**
 * As marcas da semana do calendário de `hojeIso` (segunda a domingo, no fuso da pessoa): por exercício (e por local,
 * nas máquinas), a marca mais recente da semana. Do exercício feito mais recentemente ao mais antigo.
 */
export function marcasDaSemana(historico: Sessao[], hojeIso: string, fusoMin: number, localDe: (s: Sessao) => string | undefined): MarcaDoExercicio[] {
  const semana = semanaLocal(diaLocal(hojeIso, fusoMin));
  const daSemana = new Set(historico.filter((s) => treinoFeito(s) && semanaLocal(diaLocal(s.inicio, fusoMin)) === semana).map((s) => s.id));
  if (!daSemana.size) return [];
  const ordem = exerciciosComHistorico(historico.filter((s) => daSemana.has(s.id)));
  return ordem.flatMap((exId) =>
    evolucaoDoExercicio(historico, exId, localDe).flatMap((l) => {
      const p = l.pontos.filter((x) => daSemana.has(x.sessaoId) && x.marcas.length).at(-1);
      return p ? [comMarca(exId, l, p)] : [];
    }),
  );
}

/** Os exercícios com histórico, do feito mais recentemente ao mais antigo. */
export function exerciciosComHistorico(historico: Sessao[]): string[] {
  const vistos: string[] = [];
  for (const s of [...historico].reverse().filter(treinoFeito))
    for (const e of s.exercicios) if (e.series.length && !vistos.includes(e.exId)) vistos.push(e.exId);
  return vistos;
}
