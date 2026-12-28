import type { ExercicioPrescrito } from '../gerador';
import { metaPorExtenso } from '../numero';
import { igual, valorDaCarga, type Carga, type SerieRegistrada, type SessaoExercicio } from '../progressao';
import { semCalibracao } from '../progressao/calibracao';
import { metaDoDia, type Meta } from '../progressao/meta';
import type { Inventario } from '../taxonomia/equipamentos';
import { historicoDoExercicio, opcoesCarga, paradaAnterior, sugestaoDoExercicio, sugestaoSemParada, textoCarga, ultimaSerie, type OpcoesSugestao, type Sessao } from './index';

// A meta do dia, as palavras dela e o número já preenchido em cada série. Fica fora de ./index, que entra no pacote
// inicial: só o treino e o fim do treino usam isto (tests/e2e/orcamento.spec.ts).

/**
 * A meta do dia em números (progressao.manter; docs/revisoes/carga-com-motivo). Sem meta: 1ª vez e calibração, dor de 3 ou
 * mais ou parada na última vez, semana leve e volta de uma pausa.
 */
export function metaDoExercicio(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'> & { series?: number },
  inventario: Inventario,
  opcoes: OpcoesSugestao = {},
): Meta | undefined {
  if (opcoes.semMeta || opcoes.semanaLeve || paradaAnterior(historico, x.exId)) return undefined;
  const { sug, trabalho } = sugestaoSemParada(historico, x, inventario, opcoes);
  if (!trabalho) return undefined;
  const meta = metaDoDia(trabalho, { reps: x.reps, rir: x.rir }, opcoesCarga(x.exId, inventario, { historico, ...(opcoes.local ? { local: opcoes.local } : {}) }), sug, x.series);
  if (!meta || !opcoes.semPromessa || (meta.nota?.tipo !== 'sobe' && meta.nota?.tipo !== 'falta')) return meta;
  return { ...meta, nota: { tipo: 'antes', carga: meta.carga, reps: trabalho.at(-1)!.series.map((y) => y.reps).slice(0, x.series) } };
}

/** "a 11 kg", "à placa 6", "ao contrapeso 2": a carga depois de "ir", "volta". */
export const aCarga = (c: Carga, exId?: string): string => (c.tipo === 'placa' ? 'à ' : c.tipo === 'contrapeso' ? 'ao ' : 'a ') + textoCarga(c, exId);
/** "para 11 kg", "para a placa 6", "para o contrapeso 2". */
export const paraCarga = (c: Carga, exId?: string): string => (c.tipo === 'placa' ? 'para a ' : c.tipo === 'contrapeso' ? 'para o ' : 'para ') + textoCarga(c, exId);

/** A meta em duas linhas curtas: o que fazer hoje e o motivo. */
export function metaEmPalavras(m: Meta, exId: string): { hoje: string; apoio: string } {
  const c = (k: Carga) => textoCarga(k, exId);
  const lista = m.reps?.join(', ');
  const sobe = m.nota?.tipo !== 'sobe' ? '' : m.nota.para.tipo === 'degrau' ? ' para subir a dificuldade' : ` para ir ${aCarga(m.nota.para, exId)}`;
  const pedido = {
    mais: ` Busque ${lista}.`,
    repetir: ` Repita ${lista}${m.reserva ? `, com ${metaPorExtenso(m.reserva)} sobrando` : ''}${sobe}.`,
    minimo: ` Busque ${m.minimo} ou mais.`,
    todas: ' Faça todas com essa carga.',
    carga: '',
  }[m.modo];
  const n = m.nota;
  const degrau = n && n.tipo !== 'antes' && n.para.tipo === 'degrau';
  const nova = !n || n.tipo === 'antes' ? '' : degrau ? 'A versão mais difícil' : c(n.para).replace(/^./, (l) => l.toUpperCase());
  const apoio = !n
    ? ''
    : n.tipo === 'antes'
      ? `Última vez${valorDaCarga(n.carga) === valorDaCarga(m.carga) ? '' : `, com ${c(n.carga)}`}: ${n.reps.join(', ')}.`
      : n.tipo === 'sobe'
        ? `Última vez: ${n.reps.join(', ')}.`
        : n.tipo === 'falta'
          ? `Para ir ${aCarga(n.para, exId)}: ${n.reps} na 1ª série${n.reserva === undefined ? '' : `, com ${n.reserva} sobrando`}.`
          : n.tipo === 'longe'
            ? `${nova} é um salto grande demais.`
            : n.tipo === 'pesou'
              ? `${nova} pesou há pouco.`
              : `${nova} ainda pesou.`;
  return { hoje: `Hoje: ${c(m.carga)}.${pedido}`, apoio };
}

/**
 * As repetições com que uma série abre preenchida (28/12/2026): o que foi feito na mesma série da última vez com esta
 * carga. Antes, a 1ª série abria com o número da última série do treino passado. A meta fica só no texto: preencher com
 * ela registraria repetição que ninguém fez.
 */
export function repsIniciais(
  historico: Sessao[],
  x: Pick<ExercicioPrescrito, 'exId' | 'reps' | 'rir'>,
  inventario: Inventario,
  opcoes: OpcoesSugestao,
  carga: Carga | undefined,
  deHoje: SerieRegistrada[],
): number {
  const todos = semCalibracao(historicoDoExercicio(historico, x.exId, opcoes.local));
  const semLeve = semCalibracao(historicoDoExercicio(historico, x.exId, opcoes.local, { semLeve: true }));
  // a semana leve pede menos repetições: fora dela, vale o último treino normal, o mesmo da meta
  const h = opcoes.semanaLeve || !semLeve.length ? todos : semLeve;
  const { acao } = sugestaoDoExercicio(historico, x, inventario, opcoes);
  const cargaNova = (acao === 'subir' || acao === 'reduzir') && !!carga && !!h.at(-1) && !igual(h.at(-1)!.series[0]!.carga, carga);
  const mesma = carga && !cargaNova ? [...h].reverse().find((s) => igual(s.series[0]!.carga, carga)) : undefined;
  const daSerie = (s?: SessaoExercicio) => {
    // com cargas diferentes no mesmo treino, só vale o número feito com a carga da 1ª
    const comA1a = s?.series.filter((y) => igual(y.carga, s.series[0]!.carga));
    const nesta = s?.series[deHoje.length];
    return (nesta && comA1a!.includes(nesta) ? nesta : comA1a?.at(-1))?.reps;
  };
  const hoje = deHoje.at(-1)?.reps;
  if (mesma) return daSerie(mesma)!;
  if (hoje !== undefined) return hoje;
  return (cargaNova ? undefined : (daSerie(h.at(-1)) ?? ultimaSerie(historico, x.exId, opcoes.local)?.reps)) ?? x.reps[0];
}
