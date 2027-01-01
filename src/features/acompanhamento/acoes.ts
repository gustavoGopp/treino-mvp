import { resumoDaSemana, type ResumoDaSemana } from '../../domain/acompanhamento/semana';
import { semanaLeveDeHoje } from '../../domain/acompanhamento/semana-leve';
import { calibracaoDoTempo, medidasDoTempo, soOTempoMuda, TEMPO_CALIBRACAO } from '../../domain/acompanhamento/tempo';
import { colchaoDe, comMargemDeTempo } from '../../domain/gerador';
import { SEMANA_LEVE } from '../../domain/regras';
import { diaLocal, semanaLeveAtiva, treinoFeito } from '../../domain/sessao';
import { localDaSessao, localDoPrograma, localPorId, programaDe, type Estado } from '../../storage/esquema';
import { comProgramaNovo, gerarDoEstado, mesmoConteudo } from '../app/estado';

// Ações do acompanhamento (R2), estado → estado. Puras: quem chama passa a data de agora e o fuso do aparelho.
// Nada aqui muda o programa sem um toque da pessoa (decisão do Gustavo: o programa salvo só muda quando ela pede).

/** "A sua semana" a partir do estado salvo (null antes do programa). */
export function semanaDoEstado(e: Estado, agora: string, fusoMin = 0): ResumoDaSemana | null {
  if (!e.programa || !e.rotina) return null;
  return resumoDaSemana(programaDe(e)!, e.historico, agora, {
    fusoMin,
    planejados: e.treinoProprio ? e.programa.programa.dias.length : e.rotina.diasSemana,
    ...(e.semanaLeve ? { semanaLeve: e.semanaLeve } : {}),
    // com o treino que a pessoa trouxe, o app não oferece trocá-lo por um com menos dias
    ...(e.treinoProprio ? { revisaoRespondidaEm: agora } : e.respostas?.revisaoMetaEm ? { revisaoRespondidaEm: e.respostas.revisaoMetaEm } : {}),
  });
}

const comResposta = (e: Estado, chave: keyof NonNullable<Estado['respostas']>, agora: string): Estado => ({
  ...e,
  respostas: { ...e.respostas, [chave]: agora },
});

/** Revisão da meta aceita: o programa é gerado de novo com menos dias, e a divisão volta a ser a recomendada. */
export function aceitarMenosDias(e: Estado, dias: 2 | 3 | 4 | 5, agora: string): Estado {
  if (!e.rotina) return e;
  const { divisao, ...rotina } = e.rotina;
  void divisao;
  return comProgramaNovo(comResposta({ ...e, rotina: { ...rotina, diasSemana: dias }, ajustes: undefined }, 'revisaoMetaEm', agora), agora);
}

/** "Manter": o programa não muda, e a oferta some por 4 semanas. */
export const manterDias = (e: Estado, agora: string): Estado => comResposta(e, 'revisaoMetaEm', agora);

/** A semana leve de hoje (sugestão, carência e aviso de dor), a partir do estado salvo. */
export function semanaLeveDoEstado(e: Estado, agora: string, fusoMin = 0) {
  if (!e.programa) return null;
  const sug = semanaLeveDeHoje(programaDe(e)!, e.historico, agora, {
    fusoMin,
    inventario: (id) => (localPorId(e, id) ?? localDoPrograma(e))?.inventario ?? {},
    localDe: (s) => localDaSessao(e, s),
    ...(e.locais?.[0] ? { localPadrao: e.locais[0].id } : {}),
    ...(e.semanaLeve ? { semanaLeve: e.semanaLeve } : {}),
  });
  const ativa = semanaLeveAtiva(e.semanaLeve, agora, fusoMin);
  // "Agora não" esconde a sugestão por 7 dias (deload.semana-leve; R5a). Antes, só até o próximo treino.
  const recusa = e.respostas?.semanaLeveEm;
  const recusada = !!recusa && diaLocal(agora, fusoMin) - diaLocal(recusa, fusoMin) < SEMANA_LEVE.recusaDias;
  return { ...sug, ativa, mostrar: sug.sugerir && !ativa && !recusada, ...(ativa && e.semanaLeve ? { ate: fimDaSemanaLeve(e.semanaLeve.inicio) } : {}) };
}

/** O último dia da semana leve (o 7º dia a partir do aceite), AAAA-MM-DD. */
const fimDaSemanaLeve = (inicio: string) => new Date(Date.parse(inicio) + (SEMANA_LEVE.dias - 1) * 86_400_000).toISOString().slice(0, 10);

/** "Fazer a semana leve": vale por 7 dias a partir de agora (decisão do Gustavo, 02/11/2026). O programa salvo não muda. */
export const aceitarSemanaLeve = (e: Estado, agora: string): Estado => ({ ...e, semanaLeve: { inicio: agora } });
/** "Voltar ao normal": encerra a semana leve antes dos 7 dias. */
export const encerrarSemanaLeve = (e: Estado, agora: string): Estado => (e.semanaLeve ? { ...e, semanaLeve: { ...e.semanaLeve, encerradaEm: agora } } : e);
/** "Agora não": a sugestão some por 7 dias (deload.semana-leve; R5a). */
export const recusarSemanaLeve = (e: Estado, agora: string): Estado => comResposta(e, 'semanaLeveEm', agora);

/** O toque opcional do fim do treino: um toque marca, tocar de novo desfaz (nada vem marcado). */
export function marcarHojeFoi(e: Estado, sessaoId: string, valor: 'leve' | 'normal' | 'pesado'): Estado {
  return {
    ...e,
    historico: e.historico.map((s) => {
      if (s.id !== sessaoId) return s;
      if (s.hojeFoi === valor) {
        const { hojeFoi, ...resto } = s;
        void hojeFoi;
        return resto;
      }
      return { ...s, hojeFoi: valor };
    }),
  };
}

/**
 * O que a tela sabe do tempo da pessoa (tempo.calibracao): a proposta de ajuste, escondida depois de um "Não" até o próximo
 * treino, e se o ritmo já é conhecido (ela aceitou um ajuste, ou 3 treinos confirmaram a estimativa). Sem isso, a tela
 * mostra uma faixa, também depois do "Não": um número só estaria errado, e o app sabe.
 */
export function ritmoDoEstado(e: Estado, fusoMin = 0) {
  if (!e.programa) return { proposta: null, conhecido: false };
  const programa = programaDe(e)!;
  const medidas = medidasDoTempo(programa, e.historico, fusoMin);
  const c = calibracaoDoTempo(programa, e.historico, { medidas, ...(e.margemTempo !== undefined ? { margemAtual: e.margemTempo } : {}) });
  const ultimoFim = e.historico.filter(treinoFeito).at(-1)?.fim;
  const recusada = !!e.respostas?.tempoEm && (!ultimoFim || Date.parse(e.respostas.tempoEm) > Date.parse(ultimoFim));
  return { proposta: c && !recusada ? c : null, conhecido: e.margemTempo !== undefined || (medidas.length >= TEMPO_CALIBRACAO.sessoesMin && !c) };
}
/**
 * "Ajustar": a margem pessoal entra no perfil. Quando só os minutos mudam (`soOTempo`), o programa guardado já os recebe:
 * se estava em dia, continua em dia; se não, o aviso "Versão nova do programa" continua. Nos outros casos, o aviso oferece atualizar.
 */
export function aceitarMargemTempo(e: Estado, margem: number, agora: string): Estado {
  const novo = comResposta({ ...e, margemTempo: margem }, 'tempoEm', agora);
  const p = e.programa?.programa;
  const atual = Math.max(colchaoDe(e), p ? colchaoDe(p) : 0);
  if (!e.programa || !p || !e.rotina || !soOTempoMuda(atual, margem)) return novo;
  const programa = mesmoConteudo(p, gerarDoEstado(e)) ? gerarDoEstado(novo)! : comMargemDeTempo(p, margem, e.rotina.minutosSessao);
  return { ...novo, programa: { ...e.programa, programa } };
}
/** "Não": nada muda, e a proposta some até o próximo treino. */
export const recusarMargemTempo = (e: Estado, agora: string): Estado => comResposta(e, 'tempoEm', agora);
