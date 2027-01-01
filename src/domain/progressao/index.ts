import type { Exercicio } from '../biblioteca';
import { numeroBr, porCento } from '../numero';
import { DOR, PROGRESSAO, r, REDUCAO, RIR, SEMANA_LEVE, type Nivel } from '../regras';
import { MENOR_ANILHA_PADRAO_KG } from '../taxonomia/equipamentos';

// Dupla progressão (progressao.*): primeiro as repetições sobem dentro da faixa; com todas as séries
// no topo, no RIR alvo, em 2 sessões seguidas, a carga sobe na sessão seguinte.

// Os tipos de carga: kg conhecido, o quilo marcado na torre da máquina ou da polia (`pilha`), anilhas numa máquina
// (kg por lado; o peso do trenó é desconhecido), o quilo de ajuda da máquina assistida (`ajuda`; mais ajuda = mais fácil)
// e degrau. O quilo da torre fica separado do `kg`: o de uma máquina não vale na outra, e ele anda de 5 em 5.
// `placa` e `contrapeso` são o registro de antes da versão 11 (31/12/2026), pelo número da placa: só aparecem no
// histórico de quem anotava assim, e nenhuma sugestão sai deles.
export type Carga =
  | { tipo: 'kg'; kg: number }
  | { tipo: 'pilha'; kg: number } // progressao.incremento.polia
  | { tipo: 'anilha'; kgPorLado: number } // progressao.incremento.maquina-anilha
  | { tipo: 'ajuda'; kg: number } // progressao.incremento.assistido: progredir = tirar ajuda
  | { tipo: 'placa'; placa: number }
  | { tipo: 'contrapeso'; placa: number }
  | { tipo: 'degrau'; degrau: number }; // peso do corpo ou elástico: degraus da escada de dificuldade

export type SerieRegistrada = {
  carga: Carga;
  reps: number;
  /** Ausente (versão 11): a pessoa deixou "Quantas ainda conseguiria?" em branco. A carga fica, e o treino não conta para subir. */
  rir?: number;
  /** Quando a série foi salva (versão 11): o tempo do treino acaba na última. */
  em?: string;
  amplitudeCompleta?: boolean;
  dor?: number;
  /** Quedas do drop set (tempo.drop-set): registradas, mas fora da progressão, que usa só a série principal. */
  quedas?: { carga: Carga; reps: number }[];
  /** Série de acerto da calibração (progressao.calibracao): fica no histórico, mas fora da dupla progressão. */
  calibracao?: boolean;
};
/**
 * `reservaMaior`: o treino pediu mais reserva (volta de pausa, semanas iniciais) ou veio logo depois de uma dor de 3 ou
 * mais. Nele, sobrar além da meta não conta como topo da faixa (progressao.subir, regra de 28/12/2026).
 */
export type SessaoExercicio = {
  series: SerieRegistrada[];
  reservaMaior?: true;
  /**
   * Na volta de uma pausa, alguma série parou com menos sobrando do que a semana pedia (readaptacao.semana1; 31/12/2026):
   * o treino não conta para subir a carga.
   */
  passouDaReserva?: true;
};
export type Alvo = { reps: [number, number]; rir: [number, number] };

export type Acao = 'subir' | 'manter' | 'reduzir' | 'voltar' | 'estagnado' | 'ajustar' | 'interromper' | 'calibrar';
export type Sugestao = {
  acao: Acao;
  proxima?: Carga;
  motivo: string;
  regraId: string;
  /** A janela de "sem melhora" está parada (progressao.estagnacao), com ou sem o aviso nesta sessão: o sinal da semana leve. */
  parado?: true;
  /**
   * Só com `interromper` (seguranca.dor.escala; 28/12/2026): a carga para quem está sem sintoma e quer voltar mais leve.
   * Ausente quando não há carga anterior ou não há uma menor.
   */
  maisLeve?: Carga;
};

export type OpcoesCarga = {
  tipo: Exercicio['carga'];
  /** Cargas possíveis, em ordem crescente: por halter (taxonomia/cargasHalter) ou de kettlebell (cargasKettlebell). */
  lista?: number[];
  /** Menor anilha das máquinas de anilha (kg); sem ela, o padrão do projeto [opinião]. */
  menorAnilhaKg?: number;
  /** Degraus do peso do corpo e do elástico (progressao.escada-por-exercicio); sem eles, a escada genérica. */
  degraus?: string[];
  /** No último degrau, o exercício seguinte (progressao.negativa-para-barra): o nome, para a sugestão. */
  depois?: string;
  /** Barra sem lista: a carga sobe de 2 × a menor anilha (equipamento.menor-anilha), a partir do peso da barra. */
  passoKg?: number;
  baseKg?: number;
};

/** Barra (ou carga em kg sem lista): degraus de `passoKg` a partir de `baseKg`; sem eles, 2,5 kg a partir de 0. */
const passoDe = (o: OpcoesCarga) => o.passoKg ?? 2.5;

/**
 * O "menos" e o "mais" da carga em kg sem lista (barra): andam no passo do local (2 × a menor anilha), a partir do peso
 * da barra quando informado (equipamento.menor-anilha). Sem valor ainda, o "mais" começa na barra (ou em 1 passo).
 * Antes de 22/11/2026 a tela andava de 2,5 em 2,5 kg fixos, e o "+" dava uma carga que as anilhas do local não montam.
 */
export function kgNoPasso(atual: number | undefined, dir: 1 | -1, o: Pick<OpcoesCarga, 'passoKg' | 'baseKg'>): number {
  const passo = o.passoKg ?? 2.5;
  const base = o.baseKg ?? 0;
  if (atual === undefined) return dir > 0 ? (base > 0 ? base : passo) : base;
  return Math.max(base, Math.round((atual + dir * passo) * 10) / 10);
}
const baseDe = (o: OpcoesCarga) => o.baseKg ?? 0;
/** A maior carga do passo até x. */
export const noPassoAbaixo = (x: number, o: OpcoesCarga) => {
  const p = passoDe(o);
  const b = baseDe(o);
  return Math.round((b + Math.floor((x - b) / p + 1e-9) * p) * 100) / 100;
};

/**
 * A carga existe no passo da barra: é positiva e não fica abaixo da barra vazia (`baseKg`). Sem isto, com a barra de
 * 20 kg e o passo de 4 kg, o app sugeria 16 kg, uma carga que a pessoa não tem como montar.
 */
export const existeNoPasso = (k: number, o: OpcoesCarga) => k > 0 && k >= baseDe(o) - 1e-9;

// progressao.incremento.peso-corporal: a escada genérica; cada exercício pode ter a sua (escadas.ts).
export { ESCADA_GENERICA as ESCADA_PESO_CORPO } from './escadas';
import { ESCADA_GENERICA } from './escadas';

export const igual = (a: Carga, b: Carga) => JSON.stringify(a) === JSON.stringify(b);
/** Quanto maior, mais difícil (no contrapeso, menos placa = mais difícil). */
export const valorDaCarga = (c: Carga) => valor(c);
const valor = (c: Carga) => {
  switch (c.tipo) {
    case 'kg':
    case 'pilha':
      return c.kg;
    case 'ajuda':
      return -c.kg;
    case 'placa':
      return c.placa;
    case 'anilha':
      return c.kgPorLado;
    case 'contrapeso':
      return -c.placa;
    case 'degrau':
      return c.degrau;
  }
};
const arred = (x: number) => Math.round(x * 100) / 100;
/**
 * O texto de uma carga, num lugar só: "10 kg", "placa 9", "40 kg de anilhas", "contrapeso 3". A máquina de anilhas é
 * guardada por lado (`kgPorLado`, como sempre) e mostrada pelo total, que é o número que a pessoa soma de cabeça
 * (decisão do Gustavo de 22/11/2026: "em vez de botar só o número total. Qual o sentido disso?"). O degrau (peso do corpo,
 * elástico) não tem texto aqui: o nome dele depende do exercício (sessao/textoCarga). Antes havia três formatadores,
 * dois deles com `toLocaleString`.
 */
export function textoDaCargaSimples(c: Carga): string | undefined {
  switch (c.tipo) {
    case 'kg':
    case 'pilha':
      return `${numeroBr(c.kg)} kg`;
    case 'ajuda':
      return `${numeroBr(c.kg)} kg de ajuda`;
    case 'placa':
      return `placa ${c.placa}`;
    case 'anilha':
      return `${numeroBr(arred(2 * c.kgPorLado))} kg de anilhas`;
    case 'contrapeso':
      return `contrapeso ${c.placa}`;
    case 'degrau':
      return undefined;
  }
}
/** "A carga de 10 kg", "A placa 9"…, para começar a frase da sugestão. */
const textoDaCarga = (c: Carga) => {
  const t = textoDaCargaSimples(c);
  return !t ? 'Esse degrau' : c.tipo === 'placa' ? `A ${t}` : c.tipo === 'contrapeso' ? `O ${t}` : `A carga de ${t}`;
};
const passoAnilha = (o: OpcoesCarga) => o.menorAnilhaKg ?? MENOR_ANILHA_PADRAO_KG;

export function proximaCarga(c: Carga, passos: number, o: OpcoesCarga): Carga | undefined {
  // registro de antes da versão 11: sem carga para sugerir
  if (c.tipo === 'placa' || c.tipo === 'contrapeso') return undefined;
  if (c.tipo === 'pilha') {
    // progressao.incremento.polia: de 5 em 5 kg, a partir do que a pessoa usou
    const k = arred(c.kg + passos * PROGRESSAO.passoPilhaKg);
    return k > 0 ? { tipo: 'pilha', kg: k } : undefined;
  }
  if (c.tipo === 'ajuda') {
    // progressao.incremento.assistido: subir = tirar 5 kg de ajuda; sem ajuda, vira a versão livre.
    const k = arred(c.kg - passos * PROGRESSAO.passoPilhaKg);
    return k > 0 ? { tipo: 'ajuda', kg: k } : undefined;
  }
  if (c.tipo === 'degrau') {
    const n = (o.degraus ?? ESCADA_GENERICA).length;
    // Um degrau registrado acima do fim da escada (a escada do exercício encurtou): para baixo, o último que existe.
    if (c.degrau >= n) return passos < 0 && n > 0 ? { tipo: 'degrau', degrau: n - 1 } : undefined;
    const d = c.degrau + passos;
    return d < 0 || d >= n ? undefined : { tipo: 'degrau', degrau: d };
  }
  if (c.tipo === 'anilha') {
    // progressao.incremento.maquina-anilha: o menor par de anilhas, um de cada lado.
    const k = arred(c.kgPorLado + passos * passoAnilha(o));
    return k < 0 ? undefined : { tipo: 'anilha', kgPorLado: k };
  }
  const lista = o.lista ?? [];
  if (lista.length) {
    if (passos > 0) {
      const acima = lista.filter((k) => k > c.kg + 1e-9);
      const k = acima[Math.min(passos, acima.length) - 1];
      return k === undefined ? undefined : { tipo: 'kg', kg: k };
    }
    const abaixo = lista.filter((k) => k < c.kg - 1e-9);
    const k = abaixo.at(passos); // passos negativo: -1 = a anterior
    return k === undefined ? undefined : { tipo: 'kg', kg: k };
  }
  // barra sem lista: degraus de 2 × a menor anilha a partir do peso da barra; uma carga antiga fora do passo vai para
  // a próxima que existe (auditoria, achado 7).
  const p = passoDe(o);
  const b = baseDe(o);
  const i = (c.kg - b) / p;
  const k = Math.round((b + (passos > 0 ? Math.floor(i + 1e-9) + passos : Math.ceil(i - 1e-9) + passos) * p) * 100) / 100;
  return existeNoPasso(k, o) ? { tipo: 'kg', kg: k } : undefined;
}

/**
 * Redução de 5–10% (progressao.reduzir) ou de 10–20% (seguranca.dor.escala). Devolve undefined quando não há carga
 * menor para usar (a placa 1, o halter mais leve, o 1º degrau, a barra vazia): nunca a mesma carga de hoje.
 */
function reduzir(c: Carga, fator: number, o: OpcoesCarga): Carga | undefined {
  const menor = cargaReduzida(c, fator, o);
  return menor && valor(menor) < valor(c) - 1e-9 ? menor : undefined;
}
/** Existe uma carga menor que esta, neste equipamento, para o ajuste por dor ou a redução. */
export const haCargaMenor = (c: Carga, o: OpcoesCarga) => reduzir(c, REDUCAO.dor, o) !== undefined;

function cargaReduzida(c: Carga, fator: number, o: OpcoesCarga): Carga | undefined {
  if (c.tipo === 'anilha') {
    const passo = passoAnilha(o);
    const k = Math.min(c.kgPorLado - passo, Math.floor((c.kgPorLado * (1 - fator)) / passo + 1e-9) * passo);
    return k < 0 ? (c.kgPorLado > 0 ? { tipo: 'anilha', kgPorLado: 0 } : undefined) : { tipo: 'anilha', kgPorLado: arred(k) };
  }
  // Máquina em quilo: o múltiplo de 5 mais perto da redução pedida, e pelo menos 5 kg (dor em 45: 40; em 100: 85). Na
  // assistida é ao contrário: mais ajuda.
  if (c.tipo === 'pilha' || c.tipo === 'ajuda') {
    const p = PROGRESSAO.passoPilhaKg;
    const tira = Math.max(p, Math.round((c.kg * fator) / p) * p);
    if (c.tipo === 'ajuda') return { tipo: 'ajuda', kg: arred(c.kg + tira) };
    return c.kg > tira ? { tipo: 'pilha', kg: arred(c.kg - tira) } : undefined;
  }
  if (c.tipo !== 'kg') return proximaCarga(c, -1, o);
  const lista = o.lista ?? [];
  const alvo = c.kg * (1 - fator);
  if (lista.length) {
    const k = [...lista].reverse().find((x) => x <= alvo + 1e-9) ?? lista.find((x) => x < c.kg);
    return k === undefined ? undefined : { tipo: 'kg', kg: k };
  }
  // No passo da barra: o degrau mais perto do alvo, sempre abaixo da carga de hoje.
  const baixo = noPassoAbaixo(alvo, o);
  const cima = Math.round((baixo + passoDe(o)) * 100) / 100;
  const k = cima < c.kg - 1e-9 && cima - alvo < alvo - baixo ? cima : Math.min(baixo, noPassoAbaixo(c.kg - passoDe(o), o));
  return existeNoPasso(k, o) ? { tipo: 'kg', kg: k } : undefined;
}

/**
 * Sobrar demais não impede de subir (progressao.subir; 28/12/2026): a reserva acima da meta vale como a maior reserva
 * pedida. Antes, quem parava sempre com 4 ou mais sobrando nunca recebia carga maior.
 */
export const semSobra = (h: SessaoExercicio[], a: Alvo): SessaoExercicio[] =>
  h.map((s) => (s.reservaMaior ? s : { ...s, series: s.series.map((x) => (x.rir !== undefined && x.rir > a.rir[1] ? { ...x, rir: a.rir[1] } : x)) }));

/** O salto de uma carga para a outra passa de ~10% (progressao.salto-grande). Só no kg conhecido: na torre da
 * máquina, o passo é sempre de 5 kg. */
export const saltoGrande = (de: Carga, para: Carga): boolean => de.tipo === 'kg' && para.tipo === 'kg' && (para.kg - de.kg) / de.kg > PROGRESSAO.saltoGrande + 1e-9;

/**
 * Quantas repetições, somadas à reserva, a 1ª série precisa ter para o peso novo caber no mínimo da faixa
 * (progressao.salto-grande; 28/12/2026). A conta é a de Epley: carga máxima ≈ carga × (1 + repetições ÷ 30).
 */
const pedeParaCaber = (de: number, para: number, a: Alvo) => (para / de) * (30 + a.reps[0] + a.rir[0]) - 30;
const teto = (de: number, para: number) => para / de <= 1 + PROGRESSAO.tetoSalto + 1e-9 || para - de <= PROGRESSAO.tetoSaltoKg + 1e-9;

/** O peso novo cabe para quem fez esta 1ª série? Fora dos saltos grandes, sempre (progressao.salto-grande). */
export function pesoNovoCabe(primeira: Pick<SerieRegistrada, 'carga' | 'reps' | 'rir'>, para: Carga, a: Alvo): boolean {
  const de = primeira.carga;
  if (!saltoGrande(de, para) || de.tipo !== 'kg' || para.tipo !== 'kg') return true;
  if (primeira.reps >= PROGRESSAO.tetoReps && teto(de.kg, para.kg)) return true;
  return primeira.rir !== undefined && primeira.reps + primeira.rir >= pedeParaCaber(de.kg, para.kg, a) - 1e-9;
}

/** As repetições da 1ª série, com a menor reserva pedida, que levam ao peso novo; sem número quando o salto é grande demais. */
export function repsParaOPesoNovo(de: Carga, para: Carga, a: Alvo): number | undefined {
  if (de.tipo !== 'kg' || para.tipo !== 'kg') return undefined;
  const n = Math.max(a.reps[1], Math.ceil(pedeParaCaber(de.kg, para.kg, a) - a.rir[0] - 1e-9));
  return n <= PROGRESSAO.tetoReps ? n : teto(de.kg, para.kg) ? PROGRESSAO.tetoReps : undefined;
}

const validas = (s: SessaoExercicio) => s.series.filter((x) => x.amplitudeCompleta !== false);
/** As repetições e o RIR de todas as séries chegaram ao topo da faixa (sem olhar a carga de cada série). */
const repsNoTopo = (s: SessaoExercicio, a: Alvo) => {
  if (s.passouDaReserva || !s.series.length || !s.series.every((x) => x.amplitudeCompleta !== false && x.rir !== undefined && x.rir <= a.rir[1])) return false;
  // progressao.criterio-degrau: no peso do corpo e no elástico, a 1ª série no topo e as outras a até 2 repetições dele.
  if (s.series[0]!.carga.tipo === 'degrau') return s.series[0]!.reps >= a.reps[1] && s.series.every((x) => x.reps >= a.reps[1] - PROGRESSAO.folgaDegrau);
  return s.series.every((x) => x.reps >= a.reps[1]);
};
/**
 * Todas as séries com a carga da 1ª, ou mais (progressao.subir; decisão do Gustavo em 12/11/2026). A sessão é
 * comparada pela carga da 1ª série; antes, 20 kg × 12 seguido de duas séries de 14 kg × 12 contava como topo em 20 kg.
 */
export const cargaEmTodas = (s: SessaoExercicio) => {
  const primeira = s.series[0]?.carga;
  return !!primeira && s.series.every((x) => x.carga.tipo === primeira.tipo && valor(x.carga) >= valor(primeira) - 1e-9);
};
export const noTopo = (s: SessaoExercicio, a: Alvo) => repsNoTopo(s, a) && cargaEmTodas(s);
/**
 * O que a nota de dor da última vez pede (seguranca.dor.escala; consenso): acima de 5, a alternativa; de 3 a 5, a
 * carga reduzida (quando há uma carga de onde reduzir). Abaixo de 3, nada: devolve undefined.
 */
export function sugestaoPorDor(dor: number, carga: Carga | undefined, o: OpcoesCarga): Sugestao | undefined {
  if (dor > DOR.ajustarAte)
    return { acao: 'interromper', motivo: `Dor acima de ${DOR.ajustarAte}/10: use a alternativa e procure avaliação se continuar.`, regraId: r('seguranca.dor.escala') };
  if (dor >= DOR.ajustarDe) {
    const proxima = carga && reduzir(carga, REDUCAO.dor, o);
    return {
      acao: 'ajustar',
      ...(proxima ? { proxima } : {}),
      // Sem carga menor para usar, o texto não manda reduzir o que não dá (auditoria de 12/11/2026).
      motivo:
        carga && !proxima
          ? `Dor entre ${DOR.ajustarDe} e ${DOR.ajustarAte}/10, e não há carga menor aqui: encurte a amplitude ou desacelere; se não melhorar, troque pela alternativa.`
          : `Dor entre ${DOR.ajustarDe} e ${DOR.ajustarAte}/10: reduza a carga, encurte a amplitude ou desacelere; se não melhorar, troque pela alternativa.`,
      regraId: r('seguranca.dor.escala'),
    };
  }
  return undefined;
}

/**
 * A carga que já vem preenchida na próxima série depois de uma dor de 3 a 5 no mesmo treino (seguranca.dor.escala;
 * 31/12/2026). Sem carga menor aqui, ou fora dessa faixa, nada: devolve undefined.
 */
export const cargaDepoisDaDor = (dor: number, carga: Carga | undefined, o: OpcoesCarga): Carga | undefined =>
  carga && dor >= DOR.ajustarDe && dor <= DOR.ajustarAte ? reduzir(carga, REDUCAO.dor, o) : undefined;

/**
 * O exercício foi encerrado na última vez, por dor acima de 5 ou por um sinal de alerta (formigamento, pontada, estalo;
 * seguranca.dor.escala e seguranca.alerta.musculoesqueletico; consenso): a alternativa, nunca a mesma carga nem mais. Para
 * quem diz que está sem sintoma, a carga da volta é a mesma redução da dor de 3 a 5 (10 a 20%).
 */
export function sugestaoDepoisDeParar(dor: number, carga: Carga | undefined, o: OpcoesCarga): Sugestao {
  const maisLeve = carga && reduzir(carga, REDUCAO.dor, o);
  const base = sugestaoPorDor(dor, carga, o);
  return {
    ...(base?.acao === 'interromper'
      ? base
      : {
          acao: 'interromper' as const,
          motivo: 'Na última vez, você parou este exercício por dor ou formigamento: use a alternativa e, se continuar, procure avaliação profissional.',
          regraId: r('seguranca.alerta.musculoesqueletico'),
        }),
    ...(maisLeve ? { maisLeve } : {}),
  };
}

/**
 * Esta carga ficou pesada nas últimas sessões (a 1ª série abaixo do mínimo da faixa). Ela não volta a ser sugerida
 * dentro da janela. Sem isso, subir → voltar → subir… sem fim (auditoria, achado 3).
 */
export const falhouHaPouco = (historico: SessaoExercicio[], c: Carga, a: Alvo): boolean =>
  historico.slice(-PROGRESSAO.janelaFalha).some((x) => x.series[0] && igual(x.series[0].carga, c) && (validas(x)[0]?.reps ?? 0) < a.reps[0]);

export function sugerirProgressao(feito: SessaoExercicio[], alvo: Alvo, o: OpcoesCarga, janela: number = PROGRESSAO.janelaEstagnacaoSemNivel): Sugestao {
  const historico = semSobra(feito, alvo);
  const ultima = historico.at(-1);
  if (!ultima || !ultima.series.length)
    return { acao: 'manter', motivo: 'Registre a primeira sessão para receber sugestões.', regraId: r('progressao.manter') };
  const carga = ultima.series[0]!.carga;
  const anterior = historico.at(-2);

  // Segurança primeiro (seguranca.dor.escala)
  const porDor = sugestaoPorDor(Math.max(0, ...ultima.series.map((x) => x.dor ?? 0)), carga, o);
  if (porDor) return porDor;

  const primeira = validas(ultima)[0];
  const subiuAgora = anterior && anterior.series[0] && valor(carga) > valor(anterior.series[0].carga);

  // Salto grande demais: depois de subir, a 1ª série ficou abaixo do mínimo → volta à carga anterior
  if (subiuAgora && (!primeira || primeira.reps < alvo.reps[0]))
    return {
      acao: 'voltar',
      proxima: anterior.series[0]!.carga,
      motivo: 'A carga nova ficou pesada demais. Volte à anterior e ganhe repetições antes de tentar de novo.',
      regraId: r('progressao.salto-grande'),
    };

  // Abaixo do mínimo em 2 sessões seguidas → reduzir 5–10%
  const abaixo = (s?: SessaoExercicio) => !!s && (validas(s)[0]?.reps ?? 0) < alvo.reps[0];
  if (abaixo(ultima) && abaixo(anterior) && anterior && igual(anterior.series[0]!.carga, carga)) {
    const menor = reduzir(carga, REDUCAO.abaixoDoMinimo, o);
    // Sem carga menor para sugerir (a barra vazia, o halter mais leve), o texto não manda reduzir o que não dá.
    const haMenor = !!menor;
    return {
      acao: 'reduzir',
      proxima: haMenor ? menor : undefined,
      motivo: haMenor
        ? 'Duas sessões abaixo do mínimo da faixa: reduza um pouco a carga e reconstrua.'
        : 'Duas sessões abaixo do mínimo da faixa, e não há carga menor aqui: faça menos repetições ou use a alternativa.',
      regraId: r('progressao.reduzir'),
    };
  }

  // Uma carga que ficou pesada há pouco não volta a ser sugerida dentro da janela: antes, a escada de dificuldade.
  const escada = (c: Carga): Sugestao => ({
    acao: 'manter',
    motivo: `${textoDaCarga(c)} pesou demais há pouco. Antes de tentar de novo, siga a escada: mais repetições (até ~30), descida lenta ou pausa no alongamento.`,
    regraId: r('equipamento.escada-carga-leve'),
  });

  // O peso seguinte precisa caber (progressao.salto-grande; 28/12/2026): vale para os dois caminhos de subir. Quem ele
  // segura continua sujeito ao aviso de "sem melhora", mais abaixo.
  let segura: Sugestao | undefined;
  const cabe = (c: Carga) => {
    if (pesoNovoCabe(feito.at(-1)!.series[0]!, c, alvo)) return true;
    const n = repsParaOPesoNovo(carga, c, alvo);
    const nova = textoDaCargaSimples(c)!;
    segura = {
      acao: 'manter',
      motivo: n
        ? `Ir a ${nova} é um salto grande: antes, chegue a ${n} repetições na 1ª série, com ${alvo.rir[0]} sobrando.`
        : `Ir a ${nova} é um salto grande demais: faça mais repetições, até umas ${PROGRESSAO.tetoReps}, ou use uma versão mais difícil.`,
      regraId: r('progressao.salto-grande'),
    };
    return false;
  };

  // Carga leve demais: 1ª série passou do topo por 2+ repetições no RIR alvo → 2 incrementos, se o salto total ficar
  // em até ~10% (só dá para medir em kg); senão, 1 incremento (progressao.carga-leve, progressao.salto-grande).
  if (primeira && !ultima.passouDaReserva && primeira.reps >= alvo.reps[1] + 2 && primeira.rir !== undefined && primeira.rir <= alvo.rir[1]) {
    const um = proximaCarga(carga, 1, o);
    // Na lista de halteres, pedir 2 degraus com um só acima devolve esse um: só são "dois" se forem cargas diferentes.
    const segundo = proximaCarga(carga, 2, o);
    const dois = segundo && um && !igual(segundo, um) ? segundo : undefined;
    const prox = dois && carga.tipo === 'kg' && dois.tipo === 'kg' && (dois.kg - carga.kg) / carga.kg <= PROGRESSAO.saltoGrande + 1e-9 ? dois : um;
    if (prox && falhouHaPouco(historico, prox, alvo)) return escada(prox);
    if (prox && cabe(prox))
      return {
        acao: 'subir',
        proxima: prox,
        motivo: prox === dois ? 'A carga está leve demais para a faixa: suba dois degraus.' : 'A carga está leve demais para a faixa: suba um degrau.',
        regraId: r('progressao.carga-leve'),
      };
  }

  // Topo da faixa em 2 sessões seguidas, com a mesma carga → subir
  if (noTopo(ultima, alvo) && anterior && noTopo(anterior, alvo) && igual(anterior.series[0]!.carga, carga)) {
    const prox = proximaCarga(carga, 1, o);
    if (!prox && carga.tipo === 'ajuda')
      return {
        acao: 'subir',
        motivo: 'Topo da faixa com a menor ajuda: passe para a versão livre (barra fixa ou mergulho), sem ajuda.',
        regraId: r('progressao.incremento.assistido'),
      };
    if (!prox && carga.tipo === 'degrau' && o.depois)
      return {
        acao: 'manter',
        motivo: `Você chegou ao último degrau e ao topo da faixa: na próxima sessão, tente a ${o.depois.toLowerCase()} (em "Trocar exercício"). Se a 1ª série não chegar a ${alvo.reps[0]} repetições completas, volte a este.`,
        regraId: r('progressao.negativa-para-barra'),
      };
    if (!prox && carga.tipo === 'degrau')
      return {
        acao: 'manter',
        motivo: 'Você chegou ao último degrau deste exercício. Daqui em diante, busque mais repetições, até umas 30; acima disso, o peso do corpo rende menos.',
        regraId: r('equipamento.fim-da-escada'),
      };
    if (!prox)
      return {
        acao: 'manter',
        motivo: 'Não há carga maior disponível: siga a escada (mais repetições até ~30, unilateral, descida lenta, pausa).',
        regraId: r('equipamento.escada-carga-leve'),
      };
    if (falhouHaPouco(historico, prox, alvo)) return escada(prox);
    if (cabe(prox)) return { acao: 'subir', proxima: prox, motivo: 'Topo da faixa em todas as séries por 2 sessões: suba a carga.', regraId: r('progressao.subir') };
  }

  // Topo nas repetições, mas com alguma série mais leve que a 1ª: não sobe, e a sugestão diz o que falta.
  if (repsNoTopo(ultima, alvo) && !cargaEmTodas(ultima))
    return {
      acao: 'manter',
      motivo: `Para subir, faça todas as séries com ${textoDaCarga(carga).replace(/^./, (l) => l.toLowerCase())}: a série mais leve não conta como topo da faixa.`,
      regraId: r('progressao.subir'),
    };

  // Topo, mas sem dizer quantas sobraram: a resposta é o que falta para subir, e não uma melhora (progressao.subir)
  const respondida = { ...ultima, series: ultima.series.map((s) => ({ ...s, rir: s.rir ?? alvo.rir[0] })) };
  if (ultima.series.some((s) => s.rir === undefined) && noTopo(respondida, alvo))
    return { acao: 'manter', motivo: 'Topo da faixa. Para a carga subir, diga quantas ainda conseguiria em cada série.', regraId: r('progressao.subir') };

  // Estagnação (progressao.estagnacao): `janela` sessões seguidas, mesma carga, sem ganhar nenhuma repetição no total.
  // A janela vem do nível (4, 8 ou 16); sem nível (programa guardado antes da versão 9), 3.
  // Desde 23/11/2026 (pacote D3), o aviso não se repete a cada treino: aparece na sessão em que a janela enche e só
  // volta depois de outra janela inteira parada. No intervalo, a sugestão é a de sempre ("busque +1 repetição"), com
  // a marca `parado`, que a semana leve continua contando (deload.semana-leve).
  const parado = janelaParada(historico, historico.length - 1, janela);
  if (parado && avisaAgora(historico, janela))
    return {
      acao: 'estagnado',
      // A saída "reduza 10%" só entra quando há uma carga menor para usar.
      motivo: `${sessoesPorExtenso(janela)} sem melhora: ${(haCargaMenor(carga, o) ? ['alargue a faixa', `reduza ${porCento(PROGRESSAO.reducaoEstagnacao)}% e reconstrua`, 'semana leve', 'troque por uma variação equivalente'] : ['alargue a faixa', 'semana leve', 'troque por uma variação equivalente']).map((t, i) => `${i + 1}) ${t}`).join('; ')}.`,
      regraId: r('progressao.estagnacao'),
      parado: true,
    };

  if (segura) return { ...segura, ...(parado ? { parado: true as const } : {}) };
  return { acao: 'manter', motivo: 'Mantenha a carga e busque +1 repetição.', regraId: r('progressao.manter'), ...(parado ? { parado: true as const } : {}) };
}

/**
 * A janela que termina na sessão `fim` (índice) está parada (progressao.estagnacao): `janela` sessões com a mesma
 * carga, e nenhuma depois da 1ª com mais repetições que ela. As sessões são comparadas pelas séries que todas têm em
 * comum: o mesmo exercício com 3 séries num dia e 2 no outro não "ganha" nem "perde" repetição só por causa disso
 * (antes, o aviso piscava de um treino para o outro).
 */
function janelaParada(historico: SessaoExercicio[], fim: number, janela: number): boolean {
  if (fim + 1 < janela) return false;
  const ultimas = historico.slice(fim + 1 - janela, fim + 1);
  const carga = ultimas.at(-1)!.series[0]?.carga;
  if (!carga) return false;
  const emComum = Math.min(...ultimas.map((s) => validas(s).length));
  const repsEmComum = (s: SessaoExercicio) => validas(s).slice(0, emComum).reduce((t, x) => t + x.reps, 0);
  return ultimas.every((s) => s.series[0] && igual(s.series[0].carga, carga)) && Math.max(...ultimas.slice(1).map(repsEmComum)) <= repsEmComum(ultimas[0]!);
}

/**
 * O aviso de "sem melhora" sai nesta sessão (a última, já parada)? Sai na 1ª sessão parada e só volta `janela` sessões
 * depois do último aviso (progressao.estagnacao, pacote D3). A conta anda do começo do histórico para o fim, para o
 * aviso não piscar quando a janela alterna entre parada e não parada.
 */
function avisaAgora(historico: SessaoExercicio[], janela: number): boolean {
  let ultimoAviso = -Infinity;
  for (let i = janela - 1; i < historico.length; i++) if (i - ultimoAviso >= janela && janelaParada(historico, i, janela)) ultimoAviso = i;
  return ultimoAviso === historico.length - 1;
}

/** "Três sessões", "Quatro sessões", "Oito sessões", "Dezesseis sessões" (o começo do aviso de progressao.estagnacao). */
const sessoesPorExtenso = (n: number) => `${({ 3: 'Três', 4: 'Quatro', 8: 'Oito', 16: 'Dezesseis' } as Record<number, string>)[n] ?? String(n)} sessões`;

/** A janela do aviso de "sem melhora" para um nível (progressao.estagnacao); sem nível, a de antes. */
export const janelaDeEstagnacao = (nivel?: Nivel) => (nivel ? PROGRESSAO.janelaEstagnacao[nivel] : PROGRESSAO.janelaEstagnacaoSemNivel);

/**
 * Semana leve sugerida, manual e opcional (deload.semana-leve; pesquisa-v2/07, seção 6). Nunca é aplicada sozinha.
 * Só com sinal: ≥ 2 exercícios estagnados, "pesado demais" em 2 dos últimos 3 treinos ou dor de 3 a 5 no mesmo
 * exercício em 2 sessões seguidas. Sem o gatilho de "6–8 semanas": uma semana leve não mudou a hipertrofia (coleman2024,
 * pancar2026). Na carência (as 3 semanas depois de uma volta de pausa ou de uma semana leve), não sugere.
 */
export function sugerirSemanaLeve(sinais: { exerciciosEstagnados: number; pesadoNosUltimos3: number; dorQueSeRepete: number; carencia?: boolean; janela?: number }) {
  const motivos = [
    sinais.exerciciosEstagnados >= SEMANA_LEVE.estagnados && `${sinais.exerciciosEstagnados} exercícios sem progresso em ${sinais.janela ?? PROGRESSAO.janelaEstagnacaoSemNivel} treinos`,
    sinais.pesadoNosUltimos3 >= SEMANA_LEVE.pesadoEm && `"pesado demais" em ${sinais.pesadoNosUltimos3} dos últimos ${SEMANA_LEVE.pesadoDe} treinos`,
    sinais.dorQueSeRepete > 0 && `dor de ${SEMANA_LEVE.dorMin} a ${SEMANA_LEVE.dorMax} no mesmo exercício em 2 treinos seguidos`,
  ].filter((m): m is string => !!m);
  return {
    sugerir: motivos.length > 0 && !sinais.carencia,
    motivos,
    texto: 'Para descansar, não para crescer. Pode deixar a força um pouco mais baixa por alguns dias; o músculo não perde. Mesma frequência, cerca de metade das séries, RIR 3–4 e a mesma carga, por 7 dias.',
    regraId: r('deload.semana-leve'),
  };
}

/** Série efetiva (rir.serie-efetiva): série de trabalho com até 4 repetições de reserva. */
export const serieEfetiva = (s: SerieRegistrada) => (s.rir ?? 0) <= RIR.serieEfetivaMax && s.amplitudeCompleta !== false;
