import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

// O palco do começo do app (aprovado pelo Gustavo em 01/01/2027; docs/revisoes/abertura/README.md): a abertura e o cadastro
// são escuros nas duas cores da tela, e o fim do cadastro é verde. A marca vai no <html> (data-palco; src/styles.css), para
// as folhas, que abrem fora da árvore da tela, e o fundo da página acompanharem.
export const semMovimento = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export type Palco = 'noite' | 'dia' | undefined;

/** A cor de cada endereço. A abertura ("/") fica de fora: quem já tem programa passa por ela sem ver, e não deve ver o escuro. */
export function palcoDaRota(caminho: string, busca: string): Palco {
  const de = new URLSearchParams(busca).get('de');
  if (caminho === '/pronto') return 'dia';
  if (caminho === '/locais/novo' || caminho === '/trazer') return de === 'cadastro' ? 'noite' : undefined;
  if (/^\/comecar\/(triagem|nivel|inventario)$/.test(caminho) || (caminho === '/comecar/rotina' && de !== 'dados')) return 'noite';
  return undefined;
}

export function usePalco(palco: Palco) {
  useLayoutEffect(() => {
    if (!palco) return;
    const raiz = document.documentElement;
    const faixa = () => {
      const cor = getComputedStyle(raiz).getPropertyValue('--fundo').trim();
      if (cor) for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = cor;
    };
    raiz.dataset.palco = palco;
    faixa();
    return () => {
      delete raiz.dataset.palco;
      faixa();
    };
  }, [palco]);
}

/** Vale pela rota, e não pela tela: entre um passo e outro, enquanto o pedaço do próximo chega, o fundo não pisca. */
export function PalcoDaRota() {
  const { pathname, search } = useLocation();
  usePalco(palcoDaRota(pathname, search));
  return null;
}
