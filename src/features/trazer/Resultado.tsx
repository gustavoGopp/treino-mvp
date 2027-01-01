import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import type { LinhaDoMusculo } from '../../domain/avaliador';
import { POR_ID, type Musculo } from '../../domain/biblioteca';
import { NOME_MUSCULO_CURTO } from '../../domain/gerador';
import { numeroBr } from '../../domain/numero';
import { PROGRESSAO, VOLUME, type Nivel } from '../../domain/regras';
import { ajustesPara, aplicarAjustes, avaliarProprio, oQueSobra, semForaDeHoje, type Ajuste, type Sobra } from '../../domain/treino-proprio/ajustes';
import { montarProprio, type DiaProprio } from '../../domain/treino-proprio/programa';
import { inventarioReal, localPrincipal, perfilDe, type Estado } from '../../storage/esquema';
import { Corpo } from '../acompanhamento/Corpo';
import { corDo, DO_MUSCULO } from '../app/cor';
import { agoraIso, comProgramaNovo, useApp } from '../app/estado';
import { PorQue } from '../app/ui';
import { Continuar } from '../onboarding/Etapa';
import { MiniaturaAoChegar } from '../programa/MiniaturaDe';
import { treinosPorSemana } from './dias';
import { Moldura, useNoCadastro } from './Moldura';
import { comTreinoProprio, esquecerRascunho, semTreinoProprio } from './rascunho';

// O treino da pessoa medido pelas regras do app: o que falta, o que dá para pôr (ela liga e desliga) e o que já sobra. Nada
// muda sem o botão do pé; o que ela tinha antes fica nas cópias automáticas ("Voltar a como estava").
const REGRAS = [
  'volume.semanal.dose-resposta',
  'volume.semanal.minimo-eficaz',
  'volume.semanal.abdomen',
  'volume.serie-indireta.peso',
  'volume.sessao.teto',
  'volume.semanal.teto-padrao',
  'volume.series-por-exercicio',
  'volume.equilibrio-coxa',
  'avaliador.empurrar-puxar',
  'selecao.exercicios-por-musculo',
  'selecao.isolador-obrigatorio',
  'progressao.sinal-de-musculo',
  'progressao.estagnacao',
];
const nomeDe = (m: Musculo) => NOME_MUSCULO_CURTO[m];
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const lista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`);
const num = (n: number) => numeroBr(Math.round(n * 10) / 10);
const series = (n: number) => `${num(n)} ${n === 1 ? 'série' : 'séries'}`;
const chave = (a: Ajuste) => `${a.tipo}:${a.diaId}:${a.exId}:${a.series}`;

export function Resultado({ treino }: { treino: { dias: DiaProprio[]; foraDaConta: string[] } }) {
  const { estado, atualizar, substituir } = useApp();
  const navigate = useNavigate();
  const noCadastro = useNoCadastro();
  const perfil = useMemo(() => perfilDe(estado), [estado]);
  const principal = localPrincipal(estado);
  const inventario = useMemo(() => principal && inventarioReal(principal), [principal]);
  const c = useMemo(() => {
    if (!perfil || !inventario) return null;
    const dias = semForaDeHoje(treino.dias, perfil, inventario);
    return { dias, antes: avaliarProprio(dias, perfil, inventario), ajustes: dias.length ? ajustesPara(dias, perfil, inventario) : [] };
    // o treino só muda na tela de conferir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil, inventario]);
  const [desligados, setDesligados] = useState<string[]>(() => (c?.ajustes ?? []).filter((a) => a.grupo === 'alem').map(chave));
  const [ver, setVer] = useState<'hoje' | 'depois'>('hoje');
  const [foco, setFoco] = useState<Musculo>();
  const [erro, setErro] = useState('');
  if (!perfil || !inventario || !c) return <Navigate to="/" replace />;

  const ligados = c.ajustes.filter((a) => !desligados.includes(chave(a)));
  const depois = avaliarProprio(aplicarAjustes(c.dias, ligados), perfil, inventario);
  const programa = montarProprio(aplicarAjustes(treino.dias, ligados), perfil, inventario);
  const avisos = programa.status === 'ok' ? programa.programa.avisos : programa.status === 'sem-exercicio' ? [programa.aviso] : [];
  const mostra = ver === 'hoje' ? c.antes : depois;
  const pouco = (ms: LinhaDoMusculo[]) => ms.filter((m) => m.series < m.piso);
  const faltaHoje = pouco(c.antes.musculos);
  const faltaDepois = pouco(depois.musculos);
  const falta = c.ajustes.filter((a) => a.grupo === 'falta');
  const alem = c.ajustes.filter((a) => a.grupo === 'alem');
  const sobras = oQueSobra(c.dias, c.antes);
  const m = mostra.musculos.find((x) => x.musculo === foco);
  const escolher = (x: Musculo) => setFoco(foco === x ? undefined : x);
  const nivel = Object.fromEntries(mostra.musculos.map((x) => [x.musculo, Math.min(1, x.series / (x.meta || x.piso || 1))]));
  const diaDe = (a: Ajuste) => treino.dias.find((d) => d.id === a.diaId)?.nome ?? '';
  const aberto = !!estado.sessaoAtual;

  const guardar = async (novo: Estado, para: string) => {
    if (noCadastro) atualizar(() => novo);
    else if (!(await substituir(novo, 'programa'))) return setErro('Não consegui guardar uma cópia do seu programa de antes, e por isso nada mudou. Libere espaço no aparelho e tente de novo.');
    esquecerRascunho();
    navigate(para);
  };
  const ajuste = (a: Ajuste) => (
    <button
      key={chave(a)}
      type="button"
      role="switch"
      aria-checked={!desligados.includes(chave(a))}
      className="ajuste-ligavel"
      data-cor={corDo(a.exId)}
      onClick={() => {
        setDesligados((x) => (x.includes(chave(a)) ? x.filter((y) => y !== chave(a)) : [...x, chave(a)]));
        setVer('depois');
      }}
    >
      <MiniaturaAoChegar exId={a.exId} />
      <span>
        <b>
          {a.tipo === 'por' ? 'Pôr' : `Mais ${series(a.series)} de`} {POR_ID[a.exId]!.nome.toLowerCase()}
        </b>
        <small>
          {motivo(a, c.antes)} {a.tipo === 'por' ? `${maiuscula(series(a.series))} em “${diaDe(a)}”.` : `Em “${diaDe(a)}”.`}
        </small>
      </span>
      <i aria-hidden="true" />
    </button>
  );

  return (
    <Moldura tela="resultado" n={6} titulo={titulo(c.antes.musculos, falta.length > 0)} voltar={noCadastro ? '/comecar/inventario' : '/trazer?passo=conferir'}>
      {avisos.map((a) => (
        <div key={a.texto} className="warnbox seguranca">
          <p>{a.texto}</p>
        </div>
      ))}
      <p className="ajuda">
        {faltaHoje.length
          ? `${c.antes.musculos.length - faltaHoje.length} de ${c.antes.musculos.length} músculos já têm séries para crescer.`
          : `Os ${c.antes.musculos.length} músculos têm séries para crescer.`}
      </p>
      {c.ajustes.length > 0 && (
        <div className="hoje-ou-depois" role="group" aria-label="O que mostrar">
          <button type="button" aria-pressed={ver === 'hoje'} onClick={() => setVer('hoje')}>
            Hoje
          </button>
          <button type="button" aria-pressed={ver === 'depois'} onClick={() => setVer('depois')}>
            Com os ajustes
          </button>
        </div>
      )}
      <div className="corpos">
        <Corpo vista="frontal" nivel={nivel} escolhido={foco} aoEscolher={escolher} />
        <Corpo vista="posterior" nivel={nivel} escolhido={foco} aoEscolher={escolher} />
      </div>
      <div className="chips musculos-do-treino" role="group" aria-label="Séries por semana de cada músculo">
        {mostra.musculos.map((x) => (
          <button key={x.musculo} type="button" className={x.series < x.piso ? 'chip pouco' : 'chip'} data-cor={DO_MUSCULO[x.musculo]} aria-pressed={foco === x.musculo} onClick={() => escolher(x.musculo)}>
            {maiuscula(nomeDe(x.musculo))} <b>{num(x.series)}</b>
            {x.series < x.piso && <span className="sr"> (pouco)</span>}
          </button>
        ))}
      </div>
      <p className="o-que-diz" role="status">
        {m ? <DoMusculo m={m} /> : 'Os números são séries por semana. Toque num músculo.'}
      </p>

      {falta.length > 0 && (
        <section className="pilha" aria-labelledby="eu-mudaria">
          <h2 id="eu-mudaria">O que eu mudaria</h2>
          <div>{falta.map(ajuste)}</div>
        </section>
      )}
      {faltaDepois.length > 0 && falta.every((a) => ligados.includes(a)) && (
        <p className="ajuda">
          {faltaDepois.length > 3 ? 'Ainda falta para alguns músculos' : `${maiuscula(lista(faltaDepois.map((x) => nomeDe(x.musculo))))} ${faltaDepois.length > 1 ? 'continuam' : 'continua'} com pouco`}: não cabe mais em {treinosPorSemana(c.dias)}{' '}
          {treinosPorSemana(c.dias) === 1 ? 'treino' : 'treinos'} de {perfil.minutosSessao} min por semana com o seu equipamento.
        </p>
      )}
      {alem.length > 0 && (
        <section className="pilha" aria-labelledby="ir-alem">
          <h2 id="ir-alem">Se quiser ir além</h2>
          <div>{alem.map(ajuste)}</div>
        </section>
      )}
      {sobras.length > 0 && (
        <section className="pilha" aria-labelledby="onde-sobra">
          <h2 id="onde-sobra">Onde sobra</h2>
          <ul className="onde-sobra">
            {sobras.map((s) => (
              <li key={s.tipo}>{textoDaSobra(s, perfil.minutosSessao)}</li>
            ))}
          </ul>
        </section>
      )}
      {treino.foraDaConta.length > 0 && <p className="ajuda">Fora da conta, porque o app não tem: {lista(treino.foraDaConta.map((x) => x.toLowerCase()))}.</p>}

      <Funciona nivel={perfil.nivel} />
      <p>
        <PorQue essencial regras={REGRAS} titulo="De onde vêm essas contas" rotulo="De onde vêm essas contas">
          <p>São as mesmas regras que montam os treinos do app.</p>
        </PorQue>
      </p>
      <button type="button" className="btn ter" disabled={aberto} onClick={() => void guardar(comProgramaNovo(semTreinoProprio(estado), agoraIso(), true), noCadastro ? '/pronto' : '/programa')}>
        Prefiro um treino novo
      </button>
      {erro && (
        <div className="caixa-erro" role="alert">
          {erro}
        </div>
      )}
      {aberto && <p className="ajuda">Termine o treino em andamento para trocar o programa.</p>}
      <Continuar
        desligado={aberto || programa.status !== 'ok'}
        aoTocar={() => void guardar(comProgramaNovo(comTreinoProprio(estado, aplicarAjustes(treino.dias, ligados), treino.foraDaConta, agoraIso()), agoraIso()), noCadastro ? '/pronto' : '/programa')}
      >
        {ligados.length ? `Usar com ${ligados.length} ${ligados.length === 1 ? 'ajuste' : 'ajustes'}` : 'Usar o meu como está'}
      </Continuar>
    </Moldura>
  );
}

function titulo(musculos: LinhaDoMusculo[], ajustar: boolean): string {
  const falta = musculos.filter((m) => m.series < m.piso);
  const zero = falta.filter((m) => !m.series);
  if (falta.length > 4) return `Faltam séries em ${falta.length} músculos`;
  if (zero.length) return `Falta treinar ${lista(zero.map((m) => nomeDe(m.musculo)))}`;
  if (falta.length) return `Pouco treino para ${lista(falta.map((m) => nomeDe(m.musculo)))}`;
  return ajustar ? 'Bom treino, com um desequilíbrio' : 'O seu treino está bom. Pode manter.';
}

function DoMusculo({ m }: { m: LinhaDoMusculo }) {
  const nome = <b>{maiuscula(nomeDe(m.musculo))}:</b>;
  if (!m.series) return <>{nome} nenhuma série na semana.</>;
  const s = series(m.series);
  if (m.series < m.piso) return <>{nome} {s} na semana. Para crescer, pelo menos {m.piso}.</>;
  if (m.series > VOLUME.teto) return <>{nome} {s} na semana. Acima de {VOLUME.teto}, o ganho a mais é pequeno e incerto.</>;
  return m.series >= 10 ? <>{nome} {s} na semana, na faixa que mais rende.</> : <>{nome} {s} na semana. Já cresce. Com 10 ou mais, cresce mais.</>;
}

/** Por que este ajuste, pelo músculo que o pediu. */
function motivo(a: Ajuste, antes: { musculos: LinhaDoMusculo[]; empurrar: number; puxar: number; achados: { tipo: string }[] }): string {
  const m = antes.musculos.find((x) => x.musculo === a.musculo);
  const nome = maiuscula(nomeDe(a.musculo));
  const tem = (tipo: string) => antes.achados.some((x) => x.tipo === tipo);
  if (a.grupo === 'alem') return `${nome} já cresce; outro movimento trabalha outra parte.`;
  if (m && !m.series) return `${nome} está sem nenhuma série.`;
  if (m && m.series < m.piso) return `${nome} só tem ${num(m.series)} na semana.`;
  if (tem('coxa') && (a.musculo === 'posteriores' || a.musculo === 'quadriceps')) return 'Para equilibrar a frente e a parte de trás da coxa.';
  if (tem('empurrar-puxar')) return `Você empurra mais do que puxa: ${num(antes.empurrar)} séries contra ${num(antes.puxar)}.`;
  return `Para ${nomeDe(a.musculo)} chegar ao mínimo.`;
}

function textoDaSobra(s: Sobra, minutos: number) {
  if (s.tipo === 'sessao')
    return (
      <>
        <b>Mais de {VOLUME.sessaoTeto} séries do mesmo músculo num dia.</b> As que passam rendem pouco; renderiam mais em outro dia. {s.itens.join('. ')}.
      </>
    );
  if (s.tipo === 'semana')
    return (
      <>
        <b>Mais de {VOLUME.teto} séries na semana.</b> O ganho a mais é pequeno e incerto. {maiuscula(lista(s.itens))}.
      </>
    );
  if (s.tipo === 'exercicio')
    return (
      <>
        <b>Mais de {VOLUME.seriesPorExercicio.max} séries no mesmo exercício.</b> Melhor dividir em dois exercícios. {maiuscula(lista(s.itens))}.
      </>
    );
  return (
    <>
      <b>Treino mais longo que os seus {minutos} min.</b> {s.itens.join('. ')}.
    </>
  );
}

/** "Está funcionando?" (progressao.sinal-de-musculo): a resposta só muda o texto, e não fica guardada. */
function Funciona({ nivel }: { nivel: Nivel }) {
  const [pesos, setPesos] = useState<'subiram' | 'iguais' | 'naosei'>();
  const textos = {
    subiram: ['Parece que está funcionando', 'Peso subindo é um bom sinal: num estudo de 15 semanas, força e músculo da coxa subiram juntos.'],
    iguais: ['Pode ter parado de render', 'Antes de trocar tudo, tente uma repetição a mais em cada exercício com o mesmo peso. No alto da faixa, suba o peso. O app conduz isso treino a treino.'],
    naosei: ['Ainda não dá para saber', `Anote peso e repetições aqui. O app avisa quando um exercício fica ${PROGRESSAO.janelaEstagnacao[nivel]} treinos sem melhorar.`],
  } as const;
  return (
    <section className="pilha funciona" aria-labelledby="funciona">
      <h2 id="funciona">Está funcionando?</h2>
      <p>Nos últimos 2 meses, os seus pesos…</p>
      <div className="opcoes linha" role="group" aria-label="Nos últimos 2 meses, os seus pesos">
        {(
          [
            ['subiram', 'Subiram'],
            ['iguais', 'Ficaram iguais'],
            ['naosei', 'Não sei'],
          ] as const
        ).map(([id, nome]) => (
          <button key={id} type="button" className="chip" aria-pressed={pesos === id} onClick={() => setPesos(id)}>
            {nome}
          </button>
        ))}
      </div>
      <div role="status">
        {pesos && (
          <p>
            <b>{textos[pesos][0]}.</b> {textos[pesos][1]}
          </p>
        )}
      </div>
    </section>
  );
}
