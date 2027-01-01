import { comHalterMaisPesado } from '../../domain/taxonomia/equipamentos';
import type { Sessao } from '../../domain/sessao';
import { comInventario, localDoPrograma, localPorId, programaDe, type Estado } from '../../storage/esquema';
import { comTrocas, trocaEmVigor, trocarSempre } from './acoes';

// As ações que só a folha do exercício e a tela do treino usam: ficam fora do pacote da 1ª tela.

/** "Meus pesos são outros": grava o halter mais pesado no local do treino (o do programa, se a sessão não diz). */
export function corrigirHalterMaisPesado(e: Estado, s: Pick<Sessao, 'localId'> | undefined, maxKg: number): Estado {
  const local = localPorId(e, s?.localId) ?? localDoPrograma(e);
  return local ? comInventario(e, local.id, comHalterMaisPesado(local.inventario, maxKg)) : e;
}

/** "Só neste treino": desfaz o "Trocar sempre" tocado neste treino, e volta a valer a troca que ele tinha encerrado. */
export function soNesteTreino(e: Estado, diaId: string, vaga: string, entra: string): Estado {
  const nova = trocaEmVigor(e, diaId, entra);
  const sai = nova?.sai ?? entra;
  const encerrada = (e.trocasSempre ?? []).filter((t) => t.diaId === diaId && t.sai === sai && t.entra === vaga && t.ate && (!nova || t.ate === nova.desde)).at(-1);
  return comTrocas(
    e,
    (e.trocasSempre ?? []).flatMap((t) => {
      if (t === nova) return [];
      if (t !== encerrada) return [t];
      const { ate: _, ...viva } = t;
      void _;
      return [viva];
    }),
  );
}

const estaNoDia = (e: Estado, diaId: string, exId: string) => !!programaDe(e)?.dias.find((d) => d.id === diaId)?.exercicios.some((x) => x.exId === exId);

/**
 * O que a tela do treino oferece a uma alternativa que entrou hoje: 'sempre' (ela já fica nos próximos), 'pode' (o toque faz
 * efeito) ou 'nao' (o programa não a oferece para esta vaga, como numa troca feita em outro local: a tela não promete).
 */
export function trocaNosProximos(e: Estado, diaId: string, vaga: string, entra: string, agora: string): 'sempre' | 'pode' | 'nao' {
  const fica = (x: Estado) => estaNoDia(x, diaId, entra) && !estaNoDia(x, diaId, vaga);
  return fica(e) ? 'sempre' : fica(trocarSempre(e, diaId, vaga, entra, agora)) ? 'pode' : 'nao';
}
