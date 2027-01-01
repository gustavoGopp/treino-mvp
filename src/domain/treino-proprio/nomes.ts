// Os nomes que as pessoas usam para os exercícios, escritos ou ditados, e o exercício da biblioteca que cada um quer dizer
// (docs/revisoes/trazer-o-meu-treino). São dados: expressões sem acento e em minúsculas, como o leitor deixa o texto.

/** Uma leitura do nome: as pistas que precisam aparecer (vazio = qualquer), o exercício e, se não é o mesmo, a diferença. */
export type Opcao = {
  pistas: string[];
  /** null = o app ainda não tem; fica anotado, fora da conta. */
  exId: string | null;
  /** O nome que a pessoa disse, quando o exercício da biblioteca é só o mais parecido (ou não existe). */
  nota?: string;
  /** O nome sozinho não basta: as opções para a pessoa escolher. A primeira é a mais comum. */
  duvida?: string[];
};
/** A palavra que identifica a família e as leituras dela, da mais específica à mais geral. */
export type Familia = { base: string; opcoes: Opcao[] };

export const FAMILIAS_DE_NOME: Familia[] = [
  {
    base: 'panturrilhas?|gemeos|gastrocnemio|soleo|elevacao de (panturrilhas?|calcanhar(es)?)',
    opcoes: [
      { pistas: ['leg'], exId: 'panturrilha-leg-press' },
      { pistas: ['sentad[oa]|banco|burrinho|soleo'], exId: 'panturrilha-sentada' },
      { pistas: ['degrau|step|livre'], exId: 'panturrilha-bilateral-step' },
      { pistas: [], exId: 'panturrilha-em-pe-maquina' },
    ],
  },
  {
    base: 'supino|bench press',
    opcoes: [
      { pistas: ['inclinad[oa]', 'halter(es)?|dumbbell|hbl'], exId: 'supino-inclinado' },
      { pistas: ['inclinad[oa]', 'polia|cabo|cross|pulley|corda'], exId: 'supino-inclinado-polia' },
      { pistas: ['inclinad[oa]'], exId: 'supino-inclinado', nota: 'inclinado' },
      { pistas: ['declinad[oa]'], exId: 'supino-barra', nota: 'declinado' },
      { pistas: ['fechad[oa]'], exId: 'flexao-fechada', nota: 'fechado' },
      { pistas: ['smith|guiad[oa]'], exId: 'supino-smith' },
      { pistas: ['halter(es)?|dumbbell|hbl'], exId: 'supino-reto' },
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'supino-polia' },
      { pistas: ['maquina|articulad[oa]|aparelho|sentado|vertical'], exId: 'supino-maquina' },
      { pistas: ['barra'], exId: 'supino-barra' },
      { pistas: [], exId: 'supino-barra', duvida: ['supino-barra', 'supino-reto', 'supino-maquina', 'supino-smith'] },
    ],
  },
  {
    base: 'crucifixo invers[oa]|crucifixo invertido|voador invers[oa]|voador invertido|peck deck invertido|posterior de ombro|deltoide posterior|ombro posterior',
    opcoes: [
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'crucifixo-invertido-polia' },
      { pistas: ['halter(es)?|dumbbell|hbl|curvado'], exId: 'crucifixo-invertido-curvado' },
      { pistas: [], exId: 'voador-invertido' },
    ],
  },
  {
    base: 'face pull|facepull',
    opcoes: [
      { pistas: [], exId: 'face-pull' },
    ],
  },
  {
    base: 'voador|peck deck|peckdeck|pec deck',
    opcoes: [
      { pistas: [], exId: 'voador' },
    ],
  },
  {
    base: 'cross ?over|crossover',
    opcoes: [
      { pistas: ['baix[oa]|baixo para cima'], exId: 'crucifixo-polia-baixo' },
      { pistas: [], exId: 'crucifixo-polia' },
    ],
  },
  {
    base: 'crucifixo|fly',
    opcoes: [
      { pistas: ['inclinad[oa]'], exId: 'crucifixo-inclinado-halteres' },
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'crucifixo-polia' },
      { pistas: ['maquina|articulad[oa]|aparelho'], exId: 'voador' },
      { pistas: [], exId: 'crucifixo-halteres' },
    ],
  },
  {
    base: 'barra fixa|pull ?up|chin ?up',
    opcoes: [
      { pistas: ['graviton|assistid[oa]'], exId: 'barra-fixa-graviton' },
      { pistas: ['supinad[oa]'], exId: 'barra-fixa-supinada' },
      { pistas: [], exId: 'barra-fixa' },
    ],
  },
  {
    base: 'graviton',
    opcoes: [
      { pistas: ['triceps|paralela|mergulho'], exId: 'mergulho-graviton' },
      { pistas: [], exId: 'barra-fixa-graviton' },
    ],
  },
  {
    base: 'pull ?down|pulldown|puxada|puxador|pulley (pela )?(frente|costas|alto)|pulley frontal|lat pull',
    opcoes: [
      { pistas: ['unilateral|um braco|uma mao|cada braco'], exId: 'puxada-unilateral' },
      { pistas: ['braco estendido|bracos estendidos|reta'], exId: 'puxada-barra-reta' },
      { pistas: [], exId: 'puxada-frente' },
    ],
  },
  {
    base: 'remada alta',
    opcoes: [
      { pistas: [], exId: null, nota: 'remada alta' },
    ],
  },
  {
    base: 'remada|cavalinho|serrote',
    opcoes: [
      { pistas: ['cavalinho'], exId: 'remada-barra', nota: 'cavalinho' },
      { pistas: ['serrote'], exId: 'remada-unilateral-halter' },
      { pistas: ['unilateral|um braco|uma mao|cada braco', 'polia|cabo|cross|pulley|corda'], exId: 'remada-unilateral-polia' },
      { pistas: ['unilateral|um braco|uma mao|cada braco'], exId: 'remada-unilateral-halter' },
      { pistas: ['curvada', 'halter(es)?|dumbbell|hbl'], exId: 'remada-curvada-halteres' },
      { pistas: ['curvada'], exId: 'remada-barra' },
      { pistas: ['baixa|sentad[oa]|triangulo|pulley|polia|cabo'], exId: 'remada-baixa-estacao' },
      { pistas: ['maquina|articulad[oa]|aparelho'], exId: 'remada-articulada' },
      { pistas: ['apoiad[oa]'], exId: 'remada-apoiada' },
      { pistas: ['barra'], exId: 'remada-barra' },
      { pistas: ['halter(es)?|dumbbell|hbl'], exId: 'remada-unilateral-halter' },
      { pistas: [], exId: 'remada-baixa-estacao', duvida: ['remada-baixa-estacao', 'remada-barra', 'remada-unilateral-halter', 'remada-articulada'] },
    ],
  },
  {
    base: 'desenvolvimento|militar|arnold|shoulder press',
    opcoes: [
      { pistas: ['maquina|articulad[oa]|aparelho'], exId: 'desenvolvimento-maquina' },
      { pistas: ['barra'], exId: 'desenvolvimento-barra' },
      { pistas: ['arnold'], exId: 'desenvolvimento', nota: 'Arnold' },
      { pistas: [], exId: 'desenvolvimento' },
    ],
  },
  {
    base: 'elevac(ao|oes) frontal',
    opcoes: [
      { pistas: [], exId: null, nota: 'elevação frontal' },
    ],
  },
  {
    base: 'elevac(ao|oes) (pelvica|de quadril|do quadril)|hip ?thrust',
    opcoes: [
      { pistas: [], exId: 'hip-thrust' },
    ],
  },
  {
    base: 'elevac(ao|oes) (de |das )?(pernas?|joelhos?)|infra',
    opcoes: [
      { pistas: ['paralela'], exId: 'elevacao-joelhos-paralelas' },
      { pistas: ['barra|suspens'], exId: 'elevacao-joelhos' },
      { pistas: [], exId: 'abdominal-invertido' },
    ],
  },
  {
    base: 'elevac(ao|oes) laterais|elevac(ao|oes) lateral|lateral raise',
    opcoes: [
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'elevacao-lateral' },
      { pistas: [], exId: 'elevacao-halteres' },
    ],
  },
  {
    base: 'encolhimento',
    opcoes: [
      { pistas: [], exId: null, nota: 'encolhimento' },
    ],
  },
  {
    base: 'pull ?over',
    opcoes: [
      { pistas: [], exId: null, nota: 'pullover' },
    ],
  },
  {
    base: 'rosca punho|rosca inversa|antebraco',
    opcoes: [
      { pistas: [], exId: null, nota: 'antebraço' },
    ],
  },
  {
    base: 'rosca|biceps',
    opcoes: [
      { pistas: ['scott'], exId: 'rosca-scott' },
      { pistas: ['martelo'], exId: 'rosca-martelo' },
      { pistas: ['concentrada'], exId: 'rosca-concentrada' },
      { pistas: ['inclinad[oa]'], exId: 'rosca-inclinada' },
      { pistas: ['maquina|articulad[oa]|aparelho'], exId: 'rosca-maquina' },
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'rosca-polia' },
      { pistas: ['alternada|halter(es)?|dumbbell|hbl'], exId: 'rosca-alternada' },
      { pistas: ['direta|barra|w'], exId: 'rosca-barra-w' },
      { pistas: [], exId: 'rosca-barra-w', duvida: ['rosca-barra-w', 'rosca-alternada', 'rosca-polia', 'rosca-maquina'] },
    ],
  },
  {
    base: 'mergulho|paralelas?|dips',
    opcoes: [
      { pistas: ['banco'], exId: 'mergulho', nota: 'mergulho no banco' },
      { pistas: [], exId: 'mergulho' },
    ],
  },
  {
    base: 'triceps|testa',
    opcoes: [
      { pistas: ['frances|acima da cabeca', 'polia|cabo|cross|pulley|corda'], exId: 'triceps-frances' },
      { pistas: ['frances|acima da cabeca'], exId: 'triceps-frances-halter' },
      { pistas: ['testa'], exId: 'triceps-testa-halteres' },
      { pistas: ['corda'], exId: 'triceps-corda' },
      { pistas: ['banco'], exId: 'mergulho', nota: 'tríceps no banco' },
      { pistas: ['coice'], exId: null, nota: 'coice de tríceps' },
      { pistas: ['maquina|articulad[oa]|aparelho'], exId: 'triceps-maquina' },
      { pistas: ['barra|pulley|polia|cabo'], exId: 'triceps-barra-reta' },
      { pistas: [], exId: 'triceps-corda', duvida: ['triceps-corda', 'triceps-barra-reta', 'triceps-testa-halteres', 'triceps-frances-halter'] },
    ],
  },
  {
    base: 'leg press|leg ?45|leg horizontal|leg',
    opcoes: [
      { pistas: [], exId: 'leg-press' },
    ],
  },
  {
    base: 'hack',
    opcoes: [
      { pistas: [], exId: 'hack' },
    ],
  },
  {
    base: 'bulgaro',
    opcoes: [
      { pistas: [], exId: 'bulgaro' },
    ],
  },
  {
    base: 'agachamento|agacho|agacha|squat',
    opcoes: [
      { pistas: ['bulgaro'], exId: 'bulgaro' },
      { pistas: ['hack'], exId: 'hack' },
      { pistas: ['smith|guiad[oa]'], exId: 'agachamento-smith' },
      { pistas: ['goblet|taca'], exId: 'goblet' },
      { pistas: ['sumo'], exId: 'goblet', nota: 'sumô' },
      { pistas: ['frontal'], exId: 'agachamento-barra', nota: 'frontal' },
      { pistas: ['halter(es)?|dumbbell|hbl'], exId: 'agachamento-halteres' },
      { pistas: ['sem peso|peso do corpo'], exId: 'agachamento-peso-corpo' },
      { pistas: [], exId: 'agachamento-barra' },
    ],
  },
  {
    base: 'afundo|avanco|passadas?|lunge',
    opcoes: [
      { pistas: [], exId: 'afundo' },
    ],
  },
  {
    base: '(cadeira |mesa )?extensora|extensao de (pernas?|joelhos?)',
    opcoes: [
      { pistas: [], exId: 'cadeira-extensora' },
    ],
  },
  {
    base: '(cadeira |mesa )?flexora|flexao de (pernas?|joelhos?)',
    opcoes: [
      { pistas: ['mesa|deitad[oa]'], exId: 'mesa-flexora' },
      { pistas: [], exId: 'cadeira-flexora' },
    ],
  },
  {
    base: 'stiff|romeno|rdl',
    opcoes: [
      { pistas: ['unilateral|um braco|uma mao|cada braco'], exId: 'stiff-unilateral' },
      { pistas: ['barra'], exId: 'terra-romeno-barra' },
      { pistas: [], exId: 'stiff' },
    ],
  },
  {
    base: '(levantamento )?terra|deadlift',
    opcoes: [
      { pistas: ['romeno'], exId: 'terra-romeno-barra' },
      { pistas: [], exId: 'terra-hexagonal', nota: 'terra com barra reta' },
    ],
  },
  {
    base: 'hiperextensao|extensao lombar|lombar|banco romano',
    opcoes: [
      { pistas: [], exId: 'hiperextensao' },
    ],
  },
  {
    base: '(cadeira )?abdutora|abducao',
    opcoes: [
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'abducao-polia' },
      { pistas: ['elastico|mini ?band'], exId: 'abducao-mini-band' },
      { pistas: [], exId: 'abducao-maquina' },
    ],
  },
  {
    base: '(cadeira )?adutora|aducao',
    opcoes: [
      { pistas: [], exId: 'aducao-maquina' },
    ],
  },
  {
    base: 'coice|gluteos? (na |no |em |de |4 |quatro )+\\w+',
    opcoes: [
      { pistas: ['caneleira|apoios'], exId: 'coice-caneleira' },
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'coice-polia' },
      { pistas: [], exId: 'coice-maquina' },
    ],
  },
  {
    base: 'ponte',
    opcoes: [
      { pistas: ['halter(es)?|dumbbell|hbl'], exId: 'ponte-gluteo-halter' },
      { pistas: [], exId: 'ponte-gluteo' },
    ],
  },
  {
    base: 'flex(ao|oes)( de bracos?)?|push ?up',
    opcoes: [
      { pistas: [], exId: 'flexao' },
    ],
  },
  {
    base: 'roda abdominal',
    opcoes: [
      { pistas: [], exId: 'roda-abdominal' },
    ],
  },
  {
    base: 'prancha',
    opcoes: [
      { pistas: [], exId: null, nota: 'prancha' },
    ],
  },
  {
    base: 'abdominal|abdominais|abdomen|crunch|supra',
    opcoes: [
      { pistas: ['infra'], exId: 'abdominal-invertido' },
      { pistas: ['polia|cabo|cross|pulley|corda'], exId: 'abdominal-polia' },
      { pistas: ['maquina|articulad[oa]|aparelho'], exId: 'abdominal-maquina' },
      { pistas: ['declinad[oa]'], exId: 'abdominal-declinado' },
      { pistas: ['bola'], exId: 'abdominal-bola' },
      { pistas: [], exId: 'abdominal-chao' },
    ],
  },
  {
    base: 'esteira|bicicleta|bike|corrida|eliptico|escada|cardio|aerobico|caminhada',
    opcoes: [
      { pistas: [], exId: null, nota: 'cardio' },
    ],
  },
];

/** As palavras conferidas quando uma linha não é reconhecida: acerta o erro de digitação de uma letra. */
export const PALAVRAS = 'supino inclinado declinado crucifixo voador puxada puxador pulley remada curvada cavalinho serrote desenvolvimento militar elevacao lateral frontal pelvica rosca direta alternada martelo concentrada triceps testa frances corda mergulho agachamento bulgaro afundo avanco passada extensora flexora stiff romeno terra abdutora adutora panturrilha gemeos abdominal prancha maquina halter halteres barra graviton hiperextensao flexao encolhimento'.split(' ');
