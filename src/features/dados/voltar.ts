import { hashDasEntradas } from '../../domain/gerador';
import { avaliarTriagem } from '../../domain/triagem';
import { triagemMaisCautelosa } from '../../domain/triagem/juntar';
import type { CopiaLegivel } from '../../storage/lerCopias';
import { localDoPrograma, perfilDe, type Estado } from '../../storage/esquema';
import { comProgramaNovo, mesmoConteudo } from '../app/estado';

// "Voltar a como estava" (01/01/2027): de uma cópia automática do aparelho para o estado de hoje. Funções puras.

/**
 * Por que o programa de uma cópia não pode voltar, ou null se pode. Ele foi montado para as respostas de saúde, o nível, o
 * que evitar e o equipamento daquele dia: se algo disso mudou, ele podia trazer um exercício que hoje está excluído.
 */
export function porQueNaoVoltarOPrograma(hoje: Estado, c: Estado): string | null {
  if (hoje.sessaoAtual) return 'Termine o treino aberto antes.';
  const la = localDoPrograma(c);
  const mesmo =
    mesmoConteudo(hoje.triagem, c.triagem) &&
    mesmoConteudo(hoje.nivel, c.nivel) &&
    mesmoConteudo(hoje.restricoes ?? SEM_RESTRICOES, c.restricoes ?? SEM_RESTRICOES) &&
    mesmoConteudo(hoje.locais?.find((l) => l.id === la?.id)?.inventario, la?.inventario);
  return mesmo ? null : 'Suas respostas ou o equipamento mudaram depois dele.';
}
const SEM_RESTRICOES = { evitarExercicios: [], evitarEquipamentos: [] };

/** Volta só o programa e a rotina dele. Os treinos feitos e o resto do cadastro ficam como estão hoje. */
export function comProgramaDeAntes(hoje: Estado, c: Estado): Estado {
  if (!c.programa || porQueNaoVoltarOPrograma(hoje, c)) return hoje;
  return { ...hoje, programa: c.programa, treinoProprio: c.treinoProprio, rotina: rotinaDoPrograma(c), localPrincipalId: c.localPrincipalId, trocasSempre: c.trocasSempre, ajustes: undefined };
}

/**
 * A rotina que montou o programa. Quem muda a rotina em Ajustes a grava antes de "Atualizar", e a cópia traz o programa de
 * antes com a rotina de depois. Os dias são os do programa; a divisão é a que refaz as entradas dele. Os minutos de antes
 * não estão em lugar nenhum: se foram eles que mudaram, a tela do programa segue oferecendo "Atualizar".
 */
function rotinaDoPrograma(c: Estado): Estado['rotina'] {
  const p = c.programa!.programa;
  if (!c.rotina) return undefined;
  // o treino que a pessoa trouxe não sai da rotina, e pode ter 1 ou 7 dias
  if (c.treinoProprio) return c.rotina;
  const { divisao, ...resto } = c.rotina;
  const base = { ...resto, diasSemana: Math.min(6, Math.max(2, p.dias.length)) as typeof resto.diasSemana };
  const candidatas = [...(divisao ? [{ ...base, divisao }] : []), base, { ...base, divisao: p.divisaoId }];
  const inventario = localDoPrograma(c)?.inventario;
  return (
    candidatas.find((rotina) => {
      const perfil = perfilDe({ ...c, rotina });
      return perfil && inventario && hashDasEntradas(perfil, inventario) === p.entradasHash;
    }) ?? (divisao ? { ...base, divisao: p.divisaoId ?? divisao } : base)
  );
}

const fimDe = (s: Estado['historico'][number]) => Date.parse(s.fim ?? s.inicio);

/**
 * Volta a cópia inteira, com os treinos feitos depois dela. O mesmo treino nas duas vale na forma mais nova (ele pode ter
 * sido reaberto), e treino encerrado por sinal de alerta nunca sai. Se as respostas de saúde discordam, valem as mais
 * cautelosas; se elas não são as da cópia, o programa dela não serve e é montado de novo.
 */
export function comCopiaDeAntes(hoje: Estado, c: CopiaLegivel, agora: string): Estado {
  const treinos = new Map(c.estado.historico.map((s) => [s.id, s]));
  for (const s of hoje.historico) {
    const daCopia = treinos.get(s.id);
    // a cópia do dado que o app não lia só diz quando ele foi posto de lado, e não de quando ele é
    const entra = daCopia ? fimDe(s) >= fimDe(daCopia) : c.motivo === 'ilegivel' || s.encerradaPorAlerta || fimDe(s) >= Date.parse(c.em);
    if (entra) treinos.set(s.id, s);
  }
  const historico = [...treinos.values()].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const { sessaoAtual, ...copia } = c.estado;
  const aberto = sessaoAtual && !historico.some((s) => s.id === sessaoAtual.id) ? { sessaoAtual } : {};
  const respostas = { ...copia.respostas, ...hoje.respostas };
  const avaliado = [copia.respostas?.alertaAvaliadoEm, hoje.respostas?.alertaAvaliadoEm].flatMap((d) => (d ? [d] : [])).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  if (avaliado) respostas.alertaAvaliadoEm = avaliado;
  const volta: Estado = { ...copia, historico, ...aberto, ...(Object.keys(respostas).length ? { respostas } : {}) };
  if (!hoje.triagem || !copia.triagem) return hoje.triagem ? semProgramaDaCopia(volta, hoje.triagem, agora) : volta;
  const triagem = triagemMaisCautelosa(copia.triagem, hoje.triagem);
  return mesmoConteudo(avaliarTriagem(triagem), avaliarTriagem(copia.triagem)) ? { ...volta, triagem } : semProgramaDaCopia(volta, triagem, agora);
}
/** O treino aberto da cópia é do programa que sai: ele não volta. */
const semProgramaDaCopia = (e: Estado, triagem: NonNullable<Estado['triagem']>, agora: string) =>
  comProgramaNovo({ ...e, triagem, sessaoAtual: undefined, programa: undefined }, agora, true);
