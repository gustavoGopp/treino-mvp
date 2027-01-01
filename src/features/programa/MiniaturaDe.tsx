import { POR_ID } from '../../domain/biblioteca';
import { temCartao } from './CartaoTexto';
import { Miniatura, MiniaturaVazia } from './Miniatura';

/** A miniatura de um exercício pelo id dele: o desenho ou, se não houver animação, o aviso de guia em texto. */
export const MiniaturaDe = ({ exId }: { exId: string }) => {
  const animacaoId = POR_ID[exId]?.animacaoId;
  return animacaoId ? <Miniatura animacaoId={animacaoId} /> : <MiniaturaVazia temTexto={temCartao(exId)} />;
};
