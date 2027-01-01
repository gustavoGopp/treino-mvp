import type { Motivo } from '../../storage/copias';
import type { CopiaLegivel } from '../../storage/lerCopias';
import type { Estado } from '../../storage/esquema';
import { dataCurta } from '../app/local';
import { Folha } from '../app/Folha';
import { porQueNaoVoltarOPrograma } from './voltar';

const ANTES_DE: Record<Motivo, string> = {
  programa: 'Programa de antes',
  troca: 'Antes de trocar os dados',
  versao: 'Antes de o app atualizar',
  ilegivel: 'Dados que o app não conseguia ler',
};
const quando = (iso: string) => `${dataCurta(iso)}, ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

/** As cópias automáticas deste aparelho, da mais nova à mais velha, e o botão de voltar a cada uma. */
export function ComoEstava({ copias, estado, treinos, aoVoltar, aoFechar }: { copias: CopiaLegivel[]; estado: Estado; treinos: (e: Estado) => string; aoVoltar: (c: CopiaLegivel) => void; aoFechar: () => void }) {
  return (
    <Folha titulo="Voltar a como estava" aoFechar={aoFechar}>
      {estado.sessaoAtual && <p>Termine o treino aberto antes.</p>}
      <ul className="lista-copias">
        {copias.map((c, i) => {
          const soPrograma = c.motivo === 'programa';
          const nao = estado.sessaoAtual ? null : soPrograma ? porQueNaoVoltarOPrograma(estado, c.estado) : null;
          const r = c.estado.programa?.programa;
          return (
            <li key={`${c.em}-${c.motivo}`}>
              <p id={`copia-${i}`}>
                <b>{ANTES_DE[c.motivo]}</b>
                <small>
                  {c.motivo === 'ilegivel' ? '' : `${quando(c.em)} · `}
                  {soPrograma && r ? `${r.divisao}, ${r.dias.length} dias` : treinos(c.estado)}
                </small>
                {nao && <small>{nao}</small>}
              </p>
              {!nao && (
                <button type="button" className="btn sec pequeno" aria-describedby={`copia-${i}`} disabled={!!estado.sessaoAtual} onClick={() => aoVoltar(c)}>
                  {soPrograma ? 'Voltar a este programa' : 'Voltar a esta cópia'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {copias.some((c) => c.motivo !== 'programa') && <p className="ajuda">Os treinos feitos depois da cópia ficam. Se as respostas de saúde não forem as mesmas, valem as mais cautelosas.</p>}
    </Folha>
  );
}
