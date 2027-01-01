import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import { avaliarTriagem } from '../../domain/triagem';
import { primeiroPassoPendente } from '../../storage/esquema';
import { corDo } from '../app/cor';
import { agoraIso, comProgramaNovo, useApp } from '../app/estado';
import { Icone } from '../app/icones';
import { Cena } from '../onboarding/Cena';
import { Continuar, Etapa, Linhas, useSubtela } from '../onboarding/Etapa';
import { MiniaturaAoChegar } from '../programa/MiniaturaDe';
import { treinosPorSemana } from './dias';
import { EscolherExercicio } from './EscolherExercicio';
import { Moldura, useNoCadastro } from './Moldura';
import { baseDe, comTreinoProprio, contarDoTexto, esquecerRascunho, gravarRascunho, novoDiaId, rascunhoDe, semTreinoProprio, treinoDoRascunho, type DiaContado, type Rascunho } from './rascunho';

// "Trazer o meu treino" (desenho aprovado pelo Gustavo em 01/01/2027; docs/revisoes/trazer-o-meu-treino): a pessoa conta o
// treino que já faz, escrevendo, colando ou falando pelo teclado, confere o que o app entendeu e vê como ele está.
const Resultado = lazy(() => import('./Resultado').then((m) => ({ default: m.Resultado })));

const PERGUNTA = 'Você já tem um treino?';
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
type Exercicio = DiaContado['exercicios'][number];

export function Trazer() {
  const { estado, atualizar, substituir } = useApp();
  const navigate = useNavigate();
  const [tela, abrir] = useSubtela();
  const noCadastro = useNoCadastro();
  const [r, setR] = useState<Rascunho>(() => rascunhoDe(estado));
  /** O exercício sendo escolhido: a posição no dia, ou o fim dele. */
  const [alvo, setAlvo] = useState<{ dia: string; i?: number } | null>(null);
  const de = noCadastro ? '&de=cadastro' : '';
  const [erro, setErro] = useState('');
  const mudar = (novo: Rascunho) => {
    gravarRascunho(novo);
    setR(novo);
  };
  const mudarDia = (id: string, f: (d: DiaContado) => DiaContado) => mudar({ ...r, dias: r.dias.map((d) => (d.id === id ? f(d) : d)) });
  const mudarExercicio = (id: string, i: number, f: (e: Exercicio) => Exercicio | null) =>
    mudarDia(id, (d) => ({ ...d, exercicios: d.exercicios.flatMap((e, k) => (k === i ? (f(e) ?? []) : e)) }));

  const pendente = primeiroPassoPendente(estado);
  if (!noCadastro && pendente) return <Navigate to={pendente.rota} replace />;
  // com a saúde pausando o programa, não há treino para avaliar: a tela do programa diz o porquê e o que fazer
  if (estado.triagem && avaliarTriagem(estado.triagem).bloqueado) return <Navigate to="/programa" replace />;
  const treino = treinoDoRascunho(r);

  if (tela === 'resultado') {
    if (!treino.dias.length) return <Navigate to={`/trazer?passo=contar${de}`} replace />;
    if (treinosPorSemana(treino.dias) > 7) return <Navigate to={`/trazer?passo=conferir${de}`} replace />;
    return (
      <Suspense fallback={<div className="wrap app" aria-busy="true" />}>
        <Resultado treino={treino} />
      </Suspense>
    );
  }

  if (tela === 'contar') {
    return (
      <Moldura tela={tela} n={2.4} titulo="Conte o seu treino" voltar={noCadastro ? '/trazer?de=cadastro' : '/dados'}>
        <Contar
          r={r}
          aoMudar={(texto) => mudar({ ...r, texto })}
          aoEscolher={() => {
            const dias = r.dias.length ? r.dias : [{ id: 'meu-1', nome: 'Treino A', vezes: 1, exercicios: [] }];
            mudar({ ...r, dias });
            if (!treino.dias.length) setAlvo({ dia: dias[0]!.id });
            abrir('conferir');
          }}
          aoSeguir={() => {
            if (r.texto !== r.lido || !r.dias.length) mudar({ ...contarDoTexto(r.texto), ...(r.base ? { base: r.base } : {}) });
            abrir('conferir');
          }}
        />
      </Moldura>
    );
  }

  if (tela === 'conferir') {
    if (!r.dias.length) return <Navigate to={`/trazer?passo=contar${de}`} replace />;
    const faltam = r.dias.flatMap((d) => d.exercicios).filter((e) => e.duvida || e.naoSei).length;
    const total = treinosPorSemana(r.dias);
    const aberto = alvo && r.dias.find((d) => d.id === alvo.dia);
    const noAlvo = aberto && alvo.i !== undefined ? aberto.exercicios[alvo.i] : undefined;
    return (
      <Moldura tela={tela} n={2.8} titulo={r.texto ? 'Entendi assim' : 'O seu treino'} voltar={`/trazer?passo=contar${de}`}>
        <p className="ajuda" role="status">
          {faltam ? `Falta você me dizer ${plural(faltam, 'coisa', 'coisas')}.` : 'Toque num exercício para mudar.'}
        </p>
        {r.dias.map((d) => (
          <section key={d.id} className="dia-contado" aria-label={d.nome}>
            <input value={d.nome} aria-label="Nome do treino" maxLength={60} onChange={(e) => mudarDia(d.id, (x) => ({ ...x, nome: e.target.value }))} />
            <div className="vezes">
              <Passo nome={`Menos vezes: ${d.nome}`} sinal="minus" desligado={d.vezes < 2} aoTocar={() => mudarDia(d.id, (x) => ({ ...x, vezes: x.vezes - 1 }))} />
              <span aria-live="polite">{plural(d.vezes, 'vez', 'vezes')} por semana</span>
              <Passo nome={`Mais vezes: ${d.nome}`} sinal="plus" desligado={total >= 7} aoTocar={() => mudarDia(d.id, (x) => ({ ...x, vezes: x.vezes + 1 }))} />
            </div>
            {d.exercicios.map((e, i) => (
              <Linha
                key={i}
                e={e}
                aoTrocar={() => setAlvo({ dia: d.id, i })}
                aoTirar={() => mudarExercicio(d.id, i, () => null)}
                aoDizer={(exId) => mudarExercicio(d.id, i, ({ duvida: _, ...x }) => (void _, { ...x, exId }))}
                aoSeries={(n) => mudarExercicio(d.id, i, (x) => ({ ...x, series: x.series + n, supos: false }))}
                aoConfirmar={() => mudarExercicio(d.id, i, (x) => ({ ...x, supos: false }))}
              />
            ))}
            <div className="dois-botoes">
              <button type="button" className="btn sec" onClick={() => setAlvo({ dia: d.id })}>
                Pôr exercício
              </button>
              {r.dias.length > 1 && (
                <button type="button" className="btn sec" onClick={() => mudar({ ...r, dias: r.dias.filter((x) => x.id !== d.id) })}>
                  Tirar este treino<span className="sr">: {d.nome}</span>
                </button>
              )}
            </div>
          </section>
        ))}
        {total < 7 && (
          <button
            type="button"
            className="btn ter"
            onClick={() => {
              const id = novoDiaId(r.dias);
              mudar({ ...r, dias: [...r.dias, { id, nome: `Treino ${'ABCDEFG'[r.dias.length] ?? ''}`.trim(), vezes: 1, exercicios: [] }] });
              setAlvo({ dia: id });
            }}
          >
            Pôr outro treino
          </button>
        )}
        {!treino.dias.length && <p className="ajuda">Falta pelo menos um exercício.</p>}
        {total > 7 && (
          <p className="ajuda" role="status">
            São {total} treinos por semana, e o app vai até 7. Diminua as vezes ou tire um treino.
          </p>
        )}
        <Continuar
          desligado={!treino.dias.length || total > 7}
          aoTocar={() => {
            // o que a pessoa não respondeu fica com o exercício mais comum, que é o que a linha mostra
            const certo = { ...r, dias: r.dias.map((d) => ({ ...d, exercicios: d.exercicios.map(({ duvida: _, ...e }) => (void _, e)) })) };
            if (!noCadastro) {
              mudar(certo);
              return abrir('resultado');
            }
            const novo = comTreinoProprio(estado, treino.dias, treino.foraDaConta, agoraIso());
            atualizar(() => novo);
            mudar({ ...certo, base: baseDe(novo) });
            navigate('/comecar/rotina?passo=minutos');
          }}
        >
          Está certo
        </Continuar>
        {aberto && (
          <EscolherExercicio
            atual={noAlvo?.exId}
            aoFechar={() => setAlvo(null)}
            {...(noAlvo
              ? {
                  aoTirar: () => {
                    mudarExercicio(aberto.id, alvo.i!, () => null);
                    setAlvo(null);
                  },
                }
              : {})}
            aoEscolher={(exId) => {
              if (noAlvo) mudarExercicio(aberto.id, alvo.i!, (e) => ({ exId, dito: e.dito, series: e.series, supos: e.supos, ...(e.reps ? { reps: e.reps } : {}) }));
              else mudarDia(aberto.id, (d) => ({ ...d, exercicios: [...d.exercicios, { exId, dito: '', series: 3, supos: false }] }));
              setAlvo(null);
            }}
          />
        )}
      </Moldura>
    );
  }

  if (!noCadastro) return <Navigate to="/trazer?passo=contar" replace />;
  return (
    <Etapa id="rotina" n={2.2} titulo={PERGUNTA} voltar="/comecar/nivel?passo=nivel" depois={['elenco', 'ombro']}>
      <div className="cena">
        <Cena nome="ombro" />
      </div>
      <Linhas
        rotulo={PERGUNTA}
        opcoes={[
          { id: 'sim', texto: 'Sim, quero trazer o meu' },
          { id: 'nao', texto: 'Não, monte um para mim' },
        ]}
        valor={undefined}
        aoEscolher={(v) => {
          if (v === 'sim') return abrir('contar');
          void (async () => {
            if (estado.treinoProprio) {
              if (estado.sessaoAtual) return setErro('Termine o treino em andamento para trocar o programa.');
              // o treino dela sai junto com a entrada do novo, e a cópia de antes leva os dois
              if (!(await substituir(comProgramaNovo(semTreinoProprio(estado), agoraIso(), true), 'programa'))) return setErro('Não consegui guardar uma cópia do seu treino, e por isso nada mudou. Libere espaço no aparelho e tente de novo.');
            }
            esquecerRascunho();
            navigate('/comecar/rotina');
          })();
        }}
      />
      {erro && (
        <div className="caixa-erro" role="alert">
          {erro}
        </div>
      )}
    </Etapa>
  );
}

function Contar({ r, aoMudar, aoEscolher, aoSeguir }: { r: Rascunho; aoMudar: (texto: string) => void; aoEscolher: () => void; aoSeguir: () => void }) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const [falar, setFalar] = useState(false);
  const dias = useMemo(() => (r.texto.trim() ? contarDoTexto(r.texto).dias : []), [r.texto]);
  const exercicios = dias.flatMap((d) => d.exercicios);
  const sabe = exercicios.some((e) => e.exId);
  return (
    <>
      <p className="ajuda">Do seu jeito: escreva, cole ou fale.</p>
      <textarea
        ref={campo}
        className="conte"
        aria-label="O seu treino"
        placeholder={'Segunda: peito e tríceps\nsupino reto 4x10\ncrucifixo 3x12\n\nQuarta: costas…'}
        autoCapitalize="sentences"
        spellCheck={false}
        value={r.texto}
        onChange={(e) => aoMudar(e.target.value)}
      />
      <div className="dois-botoes">
        <button
          type="button"
          className="btn sec"
          onClick={() => {
            campo.current?.focus();
            setFalar(true);
          }}
        >
          Falar
        </button>
        <button type="button" className="btn sec" onClick={aoEscolher}>
          Escolher da lista
        </button>
      </div>
      <div role="status">
        {falar && !r.texto ? (
          <p className="ajuda">Toque no microfone do teclado e fale o treino inteiro.</p>
        ) : sabe ? (
          <p>
            <b>
              {plural(exercicios.length, 'exercício', 'exercícios')} em {plural(dias.length, 'treino', 'treinos')}
            </b>
          </p>
        ) : r.texto.trim().length > 12 ? (
          <p className="ajuda">Ainda não reconheci nenhum exercício. Escreva o nome como está na sua ficha.</p>
        ) : null}
      </div>
      {sabe && (
        <div className="fila-de-miniaturas" aria-hidden="true">
          {exercicios.map((e, i) => (e.exId ? <span key={i} data-cor={corDo(e.exId)}><MiniaturaAoChegar exId={e.exId} /></span> : <span key={i} className="sem-exercicio">?</span>))}
        </div>
      )}
      <Continuar desligado={!sabe} aoTocar={aoSeguir}>
        Conferir
      </Continuar>
    </>
  );
}

const Passo = ({ nome, sinal, desligado, aoTocar }: { nome: string; sinal: 'minus' | 'plus'; desligado: boolean; aoTocar: () => void }) => (
  <button type="button" className="passo" aria-label={nome} disabled={desligado} onClick={aoTocar}>
    <Icone nome={sinal} />
  </button>
);

function Linha({ e, aoTrocar, aoTirar, aoDizer, aoSeries, aoConfirmar }: { e: Exercicio; aoTrocar: () => void; aoTirar: () => void; aoDizer: (exId: string) => void; aoSeries: (n: number) => void; aoConfirmar: () => void }) {
  if (e.duvida)
    return (
      <div className="qual-deles">
        <h3>“{e.dito}”: qual deles?</h3>
        <div>
          {e.duvida.map((id) => (
            <button key={id} type="button" data-cor={corDo(id)} onClick={() => aoDizer(id)}>
              <MiniaturaAoChegar exId={id} />
              <span>{POR_ID[id]!.nome}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn sec" onClick={aoTrocar}>
          Outro
        </button>
      </div>
    );
  if (!e.exId)
    return (
      <div className="qual-deles">
        <h3>{e.nota ? `${maiuscula(e.nota)}: o app ainda não tem` : `Não reconheci “${e.dito}”`}</h3>
        {e.nota && <p className="ajuda">Fica fora da conta.</p>}
        <div>
          <button type="button" className="btn sec" onClick={aoTrocar}>
            Procurar
          </button>
          <button type="button" className="btn sec" onClick={aoTirar}>
            Tirar
          </button>
        </div>
      </div>
    );
  const nome = POR_ID[e.exId]!.nome;
  const apoio = [e.nota && `${maiuscula(e.nota)} conta como este`, e.reps && `${e.reps[0] === e.reps[1] ? e.reps[0] : `${e.reps[0]} a ${e.reps[1]}`} repetições`].filter(Boolean).join('. ');
  return (
    <div className="linha-contada" data-cor={corDo(e.exId)}>
      <button type="button" aria-haspopup="dialog" onClick={aoTrocar}>
        <MiniaturaAoChegar exId={e.exId} />
        <span>
          <b>{nome}</b>
          {apoio && <small>{apoio}</small>}
        </span>
      </button>
      <div className={e.supos ? 'series-contadas supostas' : 'series-contadas'} role="group" aria-label={`Séries de ${nome}`}>
        <Passo nome="Menos uma série" sinal="minus" desligado={e.series < 2} aoTocar={() => aoSeries(-1)} />
        <b aria-live="polite">{e.series}</b>
        <Passo nome="Mais uma série" sinal="plus" desligado={e.series > 11} aoTocar={() => aoSeries(1)} />
        {e.supos ? (
          <button type="button" className="link-botao" onClick={aoConfirmar}>
            São {e.series} séries?
          </button>
        ) : (
          <small>{e.series === 1 ? 'série' : 'séries'}</small>
        )}
      </div>
    </div>
  );
}
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
