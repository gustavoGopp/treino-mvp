import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { diaEMes as dataCurta, numeroBr } from '../../domain/numero';
import { POR_ID, type Musculo } from '../../domain/biblioteca';
import { NOME_MUSCULO_CURTO } from '../../domain/gerador';
import { exerciciosComHistorico, marcasDaSemana, type Marca } from '../../domain/acompanhamento/evolucao';
import { textoCarga } from '../../domain/sessao';
import { localDaSessao } from '../../storage/esquema';
import { TEXTO_ESTADO } from '../../domain/acompanhamento/resumo-da-semana';
import { type MusculoNaSemana, type ResumoDaSemana } from '../../domain/acompanhamento/semana';
import { corDo, DO_MUSCULO, useCorDoTopo } from '../app/cor';
import { agoraIso, fusoDoAparelho, useApp } from '../app/estado';
import { Icone } from '../app/icones';
import { focoInteiro, NavInferior, Titulo } from '../app/ui';
import { MiniaturaDe } from '../programa/MiniaturaDe';
import { semanaDoEstado } from './acoes';
import { aceitarMenosDias, manterDias } from './acoes-da-semana';
import { Pontos } from './FaixaSemana';
import { Corpo, useNivelAnimado, type Nivel } from './Corpo';
import { corpoDoEstado } from './corpoDoEstado';
import { SemanaLeve } from './SemanaLeve';

// "A sua semana" (acompanhamento.semana e acompanhamento.mensagens): registro + meta + retorno, sem culpa e sem vermelho.
// Visual novo, parte B (01/01/2027): um corpo que enche de cor a cada série, no lugar das contagens empilhadas. Um toque num
// dia, num músculo ou numa semana anterior mostra só aquilo. A cor não é o único sinal: os números estão nos botões de
// músculo. O aviso de dor que se repete vem antes de tudo; as ofertas (menos dias, semana leve), depois dos dados.
const num = numeroBr;
const DIAS = [['seg', 'segunda'], ['ter', 'terça'], ['qua', 'quarta'], ['qui', 'quinta'], ['sex', 'sexta'], ['sáb', 'sábado'], ['dom', 'domingo']] as const;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`);
const nomeDe = (m: Musculo) => NOME_MUSCULO_CURTO[m];
const treinos = (n: number) => (n === 0 ? 'sem treino' : n === 1 ? '1 treino' : `${n} treinos`);
const nivelDe = (series: Nivel, metas: Nivel): Nivel => Object.fromEntries(Object.entries(metas).map(([m, meta]) => [m, meta > 0 ? Math.min(1, (series[m as Musculo] ?? 0) / meta) : 0]));
const TEXTO_MARCA: Record<Marca, string> = { 'subiu-a-carga': 'subiu a carga', recorde: 'recorde' };

export function Semana() {
  const { estado } = useApp();
  const r = semanaDoEstado(estado, agoraIso(), fusoDoAparelho());
  if (!r) return <Navigate to="/programa" replace />;
  const exercicios = exerciciosComHistorico(estado.historico);
  const subiu = marcasDaSemana(estado.historico, agoraIso(), fusoDoAparelho(), (s) => localDaSessao(estado, s));
  return <TelaDaSemana r={r} exercicios={exercicios} subiu={subiu} />;
}

function TelaDaSemana({ r, exercicios, subiu }: { r: ResumoDaSemana; exercicios: string[]; subiu: ReturnType<typeof marcasDaSemana> }) {
  const { estado, atualizar } = useApp();
  const corpo = corpoDoEstado(estado, r, agoraIso(), fusoDoAparelho());
  // o que está escolhido: a semana (a de hoje, se nenhuma), e dentro dela um dia ou um músculo, nunca os dois
  const [passada, setPassada] = useState<string | null>(null);
  const [foco, setFoco] = useState<{ dia: number } | { musculo: Musculo } | null>(null);
  useCorDoTopo('.semana-noite', 'semana');
  const semana = corpo.semanas.find((s) => s.segunda === passada) ?? corpo.semanas.at(-1)!;
  const dia = foco && 'dia' in foco ? semana.dias[foco.dia] : undefined;
  const musculo = foco && 'musculo' in foco ? r.musculos.find((m) => m.musculo === foco.musculo) : undefined;
  // a meta desta semana pode ser a da volta ou a da semana leve; as semanas anteriores se comparam com a do programa
  const metasDeHoje: Nivel = Object.fromEntries(r.musculos.map((m) => [m.musculo, m.meta]));
  const metas = semana.esta ? metasDeHoje : corpo.metas;
  const nivel = useNivelAnimado(dia ? Object.fromEntries(dia.musculos.map((m) => [m, 1])) : nivelDe(semana.series, metas));
  const escolherMusculo = (m: Musculo) => {
    if (r.musculos.some((x) => x.musculo === m)) setFoco((f) => (f && 'musculo' in f && f.musculo === m ? null : { musculo: m }));
  };
  const feitas = (m: Musculo) => Math.round((semana.series[m] ?? 0) * 10) / 10;
  const meta = (m: Musculo) => Math.round((metas[m] ?? 0) * 10) / 10;

  return (
    <div className="wrap app com-nav semana-noite">
      <main className="conteudo semana">
        <div className="cabeca-treino">
          <p className="ajuda">
            {semana.esta ? 'A sua semana, ' : 'Semana de '}
            {dataCurta(semana.segunda)} a {dataCurta(semana.domingo)}
          </p>
          <Titulo>{semana.esta ? `${r.feitos} de ${r.planejados} treinos` : maiuscula(treinos(semana.feitos))}</Titulo>
          {semana.esta && <Pontos r={r} />}
        </div>

        <SemanaLeve partes={['dor']} />

        <div className="dias-da-semana" role="group" aria-label="Dias da semana">
          {semana.dias.map((d, i) =>
            d.treinos.length ? (
              <button key={d.data} type="button" className={d.hoje ? 'hoje' : undefined} aria-pressed={dia === d} aria-label={`${DIAS[i]![1]}: ${lista(d.treinos)}, feito`} onClick={() => setFoco(dia === d ? null : { dia: i })}>
                {DIAS[i]![0]}
                <Icone nome="check" />
              </button>
            ) : (
              <span key={d.data} className={d.hoje ? 'hoje' : undefined}>
                {DIAS[i]![0]}
              </span>
            ),
          )}
        </div>

        {semana.esta && !r.feitos && <p className="ajuda centro">O músculo enche de cor a cada série feita.</p>}
        <div className="corpos">
          <Corpo vista="frontal" nivel={nivel} escolhido={musculo?.musculo} aoEscolher={escolherMusculo} />
          <Corpo vista="posterior" nivel={nivel} escolhido={musculo?.musculo} aoEscolher={escolherMusculo} />
        </div>

        <div className="chips musculos-da-semana" role="group" aria-label="Séries por músculo" onFocus={focoInteiro}>
          {r.musculos.map(({ musculo: m }) => (
            <button key={m} type="button" className="chip" data-cor={DO_MUSCULO[m]} aria-pressed={musculo?.musculo === m} onClick={() => escolherMusculo(m)}>
              {maiuscula(nomeDe(m))}{' '}
              <b>
                {num(feitas(m))} de {num(meta(m))}
              </b>
            </button>
          ))}
        </div>

        <div className="cartao-da-semana" role="status">
          {musculo ? (
            <div>
              <h2>
                {maiuscula(nomeDe(musculo.musculo))}: {num(feitas(musculo.musculo))} de {num(meta(musculo.musculo))} séries
              </h2>
              {semana.esta && <DoMusculo m={musculo} aindaEm={corpo.aindaEm(musculo.musculo)} />}
            </div>
          ) : dia ? (
            <div>
              <h2>{lista(dia.treinos)}</h2>
              {dia.musculos.length > 0 && <p>{maiuscula(lista(dia.musculos.map(nomeDe)))}.</p>}
            </div>
          ) : !semana.esta ? (
            <div>
              <h2>{maiuscula(treinos(semana.feitos))}</h2>
              <p>As séries, comparadas com a meta do seu programa de hoje.</p>
            </div>
          ) : corpo.proximo ? (
            <>
              <div>
                <h2>Próximo: {corpo.proximo.nome}</h2>
                {corpo.proximo.completa.length > 0 && <p>Completa {lista(corpo.proximo.completa.map(nomeDe))}.</p>}
              </div>
              <Link className="btn sec pequeno" to="/programa">
                Abrir
              </Link>
            </>
          ) : (
            <div>
              <h2>Semana completa</h2>
            </div>
          )}
          {!semana.esta && (
            <button
              type="button"
              className="btn sec pequeno"
              onClick={() => {
                setPassada(null);
                setFoco(null);
              }}
            >
              Voltar a esta semana
            </button>
          )}
        </div>

        {corpo.semanas.length > 1 && (
          <section aria-labelledby="semanas" className="pilha">
            <h2 id="semanas" className="secao">
              Últimas semanas
            </h2>
            {/* a conta das 8 semanas (acompanhamento.semana); embaixo, o desenho das 4 mais recentes */}
            {r.semanas.length > 1 && (
              <p className="ajuda">
                {r.comTreino} de {r.semanas.length} semanas com treino
              </p>
            )}
            <div className="semanas-do-corpo" role="group" aria-label="Últimas semanas">
              {corpo.semanas.map((s) => (
                <button
                  key={s.segunda}
                  type="button"
                  aria-pressed={s === semana}
                  onClick={() => {
                    setPassada(s.esta ? null : s.segunda);
                    setFoco(null);
                    window.scrollTo?.(0, 0);
                  }}
                >
                  <Corpo vista="frontal" nivel={nivelDe(s.series, s.esta ? metasDeHoje : corpo.metas)} />
                  <b>{s.esta ? 'esta' : dataCurta(s.segunda)}</b>
                  <small>{treinos(s.feitos)}</small>
                </button>
              ))}
            </div>
          </section>
        )}

        {subiu.length > 0 && (
          <section aria-labelledby="subiu" className="pilha">
            <h2 id="subiu" className="secao">
              Subiu nesta semana
            </h2>
            <ul className="lista-subiu">
              {subiu.map((m) => (
                <li key={m.exId + (m.localId ?? '')} data-cor={corDo(m.exId)}>
                  <Link to={`/evolucao/${m.exId}`}>
                    <MiniaturaDe exId={m.exId} />
                    <span>
                      <b>{POR_ID[m.exId]?.nome ?? m.exId}</b>
                      <span className="num">
                        {textoCarga(m.carga, m.exId)} × {m.reps}
                      </span>
                    </span>
                    {m.marcas.map((x) => (
                      <span key={x} className="marca">
                        {TEXTO_MARCA[x]}
                      </span>
                    ))}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Com um treino aberto, o programa não é gerado de novo: a oferta volta quando ele terminar. */}
        {r.revisao && !estado.sessaoAtual && (
          <section className="box volta" aria-labelledby="revisao">
            <h2 id="revisao">Um programa com menos dias?</h2>
            <p>{r.revisao.texto}</p>
            <div className="opcoes linha">
              {r.revisao.opcoes.map((n) => (
                <button key={n} type="button" className="btn sec pequeno" onClick={() => atualizar((s) => aceitarMenosDias(s, n as 2 | 3 | 4 | 5, agoraIso()))}>
                  {n} dias
                </button>
              ))}
              <button type="button" className="btn sec pequeno" onClick={() => atualizar((s) => manterDias(s, agoraIso()))}>
                Manter {r.planejados}
              </button>
            </div>
          </section>
        )}

        <SemanaLeve partes={['ativa', 'oferta']} />

        {exercicios.length > 0 && (
          <details className="box dobra">
            <summary>Evolução ({exercicios.length})</summary>
            <ul className="lista-evolucao">
              {exercicios.map((id) => (
                <li key={id}>
                  <Link to={`/evolucao/${id}`}>
                    {POR_ID[id]?.nome ?? id}
                    <Icone nome="chevron-right" />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>
      <NavInferior atual="semana" />
    </div>
  );
}

/** O músculo escolhido, em palavras: o que as séries dão, onde ele ainda entra e, se o programa planeja menos, por quê. */
function DoMusculo({ m, aindaEm }: { m: MusculoNaSemana; aindaEm: string[] }) {
  return (
    <p>
      {maiuscula(TEXTO_ESTADO[m.estado])}.{aindaEm.length > 0 && ` Ainda entra em ${lista([...new Set(aindaEm)])}.`}
      {m.planejado !== undefined && ` O seu programa planeja ${num(m.planejado)}: ${m.motivo}.`}
    </p>
  );
}
