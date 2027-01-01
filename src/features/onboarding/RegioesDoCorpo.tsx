import { useEffect, useRef, useState } from 'react';
import { ARTICULACOES, type Articulacao } from '../../domain/biblioteca';
import { efeitoDaDor } from '../../domain/triagem';
import { arquivo } from './Cena';
import { Continuar } from './Etapa';
import { EFEITO_DA_DOR, NOME_ARTICULACAO } from './articulacoes';

// "Quais regiões?" (seguranca.triagem.osteoarticular): o corpo com as 7 articulações. Tocar numa aproxima o corpo e pede a
// nota da dor de hoje, de 0 a 10; a resposta afasta o corpo de novo. A lombar se vê de costas.

/** Onde cada articulação está na foto de 640 × 1200 (x, y), o lado do nome e a altura dele, em % do palco. */
const LUGAR: Record<Articulacao, { x: number; y: number; direita?: true; altura: number }> = {
  ombro: { x: 219, y: 305, altura: 18 },
  cotovelo: { x: 160, y: 478, altura: 39 },
  punho: { x: 140, y: 625, altura: 59 },
  lombar: { x: 320, y: 520, direita: true, altura: 28 },
  quadril: { x: 372, y: 592, direita: true, altura: 48 },
  joelho: { x: 372, y: 838, direita: true, altura: 70 },
  tornozelo: { x: 372, y: 1066, direita: true, altura: 90 },
};
const ZOOM = 1.9;

type Dores = Partial<Record<Articulacao, number | undefined>>;

export function RegioesDoCorpo({ dores, aoMudar, aoSeguir }: { dores: Dores; aoMudar: (d: Dores) => void; aoSeguir: () => void }) {
  const [aberta, setAberta] = useState<Articulacao | undefined>();
  const volta = useRef<ReturnType<typeof setTimeout>>(undefined);
  const painel = useRef<HTMLDivElement>(null);
  const nomes = useRef<HTMLDivElement>(null);
  const ultima = useRef<Articulacao | undefined>(undefined);
  useEffect(() => () => clearTimeout(volta.current), []);
  // o foco acompanha: entra na nota ao abrir uma região e volta ao nome dela ao fechar
  useEffect(() => {
    if (aberta) painel.current?.focus({ preventScroll: true });
    else if (ultima.current) nomes.current?.querySelector<HTMLElement>(`[data-regiao="${ultima.current}"]`)?.focus({ preventScroll: true });
    ultima.current = aberta;
  }, [aberta]);

  const abrir = (a: Articulacao | undefined) => {
    clearTimeout(volta.current);
    setAberta(a);
  };
  const dar = (nota: number) => {
    aoMudar({ ...dores, [aberta!]: nota });
    clearTimeout(volta.current);
    volta.current = setTimeout(() => setAberta(undefined), 650);
  };
  const tirar = () => {
    const resto = { ...dores };
    delete resto[aberta!];
    aoMudar(resto);
    abrir(undefined);
  };

  const marcadas = ARTICULACOES.filter((a) => a in dores);
  // uma região aberta e sem nota não some calada: ou ganha a nota, ou a pessoa volta ao corpo
  const falta = !marcadas.length || marcadas.some((a) => dores[a] === undefined) || (!!aberta && dores[aberta] === undefined);
  const p = aberta && LUGAR[aberta];
  return (
    <>
      <div className={`cena corpo-regioes${aberta ? ' perto' : ''}`}>
        <svg viewBox="-100 60 880 1120" aria-hidden="true">
          <g style={{ transform: p ? `translate(${340 - p.x * ZOOM}px,${600 - p.y * ZOOM}px) scale(${ZOOM})` : `translate(${0}px,${0}px) scale(${1})` }}>
            <image href={arquivo(aberta === 'lombar' ? 'liso-t' : 'liso-f')} width="640" height="1200" />
            {ARTICULACOES.map((a) => {
              const l = LUGAR[a];
              return (
                <g key={a} className={`${a in dores ? 'marcada' : ''}${a === aberta ? ' aberta' : ''}`}>
                  <path d={`M${l.direita ? 540 : 118} ${60 + 11.2 * l.altura}L${l.x} ${l.y}`} />
                  <circle cx={l.x} cy={l.y} r="13" />
                </g>
              );
            })}
          </g>
        </svg>
        <div ref={nomes} role="group" aria-label="Regiões">
          {ARTICULACOES.map((a) => (
            <button
              key={a}
              type="button"
              data-regiao={a}
              className={LUGAR[a].direita && 'direita'}
              style={{ '--y': `${LUGAR[a].altura}%` } as React.CSSProperties}
              aria-label={dores[a] === undefined ? undefined : `${NOME_ARTICULACAO[a]}, dor ${dores[a]}`}
              aria-pressed={a in dores}
              disabled={!!aberta}
              onClick={() => abrir(a)}
            >
              {NOME_ARTICULACAO[a]}
              {dores[a] !== undefined && (
                <b>{dores[a]}</b>
              )}
            </button>
          ))}
        </div>
      </div>
      <div ref={painel} tabIndex={-1} className="dor-da-regiao">
        {aberta ? (
          <>
            <p id="pergunta-da-dor">
              <b>
                E hoje, dói {aberta === 'lombar' ? 'na' : 'no'} {NOME_ARTICULACAO[aberta].toLowerCase()}?
              </b>{' '}
              <span>De 0 (nada) a 10 (a pior dor)</span>
            </p>
            <div className="notas-da-dor" role="group" aria-labelledby="pergunta-da-dor">
              {Array.from({ length: 11 }, (_, n) => (
                <button key={n} type="button" aria-pressed={dores[aberta] === n} onClick={() => dar(n)}>
                  {n}
                </button>
              ))}
            </div>
            <button type="button" className="btn ter" onClick={aberta in dores ? tirar : () => abrir(undefined)}>
              {aberta in dores ? 'Tirar esta região' : 'Voltar ao corpo'}
            </button>
          </>
        ) : (
          <div role="status">
            {marcadas.map((a) => (
              <p key={a}>{dores[a] === undefined ? `${NOME_ARTICULACAO[a]}: toque para dar a nota da dor de hoje.` : `${NOME_ARTICULACAO[a]}: ${EFEITO_DA_DOR[efeitoDaDor(dores[a])]}.`}</p>
            ))}
            <p className="ajuda">{marcadas.length ? 'Toque em outra região, se houver.' : 'Toque na região para dar a nota da dor de hoje.'}</p>
          </div>
        )}
      </div>
      <p className="ajuda">Dor forte, que piora ou que dura mais de 1 a 2 semanas pede avaliação profissional.</p>
      <Continuar desligado={falta} aoTocar={aoSeguir} />
    </>
  );
}
