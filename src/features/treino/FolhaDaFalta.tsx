import { useState } from 'react';
import { POR_ID } from '../../domain/biblioteca';
import { opcoesDeFalta, type OpcaoDeFalta } from '../../domain/locais/opcoes-de-falta';
import { localPorId, type Estado } from '../../storage/esquema';
import { agoraIso, fusoDoAparelho, useApp } from '../app/estado';
import { Folha } from '../app/Folha';
import { desfazerFalta, marcarFalta, mudancas, saiDoTreino } from './faltas';

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/**
 * "Não tem nesta academia" (local.treino-do-dia; pedido do Gustavo, 01/01/2027): a pessoa diz o que falta, vê o que muda em
 * todos os treinos e ajusta com um toque. Só trocam os exercícios que dependem do que falta, e só neste local.
 */
export function FolhaDaFalta({ exId, localId, aoFechar, aoAjustar }: { exId: string; localId: string; aoFechar: () => void; aoAjustar: (voltar: (e: Estado) => Estado, antes: Estado, depois: Estado) => void }) {
  const { estado, atualizar } = useApp();
  const local = localPorId(estado, localId)!;
  const opcoes = opcoesDeFalta(exId, local.inventario, local.faltam);
  const [escolhida, setEscolhida] = useState<OpcaoDeFalta | undefined>(opcoes.length === 1 ? opcoes[0] : undefined);
  const nome = POR_ID[exId]!.nome;
  if (!escolhida)
    return (
      <Folha titulo="O que não tem aqui?" aoFechar={aoFechar}>
        <div className="pilha">
          {opcoes.map((o) => (
            <button key={o.falta} type="button" className="acao-larga" onClick={() => setEscolhida(o)}>
              {o.nome}
            </button>
          ))}
        </div>
      </Folha>
    );
  const marcar = (e: Estado) => marcarFalta(e, localId, escolhida.falta, fusoDoAparelho(), exId);
  const depois = marcar(estado);
  const lista = mudancas(estado, depois, localId, agoraIso(), fusoDoAparelho());
  const sai = saiDoTreino(depois, localId, exId);
  return (
    <Folha titulo={`Sem ${minuscula(escolhida.nome)}`} aoFechar={aoFechar}>
      {lista.length > 0 && (
        <ul className="lista o-que-muda" aria-label="O que muda nos treinos">
          {lista.map((m) => (
            <li key={m.dia + m.sai}>
              <b>{m.dia}:</b> {minuscula(m.sai)} {m.entra ? `vira ${minuscula(m.entra)}` : 'sai, sem substituto aqui'}.
            </li>
          ))}
        </ul>
      )}
      {!sai && <p>{nome} continua no treino: dá para fazer com o que sobra.</p>}
      {/* posto só hoje, ele não está na lista dos treinos do programa */}
      {sai && !lista.some((m) => m.sai === nome) && <p>No treino de hoje, {minuscula(nome)} sai.</p>}
      {(estado.locais?.length ?? 0) > 1 && <p className="ajuda">Só em {local.nome}.</p>}
      <button
        type="button"
        className="btn"
        onClick={() => {
          atualizar(marcar);
          aoAjustar((e) => desfazerFalta(e, estado, localId), estado, depois);
        }}
      >
        {lista.length || sai ? 'Ajustar os treinos' : 'Marcar que não tem'}
      </button>
      {opcoes.length > 1 && (
        <button type="button" className="btn sec" onClick={() => setEscolhida(undefined)}>
          É outro aparelho
        </button>
      )}
    </Folha>
  );
}
