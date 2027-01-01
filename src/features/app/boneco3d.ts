import { useSyncExternalStore } from 'react';

// A pessoa em 3D (01/01/2027; docs/animacao-3d.md) é o jeito padrão de mostrar o movimento. O desenho do motor (o
// Boneco) fica como reserva, com as mesmas abas: aparelho sem placa de vídeo, navegador antigo, modo de economia de dados
// ou arquivo que não baixou. Quem preferir o Boneco escolhe em "Meus dados" (EstiloBoneco.tsx). É uma preferência de tela
// deste aparelho: fica no localStorage, fora dos dados de treino, como o estilo do Boneco.
const CHAVE = 'treino-mvp:boneco-3d';
const ler = () => {
  try {
    return localStorage.getItem(CHAVE);
  } catch {
    return null;
  }
};
let escolha = ler();
const ouvintes = new Set<() => void>();

let pode: boolean | undefined;
/** O aparelho dá conta? Sem placa de vídeo, o navegador faria a conta no processador, e o treino ficaria lento. */
export function pode3d(): boolean {
  if (pode !== undefined) return pode;
  if (typeof document === 'undefined' || typeof DecompressionStream === 'undefined') return (pode = false);
  // só os testes de tela guardam "sempre": eles rodam sem placa de vídeo
  if (escolha === 'sempre') return (pode = true);
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return (pode = false);
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  // o Chrome nem sempre respeita o pedido acima: o nome da "placa" diz quando a conta é feita pelo processador
  const nome = gl ? String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return (pode = !!gl && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(nome));
}

export function definir3d(ligado: boolean) {
  escolha = ligado ? null : 'nao';
  try {
    if (ligado) localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, 'nao');
  } catch {
    // sem armazenamento (aba anônima): vale só até fechar o app
  }
  ouvintes.forEach((f) => f());
}

const ligado = () => escolha !== 'nao' && pode3d();
/** Mostrar o movimento em 3D neste aparelho? */
export function use3d(): boolean {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    ligado,
    () => false,
  );
}

/** A imagem parada do exercício em 3D (scripts/animacao-3d/miniaturas.mjs). */
export const imagem3d = (animacaoId: string) => `/miniaturas/${animacaoId}.webp`;
