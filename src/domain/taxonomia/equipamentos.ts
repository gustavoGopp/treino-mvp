import { z } from 'zod';

// Taxonomia controlada de equipamentos (equipamento.capacidades; pesquisa-v2/08, seção 1, e 11, B.2.3): 49 ids,
// que cobrem casa, condomínio e academia completa. Um id só existe quando muda o que dá para treinar
// ou quando a foto precisa distingui-lo. Os atributos são só os que mudam a prescrição ou o registro
// da carga (seção 1.1): pesos possíveis, placas, anilhas, alturas de polia e estações.

export const ITENS = {
  estacao_polia_dupla: { nome: 'Estação de polia dupla (crossover) com altura regulável', categoria: 'polia' },
  polia_simples: { nome: 'Polia simples', categoria: 'polia' },
  barra_fixa: { nome: 'Barra fixa', categoria: 'barra' },
  banco_regulavel: { nome: 'Banco regulável (inclina)', categoria: 'banco' },
  banco_reto: { nome: 'Banco reto', categoria: 'banco' },
  halteres_fixos: { nome: 'Halteres fixos', categoria: 'halter' },
  anilhas_e_manoplas: { nome: 'Anilhas e manoplas para montar halteres', categoria: 'halter' },
  barra_longa: { nome: 'Barra longa (olímpica ou comum)', categoria: 'barra' },
  barra_w: { nome: 'Barra W', categoria: 'barra' },
  rack_de_agachamento: { nome: 'Rack ou gaiola de agachamento', categoria: 'maquina' },
  smith: { nome: 'Smith', categoria: 'maquina' },
  leg_press: { nome: 'Leg press', categoria: 'maquina' },
  cadeira_extensora: { nome: 'Cadeira extensora', categoria: 'maquina' },
  mesa_flexora: { nome: 'Mesa flexora (deitada)', categoria: 'maquina' },
  cadeira_flexora: { nome: 'Cadeira flexora (sentada)', categoria: 'maquina' },
  paralelas: { nome: 'Paralelas', categoria: 'barra' },
  acessorio_polia_corda: { nome: 'Corda para polia', categoria: 'acessorio' },
  acessorio_polia_triangulo: { nome: 'Triângulo para polia', categoria: 'acessorio' },
  acessorio_polia_barra_reta: { nome: 'Barra reta para polia', categoria: 'acessorio' },
  acessorio_polia_estribo: { nome: 'Estribo (pegador de uma mão)', categoria: 'acessorio' },
  acessorio_polia_tornozeleira: { nome: 'Tornozeleira para polia', categoria: 'acessorio' },
  elasticos: { nome: 'Elásticos (faixas ou tubos)', categoria: 'acessorio' },
  step: { nome: 'Step', categoria: 'acessorio' },
  bola_suica: { nome: 'Bola suíça', categoria: 'acessorio' },
  esteira: { nome: 'Esteira', categoria: 'cardio' },
  // Novos no R0c (pesquisa-v2/08, seção 1).
  barra_hexagonal: { nome: 'Barra hexagonal (trap bar)', categoria: 'barra' },
  kettlebell: { nome: 'Kettlebell', categoria: 'halter' },
  banco_scott: { nome: 'Banco Scott', categoria: 'banco' },
  banco_romano: { nome: 'Banco romano (hiperextensão) ou GHD', categoria: 'banco' },
  estacao_puxada: { nome: 'Puxador alto (estação de puxada)', categoria: 'polia' },
  estacao_remada: { nome: 'Remada baixa (estação)', categoria: 'polia' },
  multifuncional: { nome: 'Multifuncional (várias estações numa torre só)', categoria: 'polia' },
  supino_maquina: { nome: 'Supino na máquina ou articulado', categoria: 'maquina' },
  voador: { nome: 'Voador (peck deck)', categoria: 'maquina' },
  desenvolvimento_maquina: { nome: 'Desenvolvimento na máquina', categoria: 'maquina' },
  remada_articulada: { nome: 'Remada articulada', categoria: 'maquina' },
  graviton: { nome: 'Graviton (barra e mergulho assistidos)', categoria: 'maquina' },
  rosca_maquina: { nome: 'Máquina de rosca', categoria: 'maquina' },
  triceps_maquina: { nome: 'Máquina de tríceps', categoria: 'maquina' },
  abdominal_maquina: { nome: 'Máquina de abdominal', categoria: 'maquina' },
  hack: { nome: 'Hack ou agachamento pendular', categoria: 'maquina' },
  cadeira_abdutora_adutora: { nome: 'Cadeira abdutora e adutora (ou máquina de abdução em pé)', categoria: 'maquina' },
  gluteo_maquina: { nome: 'Glúteo na máquina', categoria: 'maquina' },
  panturrilha_em_pe_maquina: { nome: 'Panturrilha em pé (máquina)', categoria: 'maquina' },
  panturrilha_sentada_maquina: { nome: 'Panturrilha sentada (máquina)', categoria: 'maquina' },
  suspensao: { nome: 'Fitas de suspensão (TRX) ou argolas', categoria: 'acessorio' },
  // Novos no catálogo completo (pesquisa-v2/11, B.2.3; equipamento.caneleira, equipamento.mini-band, equipamento.roda-abdominal).
  caneleiras: { nome: 'Caneleiras de peso', categoria: 'halter' },
  mini_band: { nome: 'Mini-band (elástico curto em laço)', categoria: 'acessorio' },
  roda_abdominal: { nome: 'Roda abdominal', categoria: 'acessorio' },
} as const;

export type ItemId = keyof typeof ITENS;
export const ITEM_IDS = Object.keys(ITENS) as ItemId[];

const kg = z.number().positive();
const inteiro = z.number().int().positive();
/**
 * Limites de bom senso dos halteres fixos (opinião do projeto, sem fonte): passo menor que 250 g ou halter acima de
 * 200 kg é erro de digitação, e deixaria a lista de cargas sem fim. Valem no formulário, no esquema e na migração.
 */
export const HALTER = { passoMinKg: 0.25, maxKg: 200 };
const halteresFixos = z
  .object({ minKg: kg, maxKg: kg.max(HALTER.maxKg), passoKg: kg.min(HALTER.passoMinKg) })
  .refine((h) => h.minKg <= h.maxKg, 'o halter mais leve é mais pesado que o mais pesado')
  .refine((h) => h.maxKg === h.minKg || h.passoKg <= h.maxKg - h.minKg + 1e-9, 'o passo é maior que a diferença entre o mais leve e o mais pesado');
/** Máquinas e estações com torre de placas (registro em quilo; progressao.incremento.polia). O número e o peso das placas não são mais perguntados. */
const torre = z.object({ placas: inteiro.optional(), kgPorPlaca: kg.optional() }).strict();
/** Máquinas de anilha: o peso do trenó é desconhecido (progressao.incremento.maquina-anilha). */
const deAnilha = z.object({ menorAnilhaKg: kg.optional() }).strict();
const barra = z.object({ pesoBarraKg: kg.optional(), menorAnilhaKg: kg.optional() }).strict();
/** Altura da polia simples: fixa no alto, fixa embaixo ou regulável (pesquisa-v2/08, seção 1). */
export const ALTURAS_POLIA = ['alta', 'baixa', 'regulavel'] as const;
/** Estações que o multifuncional pode ter; cada "sim" vale como a máquina equivalente. */
export const ESTACOES_MULTIFUNCIONAL = ['puxador', 'remadaBaixa', 'extensora', 'flexora', 'voador', 'supino'] as const;
export type EstacaoMultifuncional = (typeof ESTACOES_MULTIFUNCIONAL)[number];

export const inventarioSchema = z
  .object({
    estacao_polia_dupla: torre.optional(),
    // Sem altura (dado antigo de polia fixa, migração 3 → 4): a tela pede a altura, e até lá a polia não abre exercício.
    polia_simples: torre.extend({ altura: z.enum(ALTURAS_POLIA).optional() }).strict().optional(),
    halteres_fixos: halteresFixos.optional(),
    anilhas_e_manoplas: z
      .object({
        manoplas: inteiro,
        manoplaKg: kg.default(2),
        // Sem nenhuma anilha, as manoplas não montam um halter (a lista de cargas teria só o peso da manopla).
        anilhas: z.array(z.object({ kg, qtd: inteiro })).min(1),
      })
      .optional(),
    banco_regulavel: z.object({ declina: z.boolean() }).optional(),
    elasticos: z.object({ intensidades: inteiro }).optional(),
    barra_longa: barra.optional(),
    barra_hexagonal: barra.optional(),
    kettlebell: z.object({ pesosKg: z.array(kg).min(1) }).strict().optional(),
    caneleiras: z.object({ pesosKg: z.array(kg).min(1) }).strict().optional(),
    mini_band: z.object({ intensidades: inteiro }).optional(),
    leg_press: deAnilha.optional(),
    hack: deAnilha.optional(),
    smith: deAnilha.optional(),
    panturrilha_sentada_maquina: deAnilha.optional(),
    estacao_puxada: torre.optional(),
    estacao_remada: torre.optional(),
    multifuncional: torre
      .extend(Object.fromEntries(ESTACOES_MULTIFUNCIONAL.map((e) => [e, z.boolean().optional()])) as Record<EstacaoMultifuncional, z.ZodOptional<z.ZodBoolean>>)
      .strict()
      .optional(),
    supino_maquina: torre.optional(),
    voador: torre.extend({ invertido: z.boolean().optional() }).strict().optional(),
    desenvolvimento_maquina: torre.optional(),
    remada_articulada: torre.optional(),
    graviton: z.object({ placas: inteiro.optional() }).strict().optional(),
    rosca_maquina: torre.optional(),
    triceps_maquina: torre.extend({ acimaDaCabeca: z.boolean().optional() }).strict().optional(),
    abdominal_maquina: torre.optional(),
    cadeira_extensora: torre.optional(),
    cadeira_flexora: torre.optional(),
    mesa_flexora: torre.optional(),
    cadeira_abdutora_adutora: torre.optional(),
    gluteo_maquina: torre.optional(),
    panturrilha_em_pe_maquina: torre.optional(),
  })
  .catchall(z.object({}).strict().optional())
  .superRefine((inv, ctx) => {
    for (const k of Object.keys(inv)) if (!(k in ITENS)) ctx.addIssue({ code: 'custom', message: `item fora da taxonomia: ${k}` });
  });

/**
 * Menor anilha padrão, em kg, para as máquinas de anilha e as barras quando a pessoa não informa.
 * [opinião] (pesquisa-v2/08, seção 1.1): a confirmar com a academia do Gustavo no T8; a pergunta é do R1.
 */
export const MENOR_ANILHA_PADRAO_KG = 2;

/** Inventário confirmado pela pessoa: só entra o que ela tem. Itens sem atributos usam {}. */
export type Inventario = z.infer<typeof inventarioSchema>;

// Capacidades: o que o inventário permite, independentemente do item exato (equipamento.capacidades).
// Os exercícios da biblioteca pedem capacidades, não itens (ex.: "polia_alta" vale para a polia dupla, a polia
// simples alta ou regulável, a estação de puxada e o puxador do multifuncional).
const tem = (i: Inventario, k: ItemId) => k in i;
const estacao = (i: Inventario, e: EstacaoMultifuncional) => !!i.multifuncional?.[e];
const alturaSimples = (i: Inventario) => i.polia_simples?.altura;
export const CAPACIDADES = {
  halteres: (i: Inventario) => !!i.halteres_fixos || !!i.anilhas_e_manoplas,
  kettlebell: (i: Inventario) => !!i.kettlebell,
  polia: (i: Inventario) => !!i.estacao_polia_dupla || !!i.polia_simples,
  polia_dupla: (i: Inventario) => !!i.estacao_polia_dupla,
  polia_alta: (i: Inventario) =>
    !!i.estacao_polia_dupla || alturaSimples(i) === 'alta' || alturaSimples(i) === 'regulavel' || tem(i, 'estacao_puxada') || estacao(i, 'puxador'),
  polia_baixa: (i: Inventario) =>
    !!i.estacao_polia_dupla || alturaSimples(i) === 'baixa' || alturaSimples(i) === 'regulavel' || tem(i, 'estacao_remada') || estacao(i, 'remadaBaixa'),
  puxador: (i: Inventario) => tem(i, 'estacao_puxada') || estacao(i, 'puxador'),
  remada_estacao: (i: Inventario) => tem(i, 'estacao_remada') || estacao(i, 'remadaBaixa'),
  corda: (i: Inventario) => tem(i, 'acessorio_polia_corda'),
  triangulo: (i: Inventario) => tem(i, 'acessorio_polia_triangulo'),
  barra_reta_polia: (i: Inventario) => tem(i, 'acessorio_polia_barra_reta'),
  estribo: (i: Inventario) => tem(i, 'acessorio_polia_estribo') || !!i.estacao_polia_dupla,
  tornozeleira: (i: Inventario) => tem(i, 'acessorio_polia_tornozeleira'),
  banco: (i: Inventario) => tem(i, 'banco_reto') || tem(i, 'banco_regulavel'),
  banco_inclinavel: (i: Inventario) => tem(i, 'banco_regulavel'),
  banco_declinavel: (i: Inventario) => !!i.banco_regulavel?.declina,
  banco_scott: (i: Inventario) => tem(i, 'banco_scott'),
  banco_romano: (i: Inventario) => tem(i, 'banco_romano'),
  barra_fixa: (i: Inventario) => tem(i, 'barra_fixa'),
  barra_longa: (i: Inventario) => tem(i, 'barra_longa'),
  barra_w: (i: Inventario) => tem(i, 'barra_w'),
  barra_hexagonal: (i: Inventario) => tem(i, 'barra_hexagonal'),
  rack: (i: Inventario) => tem(i, 'rack_de_agachamento'),
  smith: (i: Inventario) => tem(i, 'smith'),
  barra_baixa: (i: Inventario) => tem(i, 'rack_de_agachamento') || tem(i, 'smith'),
  leg_press: (i: Inventario) => tem(i, 'leg_press'),
  hack: (i: Inventario) => tem(i, 'hack'),
  cadeira_extensora: (i: Inventario) => tem(i, 'cadeira_extensora') || estacao(i, 'extensora'),
  mesa_flexora: (i: Inventario) => tem(i, 'mesa_flexora'),
  cadeira_flexora: (i: Inventario) => tem(i, 'cadeira_flexora') || estacao(i, 'flexora'),
  abdutora: (i: Inventario) => tem(i, 'cadeira_abdutora_adutora'),
  adutora: (i: Inventario) => tem(i, 'cadeira_abdutora_adutora'),
  gluteo_maquina: (i: Inventario) => tem(i, 'gluteo_maquina'),
  panturrilha_em_pe: (i: Inventario) => tem(i, 'panturrilha_em_pe_maquina'),
  panturrilha_sentada: (i: Inventario) => tem(i, 'panturrilha_sentada_maquina'),
  supino_maquina: (i: Inventario) => tem(i, 'supino_maquina') || estacao(i, 'supino'),
  voador: (i: Inventario) => tem(i, 'voador') || estacao(i, 'voador'),
  voador_invertido: (i: Inventario) => !!i.voador?.invertido,
  desenvolvimento_maquina: (i: Inventario) => tem(i, 'desenvolvimento_maquina'),
  remada_articulada: (i: Inventario) => tem(i, 'remada_articulada'),
  graviton: (i: Inventario) => tem(i, 'graviton'),
  rosca_maquina: (i: Inventario) => tem(i, 'rosca_maquina'),
  triceps_maquina: (i: Inventario) => tem(i, 'triceps_maquina'),
  /** Máquina de tríceps com o braço acima da cabeça: vale na função "tríceps acima da cabeça" (08, seção 2). */
  triceps_maquina_acima: (i: Inventario) => !!i.triceps_maquina?.acimaDaCabeca,
  abdominal_maquina: (i: Inventario) => tem(i, 'abdominal_maquina'),
  paralelas: (i: Inventario) => tem(i, 'paralelas'),
  suspensao: (i: Inventario) => tem(i, 'suspensao'),
  elastico: (i: Inventario) => !!i.elasticos,
  step: (i: Inventario) => tem(i, 'step'),
  bola_suica: (i: Inventario) => tem(i, 'bola_suica'),
  caneleiras: (i: Inventario) => !!i.caneleiras,
  mini_band: (i: Inventario) => !!i.mini_band,
  roda_abdominal: (i: Inventario) => tem(i, 'roda_abdominal'),
  apoio: () => true, // parede, porta, cadeira: sempre existe
} as const;

export type Capacidade = keyof typeof CAPACIDADES;

/**
 * Nome de cada capacidade para o motivo de uma troca de local (local.treino-do-dia): "aqui não tem polia alta".
 * Começa em minúscula e vem com o artigo quando soa melhor na frase.
 */
export const NOME_CAPACIDADE: Record<Capacidade, string> = {
  halteres: 'halteres',
  kettlebell: 'kettlebell',
  polia: 'polia',
  polia_dupla: 'polia dupla',
  polia_alta: 'polia alta',
  polia_baixa: 'polia baixa',
  puxador: 'puxador alto',
  remada_estacao: 'estação de remada baixa',
  corda: 'corda para polia',
  triangulo: 'triângulo para polia',
  barra_reta_polia: 'barra reta para polia',
  estribo: 'estribo para polia',
  tornozeleira: 'tornozeleira para polia',
  banco: 'banco',
  banco_inclinavel: 'banco que inclina',
  banco_declinavel: 'banco que declina',
  banco_scott: 'banco Scott',
  banco_romano: 'banco romano',
  barra_fixa: 'barra fixa',
  barra_longa: 'barra longa',
  barra_w: 'barra W',
  barra_hexagonal: 'barra hexagonal',
  rack: 'rack de agachamento',
  smith: 'smith',
  barra_baixa: 'rack ou smith',
  leg_press: 'leg press',
  hack: 'hack',
  cadeira_extensora: 'cadeira extensora',
  mesa_flexora: 'mesa flexora',
  cadeira_flexora: 'cadeira flexora',
  abdutora: 'cadeira abdutora',
  adutora: 'cadeira adutora',
  gluteo_maquina: 'máquina de glúteo',
  panturrilha_em_pe: 'máquina de panturrilha em pé',
  panturrilha_sentada: 'máquina de panturrilha sentada',
  supino_maquina: 'supino na máquina',
  voador: 'voador',
  voador_invertido: 'voador que inverte',
  desenvolvimento_maquina: 'máquina de desenvolvimento',
  remada_articulada: 'remada articulada',
  graviton: 'graviton',
  rosca_maquina: 'máquina de rosca',
  triceps_maquina: 'máquina de tríceps',
  triceps_maquina_acima: 'máquina de tríceps acima da cabeça',
  abdominal_maquina: 'máquina de abdominal',
  paralelas: 'paralelas',
  suspensao: 'suspensão',
  elastico: 'elásticos',
  step: 'step',
  bola_suica: 'bola suíça',
  caneleiras: 'caneleiras de peso',
  mini_band: 'mini-band',
  roda_abdominal: 'roda abdominal',
  apoio: 'apoio',
};
export const capacidades = (inv: Inventario) =>
  new Set((Object.keys(CAPACIDADES) as Capacidade[]).filter((c) => CAPACIDADES[c](inv)));

/**
 * Acerta um inventário guardado antes de o esquema recusar estes casos (auditoria de 12/11/2026). Só o que dá para
 * corrigir sem inventar: mínimo e máximo dos halteres trocados voltam à ordem; o passo fica entre o mínimo aceito e a
 * diferença entre o mais leve e o mais pesado; o halter acima do limite fica no limite; manoplas sem nenhuma anilha
 * saem (não montam um halter). O que já está certo volta o mesmo objeto; o que tem outro formato fica como está.
 */
export function sanarInventario<T extends Record<string, unknown>>(inv: T): T {
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const saida: Record<string, unknown> = { ...inv };
  let mudou = false;
  const h = inv.halteres_fixos as { minKg?: unknown; maxKg?: unknown; passoKg?: unknown } | undefined;
  if (h && num(h.minKg) && num(h.maxKg) && num(h.passoKg)) {
    const minKg = Math.min(h.minKg, h.maxKg, HALTER.maxKg);
    const maxKg = Math.min(Math.max(h.minKg, h.maxKg), HALTER.maxKg);
    const passoKg = Math.max(HALTER.passoMinKg, maxKg > minKg ? Math.min(h.passoKg, arred(maxKg - minKg)) : h.passoKg);
    if (minKg !== h.minKg || maxKg !== h.maxKg || passoKg !== h.passoKg) {
      saida.halteres_fixos = { ...h, minKg, maxKg, passoKg };
      mudou = true;
    }
  }
  const m = inv.anilhas_e_manoplas as { anilhas?: unknown } | undefined;
  if (m && Array.isArray(m.anilhas) && m.anilhas.length === 0) {
    delete saida.anilhas_e_manoplas;
    mudou = true;
  }
  return mudou ? (saida as T) : inv;
}

/**
 * Cargas possíveis por halter (kg), em ordem crescente: pares fixos + montagens com as anilhas
 * (cada halter recebe o mesmo conjunto de anilhas dos dois lados; 2 halteres = 4 lados).
 */
export function cargasHalter(inv: Inventario): number[] {
  const cargas = new Set<number>();
  const f = inv.halteres_fixos;
  if (f) for (let k = f.minKg; k <= f.maxKg + 1e-9; k += f.passoKg) cargas.add(arred(k));
  const m = inv.anilhas_e_manoplas;
  if (m && m.manoplas >= 1) {
    const lados = m.manoplas >= 2 ? 4 : 2; // com 1 manopla, monta-se 1 halter (unilateral)
    let somas = new Set([0]);
    for (const a of m.anilhas) {
      const porLado = Math.floor(a.qtd / lados);
      const novas = new Set<number>();
      for (const s of somas) for (let n = 0; n <= porLado; n++) novas.add(arred(s + n * a.kg));
      somas = novas;
    }
    for (const s of somas) cargas.add(arred(m.manoplaKg + 2 * s));
  }
  return [...cargas].sort((a, b) => a - b);
}

export const cargaMaxHalter = (inv: Inventario) => cargasHalter(inv).at(-1) ?? 0;

/**
 * "Meus pesos são outros" (lote M1 da análise crítica, 19/11/2026): a pessoa diz, uma vez, qual é o halter mais pesado
 * que tem, e os halteres fixos do local passam a terminar nele. O passo fica como estava; o mais leve é realinhado para
 * a escada de cargas terminar exatamente no peso dito (com 2 a 10 kg de 2 em 2 e a resposta "5 kg", fica 3 e 5: sem
 * isso o 5, que é o único peso que a pessoa garantiu ter, ficaria fora da lista). Quem quer dizer peso por peso usa
 * "Meus locais". Sem halteres fixos no inventário, nada muda.
 */
export function comHalterMaisPesado(inv: Inventario, maxKg: number): Inventario {
  const h = inv.halteres_fixos;
  if (!h || !Number.isFinite(maxKg) || maxKg <= 0) return inv;
  const max = Math.min(arred(maxKg), HALTER.maxKg);
  const degraus = max > h.minKg ? Math.floor((max - h.minKg + 1e-9) / h.passoKg) : 0;
  const minKg = arred(max - degraus * h.passoKg);
  return sanarInventario({ ...inv, halteres_fixos: { ...h, minKg, maxKg: max } });
}

/** Pesos de kettlebell (kg), em ordem crescente e sem repetição (progressao.incremento.halteres). */
export const cargasKettlebell = (inv: Inventario): number[] => [...new Set((inv.kettlebell?.pesosKg ?? []).map(arred))].sort((a, b) => a - b);

/** Pesos de caneleira (kg, de cada uma), em ordem crescente e sem repetição (equipamento.caneleira). */
export const cargasCaneleiras = (inv: Inventario): number[] => [...new Set((inv.caneleiras?.pesosKg ?? []).map(arred))].sort((a, b) => a - b);

const arred = (x: number) => Math.round(x * 100) / 100;
