import { useId } from 'react';
import type { ExercicioPrescrito } from '../../domain/gerador';
import { metaPorExtenso } from '../../domain/numero';
import { RIR } from '../../domain/regras';

const NOTAS = [0, 1, 2, 3, 4] as const;
export type Pergunta = { /** O exercício, pelo lugar na lista do treino. */ k: number; /** A série dele. */ n: number; x: ExercicioPrescrito; rir: number | undefined };

/**
 * "Quantas ainda conseguiria?", no descanso, depois de "Fiz a série" (registro.treino-feito). Vale para a última
 * série feita; na dupla, para a de cada um. Em branco também serve: o app mantém o peso. Tocar de novo na marcada limpa.
 */
export function PerguntaReserva({ perguntas, comAjuda, aoResponder }: { perguntas: Pergunta[]; comAjuda: boolean; aoResponder: (p: Pergunta, rir: number | undefined) => void }) {
  const uid = useId();
  if (!perguntas.length) return null;
  const varias = perguntas.length > 1;
  const notas = (p: Pergunta) => (
    <div className="reserva-notas">
      {NOTAS.map((n) => {
        // a reserva pedida hoje vai no nome do botão para o leitor de tela; à vista, ela está na meta da série
        const naMeta = n >= p.x.rir[0] && (n <= p.x.rir[1] || (n === RIR.registroMax && p.x.rir[1] >= RIR.registroMax));
        return (
          <label key={n} className="chip-valor">
            <input type="radio" name={`${uid}-${p.k}`} checked={p.rir === n} onChange={() => aoResponder(p, n)} onClick={() => p.rir === n && aoResponder(p, undefined)} aria-describedby={naMeta ? `${uid}-meta-${p.k}` : undefined} />
            <span>
              {n}
              {n === RIR.registroMax && (
                <>
                  <span className="sr"> ou mais</span>
                  <span aria-hidden="true">+</span>
                </>
              )}
            </span>
          </label>
        );
      })}
      <span className="sr" id={`${uid}-meta-${p.k}`}>
        meta de hoje: {metaPorExtenso(p.x.rir)}
      </span>
    </div>
  );
  return (
    <fieldset className="reserva">
      <legend>Quantas ainda conseguiria?</legend>
      {comAjuda && <p className="ajuda">Se daria para fazer mais 2, toque em 2. Não sabe? Deixe em branco.</p>}
      {perguntas.map((p) =>
        varias ? (
          <div key={p.k} className="reserva-de" role="group" aria-label={p.x.nome}>
            <span>{p.x.nome}</span>
            {notas(p)}
          </div>
        ) : (
          <div key={p.k}>{notas(p)}</div>
        ),
      )}
    </fieldset>
  );
}
