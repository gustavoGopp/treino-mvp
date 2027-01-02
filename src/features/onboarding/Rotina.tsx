import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { GRUPOS, metaMaxima, type Grupo } from '../../domain/gerador';
import { opcoesDeDivisao } from '../../domain/gerador/divisoes';
import { NOME_GRUPO, notaDoFoco } from '../../domain/gerador/opcoes';
import { exerciciosPrevistos } from '../../domain/regras';
import { useApp } from '../app/estado';
import type { Cor } from '../app/cor';
import { Numero, numeroOu } from '../app/ui';
import { semMovimento } from '../app/palco';
import { arquivo, medidas, ondeEsta, pronta, quadro, Tela } from './Cena';
import { diasDaRotina } from '../trazer/dias';
import { Continuar, Etapa, useSubtela } from './Etapa';
import { DIAS, MINUTOS, minutosValidos, type Dia, type OpcaoMinutos } from './rotinaOpcoes';
import { RotinaEmAjustes } from './RotinaEmAjustes';

// Passo 4: dias por semana, minutos por treino e grupos prioritários, uma pergunta por tela (01/01/2027;
// docs/revisoes/abertura/README.md). Dias e minutos seguem sozinhos depois do toque, com tempo de ver a resposta na cena; na
// volta, já respondidos, aparece o "Continuar". A divisão e o objetivo são escolhidos depois, em "Ajustes".
export const Rotina = () => (useSearchParams()[0].get('de') === 'dados' ? <RotinaEmAjustes /> : <RotinaNoCadastro />);

const GRUPOS_IDS = Object.keys(GRUPOS) as Grupo[];
const COR: Record<Grupo, Cor> = { peito: 'peito', costas: 'costas', ombros: 'ombros', bracos: 'bracos', pernas: 'quad', gluteos: 'glut', abdomen: 'abd' };
const maiuscula = (t: string) => t[0]!.toUpperCase() + t.slice(1);

/** Segue sozinho depois de `ms`; outro toque recomeça a conta, e sair da tela a cancela. */
function useSeguirSozinho(seguir: () => void, ms: number) {
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const atual = useRef(seguir);
  useEffect(() => {
    atual.current = seguir;
  });
  useEffect(() => () => clearTimeout(espera.current), []);
  return (sim = true) => {
    clearTimeout(espera.current);
    if (sim) espera.current = setTimeout(() => atual.current(), ms);
  };
}

function RotinaNoCadastro() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  const [tela, abrir] = useSubtela();
  const salva = estado.rotina;
  // com o treino da pessoa, os dias já estão ditos: o cadastro segue dos minutos
  const proprio = estado.treinoProprio;
  const [dias, setDias] = useState<Dia | undefined>(proprio ? diasDaRotina(proprio.dias) : salva?.diasSemana);
  const [min, setMin] = useState(salva ? String(salva.minutosSessao) : '');
  const [prio, setPrio] = useState<Grupo[]>(salva?.prioridades ?? []);
  const minutos = numeroOu(min);
  const minOk = minutosValidos(minutos);

  if (proprio && !tela) return <Navigate to="/trazer?passo=conferir&de=cadastro" replace />;
  const podeAbrir: Record<string, boolean> = { '': true, minutos: !!dias, foco: !!dias && minOk };
  if (!podeAbrir[tela]) return <Navigate to="/comecar/rotina" replace />;

  const salvar = () => {
    const prioridades = GRUPOS_IDS.filter((g) => prio.includes(g));
    // a divisão escolhida em "Ajustes" é de um número de dias, e só fica se continua entre as oferecidas
    const divisao =
      salva?.diasSemana === dias && opcoesDeDivisao(dias!, metaMaxima(estado.nivel?.escolhido ?? 'intermediario', prioridades)).some((o) => o.id === salva?.divisao)
        ? salva?.divisao
        : undefined;
    const objetivo = salva?.objetivo;
    atualizar((s) => ({
      ...s,
      rotina: { diasSemana: dias!, ...(divisao ? { divisao } : {}), minutosSessao: minutos!, prioridades, ...(objetivo ? { objetivo } : {}) },
    }));
    navigate('/comecar/inventario');
  };

  if (tela === 'foco')
    return (
      <Etapa id="rotina" tela={tela} n={5} titulo="Priorizar algum grupo?" voltar={() => abrir('minutos')} depois={['liso-f']}>
        <Foco prio={prio} aoMudar={setPrio} />
        <Continuar aoTocar={salvar} />
      </Etapa>
    );
  if (tela === 'minutos')
    return (
      <Etapa id="rotina" tela={tela} n={4} titulo="Quantos minutos por treino?" voltar={proprio ? '/trazer?passo=conferir&de=cadastro' : () => abrir('')} depois={['claro-f', 'claro-t']}>
        <Minutos min={min} aoMudar={setMin} exercicios={(m) => exerciciosPrevistos(estado.nivel?.escolhido ?? 'intermediario', dias!, m)} aoSeguir={() => abrir('foco')} />
      </Etapa>
    );
  return (
    <Etapa id="rotina" n={3} titulo="Quantos dias por semana?" voltar={estado.nivel?.respostas.tempoContinuo === 'nunca' && !proprio ? '/comecar/nivel?passo=nivel' : '/trazer?de=cadastro'}>
      <Dias dias={dias} aoMudar={setDias} aoSeguir={() => abrir('minutos')} />
    </Etapa>
  );
}

function Dias({ dias, aoMudar, aoSeguir }: { dias: Dia | undefined; aoMudar: (d: Dia) => void; aoSeguir: () => void }) {
  const [jaTinha] = useState(dias !== undefined);
  const seguir = useSeguirSozinho(aoSeguir, 900);
  return (
    <>
      <p className="resposta" role="status">
        {dias ? `${dias} treinos por semana` : ''}
      </p>
      <div className="cena">
        <Turma acesos={dias ?? 0} />
      </div>
      <div className="numeros-grandes" role="group" aria-label="Quantos dias por semana?">
        {DIAS.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={dias === d}
            onClick={() => {
              aoMudar(d);
              seguir(!jaTinha);
            }}
          >
            <span>
              {d}
              <span className="sr"> dias</span>
            </span>
          </button>
        ))}
      </div>
      {jaTinha && <Continuar aoTocar={aoSeguir} />}
    </>
  );
}

function Minutos({ min, aoMudar, exercicios, aoSeguir }: { min: string; aoMudar: (m: string) => void; exercicios: (m: number) => number; aoSeguir: () => void }) {
  const minutos = numeroOu(min);
  const ok = minutosValidos(minutos);
  const [jaTinha] = useState(ok);
  const [opcao, setOpcao] = useState<OpcaoMinutos | undefined>(() => (min === '' ? undefined : (MINUTOS.find((m) => m === minutos) ?? 'outro')));
  const seguir = useSeguirSozinho(aoSeguir, 1300);
  const n = ok ? exercicios(minutos!) : 0;
  return (
    <>
      <p className="resposta" role="status">
        {ok ? `Cerca de ${n} exercícios por treino` : ''}
      </p>
      <div className="cena">
        <Anel cheio={ok ? Math.min(1, minutos! / 90) : 0} partes={n} />
      </div>
      <div className="numeros-grandes" role="group" aria-label="Quantos minutos por treino?">
        {MINUTOS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={opcao === m}
            onClick={() => {
              setOpcao(m);
              aoMudar(String(m));
              seguir(!jaTinha);
            }}
          >
            <span>
              {m}
              <span className="sr"> min</span>
            </span>
          </button>
        ))}
        <button
          type="button"
          className="outro"
          aria-pressed={opcao === 'outro'}
          onClick={() => {
            setOpcao('outro');
            aoMudar('');
            seguir(false);
          }}
        >
          Outro
        </button>
      </div>
      {opcao === 'outro' && <Numero rotulo="Outro: quantos minutos?" ajuda="Entre 20 e 150 minutos." valor={min} aoMudar={aoMudar} min={20} max={150} passo={5} sufixo="min" />}
      {(jaTinha || opcao === 'outro') && <Continuar aoTocar={aoSeguir} desligado={!ok} />}
    </>
  );
}

/** O corpo de frente e de costas: tocar num músculo, ou no nome dele, acende o grupo. */
function Foco({ prio, aoMudar }: { prio: Grupo[]; aoMudar: (p: Grupo[]) => void }) {
  const tocar = (g: Grupo) => aoMudar(prio.includes(g) ? prio.filter((x) => x !== g) : [...prio, g].slice(-2));
  return (
    <>
      <p className="ajuda">Opcional. Escolha até 2.</p>
      <div className="cena corpo-do-foco" aria-hidden="true">
        {(['f', 't'] as const).map((v) => (
          <div
            key={v}
            onClick={(e) => {
              const g = musculoNaFoto(e.currentTarget, e.clientX, e.clientY);
              if (g) tocar(g);
            }}
          >
            <img src={arquivo(`claro-${v}`)} alt="" />
            {GRUPOS_IDS.filter((g) => !(g === 'peito' && v === 't')).map((g) => (
              <img key={g} data-grupo={g} className={prio.includes(g) ? 'aceso' : undefined} src={arquivo(`m-${g}-${v}`)} alt="" />
            ))}
          </div>
        ))}
      </div>
      <div className="grupos-do-foco" role="group" aria-label="Priorizar algum grupo?">
        {GRUPOS_IDS.map((g) => (
          <button key={g} type="button" data-cor={COR[g]} aria-pressed={prio.includes(g)} onClick={() => tocar(g)}>
            {maiuscula(NOME_GRUPO[g])}
          </button>
        ))}
      </div>
      <p className="ajuda" role="status">
        {notaDoFoco(prio)}
      </p>
    </>
  );
}

/** Os pontos pintados de cada camada de músculo, em miniatura (80 × 150), lidos uma vez por imagem. */
const pintados = new WeakMap<HTMLImageElement, Uint8ClampedArray>();
/** O grupo sob o dedo, lido da própria foto, com folga de 40 px em volta (a foto tem 640 × 1200). */
function musculoNaFoto(foto: HTMLElement, px: number, py: number): Grupo | undefined {
  const r = foto.querySelector('img')!.getBoundingClientRect();
  const s = Math.min(r.width / 640, r.height / 1200);
  const cx = Math.floor((px - r.left - (r.width - 640 * s) / 2) / s / 8);
  const cy = Math.floor((py - r.top - (r.height - 1200 * s) / 2) / s / 8);
  let melhor: Grupo | undefined;
  let perto = Infinity;
  for (const img of foto.querySelectorAll<HTMLImageElement>('img[data-grupo]')) {
    let pontos = pintados.get(img);
    if (!pontos && img.complete && img.naturalWidth) {
      const g = Object.assign(document.createElement('canvas'), { width: 80, height: 150 }).getContext('2d');
      if (!g) continue;
      g.drawImage(img, 0, 0, 80, 150);
      pintados.set(img, (pontos = g.getImageData(0, 0, 80, 150).data));
    }
    if (!pontos) continue;
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        const [x, y, d] = [cx + dx, cy + dy, dx * dx + dy * dy];
        if (x < 0 || y < 0 || x >= 80 || y >= 150 || d >= perto || pontos[(y * 80 + x) * 4 + 3]! <= 90) continue;
        perto = d;
        melhor = img.dataset.grupo as Grupo;
      }
  }
  return melhor;
}

/** Seis pessoas, uma por dia possível: as dos dias escolhidos ficam na luz e se mexem. */
function Turma({ acesos }: { acesos: number }) {
  const luz = useRef(Array<number>(6).fill(0));
  const para = semMovimento();
  const pose = (k: number, t: number) => Math.round((para ? 0.6 : ondeEsta(t + k * 410)) * 5 * luz.current[k]!);
  return (
    <Tela
      chave={(t) => {
        luz.current = luz.current.map((z, k) => {
          const alvo = k < acesos ? 1 : 0;
          const novo = para ? alvo : z + (alvo - z) * 0.16;
          return Math.abs(alvo - novo) < 0.01 ? alvo : novo;
        });
        return `${!!pronta('elenco')} ${luz.current.map((z, k) => `${z.toFixed(2)}/${pose(k, t)}`).join()}`;
      }}
      desenhar={(g, l, a, t) => {
        const img = pronta('elenco');
        if (!img) return;
        const largura = Math.min(l * 0.7, a * 0.74);
        const altura = largura * 0.9;
        const entreFilas = Math.min(a - altura, altura * 0.8);
        const topo = (a - altura - entreFilas) * 0.6;
        // a fila de trás primeiro; as três primeiras pessoas são as da frente
        for (const k of [3, 4, 5, 0, 1, 2]) {
          const frente = k < 3;
          const escala = frente ? 1 : 0.9;
          const z = luz.current[k]!;
          const q = largura * escala;
          const x = l / 2 + ((k % 3) - 1) * l * 0.316 * escala - q / 2;
          const y = topo + (frente ? entreFilas : 0) + altura - q * 0.9;
          g.globalAlpha = 0.3 + 0.7 * z;
          g.filter = z > 0.97 ? 'none' : `brightness(${(0.25 + 0.75 * z).toFixed(2)})`;
          g.drawImage(img, pose(k, t) * 300 + 1, k * 270 + 2, 298, 266, x, y, q, q * 0.9);
        }
      }}
    />
  );
}

/** O tempo do treino enche o anel (cheio = 90 min), e cada pedaço é um exercício. */
function Anel({ cheio, partes }: { cheio: number; partes: number }) {
  const agora = useRef(0);
  const para = semMovimento();
  const quadros = medidas('ombro')[2] - 1;
  const onde = (t: number) => (para ? 0.5 : ondeEsta(t));
  return (
    <Tela
      chave={(t) => {
        const falta = cheio - agora.current;
        agora.current = para || Math.abs(falta) < 0.002 ? cheio : agora.current + falta * 0.12;
        return `${!!pronta('ombro')} ${agora.current.toFixed(3)} ${partes} ${Math.round(onde(t) * quadros)}`;
      }}
      desenhar={(g, l, a, t) => {
        const volta = Math.PI * 2;
        const lado = Math.min(l * 0.84, a * 0.97);
        const traco = lado * 0.045;
        const raio = (lado - traco) / 2;
        const [x, y] = [l / 2, a / 2];
        const arco = (de: number, ate: number, cor: string) => {
          g.strokeStyle = cor;
          g.beginPath();
          g.arc(x, y, raio, de - volta / 4, ate - volta / 4);
          g.stroke();
        };
        g.lineWidth = traco;
        arco(0, volta, 'rgba(214,240,229,.14)');
        const tudo = volta * agora.current;
        for (let i = 0; i < partes; i++) {
          const [de, ate] = [(tudo * i) / partes + 0.025, (tudo * (i + 1)) / partes - 0.025];
          if (ate > de) arco(de, ate, '#5fe3a6');
        }
        const [ql, qa] = medidas('ombro');
        const s = (lado * 0.76) / qa;
        quadro(g, 'ombro', onde(t), x - ql * s * 0.47, y - qa * s * 0.52, s);
      }}
    />
  );
}
