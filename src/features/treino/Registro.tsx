import { useEffect, useId, useRef, useState } from 'react';
import type { ExercicioPrescrito } from '../../domain/gerador';
import { cargaDepoisDaDor, valorDaCarga, type Carga, type SerieRegistrada } from '../../domain/progressao';
import { faixaPorExtenso, metaPorExtenso, numeroBr } from '../../domain/numero';
import { degrauInicial } from '../../domain/progressao/escadas';
import { calibracaoNaSessao, opcoesCarga, sugestaoDoExercicio, ultimaSerie, type OpcoesSugestao } from '../../domain/sessao';
import { repsIniciais } from '../../domain/sessao/meta';
import { cargasHalter, comHalterMaisPesado, type Inventario } from '../../domain/taxonomia/equipamentos';
import type { Estado } from '../../storage/esquema';
import { Icone } from '../app/icones';
import { FolhaDasReps, FolhaDoPeso, nomeDoDegrau, numeroDaCarga, type OpcoesDoPeso } from './Escolhas';

// O registro de uma série: dois números grandes (o peso e as repetições), que abrem a escolha com um toque, e "Fiz a série".
// "Quantas ainda conseguiria?" vem depois, no descanso (Reserva.tsx; registro.treino-feito).

/** A série preenchida e ainda não salva: fica no aparelho, para o app fechado no meio voltar igual. Sem dor. */
export type SeriePreenchida = { exId: string; /** Quantas séries dele já estavam feitas. */ feitas: number; carga?: Carga; reps: number; /** A pessoa mudou o peso: a resposta do descanso não o troca mais. */ mexida?: boolean };
/** O que está preenchido para a série que vem: o descanso mostra e deixa mudar o peso sem sair dele. */
export type Rascunho = { carga?: Carga; reps: number; mexida: boolean; mudarPeso: () => void };

/** O peso e as repetições, lado a lado. */
function Ladrilhos({ op, carga, reps, cadaLado, aoPeso, aoReps, de = '' }: { op: OpcoesDoPeso; carga: Carga | undefined; reps: number; cadaLado?: boolean; aoPeso: () => void; aoReps: () => void; /** " da queda 1". */ de?: string }) {
  const n = numeroDaCarga(carga);
  const degrau = op.registro === 'degrau';
  const texto = degrau ? nomeDoDegrau(op.degraus, carga?.tipo === 'degrau' ? carga.degrau : 0) : n === undefined ? '' : numeroBr(n);
  const unidade = op.registro === 'ajuda' ? 'kg de ajuda' : op.registro === 'anilha' ? 'kg, os dois lados' : 'kg';
  const rotulo = degrau ? `Dificuldade${de}: ${texto}` : texto ? `Carga${de}: ${texto} ${unidade}` : `Carga${de}: escolher o peso`;
  return (
    <div className="ladrilhos">
      <button type="button" className="ladrilho peso-da-serie" aria-label={rotulo} aria-haspopup="dialog" onClick={aoPeso}>
        {texto || degrau ? <span className={`valor${degrau ? ' texto' : texto.length > 3 ? ' longo' : ''}`}>{texto}</span> : <span className="valor texto">Escolher o peso</span>}
        {(degrau || texto) && <span className="unidade">{degrau ? 'Dificuldade' : unidade}</span>}
        <Icone nome="chevron-down" />
      </button>
      <button type="button" className="ladrilho reps-da-serie" aria-label={`Repetições${de}: ${reps}`} aria-haspopup="dialog" onClick={aoReps}>
        <span className="valor">{de && !reps ? '–' : reps}</span>
        <span className="unidade">{reps === 1 ? 'repetição' : 'repetições'}{cadaLado ? ' cada lado' : ''}</span>
        <Icone nome="chevron-down" />
      </button>
    </div>
  );
}

export function RegistroSerie({
  x,
  numero,
  anteriores,
  dorDaVez,
  aoFazer,
  aoRascunho,
  estado,
  inventario,
  opcoes,
  aoPesosOutros,
  travado,
  comFolha,
  guardada,
}: {
  /** A série que já estava preenchida quando o app fechou ou a pessoa saiu do exercício. */
  guardada: SeriePreenchida | undefined;
  x: ExercicioPrescrito;
  numero: number;
  /** Por 1 s depois de salvar a série do outro da dupla: o botão fica no mesmo lugar, e um toque duplo registraria esta. */
  travado?: boolean;
  /** O treino abriu outra folha ("Senti algo" fica ao alcance por cima desta): a do peso e a das repetições se fecham. */
  comFolha: boolean;
  anteriores: SerieRegistrada[];
  /** A nota de dor desde a última série: de 3 a 5, a carga já vem menor. */
  dorDaVez: number;
  aoFazer: (s: SerieRegistrada) => void;
  aoRascunho: (r: Rascunho | null) => void;
  estado: Estado;
  inventario: Inventario;
  opcoes: OpcoesSugestao;
  /** "Meus pesos são outros": grava no local o halter mais pesado que a pessoa disse ter. */
  aoPesosOutros?: (maxKg: number) => void;
}) {
  // a lista de cargas leva os pesos já registrados no exercício, aqui e nesta sessão (progressao.incremento.halteres)
  const op = opcoesCarga(x.exId, inventario, { historico: estado.historico, ...(opcoes.local ? { local: opcoes.local } : {}), daSessao: anteriores.map((y) => y.carga) });
  const cal = calibracaoNaSessao(estado.historico, x, inventario, anteriores, opcoes);
  const ultima = anteriores.at(-1) ?? ultimaSerie(estado.historico, x.exId, opcoes.local);
  const hoje = anteriores.length === 0 ? sugestaoDoExercicio(estado.historico, x, inventario, opcoes) : undefined;
  const sugerida = hoje ? (hoje.proxima ?? hoje.maisLeve) : cal.ultima?.proxima;
  // seguranca.dor.escala: com dor de 3 a 5, a carga menor já vem preenchida; se a de agora já é mais leve, ela fica
  const menor = cargaDepoisDaDor(dorDaVez, ultima?.carga, op);
  const comDor = (c: Carga | undefined) => (menor && menor.tipo === op.registro && !(c?.tipo === menor.tipo && valorDaCarga(c) <= valorDaCarga(menor)) ? menor : c);
  const cargaSemDor: Carga | undefined =
    (sugerida && sugerida.tipo === op.registro ? sugerida : undefined) ??
    (ultima && ultima.carga.tipo === op.registro ? ultima.carga : undefined) ??
    // progressao.degrau-inicial (R5d): na 1ª vez, o degrau de partida segue o nível.
    (op.registro === 'degrau' ? { tipo: 'degrau', degrau: degrauInicial(x.exId, estado.nivel?.escolhido ?? 'iniciante', inventario) } : undefined);
  // a que voltou preenchida também passa pela dor: a nota pode ter vindo depois, com o outro da dupla na tela
  const cargaInicial = comDor(guardada?.carga?.tipo === op.registro ? guardada.carga : cargaSemDor);
  const [carga, setCarga] = useState<Carga | undefined>(cargaInicial);
  // A nota dada com a série já preenchida só baixa a carga, nunca sobe a que a pessoa escolheu, e não mexe no resto. Se a
  // nota sai ("Errei a nota"), volta a carga de antes dela, a não ser que a pessoa tenha mudado o número depois.
  const antesDaDor = useRef(guardada || cargaInicial === cargaSemDor ? undefined : cargaSemDor);
  const dorVista = useRef(dorDaVez);
  useEffect(() => {
    if (dorVista.current === dorDaVez) return;
    dorVista.current = dorDaVez;
    const base = antesDaDor.current ?? carga;
    const nova = comDor(base);
    antesDaDor.current = nova === base ? undefined : base;
    setCarga(nova);
    // só a nota de dor dispara a mudança
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dorDaVez]);
  const [mexida, setMexida] = useState(!!guardada?.mexida);
  const mudarCarga = (c: Carga) => {
    antesDaDor.current = undefined;
    setMexida(true);
    setCarga(c);
  };
  const [reps, setReps] = useState<number>(() => guardada?.reps ?? (cal.calibrando ? (ultima?.reps ?? x.reps[0]) : repsIniciais(estado.historico, x, inventario, opcoes, cargaInicial, anteriores)));
  const pronto = !!carga && reps >= 0;
  // Drop set na última série (tempo.drop-set): as quedas ficam registradas, fora da progressão.
  const comQuedas = !!x.dropSet && numero === x.series;
  const [quedas, setQuedas] = useState<{ carga?: Carga; reps: number }[]>([
    { reps: 0 },
    { reps: 0 },
  ]);
  const quedasFeitas = quedas.filter((q): q is { carga: Carga; reps: number } => !!q.carga && q.reps > 0);
  const uid = useId();
  /** A folha aberta: o peso ou as repetições da série, ou os de uma queda do drop set. */
  const [aberta, setAberta] = useState<{ de: 'peso' | 'reps'; queda?: number } | null>(null);
  const fechar = () => setAberta(null);
  useEffect(() => {
    if (comFolha) setAberta(null);
  }, [comFolha]);
  // "Meus pesos são outros" (lote M1 da análise crítica): só onde a lista vem de halteres fixos, que podem ter vindo do
  // kit típico de um atalho. Halter de montar, kettlebell e caneleira saem do que a própria pessoa contou.
  const halterFixo = op.tipo === 'halter' && inventario.halteres_fixos && !inventario.anilhas_e_manoplas ? inventario.halteres_fixos : undefined;
  const pesosOutros =
    halterFixo && aoPesosOutros
      ? {
          maxAtualKg: halterFixo.maxKg,
          gravar: (maxKg: number) => {
            aoPesosOutros(maxKg);
            // a carga escolhida que saiu da lista volta a "escolha": o app não adivinha a nova
            const nova = cargasHalter(comHalterMaisPesado(inventario, maxKg));
            if (carga?.tipo === 'kg' && !nova.some((v) => Math.abs(v - carga.kg) < 1e-9)) setCarga(undefined);
          },
        }
      : undefined;

  useEffect(() => {
    aoRascunho({ carga, reps, mexida, mudarPeso: () => setAberta({ de: 'peso' }) });
  }, [carga, reps, mexida, aoRascunho]);
  useEffect(() => () => aoRascunho(null), [aoRascunho]);
  const serie = (): SerieRegistrada => ({ carga: carga!, reps, ...(comQuedas && quedasFeitas.length ? { quedas: quedasFeitas } : {}) });
  const mudarQueda = (n: number, com: Partial<{ carga: Carga; reps: number }>) => setQuedas((qs) => qs.map((y, k) => (k === n ? { ...y, ...com } : y)));
  const q = aberta?.queda === undefined ? undefined : quedas[aberta.queda]!;

  return (
    <section className="registro" aria-label={`Série ${numero}`}>
      {/* a meta de hoje numa linha só: quantas fazer e com quantas sobrando parar (o alvo de cada regra está em "Entenda o treino") */}
      <p className="meta alvo">
        {faixaPorExtenso(x.reps)} repetições{x.unilateral && ' cada lado'}, sobrando {metaPorExtenso(x.rir)}
      </p>
      <Ladrilhos op={op} carga={carga} reps={reps} cadaLado={x.unilateral} aoPeso={() => setAberta({ de: 'peso' })} aoReps={() => setAberta({ de: 'reps' })} />
      {comQuedas && (
        <fieldset className="campo quedas">
          <legend>Drop set (opcional)</legend>
          <p className="ajuda">Sem descansar, tire 20–30% da carga e faça mais repetições. Repita uma vez.</p>
          {quedas.map((y, n) => (
            <div key={n} className="queda">
              <span className="rotulo-curto">Queda {n + 1}</span>
              <Ladrilhos op={op} carga={y.carga} reps={y.reps} de={` da queda ${n + 1}`} aoPeso={() => setAberta({ de: 'peso', queda: n })} aoReps={() => setAberta({ de: 'reps', queda: n })} />
            </div>
          ))}
        </fieldset>
      )}
      {/* pacote D2 (22/11/2026): apagado por `aria-disabled`, não por `disabled`: o botão continua na ordem do foco, e o
          leitor de tela chega nele e ouve o que falta */}
      <button type="button" className="btn salvar" aria-disabled={!pronto || travado || undefined} aria-describedby={pronto ? undefined : `${uid}-falta`} onClick={() => pronto && !travado && aoFazer(serie())}>
        Fiz a série
      </button>
      {!carga && (
        <p className="falta" id={`${uid}-falta`}>
          Falta escolher a carga.
        </p>
      )}
      {aberta?.de === 'peso' &&
        (aberta.queda === undefined ? (
          <FolhaDoPeso op={op} valor={carga} aoMudar={mudarCarga} aoFechar={fechar} {...(pesosOutros ? { pesosOutros } : {})} />
        ) : (
          <FolhaDoPeso op={op} valor={q?.carga} aoMudar={(c) => mudarQueda(aberta.queda!, { carga: c })} aoFechar={fechar} />
        ))}
      {aberta?.de === 'reps' &&
        (aberta.queda === undefined ? (
          <FolhaDasReps
            valor={reps}
            aoMudar={(n) => {
              setReps(n);
            }}
            aoFechar={fechar}
          />
        ) : (
          <FolhaDasReps comZero valor={q?.reps ?? 0} aoMudar={(n) => mudarQueda(aberta.queda!, { reps: n })} aoFechar={fechar} />
        ))}
    </section>
  );
}
