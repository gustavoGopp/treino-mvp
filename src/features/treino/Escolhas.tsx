import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ESCADA_PESO_CORPO, kgNoPasso, type Carga } from '../../domain/progressao';
import { numeroBr } from '../../domain/numero';
import { PROGRESSAO } from '../../domain/regras';
import { MENOR_ANILHA_PADRAO_KG } from '../../domain/taxonomia/equipamentos';
import { Folha } from '../app/Folha';
import { Numero, numeroOu } from '../app/ui';
import { ValorPorToque } from '../onboarding/Inventario';

// As folhas de escolher o peso, a dificuldade e as repetições (o visual "Ficha de treino", parte A). Um toque no número
// abre todas as opções de uma vez, e o toque na opção já fecha. Qualquer outro valor se digita.

/** O que o exercício aceita como carga no local de hoje (domain/sessao: opcoesCarga). */
export type OpcoesDoPeso = { registro: Carga['tipo']; lista?: number[]; menorAnilhaKg?: number; passoKg?: number; baseKg?: number; degraus?: string[] };
/** "Meus pesos são outros": o halter mais pesado suposto hoje e como gravar o certo. */
export type PesosOutros = { maxAtualKg: number; gravar: (maxKg: number) => void };

/** [opinião] Os pesos comuns de um halter mais pesado, de casa à academia; qualquer outro vai em "Outro". */
const HALTER_MAIS_PESADO = [4, 5, 6, 8, 10, 12, 14, 16, 20, 30] as const;
const redondo = (n: number) => Math.round(n * 100) / 100;

/** O número da tela: na anilha, o total dos dois lados (decisão do Gustavo de 22/11/2026); no resto, o próprio quilo. */
export const numeroDaCarga = (c: Carga | undefined): number | undefined =>
  c?.tipo === 'anilha' ? redondo(2 * c.kgPorLado) : c && 'kg' in c ? c.kg : undefined;
const cargaDo = (registro: Carga['tipo'], n: number): Carga =>
  registro === 'anilha' ? { tipo: 'anilha', kgPorLado: redondo(n / 2) } : registro === 'degrau' ? { tipo: 'degrau', degrau: n } : ({ tipo: registro, kg: redondo(n) } as Carga);
export const nomeDoDegrau = (degraus: string[] | undefined, d: number) => {
  const t = (degraus ?? ESCADA_PESO_CORPO)[d] ?? '';
  return t ? t[0]!.toUpperCase() + t.slice(1) : t;
};

/**
 * Os pesos da estante: os do local (halteres, kettlebell, caneleira) ou os que dá para montar (barra, anilhas de par em
 * par, a pilha de 5 em 5). O de agora entra sempre, mesmo fora do passo (progressao.incremento.halteres).
 */
export function pesosDaEstante(o: OpcoesDoPeso, agora: number | undefined): number[] {
  let lista = o.lista ?? [];
  if (!lista.length) {
    const passo = o.registro === 'anilha' ? 2 * (o.menorAnilhaKg ?? MENOR_ANILHA_PADRAO_KG) : o.registro === 'kg' ? undefined : PROGRESSAO.passoPilhaKg;
    const ate = Math.max(agora ?? 0, passo === undefined ? (o.baseKg ?? 0) : 0) + (passo ?? o.passoKg ?? 2.5) * 30;
    lista = o.registro === 'anilha' ? [0] : [];
    for (let n = passo ?? kgNoPasso(undefined, 1, o); n <= ate; n = passo === undefined ? kgNoPasso(n, 1, o) : redondo(n + passo)) lista.push(n);
  }
  return agora === undefined || lista.some((v) => Math.abs(v - agora) < 1e-9) ? lista : [...lista, agora].sort((a, b) => a - b);
}

/** A peça da estante: cresce com o peso. Só enfeite: o número está embaixo. */
function Peso({ parte }: { parte: number }) {
  const h = 18 + parte * 30;
  return (
    <svg className="peso" viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">
      <rect x="4" y={24 - h * 0.36} width="5" height={h * 0.72} rx="2.5" />
      <rect x="10" y={24 - h / 2} width="7" height={h} rx="3" />
      <rect x="17" y="22" width="14" height="4" />
      <rect x="31" y={24 - h / 2} width="7" height={h} rx="3" />
      <rect x="39" y={24 - h * 0.36} width="5" height={h * 0.72} rx="2.5" />
    </svg>
  );
}

function Digitar({ rotulo, inicial, sufixo, vale, aoEscolher }: { rotulo: string; inicial: number | undefined; sufixo?: string; vale: (n: number) => boolean; aoEscolher: (n: number) => void }) {
  const [digitado, setDigitado] = useState(inicial === undefined ? '' : String(inicial));
  const n = numeroOu(digitado);
  const ok = n !== undefined && vale(n);
  return (
    <form
      className="form"
      onSubmit={(ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (ok) aoEscolher(n);
      }}
    >
      <Numero rotulo={rotulo} valor={digitado} aoMudar={setDigitado} min={0} {...(sufixo ? { sufixo } : {})} />
      <button type="submit" className="btn" disabled={!ok}>
        Pronto
      </button>
    </form>
  );
}

const SENTI = () => document.querySelector<HTMLElement>('.alerta-topo');
/** As folhas do treino abrem abaixo do cabeçalho: "Senti algo" continua ao alcance. */
export function FolhaDoTreino(p: { titulo: string; aoFechar: () => void; children: ReactNode; rotuloFechar?: string }) {
  return <Folha {...p} livre={SENTI} fecharAoTocarLivre={false} />;
}

export function FolhaDoPeso({ op, valor, aoMudar, aoFechar, pesosOutros }: { op: OpcoesDoPeso; valor: Carga | undefined; aoMudar: (c: Carga) => void; aoFechar: () => void; pesosOutros?: PesosOutros }) {
  const [vista, setVista] = useState<'lista' | 'digitar' | 'outros'>('lista');
  const [maisPesado, setMaisPesado] = useState('');
  const agora = numeroDaCarga(valor);
  const estante = useRef<HTMLDivElement>(null);
  // a estante abre com o peso de agora no meio; sem nenhum escolhido, com o 3º, para não sobrar um vazio à esquerda
  useLayoutEffect(() => {
    const e = estante.current;
    const b = e?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? (e?.children[2] as HTMLElement | undefined);
    if (e && b) e.scrollLeft = b.offsetLeft - e.offsetLeft - (e.clientWidth - b.clientWidth) / 2;
  }, [vista]);
  const escolher = (c: Carga) => {
    aoMudar(c);
    aoFechar();
  };
  if (op.registro === 'degrau') {
    const d = valor?.tipo === 'degrau' ? valor.degrau : 0;
    return (
      <FolhaDoTreino titulo="Qual dificuldade?" aoFechar={aoFechar}>
        <div className="pilha">
          {(op.degraus ?? ESCADA_PESO_CORPO).map((_, n) => (
            <button key={n} type="button" className="opcao-ajuste" aria-pressed={n === d} onClick={() => escolher({ tipo: 'degrau', degrau: n })}>
              <b>{nomeDoDegrau(op.degraus, n)}</b>
            </button>
          ))}
        </div>
      </FolhaDoTreino>
    );
  }
  if (vista === 'outros' && pesosOutros)
    return (
      <FolhaDoTreino titulo="Seus halteres" aoFechar={aoFechar}>
        <p>
          O app supôs halteres até {numeroBr(pesosOutros.maxAtualKg)} kg. Diga o seu mais pesado, e a lista de cargas se ajusta.
        </p>
        <ValorPorToque legenda="Qual é o seu halter mais pesado?" valores={HALTER_MAIS_PESADO} valor={maisPesado} aoMudar={setMaisPesado} />
        <button
          type="button"
          className="btn"
          disabled={!((numeroOu(maisPesado) ?? 0) > 0)}
          onClick={() => {
            pesosOutros.gravar(numeroOu(maisPesado)!);
            aoFechar();
          }}
        >
          Guardar
        </button>
        <p className="ajuda">Para dizer peso por peso, ou mudar outro equipamento, use “Meus locais”, em Meus dados. Se o programa mudar por causa disso, ele avisa depois do treino.</p>
      </FolhaDoTreino>
    );
  const pesos = pesosDaEstante(op, agora);
  const maior = pesos.at(-1) || 1;
  const ajuda = op.registro === 'ajuda';
  return (
    <FolhaDoTreino titulo={ajuda ? 'Quanta ajuda?' : 'Qual peso?'} aoFechar={aoFechar}>
      {vista === 'digitar' ? (
        <Digitar
          rotulo={ajuda ? 'Ajuda marcada na máquina' : op.registro === 'pilha' ? 'Carga marcada na máquina' : op.registro === 'anilha' ? 'Total de anilhas, somando os dois lados' : 'Carga usada'}
          inicial={agora}
          sufixo="kg"
          vale={(n) => n > 0 && n <= 1000}
          aoEscolher={(n) => escolher(cargaDo(op.registro, n))}
        />
      ) : (
        <>
          {ajuda && <p className="ajuda">Aqui é ao contrário: mais peso = mais ajuda. Para progredir, tire peso.</p>}
          {op.registro === 'anilha' && <p className="ajuda">O total das anilhas, somando os dois lados.</p>}
          <div className="estante" ref={estante} role="group" aria-label="Pesos" onFocus={(e) => e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })}>
            {pesos.map((n) => (
              <button key={n} type="button" aria-pressed={n === agora} onClick={() => escolher(cargaDo(op.registro, n))}>
                <Peso parte={n / maior} />
                <span>
                  {numeroBr(n)} <small>kg</small>
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="btn sec" onClick={() => setVista('digitar')}>
            Digitar outro peso
          </button>
          {pesosOutros && (
            <button type="button" className="link-botao" onClick={() => setVista('outros')}>
              Meus pesos são outros
            </button>
          )}
        </>
      )}
    </FolhaDoTreino>
  );
}

const ATE = 30;
export function FolhaDasReps({ valor, aoMudar, aoFechar, comZero }: { valor: number; aoMudar: (n: number) => void; aoFechar: () => void; /** Na queda do drop set, 0 é "não fiz". */ comZero?: boolean }) {
  const [digitando, setDigitando] = useState(false);
  const escolher = (n: number) => {
    aoMudar(n);
    aoFechar();
  };
  return (
    <FolhaDoTreino titulo="Quantas vezes?" aoFechar={aoFechar}>
      {digitando ? (
        <Digitar rotulo="Repetições" inicial={valor} vale={(n) => Number.isInteger(n) && n >= 0 && n <= 999} aoEscolher={escolher} />
      ) : (
        <>
          <div className="grade-de-numeros" role="group" aria-label="Repetições">
            {Array.from({ length: ATE + (comZero ? 1 : 0) }, (_, k) => k + (comZero ? 0 : 1)).map((n) => (
              <button key={n} type="button" aria-pressed={n === valor} onClick={() => escolher(n)}>
                {n}
              </button>
            ))}
          </div>
          <button type="button" className="btn sec" onClick={() => setDigitando(true)}>
            Digitar outro número
          </button>
        </>
      )}
    </FolhaDoTreino>
  );
}
