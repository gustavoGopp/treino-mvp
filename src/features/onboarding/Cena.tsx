import { useEffect, useRef } from 'react';
import { semMovimento } from '../app/palco';

// A pessoa em 3D da abertura e do cadastro: uma folha de quadros por cena (public/abertura/), desenhada num <canvas>, sem o
// motor 3D, que custaria 1,2 MB antes da primeira pergunta. O desenho é enfeite: quem usa leitor de tela não perde nada, e
// sem rede na 1ª visita o palco fica só com a luz. Como as folhas foram feitas: docs/revisoes/abertura/README.md.

/** largura e altura de um quadro, quantos quadros e quantos por linha */
const FOLHAS = {
  hero: [780, 1080, 24, 4],
  remada: [620, 596, 20, 4],
  ombro: [440, 588, 20, 4],
  academia: [560, 478, 15, 4],
  condominio: [560, 766, 15, 4],
  casa: [420, 648, 15, 4],
  corpo: [560, 288, 15, 4],
} as const;
export type NomeCena = keyof typeof FOLHAS;
type Imagem = NomeCena | 'elenco' | 'liso-f' | 'liso-t' | 'claro-f' | 'claro-t';

export const arquivo = (nome: string) => `/abertura/${nome}.webp`;
const guardadas: Partial<Record<Imagem, HTMLImageElement>> = {};
const ESPERA = 10_000;
function imagem(nome: Imagem) {
  let img = guardadas[nome];
  if (!img) {
    img = guardadas[nome] = new Image();
    // não baixou: tenta de novo daqui a 10 s, e não a cada quadro
    img.onerror = () => setTimeout(() => delete guardadas[nome], ESPERA);
    img.src = arquivo(nome);
  }
  return img;
}
/** A imagem pronta para desenhar, ou nada enquanto ela não chega. */
export const pronta = (nome: Imagem) => {
  const img = imagem(nome);
  return img.complete && img.naturalWidth ? img : null;
};
/** Pede antes as imagens do passo seguinte. */
export const pedirImagens = (nomes: readonly Imagem[]) => nomes.forEach(imagem);

const VOLTA = 3600;
const suave = (x: number) => x * x * (3 - 2 * x);
/** Onde o movimento está (0 a 1) no instante `t`: sobe, segura, desce, segura. */
export function ondeEsta(t: number) {
  const x = (t % VOLTA) / VOLTA;
  return x < 0.08 ? 0 : x < 0.42 ? suave((x - 0.08) / 0.34) : x < 0.5 ? 1 : x < 0.92 ? 1 - suave((x - 0.5) / 0.42) : 0;
}

/** Um quadro da folha no retângulo dado. A beirada de 1 a 2 px do quadro fica de fora: é do vizinho. */
export function quadro(g: CanvasRenderingContext2D, nome: NomeCena, p: number, x: number, y: number, escala: number) {
  const img = pronta(nome);
  if (!img) return;
  const [l, a, n, colunas] = FOLHAS[nome];
  const k = Math.round(p * (n - 1));
  g.drawImage(img, (k % colunas) * l + 1, Math.floor(k / colunas) * a + 2, l - 2, a - 4, x, y, l * escala, a * escala);
}
export const medidas = (nome: NomeCena) => FOLHAS[nome];

type Desenho = {
  /** o que muda o desenho: enquanto a chave é a mesma, nada é redesenhado (bateria) */
  chave: (t: number) => string;
  desenhar: (g: CanvasRenderingContext2D, largura: number, altura: number, t: number) => void;
};
/** Um <canvas> do tamanho do lugar dele, redesenhado só quando o desenho muda. */
export function Tela({ chave, desenhar, className }: Desenho & { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const atual = useRef<Desenho>({ chave, desenhar });
  useEffect(() => {
    atual.current = { chave, desenhar };
  });
  useEffect(() => {
    let pedido = 0;
    let antes = '';
    const passo = (t: number) => {
      pedido = requestAnimationFrame(passo);
      const c = ref.current;
      const g = c?.getContext('2d');
      if (!c || !g || !c.clientWidth || !c.clientHeight) return;
      const r = Math.min(window.devicePixelRatio || 1, 2);
      const [l, a] = [Math.round(c.clientWidth * r), Math.round(c.clientHeight * r)];
      const agora = `${l} ${a} ${atual.current.chave(t)}`;
      if (agora === antes) return;
      antes = agora;
      c.width = l;
      c.height = a;
      g.imageSmoothingQuality = 'high';
      atual.current.desenhar(g, l, a, t);
    };
    pedido = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(pedido);
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** Uma cena em movimento. Sem `nome`, a silhueta de quem ainda vai escolher. */
export function Cena({ nome, parada = false }: { nome?: NomeCena; parada?: boolean }) {
  const para = parada || semMovimento();
  const onde = (t: number) => (para ? 0.5 : ondeEsta(t));
  return (
    <Tela
      chave={(t) => (nome ? `${nome} ${!!pronta(nome)} ${Math.round(onde(t) * (FOLHAS[nome][2] - 1))}` : `vazia ${!!pronta('liso-f')}`)}
      desenhar={(g, l, a, t) => {
        if (!nome) {
          const img = pronta('liso-f');
          if (!img) return;
          const s = (a * 0.94) / 1080;
          g.globalAlpha = 0.35;
          g.filter = 'brightness(.35)';
          g.drawImage(img, l / 2 - 320 * s, a * 0.97 - 1165 * s, 640 * s, 1200 * s);
          return;
        }
        const [ql, qa] = FOLHAS[nome];
        // a da abertura enche a largura; as outras cabem inteiras, com os pés no chão do palco
        const s = nome === 'hero' ? Math.max((l * 1.04) / ql, (a * 0.86) / qa) : Math.min((l * (nome === 'remada' ? 1 : 0.94)) / ql, (a / qa) * (nome === 'corpo' ? 0.96 : 1));
        quadro(g, nome, onde(t), (l - ql * s) / 2, nome === 'hero' ? a * 0.075 : a - qa * s, s);
      }}
    />
  );
}
