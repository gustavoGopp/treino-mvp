import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { POR_ID, type Musculo } from '../../domain/biblioteca';
import { apagarLocal, gravarLocal, lerLocal, LOCAL } from './local';

// A cor é do grupo muscular (decisão do Gustavo, 31/12/2026). Os valores de cada grupo estão em src/styles.css, pelo
// atributo data-cor; aqui só se decide o grupo. A cor nunca é o único sinal: o nome do exercício ou do grupo vai junto.
export type Cor = 'peito' | 'costas' | 'ombros' | 'bracos' | 'quad' | 'post' | 'glut' | 'pant' | 'abd';
export const DO_MUSCULO: Record<Musculo, Cor> = {
  peito: 'peito',
  costas: 'costas',
  ombro_anterior: 'ombros',
  ombro_lateral: 'ombros',
  ombro_posterior: 'ombros',
  biceps: 'bracos',
  triceps: 'bracos',
  quadriceps: 'quad',
  adutores: 'glut',
  posteriores: 'post',
  gluteos: 'glut',
  panturrilha: 'pant',
  abdomen: 'abd',
};
export const NOME_DA_COR: Record<Cor, string> = { peito: 'Peito', costas: 'Costas', ombros: 'Ombros', bracos: 'Braços', quad: 'Quadríceps', post: 'Posterior', glut: 'Glúteos', pant: 'Panturrilha', abd: 'Abdômen' };
/** A cor de um exercício: a do primeiro músculo principal dele. */
export const corDo = (exId: string | undefined): Cor => DO_MUSCULO[(exId && POR_ID[exId]?.musculos.primarios[0]) || 'peito'];

// As cores da tela: claras, escuras ou as do celular. Preferência deste aparelho, fora dos dados de treino.
export type Tema = 'light' | 'dark' | '';
const ouvintes = new Set<() => void>();
const lerTema = (): Tema => (lerLocal(LOCAL.tema) === 'dark' ? 'dark' : lerLocal(LOCAL.tema) === 'light' ? 'light' : '');
export function aplicarTema() {
  const t = lerTema();
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  ouvintes.forEach((f) => f());
}
export function definirTema(t: Tema) {
  if (t) gravarLocal(LOCAL.tema, t);
  else apagarLocal(LOCAL.tema);
  aplicarTema();
}
export const useTema = () => useSyncExternalStore((f) => (ouvintes.add(f), () => ouvintes.delete(f)), lerTema, lerTema);

/**
 * A faixa do relógio do celular acompanha a cor do alto da tela. `quando` muda com a tela ou com o exercício; a cor sai do
 * próprio elemento (a variável --topo do CSS), e ao sair volta o fundo comum.
 */
export function useCorDoTopo(seletor: string, quando: string) {
  const tema = useTema();
  useEffect(() => {
    const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
    const pintar = (e: Element | null) => {
      const cor = e && getComputedStyle(e).getPropertyValue('--topo').trim();
      if (cor) for (const m of metas) m.content = cor;
    };
    pintar(document.querySelector(seletor));
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const mudou = () => pintar(document.querySelector(seletor));
    mq?.addEventListener?.('change', mudou);
    return () => {
      mq?.removeEventListener?.('change', mudou);
      pintar(document.documentElement);
    };
  }, [seletor, quando, tema]);
}

/** A cor do músculo na tela inteira. Vai no <body> porque as folhas abrem fora da árvore da tela. */
export function useCorDaTela(cor: Cor | undefined) {
  useLayoutEffect(() => {
    if (!cor) return;
    document.body.dataset.cor = cor;
    return () => void delete document.body.dataset.cor;
  }, [cor]);
}
