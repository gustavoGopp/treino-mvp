import { ordemFixa } from '../ordem';
import { BIBLIOTECA, ehEmpurrar, ehPuxar, MUSCULOS, MUSCULOS_INFERIORES, PADROES_EMPURRAR, PADROES_PUXAR, POR_ID, regiaoDoMusculo, type Articulacao, type Exercicio, type Musculo, type Padrao } from '../biblioteca';
import { faixaTexto, porCento, tempoPorExtenso } from '../numero';
import { DESCANSO, LIMITE_DO_DIA, OBJETIVO_FORCA, READAPTACAO, RIR, TEMPO, VOLUME, NIVEL_COMPLEXIDADE_MAX, OBRIGATORIO_CURTO, exerciciosPorSessao, r, temLimiteDoIniciante, type Nivel } from '../regras';
import { capacidades, cargaMaxHalter, cargasCaneleiras, cargasHalter, cargasKettlebell, ITENS, type Capacidade, type Inventario, type ItemId } from '../taxonomia/equipamentos';
import { avaliarTriagem, efeitoDaDor, type ResultadoTriagem, type Triagem } from '../triagem';
import { CORPO_TODO_SEM_PUXAR, DIVISOES, divisaoEscolhida, OPCOES_POR_DIAS, temDiaDeTronco, type DiasSemana, type Divisao, type DivisaoId, type Vaga } from './divisoes';
import { contaPara, EMPURRAR_PUXAR_MAX, FAMILIAS, familiasCobertas } from './familias';
import { FUNCAO, FUNCOES, funcoesDoExercicio, type Funcao } from './funcoes';

// Gerador de programa: função pura e determinística (mesma entrada → mesma saída).
// Cada decisão grava o id da regra de docs/pesquisa/regras.md que a justifica.

export const GRUPOS = {
  peito: ['peito'],
  costas: ['costas'],
  ombros: ['ombro_lateral'],
  bracos: ['biceps', 'triceps'],
  pernas: ['quadriceps', 'posteriores', 'panturrilha'],
  gluteos: ['gluteos'],
  abdomen: ['abdomen'],
} as const satisfies Record<string, readonly Musculo[]>;
export type Grupo = keyof typeof GRUPOS;
/** Nomes dos grupos de foco na tela e nos textos (antes em opcoes.ts, que reexporta). */
export const NOME_GRUPO: Record<Grupo, string> = {
  peito: 'peito',
  costas: 'costas',
  ombros: 'ombros',
  bracos: 'braços',
  pernas: 'pernas',
  gluteos: 'glúteos',
  abdomen: 'abdômen',
};
const NOME_NIVEL: Record<Nivel, string> = { iniciante: 'iniciante', intermediario: 'intermediário', avancado: 'avançado' };
const emLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}` : (xs[0] ?? ''));

/** O que a pessoa quer agora (objetivo.pergunta). Ausente = ganhar músculo. Só "forca" muda números. */
export const OBJETIVOS = ['hipertrofia', 'cutting', 'forca', 'saude'] as const;
export type Objetivo = (typeof OBJETIVOS)[number];

export type Perfil = {
  nivel: Nivel;
  /** Objetivo (objetivo.pergunta); sem resposta, vale "hipertrofia". */
  objetivo?: Objetivo;
  /** Semanas sem treinar antes de começar (readaptacao.gatilho). */
  semanasParado: number;
  diasSemana: DiasSemana;
  /** Divisão escolhida pela pessoa (divisao.recomendacao); sem escolha, vale a recomendada. */
  divisao?: DivisaoId;
  minutosSessao: number;
  prioridades: Grupo[];
  evitarExercicios: string[];
  evitarEquipamentos: ItemId[];
  /** Triagem com as regiões e a dor de hoje: o único lugar onde a dor entra no programa (seguranca.dor.programa). */
  triagem: Triagem;
  /**
   * "Prefiro este" por função (selecao.preferencia): id da função → id do exercício. Só entra no desempate entre
   * equivalentes; ausente ou vazio = sem preferência (o programa sai idêntico).
   */
  preferidos?: Record<string, string>;
  /**
   * Margem pessoal do tempo (tempo.calibracao), só depois do aceite da pessoa: substitui os 10% de tempo.colchao.
   * Ausente = o programa sai idêntico.
   */
  margemTempo?: number;
};

/** A margem do tempo estimado: a pessoal, se aceita, ou a padrão (tempo.colchao). */
export const colchaoDe = (p: Pick<Perfil, 'margemTempo'>) => p.margemTempo ?? TEMPO.colchao;

export type Porque = { regraId: string; texto: string };

export type ExercicioPrescrito = {
  exId: string;
  nome: string;
  padrao: Padrao;
  tipo: Exercicio['tipo'];
  /** Função da vaga que o exercício preenche (selecao.funcao-da-vaga). */
  funcao?: string;
  series: number;
  reps: [number, number];
  rir: [number, number];
  descansoSeg: number;
  unilateral: boolean;
  animacaoId: string | null;
  supersetCom?: string;
  /** Última série em drop set (tempo.drop-set): conta como 2 séries no volume. */
  dropSet?: boolean;
  alternativas: string[];
  porque: Porque[];
};

export type DiaPrograma = { id: string; nome: string; exercicios: ExercicioPrescrito[]; minutosEstimados: number };

export type Fase = { semanas: string; fatorSeries: number; rir: [number, number] | null; texto: string; regraId: string };

export type Programa = {
  versao: 1;
  entradasHash: string;
  /**
   * O nível para o qual o programa foi montado (16/11/2026; dado guardado, versão 9). A janela do aviso de "sem melhora"
   * depende dele (progressao.estagnacao). Ausente no programa guardado antes disso.
   */
  nivel?: Nivel;
  divisao: string;
  divisaoId?: DivisaoId;
  dias: DiaPrograma[];
  volumeSemanal: Partial<Record<Musculo, number>>;
  metas: Partial<Record<Musculo, number>>;
  fases: Fase[];
  avisos: Porque[];
  porque: Porque[];
  regioesExcluidas: Articulacao[];
  /**
   * A margem pessoal de tempo com que os minutos dos dias foram estimados (tempo.calibracao); ausente = a margem
   * padrão (tempo.colchao). Fica no programa para os minutos de uma fase (readaptação, aprendizado, semana leve)
   * serem recalculados com a mesma margem dos minutos do programa completo.
   */
  margemTempo?: number;
};

export type Resultado =
  | { status: 'bloqueado'; triagem: ResultadoTriagem }
  | { status: 'ok'; programa: Programa; triagem: ResultadoTriagem }
  /**
   * Nenhum exercício é possível em dia nenhum (a dor de hoje tirou todas as regiões, ou o equipamento e o que a pessoa
   * pediu para evitar não deixam nada): não há programa para mostrar, e o aviso diz o motivo e o próximo passo.
   */
  | { status: 'sem-exercicio'; triagem: ResultadoTriagem; aviso: Porque };

export const MUSCULOS_COM_META = MUSCULOS.filter((m) => m !== 'ombro_anterior' && m !== 'adutores');

/** Séries que contam no volume: a última série em drop set vale 2 (tempo.drop-set). */
export const seriesDeVolume = (x: { series: number; dropSet?: boolean }) => x.series + (x.dropSet ? 1 : 0);

const estavel = (e: Exercicio) => e.tags.some((t) => t === 'estavel' || t === 'apoiado' || t === 'maquina');

/** Metas semanais por músculo (volume.semanal.alvo; volume.semanal.minimo-eficaz). */
export function metasDoPerfil(nivel: Nivel, prioridades: Grupo[]): Partial<Record<Musculo, number>> {
  const prioritarios = new Set<Musculo>(prioridades.flatMap((g) => GRUPOS[g]));
  const metas: Partial<Record<Musculo, number>> = {};
  for (const m of MUSCULOS_COM_META)
    metas[m] = prioritarios.has(m) ? VOLUME.alvo[nivel] : m === 'abdomen' ? VOLUME.minimoEficazPiso : VOLUME.minimoEficaz;
  return metas;
}
export const metaMaxima = (nivel: Nivel, prioridades: Grupo[]) => Math.max(...Object.values(metasDoPerfil(nivel, prioridades)));

/**
 * O que é possível e como se desempata, para um perfil num inventário (selecao.funcao-da-vaga; selecao.preferencia).
 * É a mesma escolha do gerador e do treino do dia num outro local (local.treino-do-dia), para os dois nunca divergirem.
 */
export function contextoDeSelecao(
  perfil: Perfil,
  inventarioOriginal: Inventario,
  triagem: ResultadoTriagem = avaliarTriagem(perfil.triagem),
  /** A montagem de comparação do iniciante, sem a prática antes da variedade (selecao.pratica-do-iniciante). */
  semPratica = false,
) {
  const nivel = perfil.nivel;
  const inventario = semItens(inventarioOriginal, perfil.evitarEquipamentos);
  const caps = capacidades(inventario);
  const capsOriginais = capacidades(inventarioOriginal);
  // Dor de hoje por região (seguranca.dor.programa): > 5 ou sem nota exclui; 3–5 desfavorece no desempate.
  const regioesExcluidas = [...triagem.regioesExcluidas];
  const dorLeve = new Set(triagem.regioesDorLeve);

  // 1. Exercícios possíveis. Os "sem a região" guardam o que a dor tirou, para o aviso dizer o motivo verdadeiro.
  const possiveisSemRegiao = BIBLIOTECA.filter(
    (e) =>
      e.requer.some((grupo) => grupo.every((c) => caps.has(c))) &&
      !perfil.evitarExercicios.includes(e.id) &&
      e.complexidade <= NIVEL_COMPLEXIDADE_MAX[nivel],
  );
  const carregaExcluida = (e: Exercicio) => e.articulacoes.some((a) => regioesExcluidas.includes(a));
  const possiveis = possiveisSemRegiao.filter((e) => !carregaExcluida(e));
  const possivel = new Map(possiveis.map((e) => [e.id, e]));
  /** O exercício vale na função: é possível e cumpre as condições dela (funcoes.json, campo condicoes). */
  const naFuncao = (f: Funcao, id: string) => possivel.has(id) && (f.condicoes?.[id] ?? []).every((c) => caps.has(c));
  const possivelSemRegiao = new Set(possiveisSemRegiao.map((e) => e.id));
  /** A vaga teria exercício sem a dor? Então ela ficou vazia por causa da dor, não por falta de equipamento. */
  const perdidaPorDor = (vaga: Vaga) =>
    [FUNCAO[vaga.funcao]!, ...(FUNCAO[vaga.funcao]!.seNada ? [FUNCAO[FUNCAO[vaga.funcao]!.seNada!]!] : [])].some((f) =>
      f.niveis.flat().some((id) => possivelSemRegiao.has(id) && (f.condicoes?.[id] ?? []).every((c) => caps.has(c))),
    );

  // Desempate dentro do mesmo nível da função (selecao.funcao-da-vaga): dor leve desfavorece; estabilidade
  // só para iniciante; carga possível; com carga à vontade, dois lados antes de um lado só; variedade entre os dias; a preferência da pessoa (selecao.preferencia);
  // com animação aprovada; por fim a ordem de referência da lista da função.
  const halterMax = cargaMaxHalter(inventario);
  const kettlebellMax = cargasKettlebell(inventario).at(-1) ?? 0;
  // O graviton (assistida) não passa do peso do corpo: conta como o peso do corpo. A caneleira é carga baixa
  // (equipamento.caneleira: 0,5 a 5 kg, em geral): conta como o halter leve.
  const cargaPossivel = (e: Exercicio) =>
    e.carga === 'peso-corpo' || e.carga === 'elastico' || e.carga === 'assistida'
      ? 0
      : (e.carga === 'halter' && halterMax < 20) || (e.carga === 'kettlebell' && kettlebellMax < 20) || e.carga === 'caneleira'
        ? 1
        : 2;
  /** A pessoa tocou "prefiro este" neste exercício, nesta função (selecao.preferencia). */
  const preferido = (f: Funcao | undefined, e: Exercicio) => !!f && perfil.preferidos?.[f.id] === e.id;
  // selecao.variacoes-equivalentes (15/11/2026): numa semana de 3 dias ou mais, o exercício que já está em todos os dias
  // menos um fica por último entre os do mesmo nível, em todo caminho da escolha (vaga vazia, dia refeito pela dor, 2º
  // exercício do foco), e não só na vaga do último dia (régua, B1).
  const limiteDeRepeticao = perfil.diasSemana >= 3 ? perfil.diasSemana - 1 : Infinity;
  // selecao.funcao-da-vaga (15/11/2026): com carga à vontade, o exercício de dois lados vem antes do de um lado só (o
  // resultado é o mesmo e a série leva metade do tempo). "Carga à vontade" é máquina, polia ou barra: com halter ou
  // kettlebell, o de um lado só continua valendo como degrau de carga (os 20 kg rendem mais numa perna só). O de um lado
  // só também não perde lugar quando carrega uma região com dor de 3 a 5 (metade da carga na região), nem quando a
  // pessoa marcou "prefiro este".
  const umLadoSemPrecisar = (f: Funcao | undefined, e: Exercicio) =>
    e.unilateral && cargaPossivel(e) === 2 && e.carga !== 'halter' && e.carga !== 'kettlebell' && !e.articulacoes.some((a) => dorLeve.has(a)) && !preferido(f, e) ? 1 : 0;
  // selecao.funcao-da-vaga (15/11/2026): no empate total, a ordem de referência da lista da função (o exercício mais
  // comum e mais simples de montar primeiro; dado curado em funcoes.json), e não a alfabética. O id fica só para
  // exercícios de funções diferentes, para o resultado ser estável.
  const ordemDeReferencia = (fa: Funcao | undefined, a: Exercicio, fb: Funcao | undefined, b: Exercicio) => {
    if (fa && fa === fb) {
      const ids = fa.niveis.flat();
      const d = ids.indexOf(a.id) - ids.indexOf(b.id);
      if (d) return d;
    }
    return ordemFixa(a.id, b.id);
  };
  // selecao.pratica-do-iniciante (16/11/2026): para o iniciante, o exercício que já está na semana vem antes (prática
  // antes de variedade); o que já está em todos os dias menos um continua por último. Para os outros níveis, a variedade.
  const variedadeOuPratica = (u: number) => (nivel === 'iniciante' && !semPratica ? (u >= limiteDeRepeticao ? 1000 + u : -u) : u);
  const chave = (e: Exercicio, f: Funcao | undefined, usos: Map<string, number>, evitar?: (e: Exercicio) => boolean, depois?: (e: Exercicio) => boolean, cansa?: (e: Exercicio) => boolean) => [
    evitar?.(e) ? 1 : 0, // selecao.variacoes-equivalentes: no último dia, o que já está em todos os outros fica por último
    (usos.get(e.id) ?? 0) >= limiteDeRepeticao ? 1 : 0,
    depois?.(e) ? 1 : 0, // selecao.funcao-da-vaga (R5a): um afundo por dia, havendo outra opção no mesmo nível
    e.articulacoes.some((a) => dorLeve.has(a)) ? 1 : 0,
    nivel === 'iniciante' && !estavel(e) ? 1 : 0,
    cansa?.(e) ? 1 : 0, // selecao.lombar-no-dia: o que carrega a lombar sem apoio fica depois, se o dia já tem outro que carrega
    -cargaPossivel(e),
    umLadoSemPrecisar(f, e),
    variedadeOuPratica(usos.get(e.id) ?? 0),
    preferido(f, e) ? 0 : 1,
    e.animacaoId ? 0 : 1, // entre equivalentes, o que o guia já mostra animado (CLAUDE.md, qualidade do guia)
  ];
  /** Comparador do desempate, com a contagem de usos (variedade entre os dias) de quem chama. */
  const comparar =
    (usos: Map<string, number>, funcaoDe: (e: Exercicio) => Funcao | undefined, evitar?: (e: Exercicio) => boolean, depois?: (e: Exercicio) => boolean, cansa?: (e: Exercicio) => boolean) =>
    (a: Exercicio, b: Exercicio) => {
      const [ka, kb] = [chave(a, funcaoDe(a), usos, evitar, depois, cansa), chave(b, funcaoDe(b), usos, evitar, depois, cansa)];
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
      return ordemDeReferencia(funcaoDe(a), a, funcaoDe(b), b);
    };

  /** 1º nível com exercício possível; se nada, a função substituta (seNada). */
  const resolver = (vaga: Vaga): { funcao: Funcao; nivel: number } | null => {
    for (const f of [FUNCAO[vaga.funcao]!, ...(FUNCAO[vaga.funcao]!.seNada ? [FUNCAO[FUNCAO[vaga.funcao]!.seNada!]!] : [])]) {
      const n = f.niveis.findIndex((ids) => ids.some((id) => naFuncao(f, id)));
      if (n >= 0) return { funcao: f, nivel: n };
    }
    return null;
  };

  // selecao.barra-negativa-iniciante (R5d): para o iniciante, a barra fixa (pronada ou supinada) vira a barra só na
  // descida, quando ela é possível; se a descida já está no dia, a vaga segue para a próxima opção, sem a barra.
  const barraDoIniciante = (id: string) => nivel === 'iniciante' && BARRA_LIVRE.includes(id) && possivel.has(BARRA_NEGATIVA);
  const regressaoDoIniciante = (id: string) => (barraDoIniciante(id) ? BARRA_NEGATIVA : id);
  /** O exercício que a regressão substitui (a barra só na descida do iniciante vale como a barra fixa; R5b, para medir as funções). */
  const noLugarDe = (id: string) => (id === BARRA_NEGATIVA && BARRA_LIVRE.some((b) => barraDoIniciante(b) && naFuncao(FUNCAO['puxar-vertical']!, b)) ? BARRA_LIVRE.find((b) => possivel.has(b))! : id);

  /** Melhor exercício da função, do nível n em diante, fora os já usados no dia. */
  const escolher = (funcao: Funcao, desde: number, usados: (id: string) => boolean, usos: Map<string, number>, evitar?: (e: Exercicio) => boolean, depois?: (e: Exercicio) => boolean, cansa?: (e: Exercicio) => boolean) => {
    let primeiro: { ex: Exercicio; nivelFuncao: number } | null = null;
    for (let n = desde; n < funcao.niveis.length; n++) {
      const cands = [...new Set(funcao.niveis[n]!.filter((id) => naFuncao(funcao, id)).map(regressaoDoIniciante))]
        .map((id) => possivel.get(id))
        .filter((e): e is Exercicio => !!e && !usados(e.id));
      const e = cands.sort(comparar(usos, () => funcao, evitar, depois, cansa))[0];
      if (!e) continue;
      // selecao.variacoes-equivalentes (frente A, m1): se o melhor do nível já está em todos os outros dias e não há
      // equivalente no mesmo nível, desce um nível da mesma função antes de repetir; sem nada abaixo, repete.
      if (evitar?.(e)) {
        primeiro ??= { ex: e, nivelFuncao: n };
        continue;
      }
      return { ex: e, nivelFuncao: n };
    }
    return primeiro;
  };

  /**
   * Por que o exercício ficou com a vaga (o porquê específico, R5b): o nível de cima não é possível (e por quê), ou, entre
   * os do mesmo nível, o primeiro critério do desempate em que ele ganha do segundo colocado.
   */
  const motivoDaEscolha = (e: Exercicio, funcao: Funcao, nivelFuncao: number): string => {
    // 1. O nível de cima: por que não ele.
    let acimaTexto = '';
    if (nivelFuncao > 0) {
      const acima = funcao.niveis.slice(0, nivelFuncao).flat().map((id) => POR_ID[id]!);
      const nome = acima[0]!.nome.toLowerCase();
      acimaTexto = acima.some((x) => possivelSemRegiao.has(x.id) && carregaExcluida(x))
        ? `As opções de cima (como ${nome}) saíram por causa da dor`
        : acima.some((x) => perfil.evitarExercicios.includes(x.id))
          ? `Você pediu para evitar as opções de cima (como ${nome})`
          : acima.some((x) => x.requer.some((g) => g.every((c) => capsOriginais.has(c)) && !g.every((c) => caps.has(c))))
            ? `As opções de cima (como ${nome}) pedem um equipamento que você pediu para evitar`
            : acima.some((x) => x.complexidade > NIVEL_COMPLEXIDADE_MAX[nivel] && x.requer.some((g) => g.every((c) => caps.has(c))))
              ? `As opções de cima (como ${nome}) pedem mais técnica que o seu nível`
              : `As opções de cima (como ${nome}) pedem equipamento que você não tem`;
    }
    // 2. Entre as do mesmo nível: o primeiro critério do desempate em que ele ganha do 2º colocado.
    const outros = funcao.niveis[nivelFuncao]!.filter((id) => id !== e.id && naFuncao(funcao, id)).map((id) => possivel.get(id)!);
    if (!outros.length) {
      if (acimaTexto) return `${acimaTexto}; esta é a melhor que sobra.`;
      const doNivel = funcao.niveis[nivelFuncao]!.filter((id) => id !== e.id).map((id) => POR_ID[id]!);
      if (doNivel.some((x) => possivelSemRegiao.has(x.id) && carregaExcluida(x))) return 'As outras opções do mesmo tipo saíram por causa da dor.';
      const abaixo = funcao.niveis.slice(nivelFuncao + 1).flat().find((id) => naFuncao(funcao, id));
      return abaixo ? `É a melhor opção desta vaga no seu equipamento; ${POR_ID[abaixo]!.nome.toLowerCase()} fica como alternativa.` : 'É a única opção desta vaga no seu equipamento.';
    }
    const criterios: [(x: Exercicio) => number, string][] = [
      [(x) => (x.articulacoes.some((a) => dorLeve.has(a)) ? 1 : 0), 'poupa a região que você marcou com dor'],
      [(x) => (nivel === 'iniciante' && !estavel(x) ? 1 : 0), 'é mais estável e apoiado, mais fácil de aprender'],
      [(x) => -cargaPossivel(x), 'deixa pôr mais carga com o seu equipamento'],
      [(x) => umLadoSemPrecisar(funcao, x), 'trabalha os dois lados de uma vez, e cada série leva metade do tempo'],
      [(x) => (preferido(funcao, x) ? 0 : 1), 'você prefere este'],
      [(x) => (x.animacaoId ? 0 : 1), 'tem o guia animado'],
    ];
    const vetor = (x: Exercicio) => criterios.map(([k]) => k(x));
    const menor = (a: number[], b: number[]) => a.findIndex((v, i) => v !== b[i]);
    // O 2º colocado: o melhor dos outros pelos mesmos critérios (no empate, a ordem de referência, como no desempate).
    const segundo = [...outros].sort((a, b) => {
      const i = menor(vetor(a), vetor(b));
      return i < 0 ? ordemDeReferencia(funcao, a, funcao, b) : vetor(a)[i]! - vetor(b)[i]!;
    })[0]!;
    const i = menor(vetor(e), vetor(segundo));
    const nome = segundo.nome.toLowerCase();
    const varios = outros.length > 1;
    const entre =
      i < 0
        ? `equivale a ${nome}${varios ? ' e às outras do mesmo tipo' : ''}, que ${varios ? 'ficam' : 'fica'} como alternativa`
        : vetor(e)[i]! < vetor(segundo)[i]!
          ? `ganhou de ${nome}${varios ? ' e das outras do mesmo tipo' : ''} porque ${criterios[i]![1]}`
          : `ficou este, e não ${nome}, para variar os exercícios da semana`;
    return acimaTexto ? `${acimaTexto}. Entre as que sobram, ${entre}.` : `${entre.charAt(0).toUpperCase()}${entre.slice(1)}.`;
  };

  /** Alternativas possíveis neste inventário (selecao.equivalencia). */
  const alternativasDe = (e: Exercicio, funcao: Funcao) =>
    alternativas(e, funcao, possiveis.filter((x) => !funcaoTemExercicio(funcao, x.id) || naFuncao(funcao, x.id)));

  /**
   * tempo.corte, degrau 1b (16/11/2026): o equivalente de dois lados de um exercício de um lado só, no mesmo nível da
   * função, para o dia que não cabe no tempo. Não pode ser pior nos critérios de treino (dor de 3 a 5, estabilidade do
   * iniciante, carga possível), nem estar no dia, nem ficar em todos os dias da semana (`usos` conta os dias de cada
   * exercício; `diasDaSemana`, quantos dias a semana tem).
   */
  const doisLadosNoLugar = (e: Exercicio, funcao: Funcao, noDia: (id: string) => boolean, usos: Map<string, number>, diasDaSemana: number): Exercicio | null => {
    if (!e.unilateral) return null;
    const n = funcao.niveis.findIndex((ids) => ids.includes(noLugarDe(e.id)));
    if (n < 0) return null;
    const treino = (x: Exercicio) => [x.articulacoes.some((a) => dorLeve.has(a)) ? 1 : 0, nivel === 'iniciante' && !estavel(x) ? 1 : 0, -cargaPossivel(x)];
    const base = treino(e);
    const limiteDeDias = diasDaSemana >= 3 ? diasDaSemana - 1 : Infinity;
    return (
      funcao.niveis[n]!
        .filter((id) => id !== e.id && naFuncao(funcao, id) && !noDia(id) && !barraDoIniciante(id) && (usos.get(id) ?? 0) < limiteDeDias)
        .map((id) => POR_ID[id]!)
        .filter((c) => !c.unilateral && c.tipo === e.tipo && treino(c).every((v, i) => v <= base[i]!))
        .sort(comparar(usos, () => funcao))[0] ?? null
    );
  };

  return {
    nivel,
    inventario,
    caps,
    capsOriginais,
    triagem,
    regioesExcluidas,
    dorLeve,
    possiveisSemRegiao,
    possiveis,
    possivel,
    carregaExcluida,
    naFuncao,
    perdidaPorDor,
    /** O empate total é decidido pela ordem de referência da lista da função (para a auditoria medir o que decidiu). */
    temOrdemDeReferencia: true,
    halterMax,
    barraDoIniciante,
    doisLadosNoLugar,
    noLugarDe,
    preferido,
    comparar,
    resolver,
    escolher,
    alternativasDe,
    motivoDaEscolha,
  };
}
export type ContextoDeSelecao = ReturnType<typeof contextoDeSelecao>;

/**
 * Nada para puxar no equipamento (equipamento.sem-ancoragem; divisao.sem-puxar): nenhuma das duas funções de puxar tem
 * exercício possível, e não por causa da dor. A tela da rotina usa para marcar a recomendada como o gerador a escolhe.
 */
export function nadaParaPuxar(perfil: Perfil, inventario: Inventario): boolean {
  const { resolver, perdidaPorDor } = contextoDeSelecao(perfil, inventario, avaliarTriagem(perfil.triagem));
  return (['puxar-vertical', 'puxar-horizontal'] as const).every((f) => !resolver({ funcao: f }) && !perdidaPorDor({ funcao: f }));
}

/** O dia fraco da régua (A2): menos de 3 exercícios, ou sem multiarticular. Conta também os dias que saíram do programa. */
const diasFracos = (p: Programa, dias: number) => dias - p.dias.length + p.dias.filter((d) => d.exercicios.length < 3 || !d.exercicios.some((x) => x.tipo === 'composto')).length;

/**
 * selecao.dia-sem-principal (15/11/2026): quando a dor acima de 5 deixa algum dia da divisão recomendada com menos de 3
 * exercícios ou sem multiarticular, e a pessoa não escolheu a divisão, o programa sai na divisão do mesmo número de dias
 * com menos dias assim (o corpo todo espalha pelos dias o que sobrou). Nada do que a dor tirou volta. A troca só vale se
 * não custar outra coisa que a recomendada não tinha.
 */
/**
 * Pacote D3 (23/11/2026): como refazer um programa com os dois ajustes do pacote ligados, o último degrau do corte
 * (tempo.corte) e a subida de quem não é foco com 3 grupos de foco ou mais (tempo.sobra-series). Os dois ficam fora de
 * todas as comparações entre montagens e entre divisões ("a regra só vale se não custar um dia acima do tempo, um dia
 * fraco..."): o programa é escolhido como sempre e, se um dos ajustes puder valer (um dia acima de 110% dos minutos, ou 3
 * focos ou mais), a mesma montagem é refeita com eles. Assim eles mudam as séries do programa escolhido, e não qual é
 * escolhido (medido: ligados nas comparações, trocavam a divisão de alguns casos com dor, e o dia fraco e empurrar ÷ puxar
 * subiam em alguns grupos). É uma anotação de dentro do gerador (não vai para o programa guardado) e depende só das
 * entradas.
 */
const REFAZER_ESCOLHIDO = new WeakMap<Programa, () => Programa>();
const comAjustes = (p: Programa): Programa => REFAZER_ESCOLHIDO.get(p)?.() ?? p;
const comAjustesNoResultado = (r: Resultado): Resultado => (r.status === 'ok' ? { ...r, programa: comAjustes(r.programa) } : r);

/** selecao.peitoral-inclinado (pacote D3 da conferência): montar com o 2º empurrar como antes, e se a regra nova mudou algo. */
type OpcaoDoInclinado = { comoAntes: boolean; mudou: boolean };

/**
 * O programa com a margem pessoal de tempo (tempo.calibracao): só os minutos mudam, nunca os exercícios nem as séries.
 * Serve para a margem menor que a padrão: quem treina mais rápido termina antes, e não ganha exercícios por isso.
 */
export function comMargemDeTempo(programa: Programa, margem: number, limite: number): Programa {
  const dias = programa.dias.map((d) => ({ ...d, minutosEstimados: minutos(d.exercicios, margem) }));
  const tipico = diaTipicoDe(dias);
  // os avisos que dizem minutos acompanham a margem: o dia que passa a caber perde o aviso de que não cabia
  const avisos = programa.avisos.flatMap((a) => {
    const i = programa.dias.findIndex((d) => a.regraId === 'tempo.corte' && a.texto === textoDiaLongo(d, limite));
    if (i >= 0) return dias[i]!.minutosEstimados > limite ? [{ ...a, texto: textoDiaLongo(dias[i]!, limite) }] : [];
    return [a.regraId === 'tempo.sobra' ? { ...a, texto: a.texto.replace(DURA_CERCA_DE, `dura cerca de ${de5em5(tipico)} min`) } : a];
  });
  return { ...programa, margemTempo: margem, dias, avisos };
}
/** tempo.corte: o aviso do dia que passa dos minutos escolhidos. */
const textoDiaLongo = (d: Pick<DiaPrograma, 'nome' | 'minutosEstimados'>, limite: number) =>
  `${d.nome}: deve levar ~${d.minutosEstimados} min, mais que os ${limite} min que você tem. Reserve uns minutos a mais nesse dia, ou escolha ${Math.ceil(d.minutosEstimados / 5) * 5} min na rotina.`;
/** tempo.sobra: o dia típico é a mediana dos dias. */
const diaTipicoDe = (dias: Pick<DiaPrograma, 'minutosEstimados'>[]) => {
  const o = dias.map((d) => d.minutosEstimados).sort((a, b) => a - b);
  return o.length ? o[Math.floor((o.length - 1) / 2)]! : 0;
};
const de5em5 = (min: number) => Math.max(5, Math.round(min / 5) * 5);
const DURA_CERCA_DE = /dura cerca de \d+ min/;

export function gerarPrograma(perfil: Perfil, inventario: Inventario): Resultado {
  const { margemTempo, ...semMargem } = perfil;
  if (margemTempo === undefined || margemTempo >= TEMPO.colchao) return gerarComAMargem(perfil, inventario);
  const res = gerarComAMargem(semMargem, inventario);
  return res.status === 'ok' ? { ...res, programa: { ...comMargemDeTempo(res.programa, margemTempo, perfil.minutosSessao), entradasHash: hashDasEntradas(perfil, inventario) } } : res;
}

function gerarComAMargem(perfil: Perfil, inventarioOriginal: Inventario): Resultado {
  const op: OpcaoDoInclinado = { comoAntes: false, mudou: false };
  const novo = gerarProgramaCom(perfil, inventarioOriginal, op);
  // selecao.peitoral-inclinado (pacote D3 da conferência, 23/11/2026): o 2º empurrar no dia em que a vaga de empurrar
  // horizontal não coube só vale se não custar um dia acima de 110% do tempo nem um dia fraco que a conta de antes (o modelo
  // do dia) não teria. A comparação é no programa pronto, porque o dia que deixa de ser fraco também deixa de pedir a troca
  // de divisão pela dor (selecao.dia-sem-principal), e a divisão de antes podia ser a que cabia no tempo. Sem esta trava, o
  // dia acima de 110% subia em 28 a 34 programas da população. A 2ª montagem só acontece quando a regra nova mudou algo.
  if (!op.mudou || novo.status !== 'ok') return novo;
  const velho = gerarProgramaCom(perfil, inventarioOriginal, { comoAntes: true, mudou: false });
  if (velho.status !== 'ok') return novo;
  const acima = (p: Programa) => p.dias.filter((d) => d.minutosEstimados > LIMITE_DO_DIA * perfil.minutosSessao).length;
  const [pn, pv] = [novo.programa, velho.programa];
  return acima(pn) > acima(pv) || diasFracos(pn, perfil.diasSemana) > diasFracos(pv, perfil.diasSemana) ? velho : novo;
}

function gerarProgramaCom(perfil: Perfil, inventarioOriginal: Inventario, op: OpcaoDoInclinado): Resultado {
  const base = gerarNaDivisao(perfil, inventarioOriginal, false, op);
  if (perfil.divisao || base.status !== 'ok' || !base.programa.regioesExcluidas.length || !diasFracos(base.programa, perfil.diasSemana)) return comAjustesNoResultado(base);
  const p0 = base.programa;
  const seriesDe = (p: Programa, ps: Padrao[]) => p.dias.flatMap((d) => d.exercicios).filter((x) => ps.includes(x.padrao)).reduce((t, x) => t + seriesDeVolume(x), 0);
  const empurraDemais = (p: Programa) => seriesDe(p, PADROES_PUXAR) > 0 && seriesDe(p, PADROES_EMPURRAR) > EMPURRAR_PUXAR_MAX * seriesDe(p, PADROES_PUXAR);
  const passaDoTempo = (p: Programa) => p.dias.some((d) => d.minutosEstimados > LIMITE_DO_DIA * perfil.minutosSessao);
  const metasDoFoco = metasDoPerfil(perfil.nivel, perfil.prioridades);
  const focoDoPerfil = perfil.prioridades.flatMap((g) => GRUPOS[g] as readonly Musculo[]);
  // Não esquece um músculo que a recomendada treinava; não tira a coxa da faixa; não passa empurrar ÷ puxar de 1,5; não
  // põe um dia acima do tempo; não baixa o foco que estava na meta ou acima dela.
  const naoCusta = (p: Programa) =>
    MUSCULOS_COM_META.every((m) => (p.volumeSemanal[m] ?? 0) > 0 || !(p0.volumeSemanal[m] ?? 0)) &&
    (coxaNaFaixa(p.volumeSemanal) || !coxaNaFaixa(p0.volumeSemanal)) &&
    (!empurraDemais(p) || empurraDemais(p0)) &&
    (!passaDoTempo(p) || passaDoTempo(p0)) &&
    focoDoPerfil.every((m) => (p.volumeSemanal[m] ?? 0) >= Math.min(p0.volumeSemanal[m] ?? 0, metasDoFoco[m] ?? 0));
  // As divisões oferecidas para o número de dias e, com 6 dias, também o Corpo todo 6x (decisão do Gustavo em 15/11/2026):
  // as duas oferecidas têm dias só de tronco. Ele continua fora do que a pessoa escolhe.
  const recuo = CORPO_TODO_SEM_PUXAR[perfil.diasSemana];
  const opcoes = [...OPCOES_POR_DIAS[perfil.diasSemana], ...(recuo ? [recuo] : [])].filter((id) => id !== p0.divisaoId);
  let melhor = p0;
  let resultado: Resultado = base;
  for (const id of opcoes) {
    const r = gerarNaDivisao({ ...perfil, divisao: id }, inventarioOriginal, id === recuo, op);
    if (r.status === 'ok' && r.programa.divisaoId === id && diasFracos(r.programa, perfil.diasSemana) < diasFracos(melhor, perfil.diasSemana) && naoCusta(r.programa)) {
      melhor = r.programa;
      resultado = r;
    }
  }
  if (melhor === p0 || resultado.status !== 'ok') return comAjustesNoResultado(base);
  // (a divisão já está escolhida: o último degrau do corte entra agora, antes do aviso da troca)
  melhor = comAjustes(melhor);
  const dores = melhor.regioesExcluidas.map((a) => textoDor(a, resultado.triagem.dores.find((d) => d.articulacao === a)?.nota)).join(' e ');
  return {
    ...resultado,
    programa: {
      ...melhor,
      avisos: [
        {
          regraId: r('selecao.dia-sem-principal'),
          texto: `Por causa da dor ${dores}, a semana foi montada em ${melhor.divisao}: na divisão recomendada (${p0.divisao}), um dos dias ficaria quase vazio. Quando a dor baixar, atualize a nota na triagem e a divisão recomendada volta.`,
        },
        ...melhor.avisos,
      ],
      // A pessoa não escolheu esta divisão: o porquê diz quem escolheu, e por quê.
      porque: melhor.porque.map((q) =>
        q.regraId === 'divisao.recomendacao'
          ? { ...q, texto: `${melhor.divisao}: montada assim por causa da dor ${dores}; a recomendada para ${perfil.diasSemana} dias deixaria um dia quase vazio (você pode escolher outra na rotina).` }
          : q,
      ),
    },
  };
}

/**
 * tempo.exercicios-do-iniciante (18/11/2026): o iniciante de 3 dias de até 60 min fica com até 6 exercícios por treino,
 * quando no tempo caberiam mais. Só vale se não custar outra coisa (a comparação fica em `gerarNaDivisao`).
 */
const temLimite = (perfil: Perfil) => temLimiteDoIniciante(perfil.nivel, perfil.diasSemana, perfil.minutosSessao);

function gerarNaDivisao(perfil: Perfil, inventarioOriginal: Inventario, aceitaRecuo = false, op: OpcaoDoInclinado = { comoAntes: false, mudou: false }): Resultado {
  const triagem = avaliarTriagem(perfil.triagem);
  if (triagem.bloqueado) return { status: 'bloqueado', triagem };
  // tempo.musculo-protegido (15/11/2026): entre o abdômen e a panturrilha, escolhe primeiro o que tem menos dias onde
  // entrar (a panturrilha só tem vaga num dia do Corpo todo A/B; o abdômen vai para o outro), salvo se isso puser mais
  // dias acima de 110% do tempo que a ordem de antes.
  const acima = (p: Programa) => p.dias.filter((d) => d.minutosEstimados > LIMITE_DO_DIA * perfil.minutosSessao).length;
  const montar = (focoPrimeiro: boolean, semPratica: boolean) => {
    const info: InfoDaMontagem = { protegidosSemVaga: 0 };
    const a = montarPrograma(perfil, inventarioOriginal, triagem, focoPrimeiro, false, info, aceitaRecuo, semPratica, false, undefined, op.comoAntes);
    if (info.segundoEmpurrarNovo) op.mudou = true;
    // A ordem só importa quando os dois ficaram sem vaga: senão, uma montagem basta.
    if (info.protegidosSemVaga < 2) return a;
    const b = montarPrograma(perfil, inventarioOriginal, triagem, focoPrimeiro, true, info, aceitaRecuo, semPratica, false, undefined, op.comoAntes);
    if (info.segundoEmpurrarNovo) op.mudou = true;
    return acima(b) > acima(a) ? a : b;
  };
  // volume.prioridade.foco-primeiro: com foco, os isoladores de quem não é foco entram depois das vagas do foco, e o
  // músculo do foco protegido com 30 min não fica preso em 2 séries, salvo se isso deixar um dia acima de 110% dos
  // minutos (régua da G5, A3) que a montagem de antes não deixava.
  const passa = (p: Programa) => p.dias.some((d) => d.minutosEstimados > LIMITE_DO_DIA * perfil.minutosSessao);
  const escolher = (semPratica: boolean) => {
    const comFoco = montar(true, semPratica);
    if (!perfil.prioridades.length || !passa(comFoco)) return comFoco;
    const antes = montar(false, semPratica);
    return passa(antes) ? comFoco : antes;
  };
  const com = escolher(false);
  // selecao.pratica-do-iniciante (16/11/2026) e tempo.exercicios-do-iniciante (18/11/2026): a prática antes da variedade
  // e o limite de exercícios só valem se não custarem um dia acima de 110% do tempo, um dia fraco ou empurrar ÷ puxar
  // acima de 1,5 que a montagem sem eles não teria; e o limite, também um músculo sem nenhuma série ou mais músculos
  // com menos de 4 séries.
  if (perfil.nivel === 'iniciante') {
    const fracosDe = (p: Programa) => p.dias.filter((d) => d.exercicios.length < 3 || !d.exercicios.some((x) => x.tipo === 'composto')).length;
    const seriesDe = (p: Programa, ps: Padrao[]) => p.dias.flatMap((d) => d.exercicios).filter((x) => ps.includes(x.padrao)).reduce((t, x) => t + seriesDeVolume(x), 0);
    const empurra = (p: Programa) => seriesDe(p, PADROES_PUXAR) > 0 && seriesDe(p, PADROES_EMPURRAR) > EMPURRAR_PUXAR_MAX * seriesDe(p, PADROES_PUXAR);
    const limite = temLimite(perfil);
    const zerados = (p: Programa) => MUSCULOS_COM_META.filter((m) => !(p.volumeSemanal[m] ?? 0)).length;
    const soltos = (p: Programa) => MUSCULOS_COM_META.filter((m) => (p.volumeSemanal[m] ?? 0) < VOLUME.minimoEficazPiso).length;
    // Sem nenhum desses custos no programa com as regras, não há o que comparar: a 2ª montagem só é feita quando há.
    if (acima(com) || fracosDe(com) || empurra(com) || (limite && (zerados(com) || soltos(com)))) {
      const sem = escolher(true);
      const custaVolume = limite && (zerados(com) > zerados(sem) || soltos(com) > soltos(sem));
      if (acima(com) > acima(sem) || fracosDe(com) > fracosDe(sem) || (empurra(com) && !empurra(sem)) || custaVolume) return fechar(sem, triagem);
    }
  }
  return fechar(com, triagem);
}

/**
 * O programa só sai "ok" com exercício em todos os dias (auditoria de 12/11/2026: com as 7 regiões excluídas pela dor,
 * saía "ok" com dias vazios). Sem exercício em dia nenhum, não há programa; um dia vazio no meio dos outros sai do
 * programa, e o aviso dele (selecao.dia-sem-principal) já diz isso.
 */
function fechar(programa: Programa, triagem: ResultadoTriagem): Resultado {
  const dias = programa.dias.filter((d) => d.exercicios.length > 0);
  if (dias.length === programa.dias.length) return { status: 'ok', triagem, programa };
  if (dias.length) {
    const semVazios = { ...programa, dias };
    const refazer = REFAZER_ESCOLHIDO.get(programa);
    if (refazer)
      REFAZER_ESCOLHIDO.set(semVazios, () => {
        const refeito = refazer();
        return { ...refeito, dias: refeito.dias.filter((d) => d.exercicios.length > 0) };
      });
    return { status: 'ok', triagem, programa: semVazios };
  }
  const dores = programa.regioesExcluidas.map((a) => textoDor(a, triagem.dores.find((d) => d.articulacao === a)?.nota));
  return {
    status: 'sem-exercicio',
    triagem,
    aviso: dores.length
      ? {
          regraId: r('seguranca.dor.programa'),
          texto: `Por causa da dor ${dores.join(' e ')}, nenhum exercício é possível hoje com o seu equipamento, e o app não monta o programa. Procure avaliação profissional. Quando a dor baixar, atualize a nota na triagem.`,
        }
      : {
          regraId: r('selecao.dia-sem-principal'),
          texto: 'Com o seu equipamento e o que você pediu para evitar, nenhum exercício é possível, e o app não monta o programa. Revise "O que evitar" ou o equipamento.',
        },
  };
}

/** O que a montagem conta para quem a chamou: os protegidos sem vaga e se o 2º empurrar mudou com a regra nova (D3 da conferência). */
type InfoDaMontagem = { protegidosSemVaga: number; segundoEmpurrarNovo?: boolean };

function montarPrograma(perfil: Perfil, inventarioOriginal: Inventario, triagem: ResultadoTriagem, focoPrimeiro: boolean, protegidoRaroPrimeiro = false, info?: InfoDaMontagem, aceitaRecuo = false, semPratica = false, refeito = false, duplaForcada?: 'com' | 'sem', inclinadoComoAntes = false): Programa {
  const ctx = contextoDeSelecao(perfil, inventarioOriginal, triagem, semPratica);
  const { nivel, inventario, caps, regioesExcluidas, possiveisSemRegiao, possiveis, carregaExcluida, naFuncao, perdidaPorDor, halterMax, resolver } = ctx;
  const dorDe = (a: Articulacao) => textoDor(a, triagem.dores.find((d) => d.articulacao === a)?.nota);
  const grupos = new Set<Grupo>(perfil.prioridades);
  const prioritarios = new Set<Musculo>(perfil.prioridades.flatMap((g) => GRUPOS[g]));
  const avisos: Porque[] = [];
  const metas = metasDoPerfil(nivel, perfil.prioridades);
  /** Há um grupo de foco com exercício possível (volume.prioridade.foco-primeiro). */
  const focoPossivel = [...prioritarios].some((m) => possiveis.some((e) => e.musculos.primarios.includes(m)));

  // Nada para puxar no equipamento (equipamento.sem-ancoragem): nenhuma das duas funções de puxar tem exercício
  // possível, e não por causa da dor.
  const semPuxar = (['puxar-vertical', 'puxar-horizontal'] as const).every((f) => !resolver({ funcao: f }) && !perdidaPorDor({ funcao: f }));

  // 2. Divisão escolhida entre opções equivalentes (divisao.*; divisao.sem-puxar)
  const { divisao, escolhida, corpoTodoPorFaltaDePuxar } = divisaoEscolhida(perfil.diasSemana, metaMaxima(nivel, perfil.prioridades), perfil.divisao, semPuxar, aceitaRecuo);

  const usos = new Map<string, number>();
  const funcaoPossivel = (e: Exercicio) => funcoesDoExercicio(e.id).find((x) => naFuncao(x, e.id));
  const comparar = ctx.comparar(usos, funcaoPossivel);

  // 4. Preenchimento das vagas por função
  // tempo.exercicios-do-iniciante: com o limite (que a 2ª montagem, `semPratica`, desliga), N é 6, e o 2º exercício do
  // foco pode ser o 7º.
  const limiteDoIniciante = !semPratica && temLimite(perfil);
  const N = limiteDoIniciante ? TEMPO.exerciciosDoIniciante.maximo : exerciciosPorSessao(perfil.minutosSessao);
  const ativaPeloFoco = (v: Vaga) => !v.prioridade || v.prioridade.some((g) => grupos.has(g));
  // selecao.gluteo (R5a): numa semana sem vaga de extensão de quadril valendo (o Corpo todo A/B sem foco em glúteo), a
  // vaga do foco passa a valer quando dobrar o quadril não tem exercício (equipamento ou dor): o glúteo não fica só
  // com agachar e afundo.
  const dobrar = resolver({ funcao: 'dobrar-quadril' });
  const extensaoPelaFalta =
    (!dobrar || dobrar.funcao.id !== 'dobrar-quadril') &&
    !divisao.dias.some((d) => d.vagas.some((v) => v.funcao === 'extensao-quadril' && ativaPeloFoco(v)));
  const ativa = (v: Vaga) => ativaPeloFoco(v) || (v.funcao === 'extensao-quadril' && extensaoPelaFalta);
  const lacunas = new Set<string>();
  const nivelAbaixo = new Set<string>();
  const foraPorMinutos = new Set<Musculo>();
  type Item = { ex: Exercicio; vaga: Vaga; funcao: Funcao; nivelFuncao: number; series: number; ordemVaga: number; preenchido?: boolean; noLugarDe?: string; protegido?: Musculo; segundo?: Musculo; pelaFalta?: boolean; pelaDor?: string; poupaLombar?: { saiu: string; jaTem: string } };
  // Volume da semana só com o mínimo de séries, dia a dia: um complemento (ou uma vaga só de prioridade) não entra
  // se, já no mínimo, passar do teto semanal de algum músculo (volume.semanal.teto-padrao, "nunca acima"). Antes,
  // só a distribuição das séries conferia o teto, e no modelo de 6 dias com três vagas de glúteo o mínimo sozinho
  // chegava a 21 (auditoria de 04/11/2026, Parte C).
  const vMinimo: Partial<Record<Musculo, number>> = {};
  const cabeNoTeto = (e: Exercicio) => cabeNoTetoSemanal(e, vMinimo);
  // Músculos com meta que têm alguma vaga-base na semana (fora os complementos). Um complemento que é o único
  // exercício direto de um músculo com meta (o ombro posterior, por exemplo) entra antes dos complementos de músculos
  // que já têm vaga-base, mesmo prioritários: o piso de todo músculo vem antes da 2ª dose do prioritário
  // (volume.semanal.minimo-eficaz; auditoria de 04/11/2026, Parte C).
  const comVagaBase = new Set<Musculo>(divisao.dias.flatMap((d) => d.vagas.filter((v) => ativa(v) && !v.complemento).map((v) => FUNCAO[v.funcao]!.musculo)));
  const basesDoMusculo = new Map<Musculo, number>();
  for (const v of divisao.dias.flatMap((d) => d.vagas.filter((w) => ativa(w) && !w.complemento))) basesDoMusculo.set(FUNCAO[v.funcao]!.musculo, (basesDoMusculo.get(FUNCAO[v.funcao]!.musculo) ?? 0) + 1);
  // selecao.variacoes-equivalentes (régua da G5, B1): no último dia de uma semana de 3 dias ou mais, entre os
  // equivalentes do mesmo nível, o exercício que já está em todos os outros dias fica por último (antes até da
  // estabilidade do iniciante): repetir o mesmo exercício em todos os dias havendo outro equivalente é defeito.
  const diasCom = new Map<string, number>();
  const dias = divisao.dias.map((dia, di) => {
    const ultimoDia = divisao.dias.length >= 3 && di === divisao.dias.length - 1;
    const repeteEmTodos = (e: Exercicio) => ultimoDia && (diasCom.get(e.id) ?? 0) === di;
    // Num dia que perdeu vaga de pernas para a dor, a extensão de quadril não entra pela falta: o dia é refeito com o músculo mais
    // abaixo da meta (selecao.dia-sem-principal), e ela tirava o lugar do 2º exercício do foco (R5a sobre o R5d).
    const perdeuPelaDor = dia.vagas.some((w) => ativaPeloFoco(w) && MUSCULOS_INFERIORES.includes(FUNCAO[w.funcao]!.musculo) && !resolver(w) && perdidaPorDor(w));
    // selecao.dia-sem-principal (14/11/2026): antes de contar como perdida, a vaga que a dor esvaziou recebe, no próprio
    // lugar, outra função do mesmo músculo e do mesmo tipo que tenha exercício possível (a puxada ajoelhado sai com dor no
    // joelho: a vaga fica com uma remada), primeiro uma função que o dia ainda não tem. Só do mesmo tipo: a vaga de um
    // multiarticular não vira isolador (o dia ficaria sem exercício grande: régua, A2).
    const outraDoMusculo = (vaga: Vaga) => {
      if (!perdidaPorDor(vaga)) return null;
      const daVaga = FUNCAO[vaga.funcao]!;
      const tipoDa = (f: Funcao) => POR_ID[f.niveis[0]![0]!]!.tipo;
      // Só a vaga de um multiarticular: trocar a vaga de um isolador (o tríceps acima da cabeça, com dor no ombro) trazia
      // um exercício de 4 séries que estourava os treinos de 30 min (medido em 14/11/2026: régua, A3).
      if (tipoDa(daVaga) !== 'composto') return null;
      const noDia = (f: Funcao) => dia.vagas.some((w) => ativa(w) && w.funcao === f.id);
      for (const f of FUNCOES.filter((x) => x.musculo === daVaga.musculo && x.id !== daVaga.id && tipoDa(x) === tipoDa(daVaga)).sort((a, b) => Number(noDia(a)) - Number(noDia(b)))) {
        const res = resolver({ funcao: f.id });
        // O nível que sobrou também tem de ser do mesmo tipo (a vaga do supino inclinado desce até o crucifixo).
        if (res && res.funcao.niveis[res.nivel]!.filter((id) => naFuncao(res.funcao, id)).every((id) => POR_ID[id]!.tipo === tipoDa(FUNCAO[vaga.funcao]!))) return res;
      }
      return null;
    };
    const resolvidas = dia.vagas
      .filter((w) => ativa(w) && !(perdeuPelaDor && !ativaPeloFoco(w)))
      .map((vaga, ordem) => {
        const res = resolver(vaga);
        const troca = res ? null : outraDoMusculo(vaga);
        return { vaga, ordem, res: res ?? troca, pelaDor: troca ? FUNCAO[vaga.funcao]!.nome : undefined };
      });
    let perdidas = 0;
    for (const x of resolvidas)
      if (!x.res) {
        if (perdidaPorDor(x.vaga)) perdidas++;
        else lacunas.add(x.vaga.funcao);
      }
    const comExercicio = resolvidas.filter((x): x is typeof x & { res: NonNullable<typeof x.res> } => !!x.res);
    // Quais vagas cabem nos minutos: as vagas-base e as dos grupos prioritários, na ordem do modelo do dia
    // (que já é a de importância); os complementos não prioritários só entram se sobrar espaço.
    const rank = (x: (typeof comExercicio)[number]) => {
      const m = x.res.funcao.musculo;
      // volume.prioridade.foco-primeiro (R5d): com foco, a vaga-base de um isolador de quem não é foco (elevação lateral,
      // bíceps, crucifixo...) entra depois das vagas do foco, se o músculo tem outra vaga-base na semana.
      if (focoPrimeiro && !x.vaga.complemento && focoPossivel && !prioritarios.has(m) && ISOLADORES_ADIAVEIS.has(x.res.funcao.id) && (basesDoMusculo.get(m) ?? 0) > 1) return 2.5;
      if (!x.vaga.complemento) return 0;
      if (!comVagaBase.has(m) && (MUSCULOS_COM_META as Musculo[]).includes(m)) return 1; // o único exercício direto do músculo
      return prioritarios.has(m) || x.vaga.prioridade?.some((g) => grupos.has(g)) ? 2 : 3;
    };
    // Os isoladores obrigatórios entram sempre que houver (selecao.isolador-obrigatorio); o resto preenche até N.
    // Em treinos curtos (até OBRIGATORIO_CURTO exercícios), eles entram na fila comum, depois das vagas-base do dia:
    // senão ocupam 2 de 3 lugares e a semana fica sem costas ou posteriores (selecao.multi-mono; auditoria, achado 4).
    const curto = N <= OBRIGATORIO_CURTO;
    const obrigatorias = curto ? [] : comExercicio.filter((x) => x.res.funcao.obrigatoria);
    const mantidas = [
      ...obrigatorias,
      ...comExercicio
        .filter((x) => !obrigatorias.includes(x))
        .sort((a, b) => rank(a) - rank(b) || (curto ? Number(!!a.res.funcao.obrigatoria) - Number(!!b.res.funcao.obrigatoria) : 0) || a.ordem - b.ordem)
        .slice(0, Math.max(0, N - obrigatorias.length)),
    ];
    for (const x of comExercicio) if (!mantidas.includes(x)) foraPorMinutos.add(x.res.funcao.musculo);
    const itens: Item[] = [];
    const vagaDeAfundo = mantidas.some((y) => y.res.funcao.id === 'afundo');
    for (const x of mantidas.sort((a, b) => a.ordem - b.ordem)) {
      const { funcao } = x.res;
      // selecao.peitoral-inclinado: o 2º empurrar (sem banco inclinável) só num dia sem outra vaga de empurrar horizontal,
      // para não pôr dois supinos retos no mesmo dia; nesse caso a vaga segue para o crucifixo. Conta a vaga de empurrar
      // horizontal que coube no dia, e não a do modelo (conferência regra por regra, pacote D3, 23/11/2026: com 30 min, a
      // vaga de complemento ficava de fora e o dia de Empurrar saía com dois crucifixos e nenhum supino).
      const noModelo = funcao.id === 'empurrar-inclinado' && dia.vagas.some((w) => ativa(w) && w.funcao === 'empurrar-horizontal');
      const coube = funcao.id === 'empurrar-inclinado' && mantidas.some((w) => w.vaga.funcao === 'empurrar-horizontal');
      if (noModelo && !coube && !inclinadoComoAntes && info) info.segundoEmpurrarNovo = true;
      const segundoEmpurrar = inclinadoComoAntes ? noModelo : coube;
      const fora = (id: string) => itens.some((i) => i.ex.id === id) || (segundoEmpurrar && POR_ID[id]!.padrao === 'empurrar-h' && !POR_ID[id]!.tags.includes('inclinado'));
      // Um afundo por dia (selecao.funcao-da-vaga; R5a): fora da vaga de afundo, o afundo fica por último no nível
      // quando o dia já tem um ou ainda vai ter (a vaga de afundo com exercício).
      const comAfundo = funcao.id !== 'afundo' && (vagaDeAfundo || itens.some((i) => AFUNDOS.has(i.ex.id)));
      // selecao.lombar-no-dia: depois de um exercício que carrega a lombar sem apoio, o de tronco que também carrega fica
      // por último entre os do mesmo nível (os de perna, depois de dois).
      const lombarNoDia = itens.filter((i) => carregaLombar(i.ex));
      const cansa = (e: Exercicio) => carregaLombar(e) && lombarNoDia.length >= (e.musculos.primarios.some((m) => MUSCULOS_INFERIORES.includes(m)) ? 2 : 1);
      const achado = ctx.escolher(funcao, x.res.nivel, fora, usos, repeteEmTodos, comAfundo ? ehAfundo : undefined, cansa);
      if (!achado) continue;
      const { ex: escolhido, nivelFuncao } = achado;
      // O porquê: quem ficaria com a vaga sem esta regra, se for outro e carregar a lombar.
      const semARegra = lombarNoDia.length ? ctx.escolher(funcao, x.res.nivel, fora, usos, repeteEmTodos, comAfundo ? ehAfundo : undefined) : null;
      const poupaLombar = semARegra && semARegra.ex.id !== escolhido.id && cansa(semARegra.ex) && !cansa(escolhido) ? { saiu: semARegra.ex.nome, jaTem: lombarNoDia[0]!.ex.nome } : undefined;
      // Toda vaga confere o teto semanal já no mínimo de séries (antes, só os complementos e as vagas de prioridade:
      // com os seis dias do Corpo todo 6x, as vagas-base sozinhas levavam o glúteo a 23; sessão de qualidade, 06/11/2026).
      if (!cabeNoTeto(escolhido)) continue;
      if (nivelFuncao > 0 && funcao.semNivel1) nivelAbaixo.add(funcao.semNivel1);
      usos.set(escolhido.id, (usos.get(escolhido.id) ?? 0) + 1);
      for (const [m, n] of Object.entries(volumePorMusculo([{ ex: escolhido, series: VOLUME.seriesPorExercicio.min }])) as [Musculo, number][]) vMinimo[m] = (vMinimo[m] ?? 0) + n;
      itens.push({ ex: escolhido, vaga: x.vaga, funcao, nivelFuncao, series: VOLUME.seriesPorExercicio.min, ordemVaga: x.ordem, ...(ativaPeloFoco(x.vaga) ? {} : { pelaFalta: true }), ...(x.pelaDor ? { pelaDor: x.pelaDor } : {}), ...(poupaLombar ? { poupaLombar } : {}) });
    }
    for (const id of new Set(itens.map((i) => i.ex.id))) diasCom.set(id, (diasCom.get(id) ?? 0) + 1);
    // Vagas sem exercício possível com o equipamento (não pela dor): selecao.vaga-sem-equipamento e tempo.sobra-series.
    const vazias = resolvidas.filter((x) => !x.res && !perdidaPorDor(x.vaga)).map((x) => x.vaga);
    return { dia, itens, perdidas, vazias };
  });

  // selecao.vaga-sem-equipamento: a vaga vazia por equipamento recebe outra função do mesmo músculo, se ele estiver
  // abaixo da meta, primeiro uma função que o dia ainda não tem; nunca o 3º empurrar de um dia sem puxar; dentro do
  // teto semanal e dos exercícios que cabem nos minutos (sessão de qualidade dos treinos, 06/11/2026).
  const empurra = (e: Exercicio) => PADROES_EMPURRAR.includes(e.padrao);
  const puxa = (e: Exercicio) => PADROES_PUXAR.includes(e.padrao);
  for (const d of dias) {
    for (const vaga of d.vazias) {
      if (d.itens.length >= N) break;
      const m = FUNCAO[vaga.funcao]!.musculo;
      const v = volumePorMusculo(dias.flatMap((x) => x.itens.map((i) => ({ ex: i.ex, series: i.series }))));
      if (!(MUSCULOS_COM_META as Musculo[]).includes(m) || (v[m] ?? 0) >= (metas[m] ?? 0)) continue;
      const funcoesDoDia = new Set(d.itens.map((i) => i.funcao.id));
      // Um afundo por dia (R5a): a vaga vazia não põe um 2º afundo num dia que já tem um, havendo outra opção.
      const afundoNoDia = (e: Exercicio) => AFUNDOS.has(e.id) && d.itens.some((i) => AFUNDOS.has(i.ex.id));
      const tresEmpurrares = (e: Exercicio) => empurra(e) && !d.itens.some((i) => puxa(i.ex)) && d.itens.filter((i) => empurra(i.ex)).length >= 2;
      const achado = possiveis
        .filter((e) => e.padrao !== 'core' && !d.itens.some((i) => i.ex.id === e.id) && !tresEmpurrares(e) && cabeNoTeto(e) && !ctx.barraDoIniciante(e.id))
        .flatMap((e) => {
          const f = funcoesDoExercicio(e.id).find((x) => x.musculo === m && naFuncao(x, e.id));
          return f ? [{ e, f }] : [];
        })
        .sort((a, b) => Number(afundoNoDia(a.e)) - Number(afundoNoDia(b.e)) || Number(funcoesDoDia.has(a.f.id)) - Number(funcoesDoDia.has(b.f.id)) || comparar(a.e, b.e))[0];
      if (!achado) continue;
      const { e, f } = achado;
      for (const [mm, n] of Object.entries(volumePorMusculo([{ ex: e, series: VOLUME.seriesPorExercicio.min }])) as [Musculo, number][]) vMinimo[mm] = (vMinimo[mm] ?? 0) + n;
      usos.set(e.id, (usos.get(e.id) ?? 0) + 1);
      d.itens.push({ ex: e, vaga: { funcao: f.id }, funcao: f, nivelFuncao: f.niveis.findIndex((n) => n.includes(e.id)), series: VOLUME.seriesPorExercicio.min, ordemVaga: 50 + d.itens.length, noLugarDe: FUNCAO[vaga.funcao]!.nome });
    }
  }

  // tempo.musculo-protegido: abdômen e panturrilha não ficam a zero na semana por falta de minutos; a 1ª vaga possível
  // entra no dia com menos exercícios, mesmo passando do número que cabe (sessão de qualidade dos treinos, 06/11/2026).
  // Com `protegidoRaroPrimeiro`, primeiro o protegido que tem menos dias onde entrar (tempo.musculo-protegido, 15/11/2026).
  const diasPossiveis = (m: Musculo) => dias.filter((d) => d.dia.vagas.some((w) => ativa(w) && FUNCAO[w.funcao]!.musculo === m && !!resolver(w))).length;
  const protegidos = (['abdomen', 'panturrilha'] as Musculo[]).sort((a, b) => (protegidoRaroPrimeiro ? diasPossiveis(a) - diasPossiveis(b) : 0));
  for (const m of protegidos) {
    if (!(metas[m] ?? 0) || dias.some((d) => d.itens.some((i) => i.ex.musculos.primarios.includes(m)))) continue;
    if (info) info.protegidosSemVaga++;
    const alvo = dias
      .map((d, di) => ({ d, di, vaga: d.dia.vagas.find((w) => ativa(w) && FUNCAO[w.funcao]!.musculo === m && !!resolver(w)) }))
      .filter((x) => x.vaga)
      .sort((a, b) => a.d.itens.length - b.d.itens.length || a.di - b.di)[0];
    if (!alvo) continue;
    const res = resolver(alvo.vaga!)!;
    const achado = ctx.escolher(res.funcao, res.nivel, (id) => alvo.d.itens.some((i) => i.ex.id === id), usos);
    if (!achado || !cabeNoTeto(achado.ex)) continue;
    usos.set(achado.ex.id, (usos.get(achado.ex.id) ?? 0) + 1);
    for (const [mm, n] of Object.entries(volumePorMusculo([{ ex: achado.ex, series: VOLUME.seriesPorExercicio.min }])) as [Musculo, number][]) vMinimo[mm] = (vMinimo[mm] ?? 0) + n;
    alvo.d.itens.push({ ex: achado.ex, vaga: alvo.vaga!, funcao: res.funcao, nivelFuncao: achado.nivelFuncao, series: VOLUME.seriesPorExercicio.min, ordemVaga: 100, protegido: m });
    foraPorMinutos.delete(m);
  }

  // selecao.dia-sem-principal: as vagas que a dor esvaziou recebem exercícios possíveis dos outros músculos do
  // mesmo dia, um por músculo que o dia ainda não tem, sem passar do teto; o dia que ficaria só com core recebe
  // pelo menos um, do músculo mais abaixo da meta.
  for (const d of dias) {
    const soCore = !d.itens.some((i) => i.ex.padrao !== 'core');
    if (!soCore && !d.perdidas) continue;
    const v = volumePorMusculo(dias.flatMap((x) => x.itens.map((i) => ({ ex: i.ex, series: i.series }))));
    const deficit = (m: Musculo) => ((metas[m] ?? 0) - (v[m] ?? 0)) / (metas[m] ?? 1);
    const focoAbaixo = (m: Musculo) => prioritarios.has(m) && (v[m] ?? 0) < (metas[m] ?? 0);
    // Os músculos que o modelo do dia treina (um dia de superior continua de superior).
    const musculosDoDia = new Set(d.dia.vagas.map((x) => FUNCAO[x.funcao]!.musculo));
    const cands = possiveis
      .filter((e) => e.padrao !== 'core' && !d.itens.some((i) => i.ex.id === e.id) && !ctx.barraDoIniciante(e.id))
      .flatMap((e) => {
        const f = funcoesDoExercicio(e.id).find((x) => naFuncao(x, e.id));
        return f && (soCore || musculosDoDia.has(f.musculo)) ? [{ e, f }] : [];
      })
      .sort(
        (a, b) =>
          // tempo.exercicios-do-iniciante: com o limite, o lugar que a dor esvaziou vai primeiro para um músculo do foco
          // abaixo da meta (sem o limite, havia lugar para os dois; com dor forte no cotovelo, o crucifixo que leva o peito
          // à meta perdia o lugar para a panturrilha).
          (limiteDoIniciante ? Number(focoAbaixo(b.f.musculo)) - Number(focoAbaixo(a.f.musculo)) : 0) ||
          deficit(b.f.musculo) - deficit(a.f.musculo) ||
          comparar(a.e, b.e),
      );
    const vagas = Math.max(soCore ? 1 : 0, Math.min(d.perdidas, N - d.itens.length));
    const musculosUsados = new Set<Musculo>(d.itens.map((i) => i.funcao.musculo));
    // Sem passar do teto semanal de nenhum músculo, contando as séries indiretas (volume.semanal.teto-padrao).
    const cabeNoTetoDoDia = (e: Exercicio) => {
      const extra = volumePorMusculo([{ ex: e, series: VOLUME.seriesPorExercicio.min }]);
      return (Object.keys(extra) as Musculo[]).every((m) => (v[m] ?? 0) + extra[m]! <= VOLUME.teto);
    };
    let k = 0;
    for (const { e, f } of cands) {
      if (k >= vagas) break;
      if (musculosUsados.has(f.musculo) || !cabeNoTetoDoDia(e)) continue;
      for (const [m, n] of Object.entries(volumePorMusculo([{ ex: e, series: VOLUME.seriesPorExercicio.min }])) as [Musculo, number][]) v[m] = (v[m] ?? 0) + n;
      musculosUsados.add(f.musculo);
      usos.set(e.id, (usos.get(e.id) ?? 0) + 1);
      const nivelFuncao = f.niveis.findIndex((n) => n.includes(e.id));
      d.itens.push({ ex: e, vaga: { funcao: f.id }, funcao: f, nivelFuncao, series: VOLUME.seriesPorExercicio.min, ordemVaga: 100 + k, preenchido: true });
      k++;
    }
    const causa = regioesExcluidas.length ? `por causa da dor ${regioesExcluidas.map(dorDe).join(' e ')}` : 'com o seu equipamento';
    const semCausa = !regioesExcluidas.length;
    // acompanhamento.mensagens (R5b): o fato e o próximo passo.
    const passoDaCausa = semCausa ? 'Não precisa fazer nada: é o que o seu equipamento permite.' : 'Quando a dor baixar, atualize a nota na triagem e o dia volta.';
    const preenchidos = d.itens.filter((i) => i.preenchido);
    const entraram = preenchidos.map((i) => i.ex.nome.toLowerCase());
    // O texto diz a verdade: "de outros músculos" quando o que entrou não é músculo do dia (um dia de puxar com panturrilha).
    const deFora = preenchidos.some((i) => !musculosDoDia.has(i.funcao.musculo));
    if (k)
      avisos.push({
        regraId: r('selecao.dia-sem-principal'),
        texto: deFora
          ? `${d.dia.nome}: ${semCausa ? 'sem exercício' : `${causa}, sem exercício`} para os músculos deste dia; entram exercícios de outros músculos (${entraram.join(', ')}). ${passoDaCausa}`
          : `${d.dia.nome}: ${causa}, o dia perdeu exercícios; entram outros dos mesmos músculos (${entraram.join(', ')}). ${passoDaCausa}`,
      });
    else if (!d.itens.length)
      // Nem o abdominal: o dia fica sem exercício e sai do programa (`fechar`). Antes, o texto dizia "só o abdominal".
      avisos.push({
        regraId: r('selecao.dia-sem-principal'),
        texto: `${d.dia.nome}: ${causa}, nenhum exercício é possível neste dia, e ele sai do programa. ${semCausa ? 'Revise "O que evitar" ou o equipamento.' : 'Quando a dor baixar, atualize a nota na triagem e o dia volta.'}`,
      });
    else if (soCore)
      avisos.push({
        regraId: r('selecao.dia-sem-principal'),
        texto: `${d.dia.nome}: ${causa}, só o abdominal é possível neste dia. ${passoDaCausa}`,
      });
  }
  if (regioesExcluidas.length)
    avisos.push({
      regraId: r('seguranca.dor.programa'),
      texto: `Por causa da dor ${regioesExcluidas.map(dorDe).join(' e ')}, saíram os exercícios que carregam a região. Procure avaliação profissional. Quando a dor baixar, atualize a nota na triagem.`,
    });

  // Sem distinguir maiúsculas: nas divisões clássicas o dia chama "B: costas", e o aviso nunca aparecia.
  if (semPuxar && temDiaDeTronco(divisao) && divisao.dias.some((x) => /puxar|superior|costas/i.test(x.nome)))
    avisos.push({
      regraId: r('divisao.sem-puxar'),
      // Com 6 dias, a tela não oferece corpo todo: o caminho é deixar o app escolher, que usa o Corpo todo 6x (conferência
      // regra por regra, pacote D3, 23/11/2026: o aviso mandava escolher uma opção que a tela não tem).
      texto: `${divisao.nome}: sem exercício de puxar, os dias de puxar ficam com outros músculos. Para trocar, ${
        OPCOES_POR_DIAS[perfil.diasSemana].some((id) => !temDiaDeTronco(DIVISOES[id])) ? 'escolha Corpo todo na rotina' : 'toque em “Deixar o app escolher” na rotina'
      }.`,
    });
  // Sem puxada vertical: quando ela caiu para uma remada, ou quando só a remada existe (ex.: só a barra longa). O texto diz
  // o que o programa tem de fato (R5-CL): com a puxada de elástico no programa, as costas não treinam "só com remadas".
  if (nivelAbaixo.has('equipamento.sem-puxada-vertical') || (lacunas.has('puxar-vertical') && !semPuxar)) {
    const puxadaNoPrograma = dias.some((d) => d.itens.some((i) => i.ex.padrao === 'puxar-v'));
    avisos.push({
      regraId: r('equipamento.sem-puxada-vertical'),
      texto: puxadaNoPrograma
        ? 'Sem barra fixa nem polia alta: a puxada é só com o elástico, e as costas treinam também com remadas. Não precisa fazer nada: as costas seguem treinando.'
        : 'Sem barra fixa nem polia alta: as costas treinam só com remadas. Não precisa fazer nada: as remadas seguem treinando as costas.',
    });
  }
  const temMaquinaDePerna = caps.has('leg_press') || caps.has('rack');
  if (!temMaquinaDePerna && halterMax < 20)
    avisos.push({
      regraId: r('equipamento.escada-carga-leve'),
      texto: 'Pouca carga para as pernas: o programa usa uma perna de cada vez, mais repetições e degraus de dificuldade. As pernas podem crescer menos que numa academia. Não precisa fazer nada: quando ficar fácil, o app passa para o degrau seguinte.',
    });
  for (const id of [...lacunas].sort()) {
    const l = FUNCAO[id]!.lacuna;
    if (l) avisos.push({ regraId: r(l.regra), texto: `Sem ${l.falta}: ${l.texto} Não precisa fazer nada: os outros exercícios do músculo seguem no programa.` });
  }

  // 3. Distribuição das séries até as metas (volume.semanal.*; volume.sessao.teto; volume.series-por-exercicio)
  let todos = dias.flatMap((d, di) => d.itens.map((it) => ({ it, di })));
  const volume = () => volumePorMusculo(todos.map(({ it }) => ({ ex: it.ex, series: it.series })));
  const volumeNoDia = (di: number, m: Musculo) =>
    volumePorMusculo(dias[di]!.itens.map((it) => ({ ex: it.ex, series: it.series })))[m] ?? 0;
  // volume.sessao.teto (R5a): uma série a mais conta para todos os músculos do exercício, com as indiretas (meia série).
  const umaSerie = new Map<string, [Musculo, number][]>();
  const deUmaSerie = (ex: Exercicio) => {
    let u = umaSerie.get(ex.id);
    if (!u) umaSerie.set(ex.id, (u = Object.entries(volumePorMusculo([{ ex, series: 1 }])) as [Musculo, number][]));
    return u;
  };
  /** O dia ainda cabe nos minutos com uma série a mais neste item (o mesmo modelo de tempo da prescrição, sem superséries). */
  const cabeNosMinutos = (di: number, alvo: Item) =>
    minutos(
      dias[di]!.itens.map(({ ex, series }, k, its) => ({ exId: ex.id, tipo: ex.tipo, series: series + (its[k] === alvo ? 1 : 0), reps: ex.faixaReps, unilateral: ex.unilateral, descansoSeg: ex.tipo === 'composto' ? DESCANSO.composto[nivel] : DESCANSO.isolador[nivel] }) as ExercicioPrescrito),
      colchaoDe(perfil),
    ) <= perfil.minutosSessao;
  const distribuir = () => {
    todos = dias.flatMap((d, di) => d.itens.map((it) => ({ it, di })));
    for (;;) {
      const v = volume();
      const porDia: Partial<Record<Musculo, number>>[] = [];
      const noDia = (di: number) => (porDia[di] ??= volumePorMusculo(dias[di]!.itens.map((it) => ({ ex: it.ex, series: it.series }))));
      const cabeNaSessao = (di: number, ex: Exercicio) => deUmaSerie(ex).every(([x, n]) => (noDia(di)[x] ?? 0) + n <= VOLUME.sessaoTeto + 1e-9);
      const candidatos = MUSCULOS_COM_META.map((m) => {
        // Uma série a mais conta para todos os músculos do exercício: nenhum pode passar do teto semanal.
        const cabe = (ex: Exercicio) => deUmaSerie(ex).every(([x, n]) => (v[x] ?? 0) + n <= VOLUME.teto);
        const vagas = todos.filter(
          ({ it, di }) =>
            // tempo.musculo-protegido: com 30 min ou menos, o exercício protegido fica com 2 séries; com o foco primeiro, a
            // trava não vale para o músculo do foco (ela é para quem não é foco não ficar a zero).
            !(it.protegido && !(focoPrimeiro && prioritarios.has(it.protegido)) && perfil.minutosSessao <= TEMPO.protegidoCurto) &&
            // selecao.gluteo (R5a): nos treinos de até 45 min, a extensão de quadril que entrou pela falta só ganha uma série
            // se o dia, com ela, ainda couber nos minutos (com mais, o dia passava do tempo).
            !(it.pelaFalta && perfil.minutosSessao <= TEMPO.extensaoPelaFaltaCurto && !cabeNosMinutos(di, it)) &&
            it.ex.musculos.primarios.includes(m) &&
            it.series < VOLUME.seriesPorExercicio.max &&
            cabeNaSessao(di, it.ex) &&
            cabe(it.ex),
        );
        return { m, deficit: ((metas[m] ?? 0) - (v[m] ?? 0)) / (metas[m] ?? 1), vagas };
      }).filter((c) => c.deficit > 0 && c.vagas.length);
      if (!candidatos.length) break;
      candidatos.sort((a, b) => b.deficit - a.deficit || MUSCULOS.indexOf(a.m) - MUSCULOS.indexOf(b.m));
      const { vagas } = candidatos[0]!;
      vagas.sort((a, b) => a.it.series - b.it.series || a.di - b.di || a.it.ordemVaga - b.it.ordemVaga);
      vagas[0]!.it.series++;
    }
  };
  distribuir();

  // volume.prioridade.segundo-exercicio (R5d; a-qualidade.md, D-4c): o músculo do foco que, com as séries distribuídas,
  // ficou abaixo da meta ganha um exercício de outra função do mesmo músculo (até SEGUNDOS_POR_MUSCULO), num dia que
  // treina o músculo ou a mesma região (nunca panturrilha num dia de superiores), dentro dos exercícios e dos minutos que
  // cabem, do teto da sessão, do teto semanal e do equilíbrio do ombro; depois as séries são distribuídas de novo.
  const regiaoDe = regiaoDoMusculo;
  /** Minutos estimados de um dia ainda em itens (o mesmo modelo de tempo da prescrição, sem superséries). */
  const minutosDosItens = (its: { ex: Exercicio; series: number }[]) =>
    minutos(
      its.map(({ ex, series }) => ({ exId: ex.id, tipo: ex.tipo, series, reps: ex.faixaReps, unilateral: ex.unilateral, descansoSeg: ex.tipo === 'composto' ? DESCANSO.composto[nivel] : DESCANSO.isolador[nivel] }) as ExercicioPrescrito),
      colchaoDe(perfil),
    );
  for (const m of MUSCULOS_COM_META)
    for (let vez = 0; vez < SEGUNDOS_POR_MUSCULO; vez++) {
      if (!prioritarios.has(m) || (volume()[m] ?? 0) >= (metas[m] ?? 0)) break;
      const funcoesNoPrograma = new Set(dias.flatMap((d) => d.itens.filter((i) => i.funcao.musculo === m).map((i) => i.funcao.id)));
      const funcoes = Object.values(FUNCAO).filter((f) => f.musculo === m && f.niveis.flat().some((id) => naFuncao(f, id)));
      // Candidatos (dia × função), na ordem: outra função que o dia não tem (num dia que treina o músculo; depois, num da
      // mesma região), a função que o programa ainda não tem antes, o dia com menos exercícios; por último, outro exercício
      // da mesma função, para o músculo que só tem uma (acima de 4 séries, melhor dividir em 2 exercícios).
      const candidatos = dias
        .map((d, di) => {
          const musculosDoModelo = new Set(d.dia.vagas.map((w) => FUNCAO[w.funcao]!.musculo));
          const mesmaRegiao = regiaoDe(m) === 'core' || [...musculosDoModelo].some((x) => regiaoDe(x) === regiaoDe(m));
          return { d, di, mesmoMusculo: musculosDoModelo.has(m), mesmaRegiao };
        })
        .filter((x) => x.mesmaRegiao && x.d.itens.length < N + (limiteDoIniciante ? 1 : 0) && volumeNoDia(x.di, m) + VOLUME.seriesPorExercicio.min <= VOLUME.sessaoTeto)
        .flatMap((x) => {
          const funcoesDoDia = new Set(x.d.itens.filter((i) => i.funcao.musculo === m).map((i) => i.funcao.id));
          return funcoes.map((f) => ({ ...x, f, repete: funcoesDoDia.has(f.id) }));
        })
        .filter((x) => !x.repete || funcoes.length === 1)
        .sort(
          (a, b) =>
            Number(a.repete) - Number(b.repete) ||
            // selecao.funcao-da-vaga (R5a): um afundo por dia, havendo outra opção.
            Number(a.f.id === 'afundo' && a.d.itens.some((i) => AFUNDOS.has(i.ex.id))) - Number(b.f.id === 'afundo' && b.d.itens.some((i) => AFUNDOS.has(i.ex.id))) ||
            Number(b.mesmoMusculo) - Number(a.mesmoMusculo) ||
            Number(funcoesNoPrograma.has(a.f.id)) - Number(funcoesNoPrograma.has(b.f.id)) ||
            a.d.itens.length - b.d.itens.length ||
            volumeNoDia(a.di, m) - volumeNoDia(b.di, m) ||
            a.di - b.di,
        );
      let feito = false;
      for (const { d, f } of candidatos) {
        const tresEmpurrares = (e: Exercicio) => empurra(e) && !d.itens.some((i) => puxa(i.ex)) && d.itens.filter((i) => empurra(i.ex)).length >= 2;
        const n = f.niveis.findIndex((ids) => ids.some((id) => naFuncao(f, id)));
        // selecao.variacoes-equivalentes: o exercício que já está em todos os outros dias fica por último.
        const emTodosOsOutros = (e: Exercicio) => dias.length >= 3 && dias.every((x) => x === d || x.itens.some((i) => i.ex.id === e.id));
        // selecao.peitoral-inclinado: o empurrar inclinado num dia que já tem a vaga de empurrar horizontal não repete um
        // empurrar reto. E nenhum músculo do exercício passa do teto semanal com o volume já distribuído.
        const reto = (e: Exercicio) => e.padrao === 'empurrar-h' && !e.tags.includes('inclinado');
        const segundoEmpurrar = f.id === 'empurrar-inclinado' && d.itens.some((i) => i.funcao.id === 'empurrar-horizontal');
        if (f.id === 'empurrar-horizontal' && d.itens.some((i) => i.funcao.id === 'empurrar-inclinado' && reto(i.ex))) continue;
        const v = volume();
        const passaDoTeto = (e: Exercicio) =>
          (Object.entries(volumePorMusculo([{ ex: e, series: VOLUME.seriesPorExercicio.min }])) as [Musculo, number][]).some(([mm, k]) => (v[mm] ?? 0) + k > VOLUME.teto);
        const fora = (id: string) => {
          const e = POR_ID[id]!;
          return d.itens.some((i) => i.ex.id === id) || tresEmpurrares(e) || passaDoTeto(e) || (segundoEmpurrar && reto(e));
        };
        const comAfundo = f.id !== 'afundo' && d.itens.some((i) => AFUNDOS.has(i.ex.id));
        const achado = ctx.escolher(f, n, fora, usos, emTodosOsOutros, comAfundo ? ehAfundo : undefined);
        if (!achado) continue;
        // volume.sessao.teto (R5a): no mínimo de séries, nenhum músculo do exercício passa de 10 no dia, com as indiretas.
        const noDiaAgora = volumePorMusculo(d.itens.map((it) => ({ ex: it.ex, series: it.series })));
        if (deUmaSerie(achado.ex).some(([mm, k]) => (noDiaAgora[mm] ?? 0) + k * VOLUME.seriesPorExercicio.min > VOLUME.sessaoTeto + 1e-9)) continue;
        // Só se o dia, com ele no mínimo de séries, couber nos minutos; e um empurrar só se o ombro continuar equilibrado
        // (empurrar ÷ puxar até 1,5; régua da G5, D1).
        if (minutosDosItens([...d.itens, { ex: achado.ex, series: VOLUME.seriesPorExercicio.min }]) > perfil.minutosSessao) continue;
        if (PADROES_EMPURRAR.includes(achado.ex.padrao) && !semPuxar) {
          const its = dias.flatMap((x) => x.itens);
          const soma = (ps: Padrao[]) => its.filter((i) => ps.includes(i.ex.padrao)).reduce((t, i) => t + i.series, 0);
          if (soma(PADROES_EMPURRAR) + VOLUME.seriesPorExercicio.min > EMPURRAR_PUXAR_MAX * soma(PADROES_PUXAR)) continue;
        }
        // Entra, as séries são distribuídas de novo e, se o dia passar dos minutos, tudo volta como estava (o corte de
        // tempo não tira séries do foco abaixo do piso dele, e o dia ficaria acima do tempo).
        const antes = todos.map(({ it }) => [it, it.series] as const);
        const novo: Item = { ex: achado.ex, vaga: { funcao: f.id }, funcao: f, nivelFuncao: achado.nivelFuncao, series: VOLUME.seriesPorExercicio.min, ordemVaga: 60 + d.itens.length, segundo: m };
        d.itens.push(novo);
        distribuir();
        if (minutosDosItens(d.itens) > perfil.minutosSessao) {
          d.itens.splice(d.itens.indexOf(novo), 1);
          for (const [it, series] of antes) it.series = series;
          todos = dias.flatMap((x, di) => x.itens.map((it) => ({ it, di })));
          continue;
        }
        usos.set(achado.ex.id, (usos.get(achado.ex.id) ?? 0) + 1);
        for (const [mm, k] of Object.entries(volumePorMusculo([{ ex: achado.ex, series: VOLUME.seriesPorExercicio.min }])) as [Musculo, number][]) vMinimo[mm] = (vMinimo[mm] ?? 0) + k;
        feito = true;
        break;
      }
      if (!feito) break;
    }

  // 6. Ordem dentro da sessão (ordem.sessao)
  for (const d of dias)
    d.itens.sort((a, b) => {
      const k = (i: Item) => [
        i.ex.padrao === 'core' ? 1 : 0,
        i.ex.tipo === 'composto' ? 0 : 1,
        i.ex.musculos.primarios.some((m) => prioritarios.has(m)) ? 0 : 1,
      ];
      const [ka, kb] = [k(a), k(b)];
      for (let j = 0; j < ka.length; j++) if (ka[j] !== kb[j]) return ka[j]! - kb[j]!;
      return a.ordemVaga - b.ordemVaga;
    });

  // 7. Prescrição
  // Lembrete nos exercícios que carregam uma região marcada com dor de 0 a 5 (seguranca.dor.programa).
  const porqueDaDor = (e: Exercicio, preenchido?: boolean, noLugarDe?: string, protegido?: Musculo, segundo?: Musculo, pelaDor?: string, poupaLombar?: { saiu: string; jaTem: string }): Porque[] => {
    const p: Porque[] = [];
    if (poupaLombar)
      p.push({ regraId: r('selecao.lombar-no-dia'), texto: `Ficou este, e não ${poupaLombar.saiu.toLowerCase()}: o treino de hoje já tem ${poupaLombar.jaTem.toLowerCase()}, que carrega a lombar sem apoio.` });
    if (pelaDor)
      p.push({ regraId: r('selecao.dia-sem-principal'), texto: `Entrou no lugar da vaga "${pelaDor.toLowerCase()}", que a dor ${regioesExcluidas.map(dorDe).join(' e ')} deixou sem exercício: trabalha o mesmo músculo sem carregar a região.` });
    if (segundo)
      p.push({
        regraId: r('volume.prioridade.segundo-exercicio'),
        texto: `${NOME_MUSCULO_CURTO[segundo][0]!.toUpperCase()}${NOME_MUSCULO_CURTO[segundo].slice(1)} é foco e não chegava à meta só com os outros exercícios: este entrou a mais, para trabalhar o músculo de outro jeito.`,
      });
    if (protegido)
      p.push({ regraId: r('tempo.musculo-protegido'), texto: `Entrou para ${protegido === 'abdomen' ? 'o abdômen' : 'a panturrilha'} não ficar sem nenhuma série na semana, mesmo com o treino cheio.` });
    if (noLugarDe)
      p.push({ regraId: r('selecao.vaga-sem-equipamento'), texto: `Entrou no lugar da vaga "${noLugarDe.toLowerCase()}", que não tem exercício possível com o seu equipamento: trabalha o mesmo músculo com outro movimento.` });
    if (preenchido)
      p.push({ regraId: r('selecao.dia-sem-principal'), texto: 'Entrou no lugar de uma vaga que a dor tirou (ou para o dia não ficar só com abdominal).' });
    p.push(...lembretesDeDor(e, triagem));
    return p;
  };
  const prescreverItem = (it: Item): ExercicioPrescrito =>
    prescrever(it.ex, it.funcao, it.nivelFuncao, it.series, ctx, porqueDaDor(it.ex, it.preenchido, it.noLugarDe, it.protegido, it.segundo, it.pelaDor, it.poupaLombar));
  // Objetivo "ficar mais forte" (objetivo.forca.*): os 2 primeiros multiarticulares com carga de cada treino ficam com a
  // faixa mais baixa e o descanso maior; o peso livre fica com 2 a 3 de reserva. O iniciante segue como na hipertrofia.
  const forca = perfil.objetivo === 'forca' && nivel !== 'iniciante';
  const ajustarForca = (exs: ExercicioPrescrito[]): ExercicioPrescrito[] => (forca ? comObjetivoForca(exs) : exs);
  let programaDias: DiaPrograma[] = dias.map(({ dia, itens }) => {
    const exercicios = ajustarForca(itens.map(prescreverItem));
    return { id: dia.id, nome: dia.nome, exercicios, minutosEstimados: minutos(exercicios, colchaoDe(perfil)) };
  });

  // 5. Orçamento de tempo (tempo.corte)
  const volumeDe = (ds: DiaPrograma[]) =>
    volumePorMusculo(ds.flatMap((d) => d.exercicios.map((x) => ({ ex: POR_ID[x.exId]!, series: seriesDeVolume(x) }))));

  // tempo.musculo-protegido, com 30 min ou menos (R5-CL; a-qualidade.md, F.9): o dia em que o exercício protegido
  // entrou e que passou do tempo perde um isolador não obrigatório e não prioritário (o último da ordem), sem zerar
  // nenhum músculo na semana e sem tirar a coxa da faixa (volume.equilibrio-coxa).
  let trocouProtegido = false;
  if (perfil.minutosSessao <= TEMPO.protegidoCurto)
    for (let di = 0; di < programaDias.length; di++) {
      const d = programaDias[di]!;
      const ehProtegido = (x: ExercicioPrescrito) => x.porque.some((q) => q.regraId === 'tempo.musculo-protegido');
      if (d.minutosEstimados <= perfil.minutosSessao || !d.exercicios.some(ehProtegido)) continue;
      const v = volumeDe(programaDias);
      const alvo = d.exercicios
        .map((x, i) => ({ x, i, e: POR_ID[x.exId]! }))
        .filter(
          ({ x, e }) =>
            x.tipo === 'isolador' &&
            !ehProtegido(x) &&
            !(x.funcao && FUNCAO[x.funcao]?.obrigatoria) &&
            !e.musculos.primarios.some((m) => prioritarios.has(m)) &&
            e.musculos.primarios.every((m) => (v[m] ?? 0) - seriesDeVolume(x) > 0) &&
            mantemCoxa(e, seriesDeVolume(x), v) &&
            !unicoDiretoDePosteriores(x, programaDias),
        )
        .sort((a, b) => b.i - a.i)[0]?.x;
      if (!alvo) continue;
      const exercicios = d.exercicios.filter((x) => x !== alvo);
      programaDias[di] = { ...d, exercicios, minutosEstimados: minutos(exercicios, colchaoDe(perfil)) };
      trocouProtegido = true;
    }

  // tempo.sobra-series, 1º passo: nos dias com vaga sem exercício possível por equipamento, as séries sobem até o alvo do
  // nível (o abdômen não prioritário fica na meta), enquanto o dia couber nos minutos; o músculo mais longe da meta
  // primeiro; nunca acima de 4 por exercício, 10 por músculo na sessão nem 20 na semana. O 2º passo (todos os dias, com o
  // programa já cortado e completado) usa o mesmo laço, mais abaixo.
  const diasComVaga = dias.flatMap((d, i) => (d.vazias.length ? [i] : []));
  // R5d (volume.prioridade.foco-primeiro): com um grupo de foco que tem exercício possível, o tempo que sobra vai primeiro
  // para o foco, até o máximo do nível, e só depois para os outros, que ficam pelo menos DISTANCIA_DO_FOCO séries abaixo
  // do foco mais fraco (e nunca acima do alvo de antes). A exceção é o ombro: enquanto empurrar ÷ puxar passar de 1,5, as
  // costas e o ombro de trás sobem como antes; e nenhum empurrar de quem não é foco sobe se passar de 1,5.
  const empurraDemais = (ds: DiaPrograma[]) => {
    const series = (ps: Padrao[]) => ds.flatMap((d) => d.exercicios).filter((x) => ps.includes(x.padrao)).reduce((t, x) => t + seriesDeVolume(x), 0);
    return series(PADROES_EMPURRAR) > EMPURRAR_PUXAR_MAX * series(PADROES_PUXAR);
  };
  /** O músculo do foco (com exercício possível) com menos séries na semana. */
  const menorFoco = (ds: DiaPrograma[]) => {
    const v = volumeDe(ds);
    return Math.min(...[...prioritarios].filter((m) => possiveis.some((e) => e.musculos.primarios.includes(m))).map((m) => v[m] ?? 0));
  };
  const podePuxar = !!resolver({ funcao: 'puxar-vertical' }) || !!resolver({ funcao: 'puxar-horizontal' });
  /** Mais uma série de empurrar já passaria empurrar ÷ puxar de 1,5: aí as costas e o ombro de trás sobem antes (nos dois passos, desde 15/11/2026). */
  const empurrarNoLimite = (ds: DiaPrograma[]) => {
    const series = (ps: Padrao[]) => ds.flatMap((d) => d.exercicios).filter((x) => ps.includes(x.padrao)).reduce((t, x) => t + seriesDeVolume(x), 0);
    return series(PADROES_EMPURRAR) + 1 > EMPURRAR_PUXAR_MAX * series(PADROES_PUXAR);
  };
  const alvoDaSobra = (m: Musculo, ds: DiaPrograma[], emTodos = false) =>
    m === 'abdomen' && !prioritarios.has(m)
      ? (metas[m] ?? 0)
      : prioritarios.has(m)
        ? Math.max(metas[m] ?? 0, VOLUME.maximo[nivel])
        : !focoPossivel || (PUXAM.includes(m) && (empurraDemais(ds) || empurrarNoLimite(ds)))
          ? Math.max(metas[m] ?? 0, VOLUME.sobraAte[nivel])
          : Math.max(
              metas[m] ?? 0,
              Math.min(VOLUME.sobraAte[nivel], menorFoco(ds) - DISTANCIA_DO_FOCO),
              // 2º passo, com 3 grupos de foco ou mais (pacote D3, 23/11/2026): o foco fica na meta, e "6 abaixo do foco"
              // é a própria meta de quem não é foco, que assim nunca subia (o dia de pernas do Bruno: 39 min em 70).
              // Quem não é foco sobe até o mínimo do nível, com o foco mais fraco pelo menos 1,3 vez acima. Só na montagem
              // refeita do programa já escolhido (`refeito`; ver REFAZER_ESCOLHIDO).
              refeito && emTodos && perfil.prioridades.length > VOLUME.focosComSobra ? Math.min(VOLUME.minimo[nivel], Math.floor(menorFoco(ds) / VOLUME.destaqueDoFoco)) : 0,
            );
  let seriesNaSobra = false;
  let seriesEmTodos = false;
  /**
   * O laço dos dois passos de tempo.sobra-series. `emTodos` é o 2º passo (13/11/2026): todos os dias, depois dos cortes
   * e do complemento, com as travas dele: nem o foco passa do máximo do nível; com 3 grupos de foco ou mais, o foco não
   * sobe além da meta; o dia com bi-set ou drop set fica como está; nenhum empurrar passa empurrar ÷ puxar de 1,5; e,
   * no empate, o exercício com menos séries e o dia que usa menos tempo. Para o iniciante, fora do foco, só os
   * multiarticulares sobem, e até 3 séries.
   */
  const subirSeries = (diasDoPasso: number[], emTodos: boolean) => {
    for (;;) {
      const v = volumeDe(programaDias);
      let melhor: { di: number; xi: number; deficit: number; foco: number; series: number; usoDoDia: number } | null = null;
      for (const m of MUSCULOS_COM_META) {
        // Com foco, quem não é foco e está abaixo do piso de 4 (volume.semanal.minimo-eficaz) sobe até o piso também pelas
        // séries indiretas (o glúteo sem exercício próprio sobe com o agachamento): os outros não ficam abaixo do piso.
        const viaIndireta = focoPossivel && !prioritarios.has(m) && (v[m] ?? 0) < VOLUME.minimoEficazPiso;
        const alvo = viaIndireta ? VOLUME.minimoEficazPiso : alvoDaSobra(m, programaDias, emTodos);
        // O foco também sobe enquanto as séries diretas dele (os exercícios em que ele é o músculo principal) estiverem abaixo
        // da meta: um glúteo do foco que chega à meta só com séries indiretas do agachamento ainda pede mais ponte (R5d).
        const direto = prioritarios.has(m)
          ? programaDias.flatMap((z) => z.exercicios).filter((x) => POR_ID[x.exId]!.musculos.primarios.includes(m)).reduce((t, x) => t + seriesDeVolume(x), 0)
          : 0;
        const deficitDireto = prioritarios.has(m) && metas[m] ? (metas[m]! - direto) / metas[m]! : 0;
        const deficit = Math.max(alvo ? (alvo - (v[m] ?? 0)) / alvo : 0, deficitDireto);
        if (deficit <= 0) continue;
        // 2º passo: com 3 grupos de foco ou mais, o foco fica na meta (volume.prioridade.ate-dois): só os outros sobem.
        if (emTodos && prioritarios.has(m) && perfil.prioridades.length > VOLUME.focosComSobra && (v[m] ?? 0) >= (metas[m] ?? 0) && deficitDireto <= 0) continue;
        for (const di of diasDoPasso) {
          const d = programaDias[di]!;
          // 2º passo: o dia que precisou de bi-set ou drop set para caber já está no limite do tempo.
          if (emTodos && d.exercicios.some((x) => x.supersetCom || x.dropSet)) continue;
          const noDia = volumeDe([d]);
          d.exercicios.forEach((x, xi) => {
            const e = POR_ID[x.exId]!;
            // Uma série a mais conta para todos os músculos do exercício, com as indiretas: nenhum passa do teto da sessão (R5a).
            const acerta = e.musculos.primarios.includes(m) || (viaIndireta && e.musculos.secundarios.includes(m));
            if (!acerta || x.series >= VOLUME.seriesPorExercicio.max) return;
            // 2º passo, iniciante: fora do foco, só os multiarticulares sobem, e até 3 séries (praticar o básico, com folga no dia).
            if (emTodos && nivel === 'iniciante' && !prioritarios.has(m) && (x.tipo !== 'composto' || x.series >= VOLUME.sobraDoIniciante)) return;
            // 2º passo: com 30 min ou menos, o exercício protegido que não é do foco fica com 2 séries (tempo.musculo-protegido).
            if (emTodos && perfil.minutosSessao <= TEMPO.protegidoCurto && !prioritarios.has(m) && x.porque.some((q) => q.regraId === 'tempo.musculo-protegido')) return;
            if (deUmaSerie(e).some(([k, n]) => (noDia[k] ?? 0) + n > VOLUME.sessaoTeto + 1e-9)) return;
            // Nenhum músculo do exercício passa do teto (20) nem, se não for prioridade, do máximo do nível (volume.semanal.maximo).
            // No 2º passo, nem o foco passa do máximo do nível.
            const limite = (k: Musculo) => (prioritarios.has(k) && !emTodos ? VOLUME.teto : VOLUME.maximo[nivel]);
            if (!(Object.entries(volumePorMusculo([{ ex: e, series: 1 }])) as [Musculo, number][]).every(([k, n]) => (v[k] ?? 0) + n <= limite(k))) return;
            if (minutos(d.exercicios.map((y, j) => (j === xi ? { ...y, series: y.series + 1 } : y)), colchaoDe(perfil)) > perfil.minutosSessao) return;
            // volume.equilibrio-coxa: a série a mais não tira quadríceps ÷ posteriores da faixa de 0,5 a 2.
            if (!mantemCoxa(e, -1, v)) return;
            // Nenhum empurrar sobe se passar empurrar ÷ puxar de 1,5 (régua da G5, D1): nem o do foco, desde 15/11/2026.
            if (podePuxar && PADROES_EMPURRAR.includes(x.padrao) && empurraDemais(programaDias.map((z, k) => (k === di ? { ...z, exercicios: z.exercicios.map((y, j) => (j === xi ? { ...y, series: y.series + 1 } : y)) } : z)))) return;
            // O foco vem antes dos outros (volume.prioridade.foco-primeiro); entre iguais, o mais longe da meta.
            const foco = prioritarios.has(m) ? 0 : 1;
            // No 2º passo, entre as séries possíveis do músculo mais longe do alvo, primeiro o exercício com menos séries e,
            // no empate, o dia que usa menos do tempo: as séries sobem por igual, e não todas no 1º dia.
            const cand = { di, xi, deficit, foco, series: x.series, usoDoDia: d.minutosEstimados };
            const antes = (a: typeof cand, b: typeof cand) =>
              a.foco !== b.foco
                ? a.foco < b.foco
                : Math.abs(a.deficit - b.deficit) > 1e-9
                  ? a.deficit > b.deficit
                  : emTodos && a.series !== b.series
                    ? a.series < b.series
                    : emTodos && a.usoDoDia < b.usoDoDia;
            if (!melhor || antes(cand, melhor)) melhor = cand;
          });
        }
      }
      if (!melhor) break;
      const { di, xi } = melhor as { di: number; xi: number };
      const d = programaDias[di]!;
      const exercicios = d.exercicios.map((y, j) => (j === xi ? { ...y, series: y.series + 1 } : y));
      programaDias[di] = { ...d, exercicios, minutosEstimados: minutos(exercicios, colchaoDe(perfil)) };
      if (emTodos) seriesEmTodos = true;
      else seriesNaSobra = true;
    }
  };
  subirSeries(diasComVaga, false);
  const volumeAntesDoCorte = volumeDe(programaDias);
  const cargasDeHalter = cargasHalter(inventario).length;
  const cargasDeKettlebell = cargasKettlebell(inventario).length;
  const cargasDeCaneleira = cargasCaneleiras(inventario).length;
  const podeDrop = (x: ExercicioPrescrito) => {
    const c = POR_ID[x.exId]!.carga;
    return (
      x.tipo === 'isolador' &&
      (c === 'maquina' ||
        c === 'polia' ||
        c === 'anilha' ||
        (c === 'halter' && cargasDeHalter >= 2) ||
        (c === 'kettlebell' && cargasDeKettlebell >= 2) ||
        (c === 'caneleira' && cargasDeCaneleira >= 2))
    );
  };
  // tempo.corte, degrau 1b: antes de qualquer técnica ou corte, o exercício de um lado só dá lugar ao equivalente de dois
  // lados do mesmo nível da função (a série leva metade do tempo).
  const maisRapido = (x: ExercicioPrescrito, d: DiaPrograma, todos: DiaPrograma[]): ExercicioPrescrito | null => {
    const f = x.funcao ? FUNCAO[x.funcao] : undefined;
    const e = POR_ID[x.exId]!;
    if (!f || x.supersetCom || x.dropSet) return null;
    const usos = new Map<string, number>();
    for (const z of todos) for (const id of new Set(z.exercicios.map((y) => y.exId))) usos.set(id, (usos.get(id) ?? 0) + 1);
    const c = ctx.doisLadosNoLugar(e, f, (id) => d.exercicios.some((y) => y.exId === id), usos, todos.length);
    if (!c) return null;
    const novo = prescrever(c, f, f.niveis.findIndex((ids) => ids.includes(ctx.noLugarDe(x.exId))), x.series, ctx, [
      { regraId: r('tempo.corte'), texto: `Entrou no lugar de ${e.nome.toLowerCase()} para o treino caber no tempo: trabalha os dois lados de uma vez, e cada série leva metade do tempo.` },
      ...lembretesDeDor(c, triagem),
    ]);
    // O exercício que sai tinha a prescrição de força (5 a 8 repetições, descanso longo): o que entra fica com ela, se
    // também for grande e com carga. Antes (conferência regra por regra, 22/11/2026), a troca voltava à faixa comum, e
    // o dia ficava com menos de 2 exercícios de força.
    return ehDeForca(x) && novo.tipo === 'composto' && comCarga(c) ? comForca(novo) : novo;
  };
  // tempo.superserie (16/11/2026): a dupla de dois exercícios que carregam a lombar sem apoio é o último recurso. O corte é
  // feito sem ela; se isso custar um dia acima de 110% do tempo, um dia fraco ou empurrar ÷ puxar acima de 1,5 que o corte
  // com ela não teria, vale o corte com ela. O último degrau do corte (pacote D3) fica fora desta comparação: só entra na
  // montagem refeita (`refeito`), que já vem com a escolha feita (`duplaForcada`).
  let comDupla = false;
  {
    const copia = () => programaDias.map((d) => ({ ...d, exercicios: d.exercicios.map((x) => ({ ...x })) }));
    const cortar = (av: Porque[], semDupla: boolean) =>
      cortarTempo(copia(), perfil.minutosSessao, metas, nivel, prioritarios, av, podeDrop, colchaoDe(perfil), trocouProtegido, maisRapido, semDupla, refeito);
    if (duplaForcada) {
      comDupla = duplaForcada === 'com';
      programaDias = cortar(avisos, !comDupla);
    } else {
      const [avSem, avCom]: [Porque[], Porque[]] = [[], []];
      const sem = cortar(avSem, true);
      const com = cortar(avCom, false);
      const acima = (ds: DiaPrograma[]) => ds.filter((d) => d.minutosEstimados > LIMITE_DO_DIA * perfil.minutosSessao).length;
      const fracosDe = (ds: DiaPrograma[]) => ds.filter((d) => d.exercicios.length < 3 || !d.exercicios.some((x) => x.tipo === 'composto')).length;
      const custa = acima(sem) > acima(com) || fracosDe(sem) > fracosDe(com) || (empurraDemais(sem) && !empurraDemais(com));
      comDupla = custa;
      programaDias = custa ? com : sem;
      avisos.push(...(custa ? avCom : avSem));
    }
  }
  programaDias = completarPelaRegua(programaDias, ctx, perfil, N, semPuxar, metas, prioritarios);
  // tempo.sobra-series, 2º passo (13/11/2026): com o programa montado, cortado e completado, o tempo que ainda sobra vira
  // série em todos os dias. Os exercícios não mudam: só as séries sobem.
  subirSeries(programaDias.map((_, i) => i), true);

  const volumeSemanal = volumeDe(programaDias);
  // O porquê específico (R5b; c-fluxo.md, pedido ao domínio 6): a vaga, o músculo dela, se é foco, quantas séries da semana
  // este exercício leva e por que ganhou das outras opções. Substitui o texto genérico da vaga (selecao.funcao-da-vaga).
  programaDias = programaDias.map((d) => ({
    ...d,
    exercicios: d.exercicios.map((x) => {
      const f = x.funcao ? FUNCAO[x.funcao] : undefined;
      if (!f) return x;
      const e = POR_ID[x.exId]!;
      const m = f.musculo;
      const s = seriesDeVolume(x);
      const total = volumeSemanal[m] ?? 0;
      const foco = prioritarios.has(m) ? ', o seu foco' : '';
      const nivelFuncao = Math.max(0, f.niveis.findIndex((n) => n.includes(ctx.noLugarDe(x.exId))));
      const fmt = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
      // A meta só aparece quando o músculo fica abaixo do limiar dos avisos (foco: a meta; os outros: o piso de 4).
      const limiar = prioritarios.has(m) ? (metas[m] ?? 0) : Math.min(metas[m] ?? 0, VOLUME.minimoEficazPiso);
      const texto = `Vaga de ${f.nome.toLowerCase()}, para ${COM_ARTIGO[m]}${foco}: ${s} das ${fmt(total)} séries da semana${total < limiar ? ` (a meta é ${metas[m]})` : ''}. ${ctx.motivoDaEscolha(e, f, nivelFuncao)}`;
      return { ...x, porque: x.porque.map((q) => (q.regraId === 'selecao.funcao-da-vaga' && q.texto.startsWith('Vaga de ') ? { ...q, texto } : q)) };
    }),
  }));
  const vezes = (m: Musculo) => programaDias.filter((d) => d.exercicios.some((x) => POR_ID[x.exId]!.musculos.primarios.includes(m))).length;
  const motivoEstrutural = (m: Musculo): string => {
    // A dor tirou exercícios deste músculo? Então o motivo verdadeiro é a dor, não o equipamento (R1).
    const tirados = possiveisSemRegiao.filter((e) => e.musculos.primarios.includes(m) && carregaExcluida(e));
    const regioesDoMusculo = regioesExcluidas.filter((a) => tirados.some((e) => e.articulacoes.includes(a)));
    const porDor = regioesDoMusculo.map(dorDe).join(' e ');
    const quais = regioesDoMusculo.map((a) => `${ARTIGO[a]} ${NOME_ARTICULACAO_MIN[a]}`).join(' ou ');
    if (!possiveis.some((e) => e.musculos.primarios.includes(m)) && tirados.length)
      return `Os exercícios que carregam ${quais} saíram por causa da dor ${porDor}`;
    const faltas = [...lacunas].map((id) => FUNCAO[id]!).filter((f) => f.musculo === m && f.lacuna).map((f) => f.lacuna!.falta);
    const falta = (faltas.length ? ` (falta ${faltas.join(' e ')})` : '') + (tirados.length ? `; e a dor ${porDor} tirou outros exercícios` : '');
    if (!possiveis.some((e) => e.musculos.primarios.includes(m))) return `${SEM_EXERCICIO}${falta}`;
    if (foraPorMinutos.has(m)) return `Com ${perfil.minutosSessao} min cabem ~${N} exercícios por treino${falta}`;
    const n = vezes(m);
    if (n === 0) return `A divisão ${divisao.nome} não tem vaga própria para este músculo, só séries indiretas${falta}`;
    return `A divisão ${divisao.nome} treina este músculo ${n}x por semana e, com até ${VOLUME.seriesPorExercicio.max} séries por exercício e ${VOLUME.sessaoTeto} por sessão, não cabe mais${falta}`;
  };
  avisos.push(...avisosDeMeta(metas, volumeAntesDoCorte, volumeSemanal, prioritarios, motivoEstrutural, semPuxar));

  // volume.prioridade.competicao: com 2 grupos de foco ou mais, os prioritários abaixo da meta (os que têm exercício
  // possível) disputam o mesmo tempo; um aviso por programa (decisão do Gustavo em 06/11/2026).
  if (perfil.prioridades.length >= 2) {
    const faltou = [...prioritarios].filter((m) => (metas[m] ?? 0) > 0 && (volumeSemanal[m] ?? 0) < metas[m]! && possiveis.some((e) => e.musculos.primarios.includes(m)));
    if (faltou.length) {
      const fmt = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
      const sugestao = perfil.prioridades.length > 2 ? 'escolha 1 ou 2 grupos' : 'escolha um grupo só';
      avisos.push({
        regraId: r('volume.prioridade.competicao'),
        texto:
          `Seus focos disputam o mesmo tempo: ${emLista(faltou.map((m) => `${NOME_MUSCULO_CURTO[m]} ${fmt(volumeSemanal[m] ?? 0)} de ${fmt(metas[m]!)}`))} séries por semana. Com ${perfil.diasSemana} treinos de ${perfil.minutosSessao} min não cabe tudo: para o foco render, ${sugestao}, ou aumente os minutos ou os dias.` +
          (perfil.prioridades.includes('pernas') ? ' "Pernas" são 3 músculos (frente da coxa, posterior e panturrilha): como foco, pedem o triplo de séries de "peito".' : ''),
      });
    }
  }

  // Tempo que sobra por falta de exercício (tempo.sobra; decisão do Gustavo em 04/11/2026): o dia mais longo usa menos
  // de ~70% dos minutos escolhidos e alguma vaga ficou sem exercício possível com o equipamento. Sem sugerir compra.
  // O dia típico é a mediana dos dias (revisão de 06/11/2026: com o dia mais longo, dias de 20, 17 e 43 min em 60 não avisavam).
  const diaTipico = diaTipicoDe(programaDias);
  if ((lacunas.size || semPuxar || regioesExcluidas.length) && diaTipico < TEMPO.sobraFracao * perfil.minutosSessao)
    avisos.push({
      regraId: r('tempo.sobra'),
      texto: `${regioesExcluidas.length && !lacunas.size && !semPuxar ? 'Com o que dá para fazer hoje' : 'Com o seu equipamento'}, o treino dura cerca de ${de5em5(diaTipico)} min. Mais tempo não acrescenta exercícios: dá para escolher uma duração menor sem perder nada.`,
    });
  // Desde 13/11/2026 (tempo.sobra-series em todos os dias): sem faltar exercício, o tempo só sobra quando as séries já
  // chegaram ao alvo do nível e aos limites por exercício e por sessão; o aviso diz isso, e que o foco usa mais tempo.
  else if (diaTipico < TEMPO.sobraFracao * perfil.minutosSessao)
    avisos.push({
      regraId: r('tempo.sobra'),
      texto: `O seu treino completo dura cerca de ${de5em5(diaTipico)} min: ${
        perfil.prioridades.length
          ? 'o foco já recebeu o tempo que rende, e os outros músculos ficam abaixo dele de propósito. Dá para escolher uma duração menor sem perder nada.'
          : `as séries já chegaram ao que rende bem no nível ${NOME_NIVEL[nivel]}. Dá para escolher uma duração menor sem perder nada; para usar mais tempo, escolha um grupo de foco.`
      }`,
    });

  const porque: Porque[] = [
    ...textoDoObjetivo(perfil.objetivo, nivel),
    {
      regraId: r('divisao.recomendacao'),
      texto: escolhida
        ? `${divisao.nome}: a divisão que você escolheu entre as opções equivalentes para ${perfil.diasSemana} dias.`
        : `${divisao.nome}: a recomendada para ${perfil.diasSemana} dias (você pode escolher outra na rotina).`,
    },
    ...(corpoTodoPorFaltaDePuxar
      ? [{ regraId: r('divisao.sem-puxar'), texto: 'Sem exercício de puxar no seu equipamento, a recomendada é a de corpo todo: nas outras, os dias de puxar ficariam com outros músculos.' }]
      : []),
    {
      regraId: r('divisao.equivalencia'),
      texto: 'Com o mesmo volume semanal, as divisões rendem o mesmo crescimento; a escolha é pelo encaixe na sua rotina.',
    },
    { regraId: r('frequencia.musculo'), texto: frequenciaTexto(divisao) },
    {
      // tempo.exercicios-do-iniciante: com o limite, o texto diz o limite, e não só o que cabe no tempo.
      regraId: r(limiteDoIniciante ? 'tempo.exercicios-do-iniciante' : 'tempo.exercicios-por-sessao'),
      texto: limiteDoIniciante
        ? `Com ${perfil.minutosSessao} min por treino caberiam cerca de ${exerciciosPorSessao(perfil.minutosSessao)} exercícios, mas quem está começando fica com cerca de ${N} (no máximo ${N + 1}), para aprender bem cada um.`
        : `Com ${perfil.minutosSessao} min por treino, cabem cerca de ${N} exercícios.`,
    },
    {
      regraId: r('selecao.funcao-da-vaga'),
      texto: 'Cada vaga pede uma função (por exemplo, "tríceps com o braço acima da cabeça"), não um aparelho: máquina e peso livre valem o mesmo.',
    },
    {
      regraId: r('volume.semanal.alvo'),
      texto: perfil.prioridades.length
        ? `Foco em ${emLista(perfil.prioridades.map((g) => NOME_GRUPO[g]))}: ~${VOLUME.alvo[nivel]} séries por semana${nivel === 'iniciante' ? ', o topo da faixa de quem está começando,' : ''} para crescer mais rápido. Os outros músculos ficam com ~${VOLUME.minimoEficaz} ou mais: mais do que o necessário para manter (1 a 3) e o bastante para continuar crescendo, mais devagar.`
        : nivel === 'iniciante'
          ? `Sem grupo de foco: cada músculo fica com ~${VOLUME.minimoEficaz} séries por semana, o bastante para crescer, mais devagar que com foco; quando sobra tempo, os exercícios grandes ganham uma série a mais. Para acelerar um grupo, escolha-o como prioridade.`
          : `Sem grupo de foco: o tempo do treino é dividido por igual entre os músculos, até ~${VOLUME.sobraAte[nivel]} séries por semana cada, o alvo do seu nível. Com pouco tempo, cada um fica com ~${VOLUME.minimoEficaz}, o bastante para crescer, mais devagar. Para acelerar um grupo, escolha-o como prioridade.`,
    },
    ...(seriesEmTodos
      ? [
          {
            regraId: r('tempo.sobra-series'),
            texto: !focoPossivel
              ? nivel === 'iniciante'
                ? `O tempo que sobrava nos treinos virou uma série a mais nos exercícios grandes (até ${VOLUME.sobraDoIniciante} por exercício): para quem está começando, praticar o básico rende mais do que somar séries nos exercícios pequenos.`
                : `O tempo que sobrava nos treinos virou série: cada músculo sobe até ~${VOLUME.sobraAte[nivel]} séries por semana, o alvo do seu nível, enquanto o treino couber nos ${perfil.minutosSessao} min.`
              : perfil.prioridades.length > VOLUME.focosComSobra
                ? `O tempo que sobrava nos treinos virou série, sem passar o foco da meta de ~${VOLUME.alvo[nivel]} séries por semana: com mais de ${VOLUME.focosComSobra} grupos de foco, o tempo se divide. ${refeito ? `Os outros músculos sobem até ~${VOLUME.minimo[nivel]} séries por semana, sem encostar no foco.` : `Os outros músculos ficam pelo menos ${DISTANCIA_DO_FOCO} séries abaixo do foco.`}`
                : `O tempo que sobrava nos treinos virou série primeiro para o foco (até ~${VOLUME.maximo[nivel]} séries por semana) e só depois para os outros músculos, que ficam pelo menos ${DISTANCIA_DO_FOCO} séries abaixo do foco.`,
          },
        ]
      : seriesNaSobra
      ? [
          {
            regraId: r('tempo.sobra-series'),
            texto: focoPossivel
              ? `Nos dias com vaga sem exercício possível, o tempo que sobrou virou série primeiro para o foco (até ~${VOLUME.maximo[nivel]} séries por semana) e só depois para os outros músculos, que ficam pelo menos ${DISTANCIA_DO_FOCO} séries abaixo do foco.`
              : `Nos dias com vaga sem exercício possível, o tempo que sobrou virou série: os músculos que dá para treinar sobem até ~${VOLUME.sobraAte[nivel]} séries por semana.`,
          },
        ]
      : []),
    { regraId: r('volume.serie-indireta.peso'), texto: 'Séries indiretas (ex.: remada para o bíceps) contam como meia série.' },
    { regraId: r('rir.serie-efetiva'), texto: `Só contam séries de trabalho com até ${RIR.serieEfetivaMax} repetições de reserva.` },
    ...(nivel === 'avancado'
      ? [
          {
            regraId: r('tecnica.parcial-alongada'),
            texto: 'Se o fim do movimento incomodar, dá para fazer só a metade em que o músculo está esticado (por exemplo, a parte de baixo da rosca): cresce como o movimento completo, não mais.',
          },
        ]
      : []),
    {
      regraId: r('ordem.sessao'),
      texto: 'Ordem da sessão: multiarticulares primeiro, depois os grupos que você priorizou, core por último. A ordem quase não muda a hipertrofia.',
    },
    { regraId: r('selecao.manter-no-bloco'), texto: 'Os exercícios ficam os mesmos por 4 a 8 semanas; o programa só muda quando você pede.' },
  ];

  const programa: Programa = {
    versao: 1,
    entradasHash: hashDasEntradas(perfil, inventarioOriginal),
    nivel,
    divisao: divisao.nome,
    divisaoId: divisao.id,
    dias: programaDias,
    volumeSemanal,
    metas,
    fases: fases(perfil),
    avisos,
    porque,
    regioesExcluidas,
    // só quando muda a estimativa: com a margem igual à padrão, o programa sai idêntico ao de quem não tem margem
    ...(perfil.margemTempo !== undefined && perfil.margemTempo !== TEMPO.colchao ? { margemTempo: perfil.margemTempo } : {}),
  };
  // O programa em que um dos ajustes do pacote D3 pode valer (um dia acima de 110% dos minutos, ou 3 grupos de foco ou mais)
  // sabe se refazer com eles (REFAZER_ESCOLHIDO).
  if (!refeito && (perfil.prioridades.length > VOLUME.focosComSobra || programa.dias.some((d) => d.minutosEstimados > LIMITE_DO_DIA * perfil.minutosSessao)))
    REFAZER_ESCOLHIDO.set(programa, () =>
      montarPrograma(perfil, inventarioOriginal, triagem, focoPrimeiro, protegidoRaroPrimeiro, undefined, aceitaRecuo, semPratica, true, comDupla ? 'com' : 'sem', inclinadoComoAntes),
    );
  return programa;
}

/**
 * Cabe no teto semanal (volume.semanal.teto-padrao, "nunca acima"): o exercício, com `series` séries, não leva nenhum
 * músculo dele (as indiretas a meia série) acima de 20 na semana, somado a `volume`. Usada pelo gerador (no mínimo de
 * séries) e pelo avaliador (R5b).
 */
export function cabeNoTetoSemanal(e: Exercicio, volume: Partial<Record<Musculo, number>>, series: number = VOLUME.seriesPorExercicio.min): boolean {
  return (Object.entries(volumePorMusculo([{ ex: e, series }])) as [Musculo, number][]).every(([m, n]) => (volume[m] ?? 0) + n <= VOLUME.teto);
}

const comCarga = (e: Exercicio) => !['peso-corpo', 'elastico', 'assistida'].includes(e.carga);
const pesoLivre = (e: Exercicio) => ['barra', 'halter', 'kettlebell', 'anilha'].includes(e.carga);
const ehDeForca = (x: ExercicioPrescrito) => x.porque.some((q) => q.regraId === r('objetivo.forca.faixa-compostos'));
/** A prescrição de força num exercício grande com carga (objetivo.forca.faixa-compostos, .descanso e .seguranca). */
const comForca = (x: ExercicioPrescrito): ExercicioPrescrito => {
  const e = POR_ID[x.exId]!;
  return {
    ...x,
    reps: OBJETIVO_FORCA.reps,
    descansoSeg: OBJETIVO_FORCA.descansoSeg,
    rir: pesoLivre(e) ? OBJETIVO_FORCA.rirPesoLivre : x.rir,
    porque: [
      ...x.porque,
      {
        regraId: r('objetivo.forca.faixa-compostos'),
        texto: `Objetivo "ficar mais forte": ${OBJETIVO_FORCA.reps[0]} a ${OBJETIVO_FORCA.reps[1]} repetições e descanso de ${tempoPorExtenso(OBJETIVO_FORCA.descansoSeg)} neste exercício grande.${pesoLivre(e) ? ` Com peso livre, termine com ${OBJETIVO_FORCA.rirPesoLivre[0]} a ${OBJETIVO_FORCA.rirPesoLivre[1]} repetições de reserva.` : ''}`,
      },
    ],
  };
};
/** Os 2 primeiros multiarticulares com carga de um treino. `fica`: os que não mudam, mesmo contando entre os 2. */
export function comObjetivoForca(exs: ExercicioPrescrito[], fica: (x: ExercicioPrescrito) => boolean = () => false): ExercicioPrescrito[] {
  let k = 0;
  return exs.map((x) => {
    if (k >= OBJETIVO_FORCA.compostosPorTreino || x.tipo !== 'composto' || !comCarga(POR_ID[x.exId]!)) return x;
    k++;
    return fica(x) ? x : comForca(x);
  });
}

/**
 * A prescrição de um exercício numa vaga (função): repetições, RIR (com rir.carga-baixa: com muitas repetições, a reserva
 * vai até 2), descanso, alternativas e o porquê, mais o porquê de `extras` (dor, vaga vazia...). Usada pelo gerador e
 * pelo avaliador (R5b), para dar prescrição a um exercício que não saiu do gerador. O objetivo "ficar mais forte" é
 * aplicado depois, ao dia inteiro.
 */
export function prescrever(e: Exercicio, funcao: Funcao, nivelFuncao: number, series: number, ctx: ContextoDeSelecao, extras: Porque[] = []): ExercicioPrescrito {
  const nivel = ctx.nivel;
  const composto = e.tipo === 'composto';
  // rir.carga-baixa: com carga baixa (muitas repetições), a proximidade da falha pesa mais; a reserva vai até 2.
  const rirBase = composto ? RIR.composto[nivel] : RIR.isolador[nivel];
  const cargaBaixa = (e.faixaReps[0] + e.faixaReps[1]) / 2 >= RIR.cargaBaixa.repsMeio && rirBase[1] > RIR.cargaBaixa.rirMax;
  const rir: [number, number] = cargaBaixa ? [Math.min(rirBase[0], RIR.cargaBaixa.rirMax - 1), RIR.cargaBaixa.rirMax] : rirBase;
  return {
    exId: e.id,
    nome: e.nome,
    padrao: e.padrao,
    tipo: e.tipo,
    funcao: funcao.id,
    series,
    reps: e.faixaReps,
    rir,
    descansoSeg: composto ? DESCANSO.composto[nivel] : DESCANSO.isolador[nivel],
    unilateral: e.unilateral,
    animacaoId: e.animacaoId,
    alternativas: ctx.alternativasDe(e, funcao),
    porque: [
      ...porqueDoExercicio(e, funcao, nivelFuncao, nivel, ctx.preferido(funcao, e)),
      ...(cargaBaixa ? [{ regraId: r('rir.carga-baixa'), texto: 'Com muitas repetições, a série só conta perto da falha: termine com 1 a 2 repetições de reserva.' }] : []),
      ...extras,
    ],
  };
}

/** Insere um exercício na ordem da sessão (ordem.sessao): multiarticular depois dos multiarticulares; isolador antes do core. */
export function inserirNaOrdem(exs: ExercicioPrescrito[], novo: ExercicioPrescrito): ExercicioPrescrito[] {
  const i = novo.tipo === 'composto' ? exs.filter((x) => x.tipo === 'composto' && x.padrao !== 'core').length : exs.findIndex((x) => x.padrao === 'core');
  const k = i < 0 ? exs.length : i;
  return [...exs.slice(0, k), novo, ...exs.slice(k)];
}

/**
 * A régua do avaliador no gerador (R5b), depois dos cortes de tempo, sem passar dos minutos, de 4 séries por exercício,
 * de 10 por músculo na sessão nem de 20 na semana:
 * 1. selecao.exercicios-por-musculo: o músculo grande com uma família de funções só, havendo outra possível, troca a
 *    última vaga repetida por um exercício da família que falta ou, sem repetida, ganha um exercício num dia da mesma
 *    região que tem lugar; a troca nunca tira a família de outro músculo;
 * 2. selecao.isolador-obrigatorio: o obrigatório possível que ficou de fora entra num dia da mesma região com lugar;
 * 3. avaliador.empurrar-puxar: enquanto empurrar ÷ puxar passar de 1,5, as séries de puxar sobem.
 * Antes, o avaliador achava isso em 5,4% da grade reduzida, sem nenhum aviso do gerador.
 */
function completarPelaRegua(
  dias: DiaPrograma[],
  ctx: ContextoDeSelecao,
  perfil: Perfil,
  N: number,
  semPuxar: boolean,
  metas: Partial<Record<Musculo, number>>,
  prioritarios: Set<Musculo>,
): DiaPrograma[] {
  const colchao = colchaoDe(perfil);
  const limite = perfil.minutosSessao;
  const bib = (x: { exId: string }) => POR_ID[x.exId]!;
  const volumeDe = (exs: ExercicioPrescrito[]) => volumePorMusculo(exs.map((x) => ({ ex: bib(x), series: seriesDeVolume(x) })));
  const todos = () => dias.flatMap((d) => d.exercicios);
  const niveis = new Map<string, number>();
  const melhorNivel = (fid: string) => {
    let n = niveis.get(fid);
    if (n === undefined) niveis.set(fid, (n = FUNCAO[fid]!.niveis.findIndex((ids) => ids.some((id) => ctx.naFuncao(FUNCAO[fid]!, id)))));
    return n;
  };
  const cobertas = (exs: ExercicioPrescrito[]) => Object.fromEntries(Object.keys(FAMILIAS).map((m) => [m, familiasCobertas(m as Musculo, exs, melhorNivel, ctx.noLugarDe).length]));
  const regiao = regiaoDoMusculo;
  /** O dia com os exercícios novos cabe: minutos (ou não piora um dia que já passava), sessão e semana. */
  const cabe = (di: number, exs: ExercicioPrescrito[]) => {
    const antes = dias[di]!.minutosEstimados;
    const depois = minutos(exs, colchao);
    if (depois > Math.max(limite, antes)) return false;
    if (Object.values(volumeDe(exs)).some((n) => n! > VOLUME.sessaoTeto + 1e-9)) return false;
    const semana = volumeDe([...dias.flatMap((d, k) => (k === di ? [] : d.exercicios)), ...exs]);
    if (Object.values(semana).some((n) => n! > VOLUME.teto + 1e-9)) return false;
    // Nenhum músculo desce do piso dos cortes (tempo.corte: foco no mínimo do nível; os outros, 4) nem vai a zero.
    const agora = volumeDe(todos());
    const piso = (m: Musculo) => Math.min(metas[m] ?? 0, prioritarios.has(m) ? VOLUME.minimo[ctx.nivel] : VOLUME.minimoEficazPiso);
    if ((Object.keys(agora) as Musculo[]).some((m) => (semana[m] ?? 0) < agora[m]! && ((semana[m] ?? 0) < piso(m) || !semana[m]))) return false;
    // O foco não perde série abaixo da meta (régua da G5, C1).
    if ([...prioritarios].some((m) => (semana[m] ?? 0) < (agora[m] ?? 0) - 1e-9 && (semana[m] ?? 0) < (metas[m] ?? 0))) return false;
    // selecao.peitoral-inclinado: num dia com a vaga de empurrar horizontal, a vaga inclinada não repete um empurrar reto.
    const reto = (x: ExercicioPrescrito) => x.funcao === 'empurrar-inclinado' && bib(x).padrao === 'empurrar-h' && !bib(x).tags.includes('inclinado');
    return !(exs.some(reto) && exs.some((x) => x.funcao === 'empurrar-horizontal') && !dias[di]!.exercicios.some(reto));
  };
  const salvar = (di: number, exs: ExercicioPrescrito[]) => (dias[di] = { ...dias[di]!, exercicios: exs, minutosEstimados: minutos(exs, colchao) });
  const nova = (e: Exercicio, fid: string, series: number, texto: string, regraId: string) =>
    prescrever(e, FUNCAO[fid]!, Math.max(0, FUNCAO[fid]!.niveis.findIndex((n) => n.includes(e.id))), series, ctx, [{ regraId: r(regraId), texto }, ...lembretesDeDor(e, ctx.triagem)]);
  const diasDaRegiao = (m: Musculo) =>
    dias
      .map((d, di) => ({ d, di, mesmo: d.exercicios.some((x) => bib(x).musculos.primarios.includes(m)) }))
      .filter(({ d }) => d.exercicios.length < N && (regiao(m) === 'core' || d.exercicios.some((x) => bib(x).musculos.primarios.some((y) => regiao(y) === regiao(m)))))
      .sort((a, b) => Number(b.mesmo) - Number(a.mesmo) || a.d.exercicios.length - b.d.exercicios.length || a.di - b.di);
  /** Acrescenta o melhor exercício de uma das funções num dia da região com lugar. */
  const acrescentar = (m: Musculo, funcoes: string[], texto: string, regraId: string, vale: (todos: ExercicioPrescrito[]) => boolean = () => true) => {
    for (const { d, di } of diasDaRegiao(m))
      for (const fid of funcoes) {
        const n = melhorNivel(fid);
        if (n < 0) continue;
        const achado = ctx.escolher(FUNCAO[fid]!, n, (id) => d.exercicios.some((x) => x.exId === id), new Map());
        if (!achado) continue;
        const exs = inserirNaOrdem(d.exercicios, nova(achado.ex, fid, VOLUME.seriesPorExercicio.min, texto, regraId));
        if (!cabe(di, exs) || !vale([...dias.flatMap((z, k) => (k === di ? [] : z.exercicios)), ...exs])) continue;
        salvar(di, exs);
        return true;
      }
    return false;
  };

  // 1. A 2ª família de funções dos músculos grandes.
  for (const m of Object.keys(FAMILIAS) as Musculo[]) {
    const familias = FAMILIAS[m]!;
    const atual = familiasCobertas(m, todos(), melhorNivel, ctx.noLugarDe);
    if (atual.length >= 2 || !todos().some((x) => contaPara(m, x.exId) && familias.some((f) => f.funcoes.some((fid) => FUNCAO[fid]!.niveis.flat().includes(x.exId))))) continue;
    const faltam = familias.filter((f) => !atual.includes(f.nome) && f.funcoes.some((fid) => melhorNivel(fid) >= 0));
    if (!faltam.length) continue;
    const texto = `${NOME_MUSCULO_CURTO[m][0]!.toUpperCase()}${NOME_MUSCULO_CURTO[m].slice(1)} já tinha ${atual[0] ?? 'um movimento'}: este trabalha o músculo de outro jeito (${faltam.map((f) => f.nome).join(' ou ')}).`;
    let feito = false;
    // A troca: a última vez que o músculo aparece com a mesma família, num exercício sem bi-set nem drop set.
    const ocorrencias = dias.flatMap((d, di) => d.exercicios.map((x, xi) => ({ x, di, xi }))).filter(({ x }) => contaPara(m, x.exId) && familias.some((f) => f.funcoes.some((fid) => FUNCAO[fid]!.niveis.flat().includes(x.exId))));
    if (ocorrencias.length >= 2) {
      const antes = cobertas(todos());
      for (const { x, di, xi } of [...ocorrencias].reverse()) {
        if (feito) break;
        if (x.supersetCom || x.dropSet || x.porque.some((q) => q.regraId === 'objetivo.forca.faixa-compostos')) continue;
        for (const f of faltam) {
          if (feito) break;
          for (const fid of f.funcoes) {
            const n = melhorNivel(fid);
            if (n < 0) continue;
            const d = dias[di]!;
            const achado = ctx.escolher(FUNCAO[fid]!, n, (id) => d.exercicios.some((y) => y.exId === id), new Map());
            if (!achado) continue;
            const exs = inserirNaOrdem(
              d.exercicios.filter((_, k) => k !== xi),
              nova(achado.ex, fid, x.series, texto, 'selecao.exercicios-por-musculo'),
            );
            // A troca não muda o uso do tempo da semana: o dia mais longo não cai abaixo de 85% dos minutos se antes não
            // estava (o "tem tempo" da régua da G5; sem isso, um caso com dor ganhava o defeito E1).
            const maisLongo = (ds: number[]) => Math.max(...ds);
            const tempos = dias.map((z) => z.minutosEstimados);
            const depoisT = tempos.map((t, k) => (k === di ? minutos(exs, colchao) : t));
            if (!cabe(di, exs) || (maisLongo(tempos) >= 0.85 * limite && maisLongo(depoisT) < 0.85 * limite)) continue;
            const depois = cobertas([...dias.flatMap((z, k) => (k === di ? [] : z.exercicios)), ...exs]);
            if (Object.keys(antes).some((k) => depois[k]! < antes[k]!) || depois[m]! <= antes[m]!) continue;
            salvar(di, exs);
            feito = true;
            break;
          }
        }
      }
    }
    if (!feito) acrescentar(m, faltam.flatMap((f) => f.funcoes), texto, 'selecao.exercicios-por-musculo', (exs) => familiasCobertas(m, exs, melhorNivel, ctx.noLugarDe).length > atual.length);
  }

  // 2. Os isoladores obrigatórios que couberem.
  for (const f of FUNCOES.filter((x) => x.obrigatoria)) {
    if (todos().some((x) => f.niveis.flat().includes(x.exId) && (f.condicoes?.[x.exId] ?? []).every((c) => ctx.caps.has(c))) || melhorNivel(f.id) < 0) continue;
    acrescentar(f.musculo, [f.id], 'Isolador que cobre o que os exercícios grandes não cobrem; entrou porque havia lugar no treino.', 'selecao.isolador-obrigatorio');
  }

  // 3. O ombro: séries de puxar enquanto empurrar ÷ puxar passar de 1,5.
  if (!semPuxar)
    for (;;) {
      const soma = (f: (id: string) => boolean) => todos().filter((x) => f(x.exId)).reduce((t, x) => t + seriesDeVolume(x), 0);
      if (soma(ehEmpurrar) <= EMPURRAR_PUXAR_MAX * soma(ehPuxar) + 1e-9) break;
      let feito = false;
      for (let di = 0; di < dias.length && !feito; di++)
        dias[di]!.exercicios.forEach((x, xi) => {
          if (feito || !ehPuxar(x.exId) || seriesDeVolume(x) >= VOLUME.seriesPorExercicio.max || !ctx.possivel.has(x.exId)) return; // o drop set conta 2
          const exs = dias[di]!.exercicios.map((y, k) => (k === xi ? { ...y, series: y.series + 1 } : y));
          if (minutos(exs, colchao) > limite || !cabe(di, exs)) return;
          salvar(di, exs);
          feito = true;
        });
      if (!feito) break;
    }
  return dias;
}

/** O texto do objetivo (objetivo.*; pesquisa-v2/12). "Ganhar músculo" (ou sem resposta) não tem texto próprio. */
export function textoDoObjetivo(objetivo: Objetivo | undefined, nivel: Nivel): Porque[] {
  if (objetivo === 'cutting')
    return [
      {
        regraId: r('objetivo.cutting.mesmo-programa'),
        texto: 'Objetivo "manter o músculo enquanto perde peso": o treino é o mesmo. Na dieta, o treino de força ajuda a manter o músculo e a perder mais gordura.',
      },
      {
        regraId: r('objetivo.cutting.texto'),
        texto: 'Quem decide a perda de peso é a alimentação, que o app não cobre: procure um nutricionista. Na dieta, o músculo tende a crescer pouco; a carga pode continuar subindo.',
      },
    ];
  if (objetivo === 'forca')
    return [
      {
        regraId: r('objetivo.forca.faixa-compostos'),
        texto:
          nivel === 'iniciante'
            ? `Objetivo "ficar mais forte": no começo, o treino é o mesmo, e a força sobe com ele. A partir do nível intermediário, os ${OBJETIVO_FORCA.compostosPorTreino} primeiros exercícios grandes de cada treino passam a usar menos repetições e mais descanso.`
            : `Objetivo "ficar mais forte": os ${OBJETIVO_FORCA.compostosPorTreino} primeiros exercícios grandes com carga de cada treino usam ${OBJETIVO_FORCA.reps[0]} a ${OBJETIVO_FORCA.reps[1]} repetições e descanso de ${tempoPorExtenso(OBJETIVO_FORCA.descansoSeg)}; o resto segue como no treino de músculo. O app não testa a carga máxima nem prepara para competição.`,
      },
    ];
  if (objetivo === 'saude')
    return [
      {
        regraId: r('objetivo.saude.texto'),
        texto: 'Objetivo "saúde e disposição": este treino cumpre a parte de força das recomendações da OMS e do ACSM. Elas pedem também 150 a 300 min por semana de atividade aeróbia moderada (como caminhada rápida), ou 75 a 150 de vigorosa, que o app não prescreve.',
      },
    ];
  return [];
}

/** Lembrete nos exercícios que carregam uma região marcada com dor de 0 a 5 (seguranca.dor.programa). */
export function lembretesDeDor(e: Exercicio, triagem: ResultadoTriagem, daPessoa = false): Porque[] {
  return triagem.dores
    .filter((d) => efeitoDaDor(d.nota) !== 'exclui' && e.articulacoes.includes(d.articulacao))
    .flatMap((d) => [
      {
        regraId: r('seguranca.dor.programa'),
        texto: `Você marcou ${ARTIGO[d.articulacao]} ${NOME_ARTICULACAO_MIN[d.articulacao]} (dor ${d.nota} hoje): se doer acima de 5 numa série, pare e use a alternativa.${
          efeitoDaDor(d.nota) === 'prefere-outros' && !daPessoa ? ' Nesta vaga, nenhum exercício equivalente poupa a região.' : ''
        }`,
      },
      // Dor leve no punho (3 a 5) nas flexões com as mãos no chão: mãos fechadas, com o punho reto (tecnica.flexao.punho;
      // decisão do Gustavo em 04/11/2026). Só uma forma de fazer; o app não diagnostica.
      ...(d.articulacao === 'punho' && efeitoDaDor(d.nota) === 'prefere-outros' && MAOS_NO_CHAO.has(e.id)
        ? [{ regraId: r('tecnica.flexao.punho'), texto: 'Para poupar o punho: apoie as mãos fechadas numa toalha dobrada, com o punho reto, ou use pegadores de flexão.' }]
        : []),
    ]);
}
/** Flexões com as mãos apoiadas no chão (tecnica.flexao.punho). */
const MAOS_NO_CHAO = new Set(['flexao', 'flexao-fechada', 'flexao-pes-elevados', 'pike', 'flexao-elastico']);

const NOME_ARTICULACAO_MIN: Record<Articulacao, string> = {
  ombro: 'ombro',
  cotovelo: 'cotovelo',
  punho: 'punho',
  lombar: 'lombar',
  quadril: 'quadril',
  joelho: 'joelho',
  tornozelo: 'tornozelo',
};
const ARTIGO: Record<Articulacao, 'o' | 'a'> = { ombro: 'o', cotovelo: 'o', punho: 'o', lombar: 'a', quadril: 'o', joelho: 'o', tornozelo: 'o' };
/** "no ombro (7 hoje)"; sem nota (dado antigo): "no ombro (marcado na triagem, sem a nota de hoje)". */
export function textoDor(a: Articulacao, nota: number | undefined): string {
  const onde = `${ARTIGO[a] === 'a' ? 'na' : 'no'} ${NOME_ARTICULACAO_MIN[a]}`;
  return nota === undefined ? `${onde} (marcado na triagem, sem a nota de hoje)` : `${onde} (${nota} hoje)`;
}

function frequenciaTexto(d: Divisao): string {
  if (d.classica) return `${d.nome}: cada músculo treina 1 vez por semana; faltar a um dia tira a semana inteira daquele músculo.`;
  return `${d.nome}: cada músculo treina cerca de ${d.frequencia.replace('~', '')} vezes por semana.`;
}

/** Os exercícios do padrão afundo (búlgaro e afundos): um por dia, havendo outra opção (selecao.funcao-da-vaga; R5a). */
const AFUNDOS = new Set(FUNCAO['afundo']!.niveis.flat());
const ehAfundo = (e: Exercicio) => AFUNDOS.has(e.id);
/** O exercício carrega a lombar sem apoio (selecao.lombar-no-dia): tem a lombar entre as articulações, não é de abdômen e não é apoiado. */
export const carregaLombar = (e: Exercicio) => e.padrao !== 'core' && e.articulacoes.includes('lombar') && !e.tags.includes('apoiado');

export function volumePorMusculo(lista: { ex: Exercicio; series: number }[]): Partial<Record<Musculo, number>> {
  const v: Partial<Record<Musculo, number>> = {};
  for (const { ex, series } of lista) {
    for (const m of ex.musculos.primarios) v[m] = (v[m] ?? 0) + series;
    for (const m of ex.musculos.secundarios) v[m] = (v[m] ?? 0) + series * VOLUME.pesoIndireta;
  }
  return v;
}

function semItens(inv: Inventario, evitar: ItemId[]): Inventario {
  return Object.fromEntries(Object.entries(inv).filter(([k]) => !evitar.includes(k as ItemId) && k in ITENS)) as Inventario;
}

/** "Outro equipamento": outro tipo de carga, ou outra máquina (metas do R0). Máquina de anilha e graviton também são máquinas. */
export const equipamentoDe = (e: Exercicio) =>
  e.carga === 'maquina' || e.carga === 'anilha' || e.carga === 'assistida' ? `maquina:${e.requer[0]!.join('+')}` : e.carga;

const funcaoTemExercicio = (f: Funcao, id: string) => f.niveis.some((n) => n.includes(id));

/** Quantas alternativas a tela mostra de saída; as outras ficam em "ver mais" (decisão do Gustavo, 01/11/2026). */
export const ALTERNATIVAS_A_MOSTRA = 3;
/**
 * Alternativas (selecao.equivalencia): todas as possíveis da mesma função, de outro equipamento primeiro e depois
 * pelo nível; se houver menos de 2 de outro equipamento, entram as do mesmo músculo, de outro equipamento.
 * A tela mostra as 3 primeiras e guarda o resto em "ver mais": assim todo exercício possível aparece em algum lugar.
 */
function alternativas(e: Exercicio, funcao: Funcao, possiveis: Exercicio[]): string[] {
  const nivelDe = (id: string) => funcao.niveis.findIndex((n) => n.includes(id));
  const outro = (x: Exercicio) => (equipamentoDe(x) !== equipamentoDe(e) ? 0 : 1);
  const mesmaFuncao = possiveis
    .filter((x) => x.id !== e.id && nivelDe(x.id) >= 0)
    .sort((a, b) => outro(a) - outro(b) || nivelDe(a.id) - nivelDe(b.id) || ordemFixa(a.id, b.id));
  const ids = mesmaFuncao.map((x) => x.id);
  const deOutro = mesmaFuncao.filter((x) => outro(x) === 0).length;
  if (deOutro < 2) {
    const mesmoMusculo = possiveis
      .filter((x) => x.id !== e.id && !ids.includes(x.id) && x.musculos.primarios.includes(funcao.musculo) && outro(x) === 0)
      .sort((a, b) => Number(a.tipo !== e.tipo) - Number(b.tipo !== e.tipo) || ordemFixa(a.id, b.id));
    // Do mesmo músculo, de outro equipamento, entram antes das da mesma função com o mesmo equipamento.
    const daFuncaoOutro = mesmaFuncao.filter((x) => outro(x) === 0).map((x) => x.id);
    const daFuncaoMesmo = mesmaFuncao.filter((x) => outro(x) === 1).map((x) => x.id);
    return [...daFuncaoOutro, ...mesmoMusculo.slice(0, 2 - deOutro).map((x) => x.id), ...daFuncaoMesmo];
  }
  return ids;
}

const TEXTO_REGRA_FUNCAO: Record<string, (e: Exercicio) => string | null> = {
  'selecao.peitoral-inclinado': (e) => (e.tags.includes('inclinado') ? 'Variação inclinada para a parte de cima do peitoral.' : null),
  'selecao.triceps-acima-cabeca': () => 'Braço acima da cabeça para alongar a cabeça longa do tríceps.',
  'selecao.flexora-sentada': (e) => (e.tags.includes('sentada') ? 'Flexão de joelho sentada, com o posterior mais alongado.' : null),
  'selecao.panturrilha-alongada': (e) =>
    e.id === 'panturrilha-chao'
      ? 'No chão o calcanhar não desce abaixo da ponta do pé: suba com as duas pernas e desça em 3 s com uma só, uma perna de cada vez, para a série contar.'
      : e.tags.includes('alongado')
        ? 'Ênfase no alongamento: calcanhar abaixo do apoio e pausa embaixo.'
        : null,
  'selecao.alongado': () => 'Na função, vem primeiro a opção com o músculo mais alongado, que cresceu mais nos estudos.',
  'selecao.isolador-obrigatorio': () => 'Isolador que cobre o que os multiarticulares não cobrem (o reto femoral, na frente da coxa).',
  'selecao.gluteo': () => 'Glúteo: depois do agachar e do afundo, a extensão de quadril e, como complemento, a abdução.',
  'selecao.crucifixo-complemento': () => 'Complemento do peito com o músculo alongado.',
  'selecao.mergulho': (e) =>
    e.id === 'mergulho' ? 'Mergulho nas paralelas: exige mais do ombro, por isso só a partir do intermediário e atrás dos supinos.' : null,
  'selecao.aducao-complemento': () => 'Complemento opcional para a parte de dentro da coxa (adutores), porque pernas ou glúteos são prioridade.',
};

/**
 * O porquê dos itens do catálogo completo (pesquisa-v2/11, B.2.3): a caneleira (com o lado curto na extensão), a
 * mini-band (item próprio) e a roda abdominal (fora do iniciante; sai com dor lombar).
 */
function porqueDoEquipamento(e: Exercicio): Porque | null {
  const pede = (c: Capacidade) => e.requer.some((g) => g.includes(c));
  if (pede('caneleiras'))
    return {
      regraId: r('equipamento.caneleira'),
      texto:
        e.padrao === 'isolador-quadriceps'
          ? 'Com a caneleira, o peso pesa mais com o joelho esticado, o lado curto do músculo (o contrário do que se prefere), e pode ficar leve para quem já treina: por isso ela vem depois da cadeira extensora. Com carga leve, a série só conta perto da falha.'
          : 'As caneleiras abrem este complemento sem máquina. Com carga leve, a série só conta perto da falha.',
    };
  if (pede('mini_band'))
    return { regraId: r('equipamento.mini-band'), texto: `A mini-band abre ${e.padrao === 'isolador-quadriceps' ? 'a extensão de joelho' : 'a abdução'} sem máquina; ela sobe pelas forças da sua mini-band, e não pelas dos elásticos longos.` };
  if (pede('roda_abdominal'))
    return {
      regraId: r('equipamento.roda-abdominal'),
      texto: 'Roda abdominal: exige muito da lombar, por isso fica fora do iniciante. Volte antes de a lombar arquear; com dor lombar, ela sai do treino.',
    };
  return null;
}

export function porqueDoExercicio(e: Exercicio, funcao: Funcao, nivelFuncao: number, nivel: Nivel, preferido = false): Porque[] {
  const p: Porque[] = [
    {
      regraId: r('selecao.funcao-da-vaga'),
      texto:
        nivelFuncao === 0
          ? `Vaga de ${funcao.nome.toLowerCase()}: entre as opções equivalentes, a que melhor cabe no seu equipamento.`
          : `Vaga de ${funcao.nome.toLowerCase()}: entre as opções do seu equipamento, a melhor para esta função.`,
    },
  ];
  if (preferido)
    p.push({ regraId: r('selecao.preferencia'), texto: 'Você prefere este entre os equivalentes da mesma função (dá para desfazer nas alternativas).' });
  for (const id of funcao.regras) {
    const texto = TEXTO_REGRA_FUNCAO[id]?.(e);
    if (texto) p.push({ regraId: r(id), texto });
  }
  const doEquipamento = porqueDoEquipamento(e);
  if (doEquipamento) p.push(doEquipamento);
  if (nivel === 'iniciante' && estavel(e)) p.push({ regraId: r('selecao.estabilidade'), texto: 'Exercício estável e apoiado, mais fácil de aprender.' });
  if (e.tags.includes('montagem'))
    p.push({ regraId: r('seguranca.montagem'), texto: 'Antes da 1ª série, monte com segurança: travas, apoios e ancoragem, como no cartão do exercício.' });
  p.push({ regraId: r('selecao.equivalencia'), texto: 'As alternativas fazem a mesma função; dá para trocar se o aparelho estiver ocupado.' });
  p.push({
    regraId: r('reps.faixa.por-tipo'),
    texto: e.tipo === 'composto' ? 'Multiarticular: faixa de repetições mais baixa.' : 'Isolador: faixa de repetições mais alta.',
  });
  p.push({ regraId: r('rir.alvo'), texto: 'Terminar a série perto da falha, sem precisar chegar nela.' });
  p.push({
    regraId: r('descanso.por-tipo'),
    texto:
      e.tipo === 'composto'
        ? `Descanso de ${tempoPorExtenso(DESCANSO.composto[nivel])}: acima de ~90 s, descansar mais não rende mais crescimento.`
        : `Descanso de ${tempoPorExtenso(DESCANSO.isolador[nivel])} entre as séries.`,
  });
  return p;
}

// Duração estimada (tempo.serie, tempo.transicao, tempo.aquecimento, tempo.colchao, tempo.superserie, tempo.drop-set).
/** `colchao`: a margem para fila (tempo.colchao) ou, com o aceite da pessoa, a margem pessoal (tempo.calibracao). */
export function minutos(exs: ExercicioPrescrito[], colchao: number = TEMPO.colchao): number {
  let seg = 0;
  const aquecidos = new Set<string>();
  const serie = (x: ExercicioPrescrito) => (((x.reps[0] + x.reps[1]) / 2) * TEMPO.segPorRep + TEMPO.preparoSerie) * (x.unilateral ? 2 : 1);
  const drop = (x: ExercicioPrescrito) => (x.dropSet ? TEMPO.dropSet * (x.unilateral ? 2 : 1) : 0);
  exs.forEach((x, i) => {
    const par = x.supersetCom ? exs.find((y) => y.exId === x.supersetCom) : undefined;
    if (par && exs.indexOf(par) < i) return; // já contado junto com o par
    if (i > 0) seg += TEMPO.transicao;
    for (const y of par ? [x, par] : [x]) {
      const e = POR_ID[y.exId]!;
      if (y.tipo === 'composto' && !e.musculos.primarios.some((m) => aquecidos.has(m))) {
        // tempo.aquecimento: completo no 1º multiarticular de cada região (superior/inferior), curto nos seguintes.
        // Valor a recalibrar com o tempo real registrado no app (R2).
        const regiao = e.musculos.primarios.some((m) => MUSCULOS_INFERIORES.includes(m)) ? 'inferior' : 'superior';
        seg += aquecidos.has(regiao) ? TEMPO.aquecimentoCurto : TEMPO.aquecimento;
        aquecidos.add(regiao);
        e.musculos.primarios.forEach((m) => aquecidos.add(m));
      }
    }
    if (par) {
      const n = Math.max(x.series, par.series);
      seg += n * (serie(x) + serie(par) + TEMPO.superserieEntre) + (n - 1) * Math.max(x.descansoSeg, par.descansoSeg) + drop(x) + drop(par);
    } else seg += x.series * serie(x) + (x.series - 1) * x.descansoSeg + drop(x);
  });
  return Math.round((seg * (1 + colchao)) / 60);
}

const PUXAM: Musculo[] = ['costas', 'ombro_posterior'];
/**
 * Funções só de isolador que, com foco, entram depois das vagas do foco (volume.prioridade.foco-primeiro). Ficam de fora
 * os isoladores obrigatórios (selecao.isolador-obrigatorio) e a flexão de joelho (volume.equilibrio-coxa).
 */
const ISOLADORES_ADIAVEIS = new Set(['crucifixo', 'elevacao-lateral', 'ombro-posterior', 'biceps', 'abducao', 'abdomen']);
/** volume.prioridade.segundo-exercicio: quantos exercícios a mais um músculo do foco abaixo da meta pode ganhar. */
const SEGUNDOS_POR_MUSCULO = 2;
/** volume.prioridade.foco-primeiro: no tempo que sobra, quem não é foco fica pelo menos isto abaixo do foco mais fraco. */
const DISTANCIA_DO_FOCO = 6;
/** selecao.barra-negativa-iniciante: a barra fixa livre e a regressão dela. */
const BARRA_LIVRE = ['barra-fixa', 'barra-fixa-supinada'];
const BARRA_NEGATIVA = 'barra-fixa-negativa';

/** volume.equilibrio-coxa: quadríceps ÷ posteriores nas séries semanais (sem posteriores e com quadríceps, infinito). */
export const razaoCoxa = (v: Partial<Record<Musculo, number>>) => {
  const q = v.quadriceps ?? 0;
  const h = v.posteriores ?? 0;
  return h ? q / h : q ? Infinity : 1;
};
const coxaNaFaixa = (v: Partial<Record<Musculo, number>>) => razaoCoxa(v) >= VOLUME.coxa[0] && razaoCoxa(v) <= VOLUME.coxa[1];
/** Tirar `menos` séries de `e` deixa a coxa na faixa (ou ela já estava fora: o limite estrutural não trava o corte). */
function mantemCoxa(e: Exercicio, menos: number, v: Partial<Record<Musculo, number>>): boolean {
  if (!coxaNaFaixa(v)) return true;
  const delta = (m: Musculo) => (e.musculos.primarios.includes(m) ? menos : e.musculos.secundarios.includes(m) ? menos * VOLUME.pesoIndireta : 0);
  return coxaNaFaixa({ ...v, quadriceps: (v.quadriceps ?? 0) - delta('quadriceps'), posteriores: (v.posteriores ?? 0) - delta('posteriores') });
}
/** Exercício direto de posteriores (volume.equilibrio-coxa): flexão de joelho ou dobrar o quadril. */
const DIRETO_POSTERIORES: Padrao[] = ['flexao-joelho', 'dobrar-quadril'];
/** `x` é o único exercício direto de posteriores da semana: tirá-lo deixaria a coxa sem trabalho direto de trás. */
const unicoDiretoDePosteriores = (x: ExercicioPrescrito, dias: DiaPrograma[]) =>
  DIRETO_POSTERIORES.includes(x.padrao) && dias.flatMap((d) => d.exercicios).filter((y) => DIRETO_POSTERIORES.includes(y.padrao)).length === 1;
/** Motivo de quem não tem nenhum exercício possível para o músculo (agrupado num aviso só). */
export const SEM_EXERCICIO = 'Sem exercício possível com o seu equipamento';
/** Nomes curtos, para os avisos em lista (decisão do Gustavo em 04/11/2026). */
export const NOME_MUSCULO_CURTO: Record<Musculo, string> = {
  peito: 'peito',
  costas: 'costas',
  ombro_anterior: 'ombro da frente',
  ombro_lateral: 'ombro lateral',
  ombro_posterior: 'ombro de trás',
  biceps: 'bíceps',
  triceps: 'tríceps',
  quadriceps: 'quadríceps',
  posteriores: 'posteriores da coxa',
  gluteos: 'glúteos',
  panturrilha: 'panturrilha',
  abdomen: 'abdômen',
  adutores: 'adutores',
};
/** O músculo com o artigo, para o porquê ("para os glúteos"). */
export const COM_ARTIGO: Record<Musculo, string> = {
  peito: 'o peito',
  costas: 'as costas',
  ombro_anterior: 'o ombro da frente',
  ombro_lateral: 'o ombro lateral',
  ombro_posterior: 'o ombro de trás',
  biceps: 'o bíceps',
  triceps: 'o tríceps',
  quadriceps: 'o quadríceps',
  posteriores: 'os posteriores da coxa',
  gluteos: 'os glúteos',
  panturrilha: 'a panturrilha',
  abdomen: 'o abdômen',
  adutores: 'os adutores',
};
const listaDeNomes = (ms: Musculo[]) => {
  const n = ms.map((m) => NOME_MUSCULO_CURTO[m]);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}` : n[0]!;
};
/** Aviso de músculo abaixo da meta (inclusive o agrupado de quem não tem exercício possível). */
export const ehAvisoDeMeta = (a: Porque) =>
  a.texto.startsWith('Abaixo da meta') || a.regraId === 'equipamento.sem-ancoragem' || a.texto.startsWith(SEM_EXERCICIO);
/** Músculos citados num aviso de meta, pelo nome completo ou curto. */
export const musculosDoAviso = (a: Porque): Musculo[] =>
  (Object.keys(NOME_MUSCULO) as Musculo[]).filter((m) =>
    [NOME_MUSCULO[m], NOME_MUSCULO_CURTO[m]].some((n) => new RegExp(`(^|[ :,(])${n.replace(/[()]/g, '\\$&')}( |,|\\.|$)`).test(a.texto)),
  );

export const NOME_MUSCULO: Record<Musculo, string> = {
  peito: 'peito',
  costas: 'costas',
  ombro_anterior: 'ombro (frente)',
  ombro_lateral: 'ombro (lateral)',
  ombro_posterior: 'ombro (posterior)',
  biceps: 'bíceps',
  triceps: 'tríceps',
  quadriceps: 'quadríceps',
  posteriores: 'posteriores da coxa',
  gluteos: 'glúteos',
  panturrilha: 'panturrilha',
  abdomen: 'abdômen',
  adutores: 'adutores',
};

/**
 * Escada de cortes (tempo.corte; pesquisa-v2/05, seção 4): primeiro as técnicas que mantêm o volume.
 * 1) só aquecimento específico (já é o modelo); 2) superséries entre músculos que não competem;
 * 3) drop set na última série de isoladores; 4) menos exercícios, mantendo multiarticulares e isoladores
 * obrigatórios; 5) por último, menos séries: não prioritários até o piso de 4, depois prioritários.
 */
/** tempo.corte, último degrau: abaixo desta fração dos minutos, o dia típico tem folga (o mesmo 85% do uso bom da régua). */
const USO_BOM_DO_DEGRAU = 0.85;

export function cortarTempo(
  dias: DiaPrograma[],
  limite: number,
  metas: Partial<Record<Musculo, number>>,
  nivel: Nivel,
  prioritarios: Set<Musculo>,
  avisos: Porque[],
  podeDrop: (x: ExercicioPrescrito) => boolean,
  colchao: number = TEMPO.colchao,
  /** Já saiu um exercício antes (a troca do protegido com 30 min): o aviso diz "menos exercícios". */
  jaTirouExercicio = false,
  /** Degrau 1b: o equivalente de dois lados de um exercício de um lado só, já prescrito, se houver (tempo.corte). */
  maisRapido?: (x: ExercicioPrescrito, d: DiaPrograma, todos: DiaPrograma[]) => ExercicioPrescrito | null,
  /** tempo.superserie (16/11/2026): sem a dupla de dois exercícios que carregam a lombar sem apoio (a 1ª tentativa do corte). */
  semDuplaDeLombar = false,
  /** tempo.corte, último degrau (pacote D3): ligado só na montagem refeita do programa já escolhido. */
  ultimoDegrau = false,
): DiaPrograma[] {
  const recalcular = (d: DiaPrograma) => ({ ...d, minutosEstimados: minutos(d.exercicios, colchao) });
  const volume = () =>
    volumePorMusculo(dias.flatMap((d) => d.exercicios.map((x) => ({ ex: POR_ID[x.exId]!, series: seriesDeVolume(x) }))));
  // Piso de cada músculo nos cortes: prioritários não descem do mínimo do nível; os demais, do
  // mínimo eficaz (4). Assim os cortes saem primeiro dos grupos que a pessoa não priorizou.
  const piso = (m: Musculo) => Math.min(metas[m] ?? 0, prioritarios.has(m) ? VOLUME.minimo[nivel] : VOLUME.minimoEficazPiso);
  const prioritario = (x: ExercicioPrescrito) => POR_ID[x.exId]!.musculos.primarios.some((m) => prioritarios.has(m));
  const obrigatorio = (x: ExercicioPrescrito) => !!(x.funcao && FUNCAO[x.funcao]?.obrigatoria);
  // Um corte só vale se nenhum músculo atingido (principal: série inteira; secundário: meia série)
  // cruzar o piso. Músculo que já estava abaixo do piso antes (limite estrutural) não trava o corte.
  const cabe = (x: ExercicioPrescrito, menos: number, v: Partial<Record<Musculo, number>>, pisoDe: (m: Musculo) => number = piso) => {
    const e = POR_ID[x.exId]!;
    const ok = (m: Musculo, delta: number) => (v[m] ?? 0) < pisoDe(m) || (v[m] ?? 0) - delta >= pisoDe(m);
    // volume.equilibrio-coxa: o corte não tira quadríceps ÷ posteriores da faixa de 0,5 a 2 (R5-CL).
    return e.musculos.primarios.every((m) => ok(m, menos)) && e.musculos.secundarios.every((m) => ok(m, menos * VOLUME.pesoIndireta)) && mantemCoxa(e, menos, v);
  };
  // O corte nunca tira o único exercício de um músculo: mesmo abaixo do piso, ele não vai a zero (sessão de equipamento
  // mínimo: com 20 min e prioridade pernas, a flexão de joelho deslizante saía e os posteriores zeravam).
  const naoZera = (x: ExercicioPrescrito, v: Partial<Record<Musculo, number>>) =>
    POR_ID[x.exId]!.musculos.primarios.every((m) => (v[m] ?? 0) - seriesDeVolume(x) > 0);
  const naoPrioPrimeiro = <T extends { x: ExercicioPrescrito; i: number }>(a: T, b: T) => Number(prioritario(a.x)) - Number(prioritario(b.x));
  const usados = new Set<string>(jaTirouExercicio ? ['corte'] : []);

  for (let di = 0; di < dias.length; di++) {
    let d = dias[di]!;
    const salvar = (exercicios: ExercicioPrescrito[]) => {
      d = recalcular({ ...d, exercicios });
      dias[di] = d;
    };
    // 1) só aquecimento específico: já é o que o modelo de tempo considera.
    // 1b) o exercício de um lado só dá lugar ao equivalente de dois lados (16/11/2026): nenhuma série sai da semana.
    if (maisRapido)
      while (d.minutosEstimados > limite) {
        const troca = d.exercicios.map((x) => ({ x, y: maisRapido(x, d, dias) })).find((t) => t.y);
        if (!troca) break;
        salvar(d.exercicios.map((x) => (x === troca.x ? troca.y! : x)));
        usados.add('lado');
      }
    // 2) superséries: primeiro entre isoladores, depois entre multiarticulares de músculos diferentes
    //    (nunca dois multiarticulares de pernas; tempo.superserie).
    if (d.minutosEstimados > limite) {
      const exs = d.exercicios.map((x) => ({ ...x }));
      const parear = (livres: ExercicioPrescrito[], pode: (a: ExercicioPrescrito, b: ExercicioPrescrito) => boolean) => {
        for (let i = 0; i < livres.length; i++) {
          const a = livres[i]!;
          if (a.supersetCom) continue;
          const b = livres.slice(i + 1).find((y) => !y.supersetCom && pode(a, y));
          if (!b) continue;
          a.supersetCom = b.exId;
          b.supersetCom = a.exId;
          salvar(exs);
          if (d.minutosEstimados <= limite) return;
        }
      };
      const naoCompetem = (a: ExercicioPrescrito, b: ExercicioPrescrito) => {
        const ma = POR_ID[a.exId]!.musculos.primarios;
        const mb = POR_ID[b.exId]!.musculos.primarios;
        return !ma.some((m) => mb.includes(m));
      };
      const deInferior = (x: ExercicioPrescrito) => POR_ID[x.exId]!.musculos.primarios.some((m) => MUSCULOS_INFERIORES.includes(m));
      parear(
        exs.filter((x) => x.tipo === 'isolador' && x.padrao !== 'core'),
        naoCompetem,
      );
      if (d.minutosEstimados > limite)
        parear(
          exs.filter((x) => x.tipo === 'composto'),
          (a, b) => naoCompetem(a, b) && !(deInferior(a) && deInferior(b)) && !(semDuplaDeLombar && carregaLombar(POR_ID[a.exId]!) && carregaLombar(POR_ID[b.exId]!)),
        );
      if (exs.some((x) => x.supersetCom)) usados.add('superserie');
      // tempo.superserie (15/11/2026): os dois exercícios de uma dupla ficam um depois do outro na lista do dia (antes, o
      // par do 1º exercício podia aparecer em 3º; achado da revisão cega).
      if (exs.some((x) => x.supersetCom)) {
        const juntos: ExercicioPrescrito[] = [];
        for (const x of exs) {
          if (juntos.includes(x)) continue;
          juntos.push(x);
          const par = x.supersetCom ? exs.find((y) => y.exId === x.supersetCom) : undefined;
          if (par && !juntos.includes(par)) juntos.push(par);
        }
        salvar(juntos);
      }
    }
    // 3) drop set na última série de isoladores com 3 séries ou mais (a série com drop set vale 2 no volume).
    while (d.minutosEstimados > limite) {
      const alvo = d.exercicios
        .map((x, i) => ({ x, i }))
        .filter(({ x }) => !x.dropSet && x.series >= 3 && podeDrop(x))
        .sort((a, b) => naoPrioPrimeiro(a, b) || b.x.series - a.x.series || b.i - a.i)[0]?.x;
      if (!alvo) break;
      salvar(d.exercicios.map((x) => (x === alvo ? { ...x, series: x.series - 1, dropSet: true } : x)));
      usados.add('dropset');
    }
    // 4) menos exercícios e 5) menos séries, primeiro nos não prioritários e só então nos prioritários:
    //    um prioritário nunca perde volume antes de um não prioritário (tempo.corte).
    for (const daPrioridade of [false, true]) {
      // 4) tira um isolador não obrigatório cujos músculos continuam no piso sem ele
      while (d.minutosEstimados > limite) {
        const v = volume();
        const removivel = d.exercicios
          .map((x, i) => ({ x, i }))
          .filter(({ x }) => prioritario(x) === daPrioridade && x.tipo === 'isolador' && !obrigatorio(x) && cabe(x, seriesDeVolume(x), v) && naoZera(x, v) && !unicoDiretoDePosteriores(x, dias))
          .sort((a, b) => b.i - a.i)[0]?.x;
        if (!removivel) break;
        salvar(
          d.exercicios
            .filter((x) => x !== removivel)
            .map((x) => (x.supersetCom === removivel.exId ? (({ supersetCom, ...resto }) => (void supersetCom, resto))(x) : x)),
        );
        usados.add('corte');
      }
      // 5) menos séries, sem descer de 2 por exercício nem do piso
      while (d.minutosEstimados > limite) {
        const v = volume();
        const alvo = d.exercicios
          .map((x, i) => ({ x, i }))
          .filter(({ x }) => prioritario(x) === daPrioridade && x.series > VOLUME.seriesPorExercicio.min && cabe(x, 1, v))
          .sort((a, b) => b.x.series - a.x.series || b.i - a.i)[0]?.x;
        if (!alvo) break;
        salvar(d.exercicios.map((x) => (x === alvo ? { ...x, series: x.series - 1 } : x)));
        usados.add('series');
      }
    }
  }
  // 6) último degrau (pacote D3, 23/11/2026), com todos os dias já cortados: o dia que ainda passa de 110% dos minutos
  //    perde séries também abaixo do mínimo do nível do foco, uma por vez, até caber em 110%. Sem descer do piso de 4 por
  //    músculo, de 2 por exercício nem tirar a coxa da faixa; só a série que encurta o dia; e, se nem assim o dia couber
  //    em 110%, nada sai. Antes, com tudo no foco e o foco no mínimo, nada podia sair (pernas sem equipamento com dor
  //    forte no ombro: 51 a 54 min em 45). É um passo à parte para não mudar os cortes dos outros dias, e só roda na
  //    montagem refeita do programa já escolhido (`ultimoDegrau`).
  for (let di = 0; di < dias.length; di++) {
    const d = dias[di]!;
    if (ultimoDegrau && d.minutosEstimados > LIMITE_DO_DIA * limite) {
      let exs = d.exercicios;
      for (;;) {
        const agora = minutos(exs, colchao);
        if (agora <= LIMITE_DO_DIA * limite) break;
        const v = volumePorMusculo(dias.flatMap((z, k) => (k === di ? exs : z.exercicios).map((x) => ({ ex: POR_ID[x.exId]!, series: seriesDeVolume(x) }))));
        // A série que sai não leva empurrar ÷ puxar acima de 1,5 (se já estava acima, não trava).
        const razao = (ds: ExercicioPrescrito[][]) => {
          const soma = (ps: Padrao[]) => ds.flat().filter((y) => ps.includes(y.padrao)).reduce((t, y) => t + seriesDeVolume(y), 0);
          return soma(PADROES_PUXAR) > 0 && soma(PADROES_EMPURRAR) > EMPURRAR_PUXAR_MAX * soma(PADROES_PUXAR);
        };
        const semana = (doDia: ExercicioPrescrito[]) => dias.map((z, k) => (k === di ? doDia : z.exercicios));
        const desequilibra = (doDia: ExercicioPrescrito[]) => razao(semana(doDia)) && !razao(semana(exs));
        // Com folga na semana (o dia típico, a mediana dos dias, abaixo de 85% dos minutos), nenhum músculo desce do
        // mínimo do nível por causa do degrau: ali sobra tempo nos outros dias, e cortar o foco seria trocar um dia longo
        // por um músculo abaixo da faixa com tempo sobrando (cuidado 4 do retrato; o mesmo 85% do "uso bom").
        const comFolga = (doDia: ExercicioPrescrito[]) => {
          const t = dias.map((z, k) => (k === di ? minutos(doDia, colchao) : z.minutosEstimados)).sort((a, b) => a - b);
          const n = t.length;
          return (n % 2 ? t[(n - 1) / 2]! : (t[n / 2 - 1]! + t[n / 2]!) / 2) < USO_BOM_DO_DEGRAU * limite;
        };
        // (as duas travas valem juntas: quem já estava entre 4 e o mínimo do nível continua sem descer de 4)
        const cabeNoDegrau = (y: ExercicioPrescrito, doDia: ExercicioPrescrito[]) =>
          cabe(y, 1, v, () => VOLUME.minimoEficazPiso) && (!comFolga(doDia) || cabe(y, 1, v, (m) => (m === 'abdomen' ? 0 : VOLUME.minimo[nivel])));
        // Numa dupla com as mesmas séries, o tempo só cai se os dois perderem uma série: saem juntas.
        const juntos = (x: ExercicioPrescrito) => {
          const par = x.supersetCom ? exs.find((y) => y.exId === x.supersetCom) : undefined;
          return par && par.series === x.series ? [x, par] : [x];
        };
        const semUma = (alvo: ExercicioPrescrito) => exs.map((x) => (juntos(alvo).includes(x) ? { ...x, series: x.series - 1 } : x));
        const alvo = exs
          .map((x, i) => ({ x, i }))
          .filter(({ x }) => juntos(x).every((y) => y.series > VOLUME.seriesPorExercicio.min && cabeNoDegrau(y, semUma(x))) && minutos(semUma(x), colchao) < agora && !desequilibra(semUma(x)))
          .sort((a, b) => naoPrioPrimeiro(a, b) || b.x.series - a.x.series || b.i - a.i)[0]?.x;
        if (!alvo) break;
        exs = semUma(alvo);
      }
      if (exs !== d.exercicios && minutos(exs, colchao) <= LIMITE_DO_DIA * limite) {
        dias[di] = recalcular({ ...d, exercicios: exs });
        usados.add('series');
      }
    }
    const fim = dias[di]!;
    if (fim.minutosEstimados > limite)
      avisos.push({
        regraId: r('tempo.corte'),
        texto: textoDiaLongo(fim, limite),
      });
  }
  if (usados.size)
    avisos.push({
      regraId: r('tempo.corte'),
      texto:
        'Para caber no tempo: ' +
        [
          usados.has('lado') && 'exercícios de dois lados no lugar dos de um lado só',
          usados.has('superserie') && 'superséries entre músculos que não competem',
          usados.has('dropset') && 'drop set na última série de alguns isoladores (conta como 2 séries)',
          usados.has('corte') && 'menos exercícios',
          usados.has('series') && 'menos séries',
        ]
          .filter(Boolean)
          .join(', ') +
        (usados.has('corte') || usados.has('series')
          ? '. Para ter o programa inteiro, escolha mais minutos na rotina.'
          : '. As séries da semana não mudam: não precisa fazer nada.'),
    });
  return dias;
}

/** Avisa, por músculo, quando o volume semanal ficou abaixo da meta e o motivo verdadeiro (equipamento, minutos, divisão ou corte de tempo). */
export function avisosDeMeta(
  metas: Partial<Record<Musculo, number>>,
  antes: Partial<Record<Musculo, number>>,
  depois: Partial<Record<Musculo, number>>,
  prioritarios: Set<Musculo>,
  motivoEstrutural: (m: Musculo) => string,
  semPuxar = false,
): Porque[] {
  const fmt = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
  // Prioritários: aviso abaixo da meta. Demais: só abaixo de 4, o limite de baixo do mínimo eficaz (4–6).
  const limiar = (m: Musculo) => (prioritarios.has(m) ? metas[m]! : Math.min(metas[m]!, VOLUME.minimoEficazPiso));
  const abaixo = (Object.keys(metas) as Musculo[]).filter((m) => (depois[m] ?? 0) < limiar(m));
  const porEstrutura = abaixo.filter((m) => (antes[m] ?? 0) < limiar(m));
  const porTempo = abaixo.filter((m) => !porEstrutura.includes(m));
  const item = (m: Musculo) => `${NOME_MUSCULO[m]} ${fmt(depois[m] ?? 0)} de ${fmt(metas[m]!)}`;
  const out: Porque[] = [];
  // Músculos sem nenhum exercício possível (e não por dor) viram um aviso só, com a lista (decisão do Gustavo em
  // 04/11/2026); sem nada para puxar, é o aviso equipamento.sem-ancoragem.
  const semExercicio = porEstrutura.filter((m) => motivoEstrutural(m) === SEM_EXERCICIO);
  if (semExercicio.length)
    out.push(
      semPuxar
        ? { regraId: r('equipamento.sem-ancoragem'), texto: `Sem algo para puxar ou levantar: ${listaDeNomes(semExercicio)} ficam sem exercício. Não precisa fazer nada: o resto do corpo segue no programa.` }
        : { regraId: r('volume.semanal.alvo'), texto: `${SEM_EXERCICIO}: ${listaDeNomes(semExercicio)}. Não precisa fazer nada: o resto do programa segue.` },
    );
  if (porTempo.length)
    out.push({ regraId: r('tempo.corte'), texto: `Abaixo da meta por falta de tempo: ${porTempo.map((m) => `${item(m)} séries`).join('; ')}. Para chegar lá, escolha mais minutos ou mais dias na rotina.` });
  for (const m of porEstrutura.filter((x) => !semExercicio.includes(x))) {
    const motivo = motivoEstrutural(m);
    out.push({ regraId: r('volume.semanal.alvo'), texto: `Abaixo da meta: ${item(m)} séries por semana. ${motivo}. ${passoDoMotivo(motivo, prioritarios.has(m))}` });
  }
  return out;
}

/** O próximo passo de um músculo abaixo da meta, pelo motivo (acompanhamento.mensagens; R5b). */
function passoDoMotivo(motivo: string, foco: boolean): string {
  if (/por causa da dor|a dor .* tirou/.test(motivo) && !/^Com |^A divisão/.test(motivo)) return 'Quando a dor baixar, atualize a nota na triagem.';
  if (motivo.startsWith(SEM_EXERCICIO)) return 'Não precisa fazer nada: o resto do programa segue.';
  if (motivo.startsWith('Com ')) return foco ? 'Para chegar lá, escolha mais minutos na rotina, ou menos grupos de foco.' : 'Para chegar lá, escolha mais minutos na rotina.';
  return foco ? 'Para chegar lá, escolha mais dias na rotina, ou menos grupos de foco.' : 'Não precisa fazer nada: com mais dias na rotina, ele sobe.';
}

export function fases(p: Perfil): Fase[] {
  if (p.semanasParado >= READAPTACAO.semanasProtocolo) return fasesDeReadaptacao();
  // iniciante.fase-aprendizado (pacote D3 da conferência, 23/11/2026): o iniciante com pausa de 2 semanas recebe a fase de
  // aprendizado, que já tem mais reserva (RIR 3–4) que o +1 da 1ª sessão. Antes, ficava só com o +1, sem a fase.
  if (p.nivel !== 'iniciante' && p.semanasParado >= READAPTACAO.semanasNormal)
    return [{ semanas: '1ª sessão', fatorSeries: 1, rir: null, texto: 'Primeira sessão de cada treino com 1 repetição a mais de reserva.', regraId: r('readaptacao.gatilho') }];
  if (p.nivel === 'iniciante')
    return [
      { semanas: '1–2', fatorSeries: VOLUME.faseAprendizado, rir: [3, 4], texto: 'Fase de aprendizado: foco na técnica, volume no mínimo, RIR 3–4 e sem superséries.', regraId: r('iniciante.fase-aprendizado') },
      { semanas: '3+', fatorSeries: 1, rir: null, texto: 'Programa completo.', regraId: r('iniciante.fase-aprendizado') },
    ];
  return [];
}

/**
 * As 3 semanas da volta gradual (readaptacao.semana1 a semana3). Sem `volta`, é a do cadastro (a pausa dita antes de
 * começar, sem histórico de carga). Com `volta`, é a da pausa detectada durante o uso (readaptacao.durante-uso): a carga
 * da semana 1 já vem reduzida da última vez, ou, acima de 26 semanas, a 1ª série acerta a carga a partir da última −20%.
 */
export function fasesDeReadaptacao(volta?: { reducao: number; calibrar?: boolean }): Fase[] {
  const pct = volta ? Math.round(volta.reducao * 100) : 0;
  const texto1 = !volta
    ? `Cerca de metade das séries, RIR ${faixaTexto(READAPTACAO.semana1.rir)} e carga ${faixaTexto([Number(porCento(READAPTACAO.semana1.reducaoCarga[0])), Number(porCento(READAPTACAO.semana1.reducaoCarga[1]))])}% abaixo da que você usava antes da pausa (na dúvida, comece leve).`
    : volta.calibrar
      ? `Cerca de metade das séries e RIR 3–4. A 1ª série de cada exercício acerta a carga, começando ${pct}% abaixo da última vez.`
      : `Cerca de metade das séries, RIR 3–4 e carga ${pct}% abaixo da última vez (já vem preenchida).`;
  return [
    { semanas: '1', fatorSeries: READAPTACAO.semana1.fatorSeries, rir: READAPTACAO.semana1.rir, texto: texto1, regraId: r('readaptacao.semana1') },
    { semanas: '2', fatorSeries: READAPTACAO.semana2.fatorSeries, rir: READAPTACAO.semana2.rir, texto: 'Cerca de 3/4 das séries, RIR 2–3.', regraId: r('readaptacao.semana2') },
    { semanas: '3+', fatorSeries: 1, rir: null, texto: 'Programa completo; as cargas desta semana viram a referência.', regraId: r('readaptacao.semana3') },
  ];
}

/**
 * O texto da fase na tela. O texto guardado no programa diz "cerca de metade das séries"; com o mínimo de 2 por exercício
 * (readaptacao.semana1), para quem já treinava fica mais que a metade. Mudar o guardado pediria "Atualizar" a todo mundo.
 */
export const textoDaFase = (fase: Fase, nivel?: Nivel) =>
  fase.regraId === 'readaptacao.semana1' && nivel && nivel !== 'iniciante' ? fase.texto.replace('Cerca de metade das séries', 'Menos séries, com pelo menos 2 por exercício') : fase.texto;

/** A fase que vale numa semana ("1", "1–2", "3+"; "1ª sessão" não tem semana). */
export function faseNaSemana(fases: Fase[], semana: number): Fase | undefined {
  return fases.find((f) => {
    const [a, b] = f.semanas.split(/[–+]/);
    const ini = Number(a);
    if (Number.isNaN(ini)) return false;
    if (f.semanas.endsWith('+')) return semana >= ini;
    return semana >= ini && semana <= Number(b || a);
  });
}

/**
 * Séries e RIR da semana, aplicando a fase (readaptação ou aprendizado).
 * Na fase de aprendizado do iniciante não há supersérie (tempo.superserie), e nas semanas com RIR 3–4
 * não há drop set, porque ele pede chegar perto da falha (tempo.corte); a série do drop set volta a ser normal.
 */
export function prescricaoDaSemana(programa: Programa, semana: number, fases: Fase[] = programa.fases): DiaPrograma[] {
  return aplicarFase(programa.dias, faseNaSemana(fases, semana), colchaoDe(programa), programa.nivel);
}

/**
 * Aplica uma fase (readaptação, aprendizado ou semana leve) aos dias: séries, RIR, supersérie e drop set. Os minutos
 * de cada dia são estimados de novo com as séries da fase, pelo mesmo modelo de tempo do programa (`minutos`) e com a
 * margem dele (`colchao`: a pessoal, se o programa foi gerado com ela; senão, a padrão). Antes, ficavam os minutos do
 * programa completo (auditoria de 12/11/2026).
 */
export function aplicarFase(dias: DiaPrograma[], fase: Fase | undefined, colchao: number = TEMPO.colchao, nivel?: Nivel): DiaPrograma[] {
  if (!fase || fase.fatorSeries === 1) return dias;
  // tempo.superserie: o iniciante só tem supersérie a partir da 3ª semana; nas semanas 1 e 2 de uma volta de pausa (a do
  // cadastro ou a detectada no uso) também não (conferência regra por regra, pacote D3, 23/11/2026). O nível vem do
  // programa guardado; no programa antigo, sem ele, fica como antes.
  const semSuperserie = fase.regraId === 'iniciante.fase-aprendizado' || (nivel === 'iniciante' && (fase.regraId === 'readaptacao.semana1' || fase.regraId === 'readaptacao.semana2'));
  const semDropSet = !!fase.rir && fase.rir[0] >= 3;
  // readaptacao.semana1 e semana2 (aprovado pelo Gustavo em 01/01/2027): quem já treinava volta com pelo menos 2 séries por
  // exercício. O iniciante não, porque quase todo o programa dele é de 2 séries e a volta deixaria de ser leve.
  const minimo = nivel && nivel !== 'iniciante' && (fase.regraId === 'readaptacao.semana1' || fase.regraId === 'readaptacao.semana2') ? READAPTACAO.seriesMin : 1;
  return dias.map((d) => {
    const exercicios = d.exercicios.map((x) => {
      const { supersetCom, dropSet, ...resto } = x;
      const series = semDropSet && dropSet ? x.series + 1 : x.series;
      return {
        ...resto,
        ...(supersetCom && !semSuperserie ? { supersetCom } : {}),
        ...(dropSet && !semDropSet ? { dropSet } : {}),
        series: Math.max(Math.min(minimo, series), Math.round(series * fase.fatorSeries)),
        rir: fase.rir ?? x.rir,
      };
    });
    return { ...d, exercicios, minutosEstimados: minutos(exercicios, colchao) };
  });
}

/** O hash das entradas de um programa (perfil e inventário): diz se o programa guardado foi gerado com este cadastro. */
export const hashDasEntradas = (perfil: Perfil, inventario: Inventario) => hash(JSON.stringify([perfil, inventario]));

function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export { funcoesDoExercicio };
