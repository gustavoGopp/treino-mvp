import { useEffect, useRef, useState } from 'react';
import { POR_ID } from '../../domain/biblioteca';
import { temCartao } from './CartaoTexto';
import { Miniatura, MiniaturaVazia } from './Miniatura';

/** A miniatura de um exercício pelo id dele: o desenho ou, se não houver animação, o aviso de guia em texto. */
export const MiniaturaDe = ({ exId }: { exId: string }) => {
  const animacaoId = POR_ID[exId]?.animacaoId;
  return animacaoId ? <Miniatura animacaoId={animacaoId} /> : <MiniaturaVazia temTexto={temCartao(exId)} />;
};

/** A miniatura só quando a linha chega perto da tela: numa lista longa, cada uma é uma imagem ou um desenho do motor. */
export function MiniaturaAoChegar({ exId }: { exId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [perto, setPerto] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (perto || !ref.current) return;
    const o = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setPerto(true), { rootMargin: '300px' });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [perto]);
  return perto ? <MiniaturaDe exId={exId} /> : <div ref={ref} className="miniatura" aria-hidden="true" />;
}
