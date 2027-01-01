import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import type { ExercicioPrescrito } from '../../domain/gerador';
import { linkDoGuia } from '../guia/link';
import { cargaDepoisDaDor, haCargaMenor, igual, valorDaCarga, type Carga, type SerieRegistrada } from '../../domain/progressao';
import { numeroBr, seriesPorExtenso, tempoNoRelogio as tempo, textoDoRir } from '../../domain/numero';
import { DOR, RIR } from '../../domain/regras';
import { pareAntes } from '../../domain/progressao/calibracao';
import { CartaoTexto, temCartao } from '../programa/CartaoTexto';
import {
  avaliarSerieDeCalibracao,
  calibracaoNaSessao,
  opcoesCarga,
  precisaAquecer,
  paradaAnterior,
  dorDoExercicio,
  sugestaoDoExercicio,
  textoCarga,
  ultimaSerie,
  type OpcoesSugestao,
  type Sessao,
} from '../../domain/sessao';
import { acabou, aposSerie, duplaDe, itensDoTreino, motivoSeparado, parDe, proximoIndice, rodadaDe, superado, ultimaFeita, vezDe, type SoltosDaDupla } from '../../domain/sessao/dupla';
import { paraOFim } from '../../domain/sessao/ajustes';
import { metaDoExercicio, metaEmPalavras } from '../../domain/sessao/meta';
import type { Inventario } from '../../domain/taxonomia/equipamentos';
import { ALERTA_DEPOIS_DO_TREINO, avaliarDor, avaliarSinal, type Sinal } from '../../domain/triagem';
import { localDoPrograma, type Estado } from '../../storage/esquema';
import { AvisoSalvar } from '../app/avisos';
import { use3d } from '../app/boneco3d';
import { corDo, useCorDaTela, useCorDoTopo } from '../app/cor';
import { agoraIso, fusoDoAparelho, useApp } from '../app/estado';
import { Folha } from '../app/Folha';
import { gravarLocal, lerLocal, LOCAL } from '../app/local';
import { Icone } from '../app/icones';
import { Titulo } from '../app/ui';
import { Miniatura } from '../programa/Miniatura';
import { CorrigirSerie } from './CorrigirSerie';
import { alternarPreferencia, diaDoTreino, inventarioDoTreino, opcoesDaCarga, trocarSempre } from './acoes';
import { corrigirHalterMaisPesado, soNesteTreino, trocaNosProximos } from './acoes-na-troca';
import { alternativasDeHoje, apagarSerie, corrigirSerie, deixarParaOFim, descartarSessao, desfazerNota, desfazerSerie, ficaNaTroca, gravarSintoma, sintomaEncerra, interromperExercicio, juntarNota, registrarSerie, responderReserva, semSerie, terminarSessao, trocarExercicio, desfazerTroca, type TrocaFeita, type NotasDeAgora } from './durante';
import { numeroDaCarga } from './Escolhas';
import { ListaDoTreino } from './ListaDoTreino';
import { PalcoTreino } from './PalcoTreino';
import { RegistroSerie, type Rascunho, type SeriePreenchida } from './Registro';
import { PerguntaReserva, type Pergunta } from './Reserva';
import { MiniaturaDe } from '../programa/MiniaturaDe';
import { opcoesDeFalta } from '../../domain/locais/opcoes-de-falta';
import { desfazerFalta } from './faltas';
import { FolhaDaFalta } from './FolhaDaFalta';
import { TrocarExercicio } from './TrocarExercicio';
import { PainelDescanso, useDescanso, useTelaAcesa } from './Temporizador';

// Treino em andamento: um exercício por vez, séries registradas com um toque, descanso entre séries,
// troca pela alternativa e o botão "Senti algo" (dor e sinais de alerta). Decisões: docs/pesquisa/10-decisoes-m5.md.

type Aberto = { indice: number | null; soltos: SoltosDaDupla; /** Os exercícios das séries salvas, na ordem, para o "Desfazer" da dupla. */ ordem: string[]; devido: Devido | null; preenchidas: SeriePreenchida[] };
const NADA_ABERTO: Aberto = { indice: null, soltos: { separados: [], pulados: [] }, ordem: [], devido: null, preenchidas: [] };
/** O descanso que a dupla adiou (a série salva passou a vez) ou que um sintoma cortou, e de qual exercício ele é. */
type Devido = { segundos: number; de: string };
function lerAberto(sessaoId: string | undefined): Aberto {
  try {
    const v = JSON.parse(lerLocal(LOCAL.treinoAberto) || 'null') as { sessaoId?: unknown; indice?: unknown; soltos?: Partial<SoltosDaDupla>; ordem?: unknown; devido?: Partial<Devido> | null; preenchidas?: unknown } | null;
    if (!v || !sessaoId || v.sessaoId !== sessaoId) return NADA_ABERTO;
    const lista = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
    return {
      indice: typeof v.indice === 'number' && Number.isInteger(v.indice) && v.indice >= 0 ? v.indice : null,
      soltos: { separados: lista(v.soltos?.separados), pulados: lista(v.soltos?.pulados) },
      ordem: lista(v.ordem),
      devido: typeof v.devido?.segundos === 'number' && v.devido.segundos > 0 && typeof v.devido.de === 'string' ? { segundos: v.devido.segundos, de: v.devido.de } : null,
      preenchidas: (Array.isArray(v.preenchidas) ? v.preenchidas : []).flatMap((p: Partial<SeriePreenchida>) => lerPreenchida(p) ?? []),
    };
  } catch {
    return NADA_ABERTO;
  }
}
function lerPreenchida(p: Partial<SeriePreenchida> | null | undefined): SeriePreenchida | null {
  if (!p || typeof p.exId !== 'string' || typeof p.feitas !== 'number' || !Number.isInteger(p.reps) || p.reps! < 0) return null;
  const c = p.carga as Record<string, unknown> | undefined;
  const numeroOk = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const cargaOk = !!c && typeof c.tipo === 'string' && Object.entries(c).every(([k, v]) => k === 'tipo' || numeroOk(v));
  return { exId: p.exId, feitas: p.feitas, reps: p.reps!, ...(cargaOk ? { carga: p.carga } : {}), ...(p.mexida === true ? { mexida: true } : {}) };
}
const gravarAberto = (sessaoId: string, aberto: Aberto) => gravarLocal(LOCAL.treinoAberto, JSON.stringify({ sessaoId, ...aberto }));

// "Errei a nota" (seguranca.dor.escala): as notas de agora de cada exercício (pelo lugar na lista), com a dor como estava
// antes delas. Ficam só na memória da página, e não no armazenamento da aba, porque são dado de saúde: sobrevivem à ida
// ao guia e somem ao recarregar.
let notasGuardadas: { sessaoId?: string; notas: Record<number, NotasDeAgora>; /** Ver `jaBaixou`. */ jaBaixou: string[] } = { notas: {}, jaBaixou: [] };

export function Treino() {
  const { estado, atualizar, erroAoSalvar } = useApp();
  const navigate = useNavigate();
  const descanso = useDescanso(estado.sessaoAtual?.id);
  useTelaAcesa();
  // seguranca.dor.dupla: o sintoma já dito, à espera de "Em qual dos dois?". Ele já está gravado nos dois (quem sai sem
  // responder não perde a dor); `antes` é o treino sem ele, que a tela mostra até a resposta.
  const [sintoma, setSintoma] = useState<{ qual: number | Sinal; antes: Sessao } | null>(null);
  const sessao = estado.sessaoAtual && (sintoma?.antes ?? estado.sessaoAtual);
  const programa = estado.programa?.programa;
  // O dia no local do treino (local.treino-do-dia): as vagas que não são possíveis ali já vêm trocadas, com o motivo.
  const doTreino = useMemo(() => (sessao ? diaDoTreino(estado, sessao, fusoDoAparelho()) : null), [estado, sessao]);
  const dia = doTreino?.dia ?? null;
  const vagaDe = (exId: string) => dia?.exercicios.find((x) => (x.noLugarDe ?? x.exId) === exId);
  // Ao voltar para um treino em andamento, abre o primeiro exercício que ainda não terminou.
  // Na mesma aba (ida ao guia e volta), abre o exercício que estava aberto: antes, "Senti algo" tocado no guia do 4º
  // exercício voltava para o 1º ainda incompleto e interrompia o exercício errado.
  const jaFez = (exId: string) => estado.historico.some((h) => h.exercicios.some((e) => e.exId === exId && e.series.length > 0));
  // tempo.superserie: o que saiu da dupla só neste treino ("Fazer separado" ou "Próximo" sem terminar)
  const [soltos, setSoltos] = useState(() => lerAberto(sessao?.id).soltos);
  const [indice, setIndice] = useState(() => {
    if (!sessao || !dia) return 0;
    const aberto = lerAberto(sessao.id);
    if (aberto.indice !== null && aberto.indice < sessao.exercicios.length) return aberto.indice;
    const lista = itensDoTreino(sessao.exercicios, dia.exercicios);
    const n = Math.max(0, lista.findIndex((t) => !acabou(t)));
    const par = duplaDe(lista, n, { jaFez, soltos: aberto.soltos });
    return par ? vezDe(lista, par) : n;
  });
  const [ordem, setOrdem] = useState(() => lerAberto(sessao?.id).ordem);
  /** Uma série deste exercício saiu (desfeita ou apagada). */
  const saiuSerieDe = (exId: string, /** quantas séries dele vieram depois desta */ depois = 0) =>
    setOrdem((l) => {
      const dele = l.flatMap((id, k) => (id === exId ? [k] : []));
      return l.filter((_, k) => k !== dele[dele.length - 1 - depois]);
    });
  // tempo.superserie: quem larga a dupla no meio da rodada descansa antes de seguir o que ela adiou
  const [devido, setDevido] = useState(() => lerAberto(sessao?.id).devido);
  const [preenchidas, setPreenchidas] = useState(() => lerAberto(sessao?.id).preenchidas);
  // o que está preenchido também fica no aparelho: ir ao guia, mudar de exercício ou fechar o app não o apaga
  const daSerie = useRef({ exId: '', feitas: 0 });
  const aoRascunho = useCallback((r: Rascunho | null) => {
    setRascunho(r);
    if (!r) return;
    const esta: SeriePreenchida = { ...daSerie.current, reps: r.reps, ...(r.carga ? { carga: r.carga } : {}), ...(r.mexida ? { mexida: true } : {}) };
    setPreenchidas((l) => [...l.filter((p) => p.exId !== esta.exId), esta]);
  }, []);
  const sessaoId = sessao?.id;
  useEffect(() => {
    if (sessaoId) gravarAberto(sessaoId, { indice, soltos, ordem, devido, preenchidas });
  }, [sessaoId, indice, soltos, ordem, devido, preenchidas]);
  // "Senti algo" tocado no guia aberto pelo treino volta aqui com a folha aberta (?sentir=1): uma lógica de segurança só.
  const [params, setParams] = useSearchParams();
  // "Desfazer" da troca: fica à vista enquanto a alternativa está aberta e sem nada anotado (31/12/2026)
  const [troca, setTroca] = useState<TrocaFeita | null>(null);
  // "Não tem nesta academia": o de antes, para o "Desfazer" enquanto nada novo foi anotado
  const [antesDaFalta, setAntesDaFalta] = useState<{ antes: Estado; sessao: string } | null>(null);
  const [painel, setPainel] = useState<'nenhum' | 'trocar' | 'sentir' | 'qual' | 'lista' | 'terminar' | 'falta'>(() => (params.get('sentir') === '1' ? 'sentir' : 'nenhum'));
  useEffect(() => {
    if (params.has('sentir')) setParams({}, { replace: true });
  }, [params, setParams]);
  const [aviso, setAviso] = useState<{ texto: string; regraId: string; /** De quais exercícios fala. */ alvos: number[] } | null>(null);
  // os exercícios em que a dor dita antes da 1ª série já baixou a carga dela: a nota passa para essa série, e a 2ª não baixa de novo
  const [jaBaixou, setJaBaixou] = useState(() => (notasGuardadas.sessaoId === sessao?.id ? notasGuardadas.jaBaixou : []));
  const [notasDeAgora, setNotasDeAgora] = useState(() => (notasGuardadas.sessaoId === sessao?.id ? notasGuardadas.notas : {}));
  useEffect(() => {
    notasGuardadas = { ...(sessaoId ? { sessaoId } : {}), notas: notasDeAgora, jaBaixou };
    // o botão some sozinho quando o prazo da nota acaba
    const prazos = Object.values(notasDeAgora).map((n) => n.ate);
    if (!prazos.length) return;
    const t = setTimeout(() => setNotasDeAgora((l) => Object.fromEntries(Object.entries(l).filter(([, n]) => n.ate > Date.now()))), Math.max(0, Math.min(...prazos) - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [notasDeAgora, jaBaixou, sessaoId]);
  /** A série seguinte, a troca, uma correção ou um sinal de alerta fecham a janela do "Errei a nota" destes exercícios. */
  const esquecerNotas = (alvos: number[]) => setNotasDeAgora((l) => Object.fromEntries(Object.entries(l).filter(([k]) => !alvos.includes(Number(k)))));
  // os dois da dupla encerrados: a troca é oferecida para um e depois para o outro (`resta`)
  const [doisEncerrados, setDoisEncerrados] = useState<{ resta: string | null } | null>(null);
  // "Desfazer" por 5 s depois de salvar a série (redesign, lote 2): o toque errado em "Fiz a série" se corrige na hora.
  const [salva, setSalva] = useState<{ indice: number; numero: number } | null>(null);
  // O descanso toma a tela, com o relógio grande; abrir outro exercício pela lista mostra a série sem parar o relógio, e a
  // faixa do descanso volta a ele. O peso da próxima série (o rascunho) muda dali mesmo.
  const [verSerie, setVerSerie] = useState(false);
  // o Boneco ampliado, por cima do treino (um toque no palco abre; lote M2, adiantado em 22/11/2026)
  const [guiaAmpliado, setGuiaAmpliado] = useState(false);
  // Lote M2, item 3 ("o descanso como hora de aprender"): no descanso, um toque no Boneco do "a seguir" abre o guia
  // ampliado desse exercício (o da próxima série, ou o próximo), com o relógio correndo por baixo.
  const [guiaDoDescanso, setGuiaDoDescanso] = useState<string | null>(null);
  // Aberto sozinho, na 1ª vez da pessoa naquele exercício (ideia B do estudo da tela do treino, escolhida pelo Gustavo
  // em 22/11/2026): a folha ganha o botão "Entendi", que leva ao registro.
  const [guiaDaPrimeiraVez, setGuiaDaPrimeiraVez] = useState(false);
  // Depois de uma parada por segurança (28/12/2026): os exercícios em que a pessoa disse, neste treino, que está sem sintoma.
  const [semSintoma, setSemSintoma] = useState<string[]>([]);
  // a série que está sendo corrigida (o exercício `k`, pelo lugar na lista, e a série dele), ou nenhuma
  const [corrigindo, setCorrigindo] = useState<{ k: number; n: number } | null>(null);
  // cada correção refaz o registro da próxima série, para a sugestão sair do valor corrigido, e não do errado
  const [correcoes, setCorrecoes] = useState(0);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  // logo depois de salvar, "Começar agora" aparece no lugar exato de "Fiz a série": por 1 s o botão não responde, para um
  // toque duplo não pular o descanso (revisão do bloco 2, item 2)
  const [recemSalva, setRecemSalva] = useState(false);
  useEffect(() => {
    if (!recemSalva) return;
    const t = setTimeout(() => setRecemSalva(false), 1000);
    return () => clearTimeout(t);
  }, [recemSalva]);
  const noRelogio = descanso.ativo && !verSerie;
  const semToqueDuplo = useSemToqueDuplo(`${noRelogio}|${painel === 'terminar'}`);
  const preso = usePainelPreso(`${noRelogio}`);
  useEffect(() => {
    if (!salva) return;
    const t = setTimeout(() => setSalva(null), 5000);
    return () => clearTimeout(t);
  }, [salva]);
  // o movimento em 3D dos outros exercícios do dia chega logo depois do começo, para abrir mesmo se a rede da academia cair
  const em3d = use3d();
  const doDia3d = em3d ? (sessao?.exercicios ?? []).flatMap((e) => POR_ID[e.exId]?.animacaoId ?? []).join(' ') : '';
  useEffect(() => {
    if (!doDia3d) return;
    const t = setTimeout(() => void import('../../engine/tresd/palco').then((m) => m.adiantar(doDia3d.split(' '))).catch(() => undefined), 3000);
    return () => clearTimeout(t);
  }, [doDia3d]);
  // a cor da tela é a do músculo do exercício da vez; as folhas abrem fora desta árvore, por isso ela fica no <body>
  const daVez = sessao?.exercicios[Math.min(indice, sessao.exercicios.length - 1)]?.exId;
  const cor = corDo(daVez);
  const invertida = noRelogio && descanso.resta <= 0;
  useCorDaTela(cor);
  useCorDoTopo('.treino-tela', `${cor}|${invertida}`);
  if (!sessao || !programa || !dia || !doTreino) return <Navigate to="/programa" replace />;
  const inventario = inventarioDoTreino(estado, sessao);

  // A vaga de cada item: a do dia no local; numa troca pela alternativa, a prescrição da vaga com a alternativa.
  const itens = itensDoTreino(sessao.exercicios, dia.exercicios);
  const i = Math.min(indice, itens.length - 1);
  const { x, feito } = itens[i]!;
  daSerie.current = { exId: feito.exId, feitas: feito.series.length };
  const completo = acabou(itens[i]!);
  // na ordem de hoje, e não na do programa: "Fazer primeiro" e "Aparelho ocupado" mudam quem aquece (tempo.aquecimento)
  const listaDeHoje = { ...dia, exercicios: itens.map((t) => t.x) };
  // A dupla conduzida (tempo.superserie; docs/revisoes/dupla-conduzida): os dois exercícios da rodada, ou nenhum.
  const dupla = duplaDe(itens, i, { jaFez, soltos });
  const separado = motivoSeparado(itens, i, { jaFez, soltos });
  const rodada = dupla && rodadaDe(itens, dupla);
  const outro = dupla ? itens[dupla[0] === i ? dupla[1] : dupla[0]]! : undefined;
  const paradoAntes = (t: (typeof itens)[number]) => !!paradaAnterior(estado.historico, t.x.exId) && !semSintoma.includes(t.x.exId);
  const proximo = proximoIndice(itens, i, soltos, paradoAntes);
  // com dor de 3 ou mais anotada hoje, o aviso manda reduzir: a tela não pede a carga nem as repetições de antes (seguranca.dor.escala)
  const doeuHoje = dorDoExercicio(feito) >= DOR.ajustarDe;
  // a dor dita desde a última série (ou nela): a próxima já abre com a carga menor; a dita antes da 1ª, que já a baixou, não conta de novo
  const dorDaVez = jaBaixou.includes(feito.exId) && feito.series.length === 1 ? 0 : feito.series.length ? (feito.series.at(-1)!.dor ?? 0) : (feito.dorSemSerie ?? 0);
  // Na última vez, este exercício parou por dor acima de 5 ou por um sinal de alerta (seguranca.dor.escala): antes do
  // registro, a tela oferece a alternativa; quem diz que está sem sintoma volta mais leve, e a calibração só desce.
  const parouAntes = !!paradaAnterior(estado.historico, x.exId);
  const pausado = parouAntes && !feito.series.length && !feito.interrompido && !semSintoma.includes(x.exId);
  /** As cargas possíveis do exercício `k` aqui, com as já registradas hoje. */
  const opcoesDaCargaEm = (k: number) => {
    const t = itens[k]!;
    const { local } = opcoesDe(t.x.exId);
    return opcoesCarga(t.x.exId, inventario, { historico: estado.historico, ...(local ? { local } : {}), daSessao: t.feito.series.map((y) => y.carga) });
  };
  const opcoesDe = (exId: string): OpcoesSugestao => ({ ...opcoesDaCarga(estado, sessao, fusoDoAparelho()), ...(paradaAnterior(estado.historico, exId) ? { soDesce: 'parada' as const } : {}) });
  // com dor hoje, o acerto da carga também não sobe (seguranca.dor.escala)
  const opcoesHojeEm = (k: number): OpcoesSugestao => ({ ...opcoesDe(itens[k]!.x.exId), ...(dorDoExercicio(itens[k]!.feito) >= DOR.ajustarDe ? { soDesce: 'parada' as const } : {}) });
  const opcoesCargaHoje = opcoesHojeEm(i);
  /** Série de acerto do peso (progressao.calibracao): fica no histórico, fora da dupla progressão. */
  const ehAcerto = (k: number, antes: SerieRegistrada[], serie: SerieRegistrada) => {
    const o = opcoesHojeEm(k);
    const { x: y } = itens[k]!;
    return (
      calibracaoNaSessao(estado.historico, y, inventario, antes, o).calibrando &&
      !avaliarSerieDeCalibracao(serie, y, inventario, o, { historico: estado.historico, ...(o.local ? { local: o.local } : {}), daSessao: antes.map((z) => z.carga) }).perto
    );
  };
  /** O que o descanso anuncia: a próxima série deste exercício ou, com ele completo, o próximo exercício. */
  const aSeguir = !completo ? x : proximo === null ? undefined : itens[proximo]!.x;
  const duplaASeguir = completo && proximo !== null ? duplaDe(itens, proximo, { jaFez, soltos }) : null;
  const vaga = vagaDe(feito.noLugarDe ?? feito.exId);
  const opcoesDeTroca = alternativasDeHoje(sessao, vaga?.alternativas ?? []);
  const trocaDoLocal = doTreino.trocas.find((t) => t.vaga === feito.noLugarDe && t.entrou === feito.exId);
  const localDaqui = sessao.localId ?? localDoPrograma(estado)?.id;
  const desfazerAFalta =
    antesDaFalta && antesDaFalta.sessao === JSON.stringify(sessao.exercicios)
      ? () => {
          atualizar((s) => desfazerFalta(s, antesDaFalta.antes, localDaqui!));
          setAntesDaFalta(null);
          const k = antesDaFalta.antes.sessaoAtual!.exercicios.findIndex((y) => (y.noLugarDe ?? y.exId) === (feito.noLugarDe ?? feito.exId));
          irPara(Math.max(0, k));
        }
      : undefined;
  const nosProximos = feito.noLugarDe ? trocaNosProximos(estado, sessao.diaId, feito.noLugarDe, feito.exId, agoraIso()) : 'nao';
  const ficouSempre = nosProximos === 'sempre';
  const ultimo = proximo === null;
  /** O que vem ficou para trás: a pessoa tinha pulado. */
  const faltou = completo && proximo !== null && proximo < i && proximo !== parDe(itens, i);
  // a calibração da série que vem (progressao.calibracao), mostrada acima do painel
  const calNaSessao = calibracaoNaSessao(estado.historico, x, inventario, feito.series, opcoesCargaHoje);
  // readaptacao.semana1: na volta de uma pausa, a última série parou com menos sobrando do que o pedido
  const passouEm = (k: number | null) => {
    const t = k === null ? undefined : itens[k];
    const serie = t?.feito.series.at(-1);
    return !!t && !!serie && !!opcoesCargaHoje.voltaDePausa && dorDoExercicio(t.feito) < DOR.ajustarDe && serie.rir !== undefined && serie.rir < t.x.rir[0];
  };

  const fecharGuia = () => {
    setGuiaDoDescanso(null);
    setGuiaAmpliado(false);
    setGuiaDaPrimeiraVez(false);
  };
  // A 1ª vez da pessoa neste exercício: nunca fez uma série dele, em nenhum treino guardado nem neste.
  const nuncaFez = !feito.series.length && !jaFez(x.exId);
  const irPara = (n: number) => {
    fecharGuia();
    setCorrigindo(null);
    setIndice(n);
    setVerSerie(true);
    // no mesmo exercício, o registro não é refeito, e o que está preenchido continua valendo
    if (n !== i) setRascunho(null);
    setSalva(null);
    setDoisEncerrados(null);
    setPainel('nenhum');
    // dentro da dupla, a orientação de segurança continua à vista: ela diz de qual dos dois é
    if (!dupla?.includes(n)) setAviso(null);
    // quem volta ao exercício que tinha pulado volta à dupla
    const volta = itens[n]?.feito.exId;
    setSoltos((s) => (volta && s.pulados.includes(volta) ? { ...s, pulados: s.pulados.filter((id) => id !== volta) } : s));
    window.scrollTo?.(0, 0);
  };
  /** Sai do meio da rodada para `k` (ou fica nele), com o descanso que ficou devendo: sem isso, a pessoa emendaria a série seguinte. */
  const largar = (k: number) => {
    irPara(k);
    if (devido === null || descanso.ativo) return;
    // o par que ainda não fez a série desta rodada vai direto, como na dupla
    const par = parDe(itens, k);
    if (par !== null && itens[par]!.feito.exId === devido.de && itens[k]!.feito.series.length < itens[par]!.feito.series.length) return;
    descanso.iniciar(devido.segundos);
    setDevido(null);
    setVerSerie(false);
  };
  /** Abre o exercício `k`, da lista ou por "Próximo exercício": quem sai sem terminar uma dupla deixa o outro seguir sozinho. */
  const abrir = (k: number) => {
    // olhar um que já acabou não larga nada, nem abre o descanso que ficou devendo
    if (k === i || dupla?.includes(k) || acabou(itens[k]!)) return irPara(k);
    // voltar ao par que tinha sido pulado refaz a dupla: o que estava aberto não fica pulado no lugar dele
    if (!completo && parDe(itens, i) !== null && parDe(itens, i) !== k) setSoltos((s) => ({ ...s, pulados: [...s.pulados, feito.exId] }));
    largar(k);
  };
  const pular = () => proximo !== null && abrir(proximo);
  const separar = () => {
    const par = parDe(itens, i);
    if (par === null) return;
    const ids = [feito.exId, itens[par]!.feito.exId];
    setSoltos((s) => ({ ...s, separados: separado === 'escolha' ? s.separados.filter((id) => !ids.includes(id)) : [...s.separados, ...ids] }));
    if (!dupla) return;
    // no meio da rodada, segue o que já começou: o aparelho ocupado costuma ser o do outro
    const doOutro = !acabou(itens[par]!) && itens[par]!.feito.series.length > feito.series.length;
    if (doOutro || devido !== null) largar(doOutro ? par : i);
  };
  const terminar = (porAlerta = false, alerta?: 'cauda-equina') => {
    setNotasDeAgora({});
    descanso.parar();
    // o sinal de dormência entre as pernas também encerra o exercício aberto (seguranca.alerta.musculoesqueletico): sem a
    // marca, o treino seguinte podia subir a carga dele. "Toquei sem querer" desfaz a marca, pelo número que vai no endereço.
    // Na dupla, a tela não sabe em qual dos dois foi, e não pergunta: encerra os dois.
    const marcados = alerta ? (dupla ?? [i]).filter((k) => !itens[k]!.feito.interrompido) : [];
    atualizar((s) => terminarSessao(marcados.reduce(interromperExercicio, s), agoraIso(), porAlerta, alerta));
    navigate('/treino/fim', { replace: true, ...(marcados.length ? { state: { marcados } } : {}) });
  };
  // na dupla, o outro exercício é uma miniatura da cor dele, em cima do desenho: um toque passa para ele
  const doOutroLado = dupla && (dupla[0] === i ? dupla[1] : dupla[0]);
  const situacaoDoOutro = outro && (acabou(outro) ? 'Terminou' : outro.feito.series.length > feito.series.length ? 'Feito' : 'Depois');
  const daDupla = dupla && outro && doOutroLado !== null && (
    <button type="button" className="outro-da-dupla" data-cor={corDo(outro.x.exId)} aria-label={`${situacaoDoOutro}: ${outro.x.nome}`} disabled={recemSalva} onClick={() => irPara(doOutroLado)}>
      <MiniaturaDe exId={outro.x.exId} />
      <span>{situacaoDoOutro}</span>
    </button>
  );
  // as séries já feitas neste exercício, à vista no registro. Desde 26/11/2026
  // (pedido do Gustavo; registro.treino-feito), cada uma é um botão que abre a correção.
  const seriesFeitas = feito.series.length > 0 && (
    <ol className="series-feitas" aria-label="Séries feitas">
      {feito.series.map((s, n) => (
        <li key={n}>
          <button type="button" className="serie-feita" aria-haspopup="dialog" aria-label={`Corrigir a ${n + 1}ª série`} onClick={() => setCorrigindo({ k: i, n })}>
            <span className="n">{n + 1}ª</span> {textoCarga(s.carga, feito.exId)} × {s.reps}{s.rir !== undefined && <span className="sobrou"> · sobrando {textoDoRir(s.rir, RIR.registroMax)}</span>}
            {s.calibracao ? ' · acertando o peso' : ''}
            {s.dor ? ` · dor ${s.dor}` : ''}
            {s.quedas?.length ? ` · quedas: ${s.quedas.map((q) => `${textoCarga(q.carga, feito.exId)} × ${q.reps}`).join(', ')}` : ''}
          </button>
        </li>
      ))}
    </ol>
  );
  const resumoDa = ({ k, n }: Pergunta) => {
    const { exId, series } = itens[k]!.feito;
    return `${textoCarga(series[n]!.carga, exId)}, ${series[n]!.reps} ${series[n]!.reps === 1 ? 'vez' : 'vezes'}`;
  };
  const aCorrigir = corrigindo === null ? undefined : itens[corrigindo.k]?.feito;
  const podeSeparar = !completo && !pausado && (rodada || (separado === 'escolha' && !acabou(itens[parDe(itens, i)!]!)));
  /** O exercício do guia ampliado, para abrir o guia completo dele. */
  const guiaCompleto = itens.find((t) => t.x.animacaoId && t.x.animacaoId === (guiaDoDescanso ?? x.animacaoId));
  const serieACorrigir = corrigindo === null ? undefined : aCorrigir?.series[corrigindo.n];
  const desfazerSalva = () => {
    if (!salva) return;
    atualizar((s) => desfazerSerie(s, salva.indice));
    esquecerNotas([salva.indice]);
    descanso.parar();
    setSalva(null);
    saiuSerieDe(itens[salva.indice]!.feito.exId);
    // desfeita a série que fechou a rodada, o descanso volta a ser o do outro, que já fez a dele
    const par = dupla ? parDe(itens, salva.indice) : null;
    const doPar = par === null ? undefined : itens[par]!;
    setDevido(doPar && !acabou(doPar) && doPar.feito.series.length >= itens[salva.indice]!.feito.series.length ? { segundos: doPar.x.descansoSeg, de: doPar.feito.exId } : null);
    setDoisEncerrados(null);
    setIndice(salva.indice);
  };
  // Terminar pede confirmação, menos quando tudo já foi feito (redesign, lote 2). Os alertas de segurança encerram direto.
  const pedirTerminar = () => (itens.every(acabou) ? terminar() : setPainel('terminar'));
  const feita = (serie: SerieRegistrada) => {
    const acerto = ehAcerto(i, feito.series, serie);
    // A nota de dor dada antes da 1ª série está guardada no exercício e passa para esta série (registrarSerie).
    atualizar((s) => registrarSerie(s, i, { ...serie, em: agoraIso(), ...(acerto ? { calibracao: true } : {}) }));
    esquecerNotas([i]);
    const baixada = feito.series.length ? undefined : cargaDepoisDaDor(feito.dorSemSerie ?? 0, ultimaSerie(estado.historico, x.exId, opcoesCargaHoje.local)?.carga, opcoesDaCargaEm(i));
    if (baixada && baixada.tipo === serie.carga.tipo && valorDaCarga(serie.carga) <= valorDaCarga(baixada)) setJaBaixou((l) => [...l, feito.exId]);
    setSalva({ indice: i, numero: feito.series.length + 1 });
    setRecemSalva(true);
    setOrdem((l) => [...l, feito.exId]);
    setVerSerie(false);
    const depois = itens.map((t, k) => (k === i ? { ...t, feito: { ...t.feito, series: [...t.feito.series, serie] } } : t));
    // tempo.superserie: na dupla, só a rodada fechada descansa; a vez passa para o outro
    const passo = dupla ? aposSerie(depois, dupla, i) : { indice: i, descanso: x.descansoSeg };
    if (dupla) setIndice(passo.indice);
    // a última série do treino não abre descanso, e fecha o que estava correndo (antes, ele ficava na tela, sem nada a seguir)
    const acabouTudo = acabou(depois[passo.indice]!) && proximoIndice(depois, passo.indice, soltos, paradoAntes) === null;
    setDevido(passo.descanso === null && !acabouTudo ? { segundos: x.descansoSeg, de: feito.exId } : null);
    if (passo.descanso === null || acabouTudo) descanso.parar();
    else descanso.iniciar(passo.descanso);
    window.scrollTo?.(0, 0);
  };

  // "Quantas ainda conseguiria?": a última série feita e, na dupla, a de cada um
  const ultimoFeito = itens.findIndex((t) => t.feito.exId === ordem.at(-1));
  const feitoPorUltimo = ultimoFeito >= 0 ? ultimoFeito : i;
  const perguntas = (dupla?.includes(feitoPorUltimo) ? dupla : [feitoPorUltimo]).flatMap((k) => {
    const t = itens[k]!;
    return t.feito.series.length && !t.feito.interrompido ? [{ k, n: t.feito.series.length - 1, x: t.x, rir: t.feito.series.at(-1)!.rir }] : [];
  });
  const responder = (p: Pergunta, rir: number | undefined) => {
    const { series, exId } = itens[p.k]!.feito;
    const { rir: _antes, ...semResposta } = series[p.n]!;
    void _antes;
    atualizar((s) => responderReserva(s, { exIndex: p.k, n: p.n }, rir, ehAcerto(p.k, series.slice(0, p.n), { ...semResposta, ...(rir !== undefined ? { rir } : {}) })));
    // a resposta acerta o peso da próxima série, a não ser que a pessoa já o tenha mudado
    if (preenchidas.some((y) => y.exId === exId && y.feitas === series.length && y.mexida)) return;
    setPreenchidas((l) => l.filter((y) => y.exId !== exId));
    if (p.k === i) setCorrecoes((c) => c + 1);
  };
  const pergunta = <PerguntaReserva perguntas={perguntas} comAjuda={!estado.historico.length} aoResponder={responder} />;
  // "Aparelho ocupado": o exercício (os dois, na dupla) vai para o fim da lista, se ainda há outro a fazer antes dele
  const aDeixar = dupla?.every((k) => !acabou(itens[k]!)) ? [...dupla] : [i];
  const podeDeixar = !completo && !superado(itens, i) && itens.some((t, k) => k > Math.max(...aDeixar) && !acabou(t) && !superado(itens, k));
  const deixarParaDepois = () => {
    const { onde } = paraOFim(sessao.exercicios, aDeixar);
    const nova = itens.map((_, k) => itens[onde.indexOf(k)]!);
    atualizar((s) => deixarParaOFim(s, aDeixar));
    // o que aponta para o lugar na lista acompanha a mudança
    setNotasDeAgora((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [onde[Number(k)]!, v])));
    setAviso((a) => a && { ...a, alvos: a.alvos.map((k) => onde[k]!) });
    const vem = nova.findIndex((t, k) => k >= Math.min(...aDeixar) && !acabou(t) && !superado(nova, k));
    const par = duplaDe(nova, vem, { jaFez, soltos });
    fecharGuia();
    setSalva(null);
    setCorrigindo(null);
    setTroca(null);
    setRascunho(null);
    setPainel('nenhum');
    setIndice(par ? vezDe(nova, par) : vem);
    // no meio da rodada, o descanso que a dupla tinha adiado vem agora, como em `largar`
    if (devido && !descanso.ativo) {
      descanso.iniciar(devido.segundos);
      setDevido(null);
      setVerSerie(false);
    } else setVerSerie(true);
    window.scrollTo?.(0, 0);
  };

  // na dupla, a última série feita pode ser a do outro exercício
  const ultimaSerieEm = dupla ? ultimaFeita(itens, dupla, ordem) : feito.series.length ? i : null;
  const nomesDe = (alvos: number[]) => alvos.map((k) => itens[k]!.x.nome).join(' e ');
  /** A orientação de uma nota de dor no exercício `k`, com a carga de agora: a da última série feita ou, antes da 1ª, a da
   *  última vez. Sem carga menor para usar (a placa 1, o halter mais leve), ela não manda reduzir. */
  const orientacaoDaDor = (k: number, nota: number) => {
    const t = itens[k]!;
    const cargaAgora = t.feito.series.at(-1)?.carga ?? ultimaSerie(estado.historico, t.x.exId, opcoesDe(t.x.exId).local)?.carga;
    return avaliarDor(nota, false, cargaAgora ? haCargaMenor(cargaAgora, opcoesDaCargaEm(k)) : true);
  };
  // A dor e os sinais que encerram só o exercício, nos exercícios `alvos` (um; ou os dois da dupla, se a pessoa não disse
  // em qual foi: seguranca.dor.dupla). Na dupla, a orientação começa com o nome, porque a tela pode estar no outro.
  const sentiuDor = (nota: number, alvos: number[], antes?: Sessao) => {
    const encerra = avaliarDor(nota).acao === 'encerrar-exercicio';
    const partes = alvos.map((k) => {
      const t = itens[k]!;
      // Vale a maior nota do exercício hoje (seguranca.dor.escala): uma nota menor não muda a orientação, e a tela diz isso.
      const maior = Math.max(nota, dorDoExercicio(t.feito));
      const r = t.feito.interrompido ? avaliarDor(DOR.ajustarAte + 1) : orientacaoDaDor(k, maior);
      // A nota fica guardada (seguranca.dor.escala; R5a): na última série feita ou, sem série, no exercício
      // (e passa para a próxima série; se a dor encerra o exercício antes dela, a nota fica nele).
      const guardada =
        maior > nota
          ? ` Vale a maior nota deste exercício hoje: ${maior}.`
          : nota === 0
            ? ''
            : t.feito.series.length
              ? ` Nota ${nota} guardada na série ${t.feito.series.length}.`
              : encerra
                ? ` Nota ${nota} guardada neste exercício.`
                : ` Nota ${nota} guardada na próxima série que você registrar.`;
      return { r, texto: `${dupla ? `${t.x.nome}: ` : ''}${r.mensagem}${guardada}` };
    });
    setAviso({ texto: partes.map((y) => y.texto).join(' '), regraId: partes[0]!.r.regraId, alvos });
    atualizar((s) => gravarSintoma(s, nota, alvos, antes));
    const agora = Date.now();
    setNotasDeAgora((l) => {
      const novas = { ...l };
      for (const k of alvos) if (nota > 0 || l[k]) novas[k] = juntarNota(l[k], itens[k]!.feito, nota, agora);
      return novas;
    });
    if (nota >= DOR.ajustarDe) setJaBaixou((l) => l.filter((id) => !alvos.some((k) => itens[k]!.feito.exId === id)));
    if (encerra) encerrou(alvos);
    else setPainel('nenhum');
  };
  const sentiuSinal = (sinal: Sinal, alvos: number[], antes?: Sessao) => {
    const r = avaliarSinal(sinal);
    setAviso({ texto: `${dupla ? `${nomesDe(alvos)}: ` : ''}${r.mensagem}`, regraId: r.regraId, alvos });
    atualizar((s) => gravarSintoma(s, sinal, alvos, antes));
    esquecerNotas(alvos);
    encerrou(alvos);
  };
  /** "Errei a nota": sai a maior das notas de agora. Sem outra nota, a folha abre de novo para dar a certa. */
  const erreiANota = (alvos: number[]) => {
    const certos = alvos.filter((k) => notasDeAgora[k]);
    atualizar((s) => certos.reduce((e, k) => desfazerNota(e, k, notasDeAgora[k]!).estado, s));
    const novas = { ...notasDeAgora };
    let sobrou = false;
    for (const k of certos) {
      const { restam } = desfazerNota(estado, k, notasDeAgora[k]!);
      if (restam.length) novas[k] = { ...notasDeAgora[k]!, notas: restam };
      else delete novas[k];
      sobrou ||= restam.length > 0;
    }
    setNotasDeAgora(novas);
    setAviso(null);
    setDoisEncerrados(null);
    setPainel(sobrou ? 'nenhum' : 'sentir');
  };
  /** O sintoma para o relógio; na dupla, o outro exercício ainda tem direito ao resto do descanso. */
  const cortarDescanso = () => {
    if (dupla && descanso.ativo) setDevido(descanso.resta > 0 && ultimaSerieEm !== null ? { segundos: Math.ceil(descanso.resta), de: itens[ultimaSerieEm]!.feito.exId } : null);
    descanso.parar();
  };
  /** Um exercício encerrado por segurança: a tela vai para ele e oferece a alternativa; com os dois encerrados, uma de cada vez. */
  const encerrou = (alvos: number[]) => {
    cortarDescanso();
    if (alvos.length > 1) setDevido(null);
    const primeiro = alvos.includes(i) ? i : alvos[0]!;
    const resta = alvos.find((k) => k !== primeiro);
    setIndice(primeiro);
    // um 2º sintoma durante a 1ª troca não tira a oferta do outro
    setDoisEncerrados((d) => (resta !== undefined ? { resta: itens[resta]!.feito.exId } : d?.resta ? d : null));
    setPainel('trocar');
  };
  /** Fecha a troca deste exercício (`entrou`: a alternativa ocupou um lugar novo na lista) e abre a do outro, se falta. */
  const fecharTroca = (entrou = false) => {
    const k = doisEncerrados?.resta ? itens.findIndex((t) => t.feito.exId === doisEncerrados.resta) : -1;
    if (k >= 0) {
      setDoisEncerrados({ resta: null });
      setIndice(entrou && k > i ? k + 1 : k);
      return;
    }
    if (entrou) setIndice(i + 1);
    setDoisEncerrados(null);
    setPainel('nenhum');
  };
  const perguntarEmQual = (qual: number | Sinal, par: number[]) => {
    setSintoma({ qual, antes: sessao });
    if (sintomaEncerra(qual)) cortarDescanso();
    atualizar((s) => gravarSintoma(s, qual, par));
    setPainel('qual');
  };
  const sentiuEm = (alvos: number[]) => {
    if (!sintoma) return;
    const { qual, antes } = sintoma;
    setSintoma(null);
    if (typeof qual === 'number') sentiuDor(qual, alvos, antes);
    else sentiuSinal(qual, alvos, antes);
  };
  // "Senti algo" continua ao alcance com qualquer folha aberta. Na pergunta, sem resposta: vale para os dois.
  const tocarSentiAlgo = () => {
    if (painel === 'qual' && dupla) sentiuEm(dupla);
    // nenhuma outra folha fica por cima da orientação (a do peso e a das repetições se fecham no registro)
    setCorrigindo(null);
    setPainel(painel === 'sentir' ? 'nenhum' : 'sentir');
  };

  // A orientação da dor de 3 ou mais, ou da parada por um sinal, fica à vista enquanto a pessoa está no exercício
  // (31/12/2026): antes, sair dele e voltar a apagava. Na dupla, o aviso de agora pode ser do outro: aparecem os dois.
  const daDor = dorDoExercicio(feito);
  const deste =
    feito.interrompido && daDor <= DOR.ajustarAte ? avaliarSinal('formigamento').mensagem : daDor >= DOR.ajustarDe ? orientacaoDaDor(i, daDor).mensagem : null;
  const avisos = [...(aviso ? [aviso] : []), ...(deste && !aviso?.alvos.includes(i) ? [{ texto: `${dupla ? `${x.nome}: ` : ''}${deste}`, alvos: [i] }] : [])];
  const caixasDeAviso = (classe: string) =>
    avisos.map((a) => (
      <div key={a.alvos.join()} className={classe} role="alert">
        <p>{a.texto}</p>
        {a.alvos.some((k) => notasDeAgora[k]) && (
          <button type="button" className="link-botao" onClick={() => erreiANota(a.alvos)}>
            Errei a nota
          </button>
        )}
      </div>
    ));
  const dicaDaReserva = (k: number | null) => passouEm(k) && <p className="dica" role="status">{pareAntes(itens[k!]!.x.rir)}</p>;

  return (
    <div
      onClickCapture={semToqueDuplo}
      data-cor={cor}
      style={{ '--resta': descanso.dur ? Math.max(0, Math.min(1, descanso.resta / descanso.dur)).toFixed(3) : '0' } as React.CSSProperties}
      className={`wrap app treino-tela${noRelogio ? ' descansando' : ''}${invertida ? ' invertida' : ''}${!noRelogio && !preso.solto ? ' presa' : ''}`}
    >
      {noRelogio && <span className="nivel" aria-hidden="true" />}
      {/* Cabeçalho do treino: voltar ao início sem perder nada, a lista do treino e "Senti algo" sempre à vista. */}
      <header className="top">
        <div className="brand cab-treino">
          <Link to="/programa" className="volta-inicio" aria-label="Voltar ao início; o treino fica salvo">
            <Icone nome="x" />
          </Link>
          {/* só "1 de 6" à vista; o nome do treino fica para o leitor de tela. Um toque abre a lista do treino. */}
          <button type="button" className="lista-do-topo" aria-haspopup="dialog" onClick={() => setPainel('lista')}>
            <span>
              <span className="sr">{dia.nome}, {dupla ? 'exercícios' : 'exercício'} </span>
              {dupla ? `${dupla[0] + 1} e ${dupla[1] + 1}` : i + 1} de {itens.length}
              <span className="sr">: ver a lista do treino</span>
            </span>
            <Icone nome="list" />
          </button>
          <button type="button" className="alerta-topo" aria-expanded={painel === 'sentir'} onClick={tocarSentiAlgo}>
            <Icone nome="triangle-alert" />
            Senti algo
          </button>
        </div>
        {/* onde a pessoa está no treino: uma marca por série, juntas por exercício */}
        <ol className="prog-treino" aria-hidden="true">
          {itens.map((t, n) => (
            <li key={n} className={acabou(t) ? 'feito' : n === i || dupla?.includes(n) ? 'atual' : undefined} style={{ '--peso': t.x.series } as React.CSSProperties}>
              {Array.from({ length: t.x.series }, (_, k) => (
                <i key={k} className={k < t.feito.series.length ? 'feita' : k === t.feito.series.length && n === i && !completo ? 'agora' : undefined} />
              ))}
            </li>
          ))}
        </ol>
      </header>
      <main className="conteudo sessao">
        <AvisoSalvar />
        {/* a orientação de segurança (dor, sinal de alerta) fica sempre à vista, na série e no descanso */}
        {painel === 'nenhum' && caixasDeAviso('warnbox aviso-seguranca')}
        {noRelogio && (
          <PainelDescanso
            d={descanso}
            acao={
              <button
                type="button"
                className="btn"
                disabled={recemSalva}
                onClick={() => {
                  descanso.parar();
                  // com o exercício completo, a tela anuncia o próximo: o botão leva a ele, e não ao que já terminou
                  if (completo) pular();
                }}
              >
                {!completo ? 'Começar agora' : faltou ? 'Fazer o que faltou' : 'Próximo exercício'}
              </button>
            }
          >
            {pergunta}
            {/* a resposta acerta o peso: o motivo aparece logo embaixo dela */}
            {calNaSessao.ultima && feito.series.at(-1)?.rir !== undefined && !completo ? <p className="dica" role="status">{calNaSessao.ultima.motivo}</p> : dicaDaReserva(ultimaSerieEm)}
            {perguntas.length > 0 && (
              <p className="voce-fez">
                <span role="status">
                  {salva && erroAoSalvar ? `Série ${salva.numero} anotada, mas não salva` : salva ? `Série ${salva.numero} salva` : 'Você fez'}: {resumoDa(perguntas.find((p) => p.k === feitoPorUltimo) ?? perguntas[0]!)}
                </span>
                {salva && (
                  <button type="button" className="link-botao" onClick={desfazerSalva}>
                    Desfazer
                  </button>
                )}
                <button type="button" className="link-botao" aria-haspopup="dialog" onClick={() => setCorrigindo({ k: feitoPorUltimo, n: itens[feitoPorUltimo]!.feito.series.length - 1 })}>
                  Corrigir
                </button>
              </p>
            )}
            <div className="aseguir" data-cor={corDo(aSeguir?.exId)}>
              {aSeguir?.animacaoId && (
                <button
                  type="button"
                  className="ver-movimento"
                  aria-label={`Ver o movimento de ${aSeguir.nome.toLowerCase()}`}
                  aria-haspopup="dialog"
                  onClick={() => {
                    setGuiaDoDescanso(aSeguir.animacaoId);
                    setGuiaAmpliado(true);
                  }}
                >
                  <Miniatura animacaoId={aSeguir.animacaoId} />
                </button>
              )}
              <div className="txt">
                <span>
                  {completo
                    ? `A seguir, ${duplaASeguir ? `exercícios ${duplaASeguir[0] + 1} e ${duplaASeguir[1] + 1}` : `exercício ${proximo! + 1}`} de ${itens.length}`
                    : `A seguir, ${rodada ? `rodada ${rodada.n} de ${rodada.de}` : `série ${feito.series.length + 1} de ${x.series}`}`}
                </span>
                <b>{aSeguir?.nome}</b>
                {duplaASeguir && <span>Dupla com {itens[duplaASeguir[0] === proximo ? duplaASeguir[1] : duplaASeguir[0]]!.x.nome.toLowerCase()}</span>}
                {!completo && rodada && outro && !acabou(outro) && dupla[0] === i && <span>Depois, {outro.x.nome.toLowerCase()}</span>}
              </div>
              {!completo && rascunho && (
                <button type="button" className="link-botao" aria-haspopup="dialog" aria-label={rascunho.carga ? `Mudar o peso da próxima série: ${textoCarga(rascunho.carga, x.exId)}` : 'Escolher o peso da próxima série'} onClick={rascunho.mudarPeso}>
                  {rascunho.carga ? (rascunho.carga.tipo === 'degrau' ? 'Mudar' : `${numeroBr(numeroDaCarga(rascunho.carga)!)} kg`) : 'Peso'}
                  <Icone nome="chevron-down" />
                </button>
              )}
            </div>
          </PainelDescanso>
        )}

        <div className="guia-do-treino" hidden={noRelogio}>
          {descanso.ativo && (
            <button type="button" className="faixa-descanso" onClick={() => setVerSerie(false)}>
              <span>{descanso.resta <= 0 ? 'Hora da próxima série' : 'Descanso'}</span>
              <span className="num">{descanso.resta <= 0 ? `+${tempo(Math.floor(-descanso.resta))}` : tempo(Math.ceil(descanso.resta))}</span>
            </button>
          )}
          {salva && !descanso.ativo && (
            <div className="desfazer" role="status">
              <span>{erroAoSalvar ? `Série ${salva.numero} anotada, mas não salva` : `Série ${salva.numero} salva`}
{salva.indice !== i && <span className="sr">: {itens[salva.indice]?.x.nome}</span>}</span>
              <button type="button" onClick={desfazerSalva}>
                Desfazer
              </button>
            </div>
          )}
          {x.animacaoId ? (
            <>
              <div className="palco-da-serie">
                <PalcoTreino key={x.animacaoId} animacaoId={x.animacaoId} aoAmpliar={() => setGuiaAmpliado(true)} parado={guiaAmpliado} />
                {daDupla}
              </div>
              {/* seguranca.montagem: exercício com travas ou ancoragem. A nota inteira está no guia ampliado (que abre sozinho
                  na 1ª vez); aqui fica o caminho de um toque, para o Boneco não perder o lugar (22/11/2026). */}
              {POR_ID[x.exId]?.tags.includes('montagem') && (
                <button type="button" className="ver-montagem" onClick={() => setGuiaAmpliado(true)}>
                  <b>Montagem segura:</b> veja antes da série
                </button>
              )}
            </>
          ) : (
            <>
              <CartaoTexto exId={x.exId} />
              {daDupla}
            </>
          )}
          {!x.animacaoId && !temCartao(x.exId) && (
            <p className="ajuda">Sem guia ainda. Se não conhece este exercício, troque por um com guia em "Trocar".</p>
          )}
          {desfazerAFalta && (
            <p className="ajuda">
              Treinos ajustados.{' '}
              <button type="button" className="link-botao" onClick={desfazerAFalta}>
                Desfazer
              </button>
            </p>
          )}
          {trocaDoLocal ? (
            <p className="ajuda troca-local">
              {trocaDoLocal.motivo.charAt(0).toUpperCase() + trocaDoLocal.motivo.slice(1)}.
            </p>
          ) : (
            feito.noLugarDe && (
              <p className="ajuda">
                No lugar de {POR_ID[feito.noLugarDe]?.nome.toLowerCase()}, {ficouSempre ? 'também nos próximos' : 'só neste treino'}.
                <span className="acoes-troca">
                  {nosProximos !== 'nao' && (
                    <button
                      type="button"
                      className="link-botao"
                      onClick={() => atualizar((s) => (ficouSempre ? soNesteTreino : trocarSempre)(s, sessao.diaId, feito.noLugarDe!, feito.exId, agoraIso()))}
                    >
                      {ficouSempre ? 'Só neste treino' : 'Trocar sempre'}
                    </button>
                  )}
                {troca?.entrou === feito.exId && !feito.series.length && !feito.interrompido && feito.dorSemSerie === undefined && (
                    <button
                      type="button"
                      className="link-botao"
                      onClick={() => {
                        atualizar((s) => desfazerTroca(ficouSempre ? soNesteTreino(s, sessao.diaId, feito.noLugarDe!, feito.exId) : s, troca));
                        setTroca(null);
                        setNotasDeAgora({});
                        setSalva(null);
                        irPara(Math.max(0, troca.antes.findIndex((y) => (y.noLugarDe ?? y.exId) === feito.noLugarDe)));
                      }}
                    >
                      Desfazer a troca
                    </button>
                )}
                </span>
              </p>
            )
          )}
        </div>

        {/* o nome, as séries feitas, os números, a reserva e o botão: um bloco só, preso embaixo, perto do polegar */}
        <div ref={preso.ref} className={`registro-bloco${preso.solto ? ' solto' : ''}`} hidden={noRelogio}>
          <div className="ex-sessao">
            <div>
              <p className="meta onde-na-serie">
                {completo ? 'Feito' : rodada ? `Rodada ${rodada.n} de ${rodada.de}` : `Série ${feito.series.length + 1} de ${x.series}`}
                <span className="sr">. {seriesPorExtenso(x.series, x.reps)}{x.unilateral ? ' cada lado' : ''}</span>
                {x.dropSet && ', a última em drop set'}
              </p>
              <Titulo key={x.exId}>{x.nome}</Titulo>
            </div>
            <div className="acoes-do-exercicio">
              <button type="button" className="link-botao btn-trocar" aria-haspopup="dialog" onClick={() => setPainel('trocar')}>
                <Icone nome="arrow-left-right" />
                Trocar
              </button>
              {podeSeparar && (
                <button type="button" className="link-botao" onClick={separar}>
                  {rodada ? 'Fazer separado' : 'Fazer em dupla'}
                </button>
              )}
            </div>
          </div>

          {seriesFeitas}

          {feito.interrompido ? (
            <div className="warnbox">
              Exercício encerrado. Troque pela alternativa ou siga para o próximo.
            </div>
          ) : pausado ? (
            <ParadaAnterior
              temAlternativa={opcoesDeTroca.some((a) => a !== x.exId && !paradaAnterior(estado.historico, a))}
              aoVerAlternativas={() => setPainel('trocar')}
              aoSeguir={() => (ultimo ? pedirTerminar() : pular())}
              ultimo={ultimo}
              aoVoltar={() => {
                setSemSintoma((l) => [...l, x.exId]);
                // o botão tocado some: o foco volta ao nome do exercício, e não ao início da página
                document.querySelector<HTMLElement>('.ex-sessao h1')?.focus();
              }}
            />
          ) : !completo ? (
            <>
              {feito.series.length === 0 && (
                <div className="dicas-serie">
                  {!doeuHoje && <Sugestao x={x} estado={estado} inventario={inventario} opcoes={opcoesCargaHoje} naTela={rascunho?.carga} />}
                  {/* régua cara-humana, cortes aprovados pelo Gustavo em 22/11/2026: o lembrete do aquecimento aparece uma vez, no 1º exercício do treino, e
                      não em cada exercício que abre um grupo (tempo.aquecimento; a regra inteira está em "Entenda o treino") */}
                  {i === 0 && precisaAquecer(listaDeHoje, 0) && (
                    <p className="dica">
                      Aqueça {doOutroLado !== null && precisaAquecer(listaDeHoje, doOutroLado) ? 'os dois' : 'antes'}: 1–2 séries leves, sem contar.
                    </p>
                  )}
                  {/* tempo.superserie.primeira-vez: a lista do programa diz "dupla", e a tela conduz um de cada vez */}
                  {separado === 'primeira-vez' && !itens[parDe(itens, i)!]!.feito.series.length && <p className="dica">Hoje, um de cada vez. A dupla começa na próxima.</p>}
                </div>
              )}
              {feito.series.length > 0 && !doeuHoje && <MetaDaSerie x={x} feitas={feito.series} estado={estado} inventario={inventario} opcoes={opcoesCargaHoje} naTela={rascunho?.carga} />}
              {(calNaSessao.calibrando || calNaSessao.fim) && calNaSessao.ultima ? (
                <p className="dica calibracao" role="status">
                  {calNaSessao.ultima.motivo}
                </p>
              ) : (
                dicaDaReserva(i)
              )}
              <RegistroSerie
                key={`${i}-${feito.exId}-${feito.series.length}-${correcoes}`}
                x={x}
                numero={feito.series.length + 1}
                anteriores={feito.series}
                dorDaVez={dorDaVez}
                aoFazer={feita}
                travado={!!dupla && recemSalva}
                comFolha={painel !== 'nenhum'}
                aoRascunho={aoRascunho}
                guardada={preenchidas.find((p) => p.exId === feito.exId && p.feitas === feito.series.length)}
                estado={estado}
                inventario={inventario}
                opcoes={opcoesCargaHoje}
                aoPesosOutros={(maxKg) => atualizar((s) => corrigirHalterMaisPesado(s, s.sessaoAtual, maxKg))}
              />
            </>
          ) : (
            <>
              <p className="status-ok">Séries completas.</p>
              {/* sem descanso depois da última série do treino, a pergunta vem aqui */}
              {!descanso.ativo && ultimo && pergunta}
              {dicaDaReserva(i)}
            </>
          )}

          {completo && (
            <nav className="nav-sessao" aria-label="Exercícios">
              {ultimo ? (
                <button type="button" className="btn" onClick={pedirTerminar}>
                  Terminar treino
                </button>
              ) : (
                <>
                  <button type="button" className="btn" onClick={pular}>
                    {faltou ? `Fazer o que faltou: ${itens[proximo]!.x.nome.toLowerCase()}` : 'Próximo exercício'}
                  </button>
                  {faltou && (
                    <button type="button" className="btn sec" onClick={pedirTerminar}>
                      Terminar treino
                    </button>
                  )}
                </>
              )}
            </nav>
          )}
        </div>

        {painel === 'trocar' && (
          <Folha key={x.exId} titulo={doisEncerrados ? `Trocar ${x.nome.toLowerCase()} por:` : 'Trocar por:'} aoFechar={() => fecharTroca()} livre={() => document.querySelector<HTMLElement>('.alerta-topo')} fecharAoTocarLivre={false}>
            {caixasDeAviso('warnbox')}
            {!doisEncerrados && !feito.interrompido && opcoesDeFalta(feito.exId, {}).length > 0 && (
              <button type="button" className="acao-larga" onClick={() => setPainel('falta')}>
                Não tem nesta academia
                <small>Ajusta todos os treinos</small>
              </button>
            )}
            <TrocarExercicio
              atual={feito.exId}
              funcao={vaga?.funcao}
              preferidos={estado.preferidos}
              aoPreferir={(funcao, id) => atualizar((s) => alternarPreferencia(s, funcao, id))}
              alternativas={opcoesDeTroca}
              semAsDeHoje={!!vaga?.alternativas.length}
              podeSempre={(alt) => trocaNosProximos(estado, sessao.diaId, feito.noLugarDe ?? feito.exId, alt, agoraIso()) !== 'nao'}
              aoTrocar={(alt, sempre) => {
                const vez = agoraIso();
                atualizar((s) => {
                  const trocado = trocarExercicio(s, i, alt);
                  return sempre ? trocarSempre(trocado, sessao.diaId, feito.noLugarDe ?? feito.exId, alt, vez) : trocado;
                });
                setTroca({ entrou: alt, antes: sessao.exercicios });
                // os números da lista mudam de lugar: a janela do "Errei a nota" fecha para todos
                setNotasDeAgora({});
                if (!doisEncerrados?.resta) setAviso(null);
                // a lista mudou de lugar: o "Desfazer" da série salva apontaria para outro exercício
                setSalva(null);
                fecharTroca(ficaNaTroca(feito));
              }}
            />
            {podeDeixar && !doisEncerrados && (
              <button type="button" className="acao-larga" onClick={deixarParaDepois}>
                Aparelho ocupado
                <small>Deixar para o fim da lista</small>
              </button>
            )}
          </Folha>
        )}
        {painel === 'falta' && localDaqui && (
          <FolhaDaFalta
            exId={feito.exId}
            localId={localDaqui}
            aoFechar={() => setPainel('nenhum')}
            aoAjustar={(_voltar, antes, depois) => {
              const lista = depois.sessaoAtual!.exercicios;
              setAntesDaFalta({ antes, sessao: JSON.stringify(lista) });
              setTroca(null);
              // os números da lista mudam de lugar, como na troca
              setNotasDeAgora({});
              setSalva(null);
              setAviso(null);
              const vagaDela = feito.noLugarDe ?? feito.exId;
              const k = lista.reduce((achou, y, n) => ((y.noLugarDe ?? y.exId) === vagaDela ? n : achou), -1);
              irPara(k >= 0 ? k : Math.min(i, lista.length - 1));
            }}
          />
        )}
        {painel === 'sentir' && (
          <Folha titulo="O que você sentiu?" aoFechar={() => setPainel('nenhum')} livre={() => document.querySelector<HTMLElement>('.alerta-topo')} fecharAoTocarLivre={false}>
            <Sentir
              aoDor={(nota) => {
                if (!dupla || nota === 0) return sentiuDor(nota, [i]);
                perguntarEmQual(nota, dupla);
              }}
              aoSinal={(sinal) => {
                // o que encerra o treino encerra com um toque, sem pergunta nenhuma antes
                if (avaliarSinal(sinal).acao === 'encerrar-sessao') return terminar(true, sinal === 'cauda-equina' ? sinal : undefined);
                if (!dupla) return sentiuSinal(sinal, [i]);
                perguntarEmQual(sinal, dupla);
              }}
            />
          </Folha>
        )}

        {/* seguranca.dor.dupla: quem fecha sem responder tem a dor anotada nos dois */}
        {painel === 'qual' && dupla && (
          <Folha titulo="Em qual dos dois?" aoFechar={() => sentiuEm(dupla)} livre={() => document.querySelector<HTMLElement>('.alerta-topo')} fecharAoTocarLivre={false}>
            <EmQual nomes={dupla.map((k) => itens[k]!.x.nome)} aoEscolher={(n) => sentiuEm([dupla[n]!])} />
          </Folha>
        )}

        {guiaAmpliado && (guiaDoDescanso ?? x.animacaoId) && painel === 'nenhum' && (
          <Folha titulo="Como fazer" aoFechar={fecharGuia} livre={() => document.querySelector<HTMLElement>('.alerta-topo')} fecharAoTocarLivre={false}>
            <PalcoTreino key={`grande-${guiaDoDescanso ?? x.animacaoId}`} animacaoId={(guiaDoDescanso ?? x.animacaoId)!} ampliado />
            {guiaCompleto && !guiaDaPrimeiraVez && (
              <Link className="btn sec" to={linkDoGuia(guiaCompleto.x.animacaoId!, { de: 'treino', diaId: sessao.diaId, exId: guiaCompleto.x.exId, vaga: guiaCompleto.feito.noLugarDe })}>
                Ver o guia completo
              </Link>
            )}
            {guiaDaPrimeiraVez && (
              <button type="button" className="btn entendi" onClick={fecharGuia}>
                Entendi
              </button>
            )}
          </Folha>
        )}
        {serieACorrigir && aCorrigir && corrigindo !== null && (
          <CorrigirSerie
            key={`${corrigindo.k}-${corrigindo.n}`}
            exId={aCorrigir.exId}
            numero={corrigindo.n + 1}
            serie={serieACorrigir}
            degraus={opcoesCarga(aCorrigir.exId, inventario).degraus?.length}
            aoGuardar={(nova) => {
              const onde = { exIndex: corrigindo.k, n: corrigindo.n };
              // a série é salva antes da resposta: com a resposta dada aqui, a marca de acerto do peso é refeita
              const { rir: _rir, ...serie } = serieACorrigir;
              void _rir;
              const acerto = ehAcerto(onde.exIndex, aCorrigir.series.slice(0, onde.n), { ...serie, ...nova });
              atualizar((e) => responderReserva(corrigirSerie(e, onde, nova), onde, nova.rir, acerto));
              esquecerNotas([corrigindo.k]);
              setCorrigindo(null);
              // a próxima série é refeita a partir do valor corrigido
              setPreenchidas((l) => l.filter((p) => p.exId !== aCorrigir.exId));
              setCorrecoes((c) => c + 1);
            }}
            aoApagar={() => {
              atualizar((e) => apagarSerie(e, { exIndex: corrigindo.k, n: corrigindo.n }));
              esquecerNotas([corrigindo.k]);
              saiuSerieDe(aCorrigir.exId, aCorrigir.series.length - 1 - corrigindo.n);
              setDevido((d) => (d?.de === aCorrigir.exId ? null : d));
              setCorrigindo(null);
            }}
            aoFechar={() => setCorrigindo(null)}
          />
        )}
        <PrimeiraVez
          chave={`${sessao.id}:${x.exId}`}
          quando={!!x.animacaoId && nuncaFez && !pausado && !feito.interrompido && !noRelogio && painel === 'nenhum'}
          abrir={() => {
            setGuiaDaPrimeiraVez(true);
            setGuiaAmpliado(true);
          }}
        />

        {painel === 'lista' && (
          <Folha titulo={dia.nome} aoFechar={() => setPainel('nenhum')} livre={() => document.querySelector<HTMLElement>('.alerta-topo')} fecharAoTocarLivre={false}>
            <ListaDoTreino itens={itens} abertos={dupla ?? [i]} aoAbrir={abrir} />
            {ultimaSerieEm !== null && (
              <button
                type="button"
                className="btn sec"
                onClick={() => {
                  atualizar((s) => desfazerSerie(s, ultimaSerieEm));
                  saiuSerieDe(itens[ultimaSerieEm]!.feito.exId);
                  setDevido(null);
                  setDoisEncerrados(null);
                  setSalva(null);
                  setIndice(ultimaSerieEm);
                  setPainel('nenhum');
                }}
              >
                Desfazer a última série{dupla ? `: ${itens[ultimaSerieEm]!.x.nome.toLowerCase()}` : ''}
              </button>
            )}
            <button type="button" className="btn sec" onClick={() => setPainel('terminar')}>
              Terminar o treino agora
            </button>
          </Folha>
        )}
        {painel === 'terminar' && (
          <Folha titulo="Terminar o treino agora?" aoFechar={() => setPainel('nenhum')} livre={() => document.querySelector<HTMLElement>('.alerta-topo')} fecharAoTocarLivre={false} rotuloFechar="Voltar">
            {semSerie(estado) ? (
              // registro.treino-feito (R5a): sem nenhuma série, o treino não conta e o dia não muda; descartar é a saída principal.
              <p>
                Nenhuma série registrada: este treino não conta, e o próximo continua sendo este dia.
              </p>
            ) : (
              <p>
                {itens.filter(acabou).length} de {itens.length} exercícios feitos. O que foi registrado fica salvo.
              </p>
            )}
            <button type="button" className="btn" onClick={() => setPainel('nenhum')}>
              Continuar treinando
            </button>
            {/* um exercício encerrado por segurança fica guardado, mesmo sem série: descartar apagaria o aviso do próximo treino */}
            {semSerie(estado) && !itens.some((t) => t.feito.interrompido) ? (
              <>
                <button
                  type="button"
                  className="btn sec"
                  onClick={() => {
                    descanso.parar();
                    atualizar((s) => descartarSessao(s));
                    navigate('/programa', { replace: true });
                  }}
                >
                  Descartar este treino
                </button>
                <button type="button" className="btn ter" onClick={() => terminar()}>
                  Guardar mesmo assim
                </button>
              </>
            ) : (
              <button type="button" className="btn sec" onClick={() => terminar()}>
                Terminar o treino
              </button>
            )}
          </Folha>
        )}
      </main>
    </div>
  );

}

/**
 * Os dois exercícios de "Em qual dos dois?". Por 1 s eles não respondem: a pergunta abre onde estava o sintoma, e um
 * toque duplo escolheria um deles sem a pessoa ver (revisão de 31/12/2026).
 */
function EmQual({ nomes, aoEscolher }: { nomes: string[]; aoEscolher: (n: number) => void }) {
  const [cedo, setCedo] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setCedo(false), 1000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="pilha">
      {nomes.map((nome, n) => (
        <button key={nome} type="button" className="btn sec" disabled={cedo} onClick={() => aoEscolher(n)}>
          {nome}
        </button>
      ))}
    </div>
  );
}

type PropsDaMeta = { x: ExercicioPrescrito; estado: Estado; inventario: Inventario; opcoes: OpcoesSugestao; /** A carga escolhida na tela. */ naTela: Carga | undefined };

// A meta do dia em números (28/12/2026; docs/revisoes/carga-com-motivo): a carga de hoje, o que buscar em cada série e o
// motivo. Quem troca a carga na tela fica sem a meta, que valia para a outra. O motivo com o selo da regra fica em
// "Entenda o treino".
function Sugestao({ x, estado, inventario, opcoes, naTela }: PropsDaMeta) {
  const meta = metaDoExercicio(estado.historico, x, inventario, opcoes);
  if (meta) {
    const t = metaEmPalavras(naTela && !igual(naTela, meta.carga) ? { carga: meta.carga, modo: 'carga' } : meta, x.exId);
    return (
      <>
        <p className="dica">
          <b>{t.hoje}</b>
        </p>
        {t.apoio && <p className="dica apoio-da-meta">{t.apoio}</p>}
      </>
    );
  }
  const s = sugestaoDoExercicio(estado.historico, x, inventario, opcoes);
  // 1ª vez (ou 1ª vez nesta máquina neste local): calibração na 1ª série (progressao.calibracao).
  if (!s.proxima && !s.maisLeve && (s.acao === 'calibrar' || (s.acao === 'interromper' && !ultimaSerie(estado.historico, x.exId, opcoes.local))))
    return (
      <p className="dica">
        <b>1ª vez: comece leve.</b>
      </p>
    );
  // volta de uma pausa: a tela diz a carga, sem meta
  const carga = s.proxima ?? s.maisLeve ?? (opcoes.semMeta && s.acao === 'manter' ? ultimaSerie(estado.historico, x.exId, opcoes.local)?.carga : undefined);
  // depois de uma parada por segurança, sem carga menor aqui, a tela não diz "mesma carga" (seguranca.dor.escala)
  if (s.acao === 'interromper' && !carga) return <p className="dica">Não há carga menor aqui: encurte a amplitude ou desacelere.</p>;
  if (s.acao === 'subir' && !carga) return <p className="dica">Passe para a versão livre, sem ajuda.</p>;
  return (
    <p className="dica">
      <b>{carga ? `Hoje: ${textoCarga(carga, x.exId)}` : 'Hoje: mesma carga'}</b>
    </p>
  );
}

/** Da 2ª série em diante, a meta desta série, enquanto a pessoa segue com a carga de hoje. */
function MetaDaSerie({ x, feitas, estado, inventario, opcoes, naTela }: PropsDaMeta & { feitas: SerieRegistrada[] }) {
  const meta = metaDoExercicio(estado.historico, x, inventario, opcoes);
  const n = meta?.reps?.[feitas.length];
  if (!meta || n === undefined || [...feitas.map((y) => y.carga), ...(naTela ? [naTela] : [])].some((c) => !igual(c, meta.carga))) return null;
  return (
    <p className="dica">
      <b>
        {meta.modo === 'mais' ? 'Busque' : 'Repita'} {n} nesta série.
      </b>
    </p>
  );
}

/**
 * O exercício que parou por segurança na última vez (seguranca.dor.escala, seguranca.alerta.musculoesqueletico). TEXTO DE
 * SEGURANÇA: o de quem tem alternativa foi aprovado pelo Gustavo em 28/12/2026 e só muda com a revisão dele. O de quem não
 * tem ("Hoje, pule este exercício.") nasceu depois e espera a revisão no PR.
 */
function ParadaAnterior({ temAlternativa, aoVerAlternativas, aoSeguir, ultimo, aoVoltar }: { temAlternativa: boolean; aoVerAlternativas: () => void; aoSeguir: () => void; ultimo: boolean; aoVoltar: () => void }) {
  return (
    <section className="parada-anterior" aria-label="Aviso de segurança">
      <div className="warnbox seguranca">
        <p>
          Na última vez, você parou este exercício por dor ou formigamento.{' '}
          {temAlternativa ? 'Hoje, use a alternativa.' : 'Hoje, pule este exercício.'} Se continuar, procure avaliação profissional.
        </p>
      </div>
      {temAlternativa ? (
        <button type="button" className="btn" onClick={aoVerAlternativas}>
          Ver alternativas
        </button>
      ) : (
        <button type="button" className="btn" onClick={aoSeguir}>
          {ultimo ? 'Terminar treino' : 'Próximo exercício'}
        </button>
      )}
      <button type="button" className="btn sec" onClick={aoVoltar}>
        Estou sem sintoma: fazer mais leve
      </button>
    </section>
  );
}

/**
 * O bloco do registro (o nome, os números, a reserva e o botão) fica preso embaixo, perto do polegar. Quando ele passa
 * de 75% da altura da tela (zoom ou letra muito grande), volta para o fluxo da página, para não esconder o resto.
 * Enquanto está preso, a folga de rolagem do foco do teclado é a altura dele (WCAG 2.4.11).
 */
function usePainelPreso(chave: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [solto, setSolto] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const h = el.getBoundingClientRect().height;
      const soltar = h > window.innerHeight * 0.75;
      setSolto(soltar);
      document.documentElement.style.scrollPaddingBottom = soltar || !h ? '' : `${Math.ceil(h) + 16}px`;
    };
    medir();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    window.addEventListener('resize', medir);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', medir);
      document.documentElement.style.scrollPaddingBottom = '';
    };
  }, [chave]);
  return { ref, solto };
}

/**
 * Na 1ª vez da pessoa num exercício, o guia grande abre sozinho, uma vez (ideia B do estudo da tela do treino,
 * escolhida pelo Gustavo em 22/11/2026): quem nunca fez o movimento vê primeiro o Boneco, e "Entendi" leva ao registro.
 * "Uma vez" vale por treino e por exercício, e fica na memória da aba (sessionStorage): voltar do guia completo ou
 * recarregar a página não abre de novo. Não é dado de treino e não entra na cópia de segurança.
 */
function PrimeiraVez({ chave, quando, abrir }: { chave: string; quando: boolean; abrir: () => void }) {
  const aoAbrir = useRef(abrir);
  aoAbrir.current = abrir;
  useEffect(() => {
    if (!quando) return;
    const k = `treino-mvp:guia-visto:${chave}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch {
      // sem a memória da aba (modo restrito): abre a cada chegada ao exercício, que é o lado seguro
    }
    aoAbrir.current();
  }, [chave, quando]);
  return null;
}

/** Dois toques seguidos no mesmo lugar, com a tela trocada entre eles: o 2º é engano. */
const TOQUE_DUPLO = { ms: 500, px: 32 };
/**
 * O 2º toque de um toque duplo não vale para o que apareceu embaixo do dedo (31/12/2026). Antes, dois toques em "Pular"
 * fechavam o descanso e marcavam "4+" em "Quantas ainda conseguiria?", sem a pessoa ver. `tela` muda só entre o
 * descanso e a série, e ao abrir a confirmação de terminar: no resto, o 2º toque seguido é de propósito ("Senti algo" inclusive).
 * Vale também para as folhas do treino, que são filhas desta tela no React. O teclado (detail 0) não entra.
 */
function useSemToqueDuplo(tela: string) {
  const ultimo = useRef<{ x: number; y: number; t: number; tela: string } | null>(null);
  return (e: React.MouseEvent) => {
    if (!e.detail) return;
    const agora = { x: e.clientX, y: e.clientY, t: e.timeStamp, tela };
    const antes = ultimo.current;
    if (antes && antes.tela !== tela && agora.t - antes.t < TOQUE_DUPLO.ms && Math.hypot(agora.x - antes.x, agora.y - antes.y) < TOQUE_DUPLO.px) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    ultimo.current = agora;
  };
}

const SINAIS: { id: Sinal; texto: string }[] = [
  { id: 'cauda-equina', texto: 'Dormência entre as pernas ou descontrole da urina ou das fezes' },
  { id: 'dor-articular-aguda', texto: 'Dor aguda ou em pontada numa articulação' },
  // seguranca.alerta.musculoesqueletico (conferência regra por regra, 22/11/2026): a regra lista estes dois sinais, e a
  // folha não tinha. Encerram o exercício, como a dor aguda. Texto decidido pela sessão, por delegação do Gustavo.
  { id: 'estalo-com-dor', texto: 'Estalo com dor' },
  { id: 'dor-irradiada', texto: 'Dor que se espalha pelo braço ou pela perna' },
  { id: 'formigamento', texto: 'Formigamento ou dormência' },
  { id: 'perda-de-forca', texto: 'Perda de força estranha' },
];

/** Os sinais do coração num botão só, no topo (31/12/2026). TEXTO DE SEGURANÇA aprovado pelo Gustavo. */
const SINAL_DO_CORACAO = 'Tontura, dor no peito, falta de ar ou coração irregular';

function Sentir({ aoDor, aoSinal }: { aoDor: (nota: number) => void; aoSinal: (s: Sinal) => void }) {
  return (
    <section className="sentir" aria-label="Senti algo">
      {/* A ordem é texto de segurança, aprovada pelo Gustavo em 31/12/2026: primeiro o sinal do coração, num botão só (quem
          está com tontura não lê quatro opções); logo abaixo a nota de dor, o uso mais comum; depois, os outros sinais. */}
      <div className="grupo-sinais" role="group" aria-label="Encerra o treino">
        <button type="button" className="btn alerta-coracao" onClick={() => aoSinal('coracao')}>
          {SINAL_DO_CORACAO}
        </button>
        <p className="ajuda">Encerra o treino de hoje.</p>
      </div>
      <fieldset className="campo">
        <legend>Dê uma nota para a dor (0 a 10)</legend>
        <div className="chips-valor">
          {Array.from({ length: 11 }, (_, n) => (
            <button key={n} type="button" className="chip-valor" onClick={() => aoDor(n)}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      {(['encerrar-sessao', 'encerrar-exercicio'] as const).map((acao) => {
        const sinais = SINAIS.filter((s) => (avaliarSinal(s.id).acao === 'encerrar-sessao') === (acao === 'encerrar-sessao'));
        if (!sinais.length) return null;
        return (
          <div key={acao} className="grupo-sinais" role="group" aria-label={acao === 'encerrar-sessao' ? 'Encerra o treino de hoje' : 'Encerra este exercício'}>
            <p className="rotulo" aria-hidden="true">
              {acao === 'encerrar-sessao' ? 'Encerra o treino de hoje' : 'Encerra este exercício'}
            </p>
            <div className="pilha">
              {sinais.map((s) => (
                <button key={s.id} type="button" className="opcao-ajuste" onClick={() => aoSinal(s.id)}>
                  <b>{s.texto}</b>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <p className="ajuda">{ALERTA_DEPOIS_DO_TREINO}</p>
      <p className="ajuda">O app não diagnostica.</p>
    </section>
  );
}
