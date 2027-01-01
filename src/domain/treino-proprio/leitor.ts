import { FAMILIAS_DE_NOME, PALAVRAS, type Familia } from './nomes';

// Lê o treino que a pessoa já faz, escrito, colado ou ditado (docs/revisoes/trazer-o-meu-treino), e devolve os dias, os
// exercícios e as séries. Função pura, só com regras: a mesma frase dá sempre o mesmo treino, e nada sai do aparelho.
// O que fica em dúvida volta marcado, para a tela perguntar; nada é descartado em silêncio numa ficha escrita em linhas.

export type ExercicioLido = {
  /** null = não reconhecido (`naoSei`) ou ainda sem exercício no app (`nota`). */
  exId: string | null;
  /** O trecho que a pessoa escreveu. */
  dito: string;
  series: number;
  /** A pessoa não disse as séries: valem 3 até ela confirmar. */
  supos: boolean;
  reps?: [number, number];
  nota?: string;
  duvida?: string[];
  naoSei?: true;
};
export type DiaLido = { nome: string; vezes: number; exercicios: ExercicioLido[] };

const SERIES_SUPOSTAS = 3;
const DIAS = 'ABCDEFG';
const LIMITE_DO_TRECHO = 48;

const MUSCULO =
  'peitoral|peito|costas|ombros?|deltoides?|biceps|triceps|pernas?|membros (?:superiores|inferiores)|superior(?:es)?|inferior(?:es)?|bracos?|gluteos?|posterior(?:es)?|quadriceps|coxas?|panturrilhas?|abdomen|abdominal|corpo todo|full ?body|(?:leg|push|pull|upper|lower) day|push|pull|legs|upper|lower';
const DIA_DA_SEMANA = '(?:segunda|terca|quarta|quinta|sexta)(?:-| )?(?:feira)?|sabado|domingo';
const NOME_DO_DIA: Record<string, string> = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo' };
const COM_ACENTO: Record<string, string> = { abdomen: 'abdômen', biceps: 'bíceps', triceps: 'tríceps', gluteo: 'glúteo', gluteos: 'glúteos', quadriceps: 'quadríceps', bracos: 'braços', braco: 'braço' };
const NUMERO: Record<string, number> = {
  duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, vinte: 20, trinta: 30,
};

const TREINO = '(?:treinos?|ficha|dia) (?:[a-g]|[1-7])(?![a-z0-9])';
// "peito e tríceps" é cabeçalho; "tríceps na corda" e "tríceps testa" são exercícios
const MUSCULO_SOLTO = `(?:${MUSCULO})(?! (?:na|no|com|corda|testa|frances|pulley|banco|coice|barra|maquina|direta|unilateral|sentad[oa]|em pe|infra|supra|\\d))`;
const CABECALHO = new RegExp(
  `(?<![a-z0-9])(?:no |na |de |todo |toda )?(?:${TREINO}|${DIA_DA_SEMANA})(?:[\\s:,()\\-/+&]|(?:dia|de|do|e|eu|faco|treino|completas?|completos?)(?![a-z0-9])|${TREINO}|${DIA_DA_SEMANA}|${MUSCULO_SOLTO}(?![a-z]))*`,
  'g',
);
const SO_MUSCULO = new RegExp(`^[\\s*#\\-]*(?:[a-g1-7][\\s\\-:).]+)?(?:(?:${MUSCULO}|treino|dia|de|e|ou|com|\\+|,|/|&|:|-|\\(|\\)|\\*)\\s*)+$`);
const SO_LETRA = /^[\s*#-]*[a-g]\s*[:)-]?\s*$/;
// "4x10", "4 séries de 10", "4 de 10", "3x8-12", "4x até a falha"; nunca o peso. O espaço não inclui a quebra de linha:
// "3x12" no fim de uma linha e "4x10 hack" na outra são duas séries
const _ = '[^\\S\\n]*';
const SERIES = new RegExp(
  `(?<![\\d,.])(\\d{1,2})${_}(?:x|×|\\*|vezes|series?(?:${_}(?:de|com|x))?|por|de)${_}(\\d{1,2}|falha|ate a falha)?(?:${_}(?:a|-|ate|\\/|,(?=\\d))${_}\\d{1,2})*(?!${_}(?:kg|quilos|\\d))(?![a-z])`,
  'g',
);
// "15/12/10/8": uma série para cada número
const PIRAMIDE = new RegExp(`(?<![\\d,.])\\d{1,2}(?:${_}[/-]${_}\\d{1,2}){2,}(?!\\d)`, 'g');

// o que se diz antes do primeiro exercício e não é nome de nada
const CONVERSA = /(?<![a-z])(?:hoje|faco|fazer|treino|treinar|sempre|primeiro|comeco|com|mais|umas|depois|entao|que|cada|treinos|dia|dias)(?![a-z])/g;

/** Sem acento e em minúsculas, com o mesmo tamanho: a posição de cada letra é a do texto original. */
export const semAcento = (s: string): string =>
  Array.from(s, (c) => {
    const n = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return n.length === c.length ? n : c;
  }).join('');
const palavraInteira = (fonte: string, f = '') => new RegExp(`(?<![a-z0-9])(?:${fonte})(?![a-z0-9])`, f);
const FAMILIAS = FAMILIAS_DE_NOME.map((familia, ordem) => ({ ordem, familia, re: palavraInteira(familia.base, 'g') }));
const pistaEm = (p: string, t: string) => palavraInteira(p).test(t);
const unicos = <T,>(xs: T[]) => [...new Set(xs)];
const numeros = (s: string) => (s.match(/\d+/g) ?? []).map(Number);
/** A menor e a maior repetição; zero não é repetição ("4x0" fica sem, e vale a faixa do app). */
const faixa = (r: number[]): [number, number] | undefined => {
  const ditas = r.filter((n) => n > 0);
  return ditas.length ? [Math.min(...ditas), Math.max(...ditas)] : undefined;
};

/** A palavra conhecida a uma letra de distância (trocada, a mais, a menos ou invertida). */
function parecida(w: string): string {
  if (PALAVRAS.includes(w)) return w;
  const perto = (b: string) => {
    if (Math.abs(w.length - b.length) > 1) return false;
    let i = 0;
    while (i < w.length && w[i] === b[i]) i++;
    const x = w.slice(i);
    const y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  };
  return PALAVRAS.find(perto) ?? w;
}

type Trecho = { i: number; f: number };
type Serie = Trecho & { n: number; reps?: [number, number] };
type Marca = Trecho & ({ tipo: 'dia'; texto: string } | { tipo: 'ex'; familia: Familia } | { tipo: 'solto'; lido: ExercicioLido });
const cruza = (a: Trecho, b: Trecho) => a.i < b.f && a.f > b.i;

/** Números por extenso viram algarismos; pesos, tempos e barras de tabela somem. Toda troca guarda o tamanho do texto. */
function limpar(original: string) {
  const vezes: { n: number; cada: boolean }[] = [];
  const apagar = (m: string) => ' '.repeat(m.length);
  const texto = semAcento(original)
    .replace(/[–—]/g, '-')
    .replace(/[\t\r]/g, ' ')
    .replace(/(?<![a-z])[a-z]+(?![a-z])/g, (w) => (NUMERO[w] ? String(NUMERO[w]).padEnd(w.length) : w))
    .replace(/\|(\s*\d+\s*)\|(?=\s*\d)/g, ' $1x')
    .replace(/\|/g, ' ')
    // "3x na semana": quantas vezes o treino se repete
    .replace(/(\d)\s*(?:x|vezes|dias)\s*(?:na|por|p\/)\s*semana/g, (m: string, n: string, i: number, tudo: string) => {
      vezes.push({ n: Number(n), cada: /cada\s+\S*\s*$/.test(tudo.slice(0, i)) });
      return apagar(m);
    })
    .replace(/(leg(?: press)?) ?45( ?graus|º|°)?/g, (m: string, a: string) => a.padEnd(m.length))
    .replace(/\d+([.,]\d+)?\s*(kg|quilos|kilos|placas?)(?![a-z])/g, apagar)
    .replace(/\d+\s*(minutos|min|segundos|seg|s)(?![a-z])/g, apagar);
  return { texto, vezes };
}

function acharDias(t: string): Marca[] {
  const marcas: Marca[] = [...t.matchAll(CABECALHO)].map((m) => ({ tipo: 'dia', i: m.index, f: m.index + m[0].trimEnd().length, texto: m[0] }));
  let i = 0;
  for (const linha of t.split('\n')) {
    const trecho = { i, f: i + linha.length };
    i = trecho.f + 1;
    if (linha.trim() && (SO_MUSCULO.test(linha) || SO_LETRA.test(linha)) && !marcas.some((m) => cruza(m, trecho))) marcas.push({ tipo: 'dia', ...trecho, texto: linha });
  }
  return marcas;
}

function acharExercicios(t: string, dias: Marca[]): Marca[] {
  const achados = FAMILIAS.flatMap((x) => [...t.matchAll(x.re)].map((m) => ({ i: m.index, f: m.index + m[0].length, ordem: x.ordem, familia: x.familia })))
    .filter((a) => !dias.some((m) => cruza(m, a)))
    .sort((a, b) => a.i - b.i || b.f - a.f || a.ordem - b.ordem);
  const r: typeof achados = [];
  for (const a of achados) {
    const ant = r[r.length - 1];
    if (ant && a.i < ant.f) {
      if (a.f - a.i > ant.f - ant.i) r[r.length - 1] = a;
      continue;
    }
    // "panturrilha no leg press", "agachamento no hack" e "desenvolvimento militar" são um exercício só
    const meio = ant && t.slice(ant.f, a.i);
    if (
      ant &&
      meio &&
      !meio.includes('\n') &&
      /^(\s|no|na|de|em|o|a|com|sentad[oa])*$/.test(meio) &&
      (ant.familia === a.familia || /\b(no|na|de)\s*$/.test(meio) || ant.familia.opcoes.some((o) => o.pistas.length > 0 && o.pistas.every((p) => pistaEm(p, t.slice(a.i, a.f)))))
    ) {
      ant.f = a.f;
      continue;
    }
    r.push(a);
  }
  return r.map(({ i, f, familia }) => ({ tipo: 'ex', i, f, familia }));
}

function acharSeries(t: string, original: string, dias: Marca[]): Serie[] {
  const series: Serie[] = [...t.matchAll(PIRAMIDE)].map((m) => ({ i: m.index, f: m.index + m[0].length, n: numeros(m[0]).filter(Boolean).length, reps: faixa(numeros(m[0])) }));
  for (const m of t.matchAll(SERIES)) {
    const trecho = { i: m.index, f: m.index + m[0].length };
    if (dias.some((d) => cruza(d, trecho))) continue;
    const n = Number(m[1]);
    const piramide = series.find((s) => cruza(s, trecho));
    if (piramide) {
      if (trecho.i < piramide.i) Object.assign(piramide, { i: trecho.i, n });
      continue;
    }
    const reps = faixa(numeros(m[0]).slice(1));
    if (n < 1 || (!reps && /\bde\b/.test(m[0]) && !m[0].includes('serie'))) continue;
    series.push({ ...trecho, n, reps });
  }
  // o número por extenso ocupa mais que o algarismo: a série vai até o fim da palavra ("vinte")
  for (const s of series) while (t[s.f] === ' ' && /[a-z]/.test(semAcento(original[s.f] ?? ''))) s.f++;
  return series.sort((a, b) => a.i - b.i);
}

/** Numa ficha em linhas, a linha sem exercício conhecido: tenta sem o erro de digitação; se não der, vira pergunta. */
function acharSoltos(t: string, original: string, marcas: Marca[], series: Serie[]): Marca[] {
  if (t.trim().split('\n').length < 3) return [];
  const r: Marca[] = [];
  let fim = 0;
  for (const linha of t.split('\n')) {
    const trecho = { i: fim, f: fim + linha.length };
    fim = trecho.f + 1;
    // "4 séries de 10" sozinho na linha é do exercício da linha de cima
    if (series.some((s) => s.i >= trecho.i && s.f <= trecho.f && !/[a-z]{4,}/.test(t.slice(trecho.i, s.i) + t.slice(s.f, trecho.f).replace(/repeticoes|reps/, '')))) continue;
    const nome = original.slice(trecho.i, trecho.f).replace(/^[\s\-*•\d.)|]+/, '').split(/\s*(?:\d|[-:(|]\s*\d)/)[0]!.trim();
    if (marcas.some((m) => cruza(m, trecho)) || semAcento(nome).replace(/[^a-z]/g, '').length < 4 || /^\s*(exercicio|series|reps|obs|descanso|aquecimento)/.test(linha)) continue;
    // "Cada treino 3x na semana" fala do treino, não é nome de exercício
    if (!/[a-z]{3,}/.test(linha.replace(CONVERSA, ''))) continue;
    const certa = linha.replace(/[a-z]{5,}/g, parecida);
    const lido = certa === linha ? undefined : lerTreino(certa)[0]?.exercicios[0];
    const s = series.find((x) => x.i >= trecho.i && x.f <= trecho.f);
    r.push({ tipo: 'solto', ...trecho, lido: { ...(lido ?? { exId: null, naoSei: true }), dito: nome.slice(0, LIMITE_DO_TRECHO), series: s?.n ?? SERIES_SUPOSTAS, supos: !s, reps: s?.reps } });
  }
  return r;
}

function nomeDoDia(texto: string, letra: string): { nome: string; vezes: number } {
  const s = texto.replace(/[*#:()]/g, ' ');
  const semana = unicos((s.match(new RegExp(DIA_DA_SEMANA, 'g')) ?? []).map((d) => NOME_DO_DIA[d.slice(0, 3)]!));
  const musculos = unicos(s.match(new RegExp(`(?<![a-z])(?:${MUSCULO})(?![a-z])`, 'g')) ?? []).map((m) => COM_ACENTO[m] ?? m);
  const m = musculos.length > 1 ? `${musculos.slice(0, -1).join(', ')} e ${musculos[musculos.length - 1]}` : (musculos[0] ?? '');
  const id = /(?:treinos?|ficha|dia)\s+([a-g1-7])(?![a-z0-9])/.exec(s) ?? /^\s*-?\s*([a-g])(?![a-z0-9])/.exec(s);
  // dois dias da semana com músculos ("segunda e quinta: superior"): o nome é o dos músculos, feito duas vezes
  const comeco = id ? `Treino ${id[1]!.toUpperCase()}` : m && semana.length !== 1 ? '' : semana.join(' e ');
  const nome = [comeco, m].filter(Boolean).join(': ') || `Treino ${letra}`;
  return { nome: nome.charAt(0).toUpperCase() + nome.slice(1), vezes: Math.max(1, semana.length) };
}

/** O exercício que a pessoa quis dizer, pela família e pelas pistas em volta. */
function escolher(familia: Familia, trecho: string): Pick<ExercicioLido, 'exId' | 'nota' | 'duvida'> {
  const { exId, nota, duvida } = familia.opcoes.find((o) => o.pistas.every((p) => pistaEm(p, trecho)))!;
  return { exId, ...(nota && { nota }), ...(duvida && { duvida }) };
}

const primeiraQuebra = (t: string, de: number) => (t.indexOf('\n', de) < 0 ? t.length : t.indexOf('\n', de));

/** Lê o texto inteiro. Sem nenhum exercício reconhecido, devolve uma lista vazia. */
export function lerTreino(escrito: string): DiaLido[] {
  const original = escrito.normalize('NFC');
  const { texto: t, vezes } = limpar(original);
  const marcasDeDia = acharDias(t);
  const exercicios = acharExercicios(t, marcasDeDia);
  const series = acharSeries(t, original, marcasDeDia);
  const certas = [...marcasDeDia, ...exercicios];
  const marcas = [...certas, ...acharSoltos(t, original, certas, series)].sort((a, b) => a.i - b.i);
  // "4x10 supino": a série vem antes do nome no texto inteiro. Com um nome desconhecido na frente ("voo 4x10 stiff 3x12"), não
  const primeira = series[0];
  const seriesAntes =
    !!primeira &&
    exercicios.length > 0 &&
    primeira.i < Math.min(...exercicios.map((m) => m.i)) &&
    !/[a-z]{3,}/.test(t.slice(Math.max(t.lastIndexOf('\n', primeira.i) + 1, ...marcasDeDia.filter((m) => m.f <= primeira.i).map((m) => m.f)), primeira.i).replace(CONVERSA, ''));

  const dias: DiaLido[] = [];
  const usadas = new Set<Serie>();
  const abrirDia = (nome: string, n = 1) => dias.push({ nome, vezes: n, exercicios: [] });
  const proximaLetra = () => DIAS[dias.length] ?? String(dias.length + 1);

  /** No texto corrido, o que tem série e não tem exercício conhecido também vira pergunta. */
  const perguntar = (de: number, ate: number) => {
    for (const x of series) {
      if (usadas.has(x) || x.i < de || x.i >= ate) continue;
      const inicio = Math.max(de, t.lastIndexOf('\n', x.i) + 1, ...series.filter((y) => y.f <= x.i).map((y) => y.f));
      const nome = original.slice(inicio, x.i).replace(/^[\s,.:;\-)]+|[\s,.:;\-(]+$/g, '').trim();
      if (nome.length < 4 || /^(depois|mais|series|repeticoes)$/.test(semAcento(nome))) continue;
      usadas.add(x);
      dias[dias.length - 1]!.exercicios.push({ exId: null, naoSei: true, dito: nome.slice(0, LIMITE_DO_TRECHO), series: x.n, supos: false, ...(x.reps && { reps: x.reps }) });
    }
  };

  marcas.forEach((m, k) => {
    const ultimo = dias[dias.length - 1];
    if (m.tipo === 'dia') {
      const d = nomeDoDia(m.texto, proximaLetra());
      if (!ultimo || ultimo.exercicios.length) return void abrirDia(d.nome, d.vezes);
      // "Treino A" numa linha e "peito e tríceps" na outra: um cabeçalho só
      ultimo.nome = ultimo.nome.startsWith('Treino') && !d.nome.startsWith('Treino') ? `${ultimo.nome}: ${d.nome.toLowerCase()}` : d.nome;
      ultimo.vezes = Math.max(ultimo.vezes, d.vezes);
      return;
    }
    const comeco = marcas[k - 1]?.f ?? 0;
    const fim = marcas[k + 1]?.i ?? t.length;
    // sem cabeçalho nenhum, a linha em branco separa os treinos
    if (!ultimo || (!marcasDeDia.length && /\n\s*\n/.test(t.slice(comeco, m.i)))) abrirDia(`Treino ${proximaLetra()}`);
    const lista = dias[dias.length - 1]!.exercicios;
    if (m.tipo === 'solto') {
      lista.push(m.lido);
      for (const s of series) if (s.i >= m.i && s.f <= m.f) usadas.add(s);
      return;
    }
    const inicioDaLinha = t.lastIndexOf('\n', m.i) + 1;
    const livre = (s: Serie) => !usadas.has(s);
    const antes = series.find((s) => livre(s) && s.i >= Math.max(inicioDaLinha, comeco) && s.f <= m.i && !/[a-z]{3,}/.test(t.slice(s.f, m.i).replace(/series?|repeticoes|reps/g, '')));
    const depois = series.find((s) => livre(s) && s.i >= m.f && s.i < fim);
    const s = seriesAntes ? (antes ?? depois) : depois && (depois.i < primeiraQuebra(t, m.i) || !antes) ? depois : antes;
    if (s) usadas.add(s);
    if (marcas[k - 1]?.tipo === 'dia') perguntar(comeco, m.i);
    const limite = Math.min(fim, primeiraQuebra(t, m.f), series.find((x) => x.i >= m.f)?.i ?? fim);
    const trecho = { i: m.i, f: Math.max(m.f, limite) };
    lista.push({
      ...escolher(m.familia, t.slice(trecho.i, trecho.f)),
      dito: original.slice(trecho.i, trecho.f).trim().replace(/[\s,.:;\-(|]+$/, '').slice(0, LIMITE_DO_TRECHO),
      series: s?.n ?? SERIES_SUPOSTAS,
      supos: !s,
      ...(s?.reps && { reps: s.reps }),
    });
    perguntar(m.f, fim);
  });

  const comExercicio = dias.filter((d) => d.exercicios.length);
  for (const v of vezes) if (comExercicio.length === 1 || v.cada) for (const d of comExercicio) d.vezes = Math.max(1, v.n);
  return comExercicio;
}
