import { useEffect, useRef } from 'react';
import { esquecerPalco, movimentoDe, oPalco } from '../../engine/tresd/palco';
import type { Estado3d, Quadro3d } from '../../engine/tresd/palco';
import type { Cabecalho3d } from '../../engine/tresd/tipos';

// O movimento em 3D dentro de uma tela do app. A tela (canvas) é uma só para o app inteiro: esta parte pede que ela venha
// para cá, diz a cada quadro o que mostrar e escreve por cima o nome do músculo, o "aqui" do erro e o ângulo. É carregada
// sob demanda (Movimento3d.tsx), com a biblioteca 3D, fora do pacote inicial.

export interface PropsPalco3d {
  animacaoId: string;
  /** O que o leitor de tela diz do desenho. */
  rotulo: string;
  /** Anda o tempo e diz o que mostrar. */
  passo: (dt: number) => Estado3d;
  aoDesenhar?: (q: Quadro3d) => void;
  aoAbrir?: (c: Cabecalho3d) => void;
  aoArrastar?: () => void;
  /** Não deu para mostrar em 3D: a tela volta ao desenho do Boneco. */
  aoFalhar: () => void;
  /** Gira com o dedo? */
  arrastar?: boolean;
  ritmo?: number;
}

/** Quanto esperar pelo corpo e pelo movimento (ms): 1,2 MB a 1 Mbit por segundo levam 10 s. */
const PRAZO = 12_000;

/** As etiquetas andam pela posição, sem passar pelo React: são refeitas a cada quadro. */
function escrever(onde: HTMLElement, q: Quadro3d) {
  const largura = onde.clientWidth;
  const vivas = new Set<string>();
  for (const e of q.etiquetas) {
    vivas.add(e.id);
    let s = onde.querySelector<HTMLElement>(`[data-etiqueta="${e.id}"]`);
    if (!s) {
      s = document.createElement('span');
      s.dataset.etiqueta = e.id;
      s.textContent = e.texto;
      s.style.background = e.cor;
      onde.append(s);
    }
    s.style.transform = `translate(${Math.min(Math.max(e.aEsquerda ? e.x - s.offsetWidth : e.x, 8), largura - s.offsetWidth - 8)}px,${Math.max(e.y, 4)}px)`;
  }
  for (const s of onde.querySelectorAll<HTMLElement>('[data-etiqueta]')) if (!vivas.has(s.dataset.etiqueta!)) s.remove();
}
function escreverAngulo(svg: SVGSVGElement, a: Quadro3d['angulo']) {
  svg.toggleAttribute('hidden', !a);
  if (!a) return;
  const [raios, arco] = svg.querySelectorAll('path');
  raios!.setAttribute('d', a.raios);
  arco!.setAttribute('d', a.arco);
  const c = svg.querySelector('circle')!;
  c.setAttribute('cx', String(a.junta[0]));
  c.setAttribute('cy', String(a.junta[1]));
  const t = svg.querySelector('text')!;
  t.setAttribute('x', String(a.numero[0]));
  t.setAttribute('y', String(a.numero[1]));
  t.setAttribute('font-size', String(a.tamanho));
  const texto = `${a.graus}°`;
  if (t.textContent !== texto) t.textContent = texto;
}

export default function Palco3d(p: PropsPalco3d) {
  const onde = useRef<HTMLSpanElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const agora = useRef(p);
  agora.current = p;
  const { animacaoId, arrastar = false, ritmo = 30 } = p;
  useEffect(() => {
    let vivo = true;
    let sair = () => {};
    let largarAviso = () => {};
    const falhou = () => vivo && agora.current.aoFalhar();
    // com a rede parada, o desenho do Boneco entra no lugar; o que estava baixando segue, e vale na próxima vez
    const prazo = setTimeout(falhou, PRAZO);
    Promise.all([oPalco(), movimentoDe(animacaoId)]).then(([palco, mov]) => {
      clearTimeout(prazo);
      if (!vivo || !onde.current) return;
      largarAviso = palco.aoPerder(() => {
        esquecerPalco();
        falhou();
      });
      agora.current.aoAbrir?.(mov.c);
      sair = palco.mostrar(onde.current, {
        mov,
        arrastar,
        ritmo,
        passo: (dt) => agora.current.passo(dt),
        aoArrastar: () => agora.current.aoArrastar?.(),
        aoDesenhar: (q) => {
          if (!onde.current) return;
          onde.current.dataset.pronto = '';
          escrever(onde.current, q);
          if (svg.current) escreverAngulo(svg.current, q.angulo);
          agora.current.aoDesenhar?.(q);
        },
      });
    }).catch(falhou);
    const lugar = onde.current;
    return () => {
      vivo = false;
      clearTimeout(prazo);
      delete lugar?.dataset.pronto;
      largarAviso();
      sair();
    };
  }, [animacaoId, arrastar, ritmo]);
  return (
    <span className="palco3d" ref={onde} role="img" aria-label={p.rotulo}>
      <svg ref={svg} className="angulo3d" aria-hidden="true">
        <path />
        <path className="arco" />
        <circle r="8" />
        <text textAnchor="middle" />
      </svg>
    </span>
  );
}
