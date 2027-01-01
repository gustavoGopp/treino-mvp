import type { CopiaLegivel } from '../../storage/lerCopias';
import { localDoPrograma, type Estado } from '../../storage/esquema';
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
  return { ...hoje, programa: c.programa, rotina: c.rotina, localPrincipalId: c.localPrincipalId, trocasSempre: c.trocasSempre, ajustes: undefined };
}

/**
 * Volta a cópia inteira, com os treinos feitos depois dela. As respostas de saúde são as de hoje: se mudaram, o programa da
 * cópia não serve e é montado de novo.
 */
export function comCopiaDeAntes(hoje: Estado, c: CopiaLegivel, agora: string): Estado {
  const tem = new Set(c.estado.historico.map((s) => s.id));
  // a data da cópia do dado ilegível é só a de quando ele foi posto de lado
  const depois = hoje.historico.filter((s) => !tem.has(s.id) && (c.motivo === 'ilegivel' || Date.parse(s.fim ?? s.inicio) >= Date.parse(c.em)));
  const historico = [...c.estado.historico, ...depois].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const { sessaoAtual, ...copia } = c.estado;
  const aberto = sessaoAtual && !historico.some((s) => s.id === sessaoAtual.id) ? { sessaoAtual } : {};
  const respostas = { ...copia.respostas, ...hoje.respostas };
  const volta: Estado = { ...copia, historico, ...aberto, ...(Object.keys(respostas).length ? { respostas } : {}) };
  if (!hoje.triagem || mesmoConteudo(hoje.triagem, c.estado.triagem)) return volta;
  // o treino aberto da cópia é do programa que sai: ele não volta
  return comProgramaNovo({ ...volta, triagem: hoje.triagem, sessaoAtual: undefined, programa: undefined }, agora, true);
}
