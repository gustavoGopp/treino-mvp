import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { GRUPOS, metaMaxima, nadaParaPuxar, type Grupo, type Objetivo } from '../../domain/gerador';
import { opcoesDeDivisao, type DivisaoId } from '../../domain/gerador/divisoes';
import { exerciciosPorSessao } from '../../domain/regras';
import { inventarioReal, localPrincipal, perfilDe, primeiroPassoPendente } from '../../storage/esquema';
import { NOME_GRUPO, notaDoFoco } from '../../domain/gerador/opcoes';
import { useApp } from '../app/estado';
import { DIAS, MINUTOS, minutosValidos, type OpcaoMinutos } from './rotinaOpcoes';
import { Erros, Escolha, Marcar, Numero, Revelar, Titulo, Topo, numeroOu } from '../app/ui';

// A rotina aberta por "Ajustes" (/comecar/rotina?de=dados). No cadastro, as perguntas são uma por tela (Rotina.tsx); a
// divisão (divisao.recomendacao) e o objetivo (objetivo.pergunta) só existem aqui: sem escolha, o gerador usa a recomendada
// e "ganhar músculo".
const GRUPOS_IDS = Object.keys(GRUPOS) as Grupo[];
/** "O que você quer agora?" (objetivo.pergunta; decisão do Gustavo em 04/11/2026). Nada vem marcado. */
const OBJETIVOS_TEXTO: { id: Objetivo; texto: string }[] = [
  { id: 'hipertrofia', texto: 'Ganhar músculo' },
  { id: 'cutting', texto: 'Manter o músculo enquanto perco peso' },
  { id: 'forca', texto: 'Ficar mais forte' },
  { id: 'saude', texto: 'Saúde e disposição' },
];

/** "Ajustes" → dias, minutos, divisão, foco e objetivo: as perguntas todas numa tela, para mudar uma só. */
export function RotinaEmAjustes() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  const salva = estado.rotina;
  const proprio = !!estado.treinoProprio;
  const [busca] = useSearchParams();
  // cada bloco de Ajustes abre esta tela já na pergunta dele (?foco=minutos, objetivo ou divisao)
  const formulario = useRef<HTMLFormElement>(null);
  const foco = busca.get('foco');
  useEffect(() => {
    if (foco) formulario.current?.querySelector(`[data-pergunta="${CSS.escape(foco)}"]`)?.scrollIntoView?.({ block: 'start' });
  }, [foco]);
  const [dias, setDias] = useState<(typeof DIAS)[number] | undefined>(salva?.diasSemana);
  const [min, setMin] = useState(salva ? String(salva.minutosSessao) : '');
  // Um valor salvo fora dos botões abre em "Outro", com o número dele.
  const [opMin, setOpMin] = useState<OpcaoMinutos | undefined>(() =>
    salva ? ((MINUTOS as readonly number[]).includes(salva.minutosSessao) ? (salva.minutosSessao as OpcaoMinutos) : 'outro') : undefined,
  );
  const escolherMin = (v: OpcaoMinutos) => {
    setOpMin(v);
    setMin(v === 'outro' ? '' : String(v));
  };
  const [prio, setPrio] = useState<Grupo[]>(salva?.prioridades ?? []);
  // Nada vem marcado (divisao.recomendacao): sem escolha, o gerador usa a recomendada.
  const [divisao, setDivisao] = useState<DivisaoId | undefined>(salva?.divisao);
  const [objetivo, setObjetivo] = useState<Objetivo | undefined>(salva?.objetivo);
  const [tentou, setTentou] = useState(false);

  const minutos = numeroOu(min);
  const minOk = minutosValidos(minutos);
  const prioOrdenadas = GRUPOS_IDS.filter((g) => prio.includes(g));
  // divisao.sem-puxar: sem nenhum exercício de puxar no equipamento, a recomendada é a de corpo todo, como no gerador.
  const semPuxar = useMemo(() => {
    const perfil = perfilDe(estado);
    const inventario = localPrincipal(estado) && inventarioReal(localPrincipal(estado));
    return !!perfil && !!inventario && nadaParaPuxar(perfil, inventario);
  }, [estado]);
  const opcoesDivisao = dias ? opcoesDeDivisao(dias, metaMaxima(estado.nivel?.escolhido ?? 'intermediario', prioOrdenadas), semPuxar) : [];
  const divisaoValida = divisao && opcoesDivisao.some((o) => o.id === divisao) ? divisao : undefined;
  const mudarDias = (d: (typeof DIAS)[number]) => {
    setDias(d);
    if (d !== dias) setDivisao(undefined); // a divisão é de um número de dias
  };

  const erros = [
    !dias && 'Escolha quantos dias por semana.',
    !minOk && (opMin === 'outro' ? 'Informe os minutos por sessão (de 20 a 150).' : 'Escolha quantos minutos por treino.'),
  ].filter((x): x is string => !!x);

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setTentou(true);
    if (erros.length) return;
    atualizar((s) => ({
      ...s,
      rotina: {
        diasSemana: dias!,
        ...(divisaoValida ? { divisao: divisaoValida } : {}),
        minutosSessao: minutos!,
        prioridades: prioOrdenadas,
        ...(objetivo ? { objetivo } : {}),
      },
    }));
    navigate('/programa');
  };

  const pendente = primeiroPassoPendente(estado);
  if (pendente) return <Navigate to={pendente.rota} replace />;

  return (
    <div className="wrap app">
      <Topo voltar={{ para: '/dados', rotulo: 'Ajustes' }} />
      <main className="conteudo">
        <Titulo soLeitor>Rotina</Titulo>
        <form ref={formulario} onSubmit={enviar} noValidate className="form perguntas">
          {tentou && <Erros erros={erros} />}
          {/* com o treino que a pessoa trouxe, os dias e a divisão são os dele (features/trazer) */}
          {!proprio && (
            <Escolha
              nome="dias"
              legenda="Quantos dias por semana?"
              opcoes={DIAS.map((d) => ({
                id: d,
                texto: (
                  <>
                    {d}
                    <span className="sr"> dias</span>
                  </>
                ),
              }))}
              valor={dias}
              aoMudar={mudarDias}
              erro={tentou && !dias ? 'Escolha uma opção.' : undefined}
              linha
            />
          )}
          <Revelar semRolar pergunta="minutos">
            <Escolha
              nome="minutos"
              legenda="Quantos minutos por treino?"
              opcoes={[
                ...MINUTOS.map((m) => ({
                  id: m as OpcaoMinutos,
                  texto: (
                    <>
                      {m}
                      <span className="sr"> min</span>
                    </>
                  ) as ReactNode,
                })),
                { id: 'outro' as OpcaoMinutos, texto: (<span className="palavra">Outro</span>) as ReactNode },
              ]}
              valor={opMin}
              aoMudar={escolherMin}
              erro={tentou && !opMin ? 'Escolha uma opção.' : undefined}
              linha
            />
            {opMin === 'outro' && (
              <Numero
                rotulo="Outro: quantos minutos?"
                ajuda="Entre 20 e 150 minutos."
                valor={min}
                aoMudar={setMin}
                min={20}
                max={150}
                passo={5}
                sufixo="min"
                erro={tentou && !minOk ? 'Use um número inteiro de 20 a 150.' : undefined}
              />
            )}
          </Revelar>
          <Revelar semRolar pergunta="divisao">
            <fieldset className="campo">
              <legend>Priorizar algum grupo? (opcional)</legend>
              <p className="ajuda">
                Escolha até 2.
              </p>
              <div className="opcoes grade">
                {GRUPOS_IDS.map((g) => (
                  <Marcar key={g} marcado={prio.includes(g)} aoMudar={(v) => setPrio((p) => (v ? [...p, g] : p.filter((x) => x !== g)))}>
                    {NOME_GRUPO[g][0]!.toUpperCase() + NOME_GRUPO[g].slice(1)}
                  </Marcar>
                ))}
              </div>
              {notaDoFoco(prio) && (
                <p className="ajuda" role="status">
                  {notaDoFoco(prio)}
                </p>
              )}
            </fieldset>
          </Revelar>
          {dias && !proprio && opcoesDivisao.length > 1 && (
            <fieldset className="campo">
              <legend>Como prefere dividir? (opcional)</legend>
              <p className="ajuda">
                Rendem o mesmo: escolha a que cabe na sua semana.
              </p>
              <div className="opcoes">
                {opcoesDivisao.map((o) => (
                  <label key={o.id} className="opcao divisao">
                    <input type="radio" name="divisao" checked={divisaoValida === o.id} onChange={() => setDivisao(o.id)} />
                    <span>
                      <b>{o.nome}</b>
                      {o.recomendada && <span className="etiqueta"> Recomendada</span>}
                      <br />
                      <small>
                        Cada músculo {o.frequencia === '1' ? '1 vez' : `${o.frequencia} vezes`} por semana
                        {minOk ? ` · cerca de ${exerciciosPorSessao(minutos!)} exercícios por treino` : ''}. {o.descricao}
                        {o.aviso && <> {o.aviso}</>}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
              {divisaoValida && (
                <button type="button" className="btn sec" onClick={() => setDivisao(undefined)}>
                  Deixar o app escolher
                </button>
              )}
              <p className="ajuda">Os minutos de cada treino aparecem no programa, porque dependem do seu equipamento.</p>
            </fieldset>
          )}
          {/* lote 3 do redesign: o objetivo saiu do cadastro ("ganhar músculo" é o padrão) e fica em Ajustes; vem depois do
              foco e da divisão, que o bloco "Divisão e foco" abre juntos */}
          <div data-pergunta="objetivo" className="ancora-objetivo">
            <Escolha
              nome="objetivo"
              legenda="O que você quer agora? (opcional)"
              ajuda="Sem escolha, o programa é para ganhar músculo."
              opcoes={OBJETIVOS_TEXTO}
              valor={objetivo}
              aoMudar={setObjetivo}
            />
            {proprio && objetivo === 'forca' && <p className="ajuda">No treino que você trouxe, as repetições que você disse continuam as suas.</p>}
          </div>
          <div className="acao-fixa">
            <button type="submit" className="btn">
              Salvar
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
