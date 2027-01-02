import type { Estado } from './esquema';

// A data da última mudança de cada parte (`mudou`, versão 14; ok do Gustavo em 01/01/2027): é o que deixa dois aparelhos da
// mesma pessoa se juntarem sem um apagar o outro (features/google/juntar.ts). Só datas: nada do conteúdo.

/** O que é só deste aparelho, ou tem data própria. O treino terminado é uma parte também: `treino:<id>`. */
const SEM_DATA = ['versao', 'mudou', 'historico', 'sessaoAtual', 'ultimoLocalId', 'ajustes', 'respostas'];

/**
 * `trocaTudo`: os dados vieram de uma cópia. Os treinos que ela não tem não contam como apagados, e as respostas de saúde
 * ficam com a data delas: uma cópia antiga não passa por resposta nova.
 */
export function carimbar(antes: Estado, depois: Estado, agora: string, trocaTudo?: boolean): Estado {
  const mudou = { ...antes.mudou };
  // o relógio deste aparelho pode estar atrasado em relação ao do outro: a mudança nova vale mais que a que ela trocou
  const marcar = (k: string) => (mudou[k] = mudou[k]! >= agora ? new Date(Date.parse(mudou[k]!) + 1).toISOString() : agora);
  for (const k of Object.keys({ ...antes, ...depois }) as (keyof Estado)[]) if (!SEM_DATA.includes(k) && outro(antes[k], depois[k])) marcar(k);
  if (trocaTudo) {
    delete mudou.triagem;
    if (depois.mudou?.triagem) mudou.triagem = depois.mudou.triagem;
  }
  const chave = (s: { id: string }) => `treino:${s.id}`;
  const eram = new Map(antes.historico.map((s) => [s.id, s]));
  // mudou depois de terminado, ou voltou depois de sair
  for (const s of depois.historico) if (eram.has(s.id) ? outro(eram.get(s.id), s) : mudou[chave(s)]) marcar(chave(s));
  // o treino reaberto também sai: se a pessoa o descarta, ele não volta do outro aparelho; se termina, ganha data nova
  const ficam = new Set(depois.historico.map((s) => s.id));
  if (!trocaTudo) for (const s of antes.historico) if (!ficam.has(s.id)) marcar(chave(s));
  return { ...depois, mudou };
}
/** Muita ação refaz uma lista sem mudar nada dela: só o conteúdo conta. */
const outro = (a: unknown, b: unknown) => a !== b && JSON.stringify(a) !== JSON.stringify(b);
