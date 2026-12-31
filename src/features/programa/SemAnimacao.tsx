import type { Exercicio, Musculo } from '../../domain/biblioteca';
import { NOME_MUSCULO } from '../../domain/gerador';
import { CartaoTexto, temCartao } from './CartaoTexto';
import { MiniaturaVazia } from './Miniatura';

const musculos = (ms: readonly Musculo[]) => ms.map((m) => NOME_MUSCULO[m]).join(', ');

// O que a lista e a folha do programa mostram de um exercício sem animação aprovada. Fica fora do pacote inicial
// (31/12/2026): desde 22/11/2026 os 171 têm animação, e a lista dos arquivos de texto pesava 4 kB em toda abertura.

export const QuadroSemAnimacao = ({ exId }: { exId: string }) => <MiniaturaVazia temTexto={temCartao(exId)} />;

export function GuiaSemAnimacao({ exId, ex }: { exId: string; ex: Exercicio | undefined }) {
  if (temCartao(exId) || !ex) return <CartaoTexto exId={exId} />;
  return (
    <p>
      Sem guia ainda. Trabalha {musculos(ex.musculos.primarios)}
      {ex.musculos.secundarios.length ? `; também ${musculos(ex.musculos.secundarios)}` : ''}. Se não conhece o exercício, prefira uma
      alternativa com guia.
    </p>
  );
}
