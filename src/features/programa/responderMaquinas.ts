import type { Sessao } from '../../domain/sessao';
import { sessaoEmQuilo } from '../../domain/sessao/para-quilo';
import { localDaSessao, type Estado } from '../../storage/esquema';

/** As máquinas em que o número anotado já era quilo (versão 11): converte os treinos e não pergunta de novo. */
export function responderMaquinas(e: Estado, eramQuilo: { exId: string; localId: string }[], agora: string): Estado {
  const converter = (s: Sessao) => sessaoEmQuilo(s, eramQuilo, (x) => localDaSessao(e, x));
  return { ...e, historico: e.historico.map(converter), ...(e.sessaoAtual ? { sessaoAtual: converter(e.sessaoAtual) } : {}), maquinasEmKgEm: agora };
}
