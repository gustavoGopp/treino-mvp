import { diaLocal } from '../../domain/sessao';
import { SEM_AJUSTES, type AjustesDeHoje } from '../../domain/sessao/ajustes';
import { apagarLocal, gravarLocal, lerLocal, LOCAL } from '../app/local';

// O que a pessoa mudou no treino de hoje antes de começar (registro.treino-feito): trocar só hoje, fazer primeiro, não fazer.
// Fica no aparelho, por dia do programa e local, e só vale na data em que foi feito.
type Guardados = { data: number; porDia: Record<string, AjustesDeHoje> };
const textos = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);

function ler(agora: string, fuso: number): Guardados {
  const data = diaLocal(agora, fuso);
  try {
    const g = JSON.parse(lerLocal(LOCAL.ajustesDeHoje) || 'null') as Partial<Guardados> | null;
    if (g?.data !== data || !g.porDia) return { data, porDia: {} };
    const porDia = Object.entries(g.porDia).map(([k, a]) => {
      const trocas = Object.fromEntries(Object.entries(a?.trocas ?? {}).filter(([, v]) => typeof v === 'string'));
      return [k, { trocas, primeiro: textos(a?.primeiro), fora: textos(a?.fora) }] as const;
    });
    return { data, porDia: Object.fromEntries(porDia) };
  } catch {
    return { data, porDia: {} };
  }
}
const chave = (diaId: string, localId: string | undefined) => `${diaId}|${localId ?? ''}`;

export const lerAjustes = (agora: string, fuso: number, diaId: string, localId: string | undefined): AjustesDeHoje => ler(agora, fuso).porDia[chave(diaId, localId)] ?? SEM_AJUSTES;
export function gravarAjustes(agora: string, fuso: number, diaId: string, localId: string | undefined, a: AjustesDeHoje) {
  const g = ler(agora, fuso);
  gravarLocal(LOCAL.ajustesDeHoje, JSON.stringify({ ...g, porDia: { ...g.porDia, [chave(diaId, localId)]: a } }));
}
export const esquecerAjustes = () => apagarLocal(LOCAL.ajustesDeHoje);
