import { Link } from 'react-router-dom';
import type { ResumoDaSemana } from '../../domain/acompanhamento/semana';
import { Icone } from '../app/icones';

// A faixa da semana no início. Fica fora de Semana.tsx porque aquela tela, com o desenho do corpo, só baixa quando se abre.

/**
 * Os treinos da semana, um a um ("Corpo todo A: feito; …"), só para leitores de tela. Na tela eram quadradinhos, que
 * repetiam o "X de Y" escrito ao lado (régua cara-humana, cortes aprovados pelo Gustavo em 22/11/2026).
 */
export function Pontos({ r }: { r: ResumoDaSemana }) {
  return <span className="sr">{r.treinos.map((t) => `${t.nome}: ${t.feito ? 'feito' : 'a fazer'}`).join('; ')}</span>;
}

/** A faixa curta no "Seu treino", em 1 linha: as bolinhas e "X de Y"; um toque abre a tela completa (lote 4). */
export function FaixaSemana({ r }: { r: ResumoDaSemana }) {
  return (
    <Link className="faixa-semana" to="/semana">
      <b>A sua semana</b>
      <Pontos r={r} />
      <span className="fs-num">
        {r.feitos} de {r.planejados}
      </span>
      <span className="seta" aria-hidden="true">
        <Icone nome="chevron-right" />
      </span>
    </Link>
  );
}
