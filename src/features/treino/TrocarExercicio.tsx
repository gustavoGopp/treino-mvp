import { useState } from 'react';
import { Link } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import { ALTERNATIVAS_A_MOSTRA } from '../../domain/gerador';
import { corDo } from '../app/cor';
import { Icone } from '../app/icones';
import { Miniatura, MiniaturaVazia } from '../programa/Miniatura';
import { equivalentes, Preferencias } from '../programa/Prefiro';
import { temCartao } from '../programa/CartaoTexto';

export const MiniaturaDe = ({ exId }: { exId: string }) => {
  const animacaoId = POR_ID[exId]?.animacaoId;
  return animacaoId ? <Miniatura animacaoId={animacaoId} /> : <MiniaturaVazia temTexto={temCartao(exId)} />;
};

/**
 * "Trocar por": as alternativas do gerador (só o que dá para fazer com o equipamento do local), para hoje ou para sempre.
 * É a mesma lista antes do treino (na folha do exercício) e no meio dele.
 */
export function TrocarExercicio({
  alternativas,
  semAsDeHoje,
  aoTrocar,
  podeSempre,
  guiaDe,
  atual,
  funcao,
  preferidos,
  aoPreferir,
}: {
  alternativas: string[];
  /** Havia alternativas, e todas foram encerradas hoje por segurança. */
  semAsDeHoje?: boolean;
  aoTrocar: (id: string, sempre: boolean) => void;
  /** "Sempre" faz efeito com esta alternativa? (acoes.ts: trocaNosProximos) */
  podeSempre: (id: string) => boolean;
  /** O guia da alternativa, para ver o movimento antes de trocar. */
  guiaDe?: (id: string) => string | undefined;
  atual: string;
  funcao?: string;
  preferidos?: Record<string, string>;
  aoPreferir: (funcao: string, id: string) => void;
}) {
  const [sempre, setSempre] = useState(false);
  if (!alternativas.length) return <p className="ajuda">{semAsDeHoje ? 'Não sobrou alternativa para hoje. Siga para o próximo.' : 'Este exercício não tem alternativa com o seu equipamento.'}</p>;
  const comSempre = alternativas.filter(podeSempre);
  const naLista = sempre ? comSempre : alternativas;
  const guia = (id: string) => guiaDe?.(id);
  const opcao = (id: string) => (
    <li key={id} data-cor={corDo(id)}>
      <button type="button" onClick={() => aoTrocar(id, sempre)}>
        <MiniaturaDe exId={id} />
        <b>{POR_ID[id]?.nome}</b>
      </button>
      {guia(id) && (
        <Link className="iconbtn" aria-label={`Ver como fazer ${POR_ID[id]?.nome.toLowerCase()}`} to={guia(id)!}>
          <Icone nome="play" />
        </Link>
      )}
    </li>
  );
  const resto = naLista.slice(ALTERNATIVAS_A_MOSTRA);
  return (
    <section className="trocar" aria-label="Trocar exercício">
      {comSempre.length > 0 && (
        <div className="so-hoje-sempre" role="group" aria-label="Por quanto tempo">
          <button type="button" aria-pressed={!sempre} onClick={() => setSempre(false)}>
            Só hoje
          </button>
          <button type="button" aria-pressed={sempre} onClick={() => setSempre(true)}>
            Sempre
          </button>
        </div>
      )}
      <ul className="opcoes-de-troca">{naLista.slice(0, ALTERNATIVAS_A_MOSTRA).map(opcao)}</ul>
      {resto.length > 0 && (
        <details className="ver-mais">
          <summary>Ver mais {resto.length === 1 ? '1 opção' : `${resto.length} opções`}</summary>
          <ul className="opcoes-de-troca">{resto.map(opcao)}</ul>
        </details>
      )}
      {equivalentes(funcao, atual, alternativas).length > 1 && (
        <details className="ver-mais">
          <summary>Dizer qual você prefere</summary>
          <Preferencias funcao={funcao} atual={atual} alternativas={alternativas} preferidos={preferidos} aoPreferir={aoPreferir} />
        </details>
      )}
    </section>
  );
}
