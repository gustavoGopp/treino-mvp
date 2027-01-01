import { memo, useEffect, useId, useRef, useState } from 'react';
import type { Musculo } from '../../domain/biblioteca';
import { DO_MUSCULO } from '../app/cor';
import desenho from './corpo.json';

// O corpo que enche de cor a cada série (visual novo, parte B). O desenho sai pronto do motor do Boneco, parado
// (scripts/design/corpo-da-semana.ts). É um resumo para os olhos: os mesmos números estão escritos nos botões de músculo.
export type Nivel = Partial<Record<Musculo, number>>;
type Parte = { c: string; d: string; m?: Musculo };
const CORPO = desenho as Record<'frontal' | 'posterior', Parte[]>;
const DURACAO_MS = 800;

const Partes = memo(function Partes({ vista, uid, escolhido, aoEscolher }: { vista: 'frontal' | 'posterior'; uid: string; escolhido?: Musculo; aoEscolher?: (m: Musculo) => void }) {
  return CORPO[vista].map((p, i) =>
    p.m ? (
      <path key={i} d={p.d} className={`c-m${escolhido === p.m ? ' on' : ''}`} fill={`url(#${uid}${p.m})`} onClick={aoEscolher && (() => aoEscolher(p.m!))} />
    ) : (
      <path key={i} d={p.d} className={`c-${p.c}`} />
    ),
  );
});

/** Um corpo, de frente ou de costas; `nivel` diz quanto cada músculo está cheio, de 0 a 1. */
export function Corpo({ vista, nivel, escolhido, aoEscolher }: { vista: 'frontal' | 'posterior'; nivel: Nivel; escolhido?: Musculo; aoEscolher?: (m: Musculo) => void }) {
  const uid = useId().replace(/[^\w-]/g, '');
  const musculos = [...new Set(CORPO[vista].flatMap((p) => p.m ?? []))];
  return (
    <svg className={`corpo-semana${escolhido ? ' com-foco' : ''}`} viewBox="-52 -190 104 196" aria-hidden="true">
      <defs>
        {musculos.map((m) => (
          <linearGradient key={m} id={uid + m} x1="0" y1="1" x2="0" y2="0" data-cor={DO_MUSCULO[m]}>
            <stop className="cheio" offset={nivel[m] ?? 0} />
            <stop className="vazio" offset={nivel[m] ?? 0} />
          </linearGradient>
        ))}
      </defs>
      <Partes vista={vista} uid={uid} escolhido={escolhido} aoEscolher={aoEscolher} />
    </svg>
  );
}

const reduz = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** O nível sobe (ou desce) até o novo valor, como a cor do descanso. Sem movimento para quem pediu menos movimento. */
export function useNivelAnimado(alvo: Nivel): Nivel {
  const chave = JSON.stringify(alvo);
  const [nivel, setNivel] = useState<Nivel>(() => (reduz() ? alvo : {}));
  const atual = useRef(nivel);
  useEffect(() => {
    const fim: Nivel = JSON.parse(chave);
    const de = atual.current;
    const musculos = [...new Set([...Object.keys(de), ...Object.keys(fim)])] as Musculo[];
    let quadro = 0;
    let comeco: number | undefined;
    const passo = (agora: number) => {
      comeco ??= agora;
      const p = reduz() ? 1 : Math.min(1, (agora - comeco) / DURACAO_MS);
      const z = 1 - (1 - p) ** 3;
      atual.current = Object.fromEntries(musculos.map((m) => [m, (de[m] ?? 0) + ((fim[m] ?? 0) - (de[m] ?? 0)) * z]));
      setNivel(atual.current);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [chave]);
  return nivel;
}
