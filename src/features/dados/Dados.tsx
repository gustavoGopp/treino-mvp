import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import { textoUltimaCopia } from '../../domain/dados';
import { NOME_GRUPO } from '../../domain/gerador';
import { NOME_CURTO } from '../onboarding/inventarioForm';
import type { Estado } from '../../storage/esquema';
import { lerCopia, type CopiaLida } from '../../storage/arquivo';
import { consultarPersistencia, lerCopias, lerIlegivel, lerNaoLidas, type CopiaLegivel } from '../../storage/lerCopias';
import { lerBruto } from '../../storage/idb';
import { migrar } from '../../storage/migracao';
import { AvisoSalvar } from '../app/avisos';
import { baixarCopia } from '../app/copia';
import { AVISO_DA_COPIA, guardarCopia, podeMandarCopia, RESPOSTA_DA_COPIA } from '../app/mandarCopia';
import { agoraIso, useApp } from '../app/estado';
import { apagarLocal, apagarTodosLocais, dataCurta, entrouComGoogle, GOOGLE, gravarLocal, lerLocal, LOCAL } from '../app/local';
import { AvisarProblema } from '../app/AvisarProblema';
import { TextoAvisoCurto, TextoGoogleCurto, TextoFotoCurto } from '../app/privacidade';
import { AVISO_CHAVE, avisoDisponivel, desligarAviso, estadoDoAviso, ligarAviso } from '../treino/aviso';
import { aplicarTema, definirTema, useTema } from '../app/cor';
import { Icone } from '../app/icones';
import { NavInferior, PorQue, Titulo, Topo } from '../app/ui';
import { Folha } from '../app/Folha';
import { treinosPorSemana } from '../trazer/dias';
import { ComoEstava } from './ComoEstava';
import { LinhaDados } from './LinhaDados';
import { comCopiaDeAntes, comProgramaDeAntes } from './voltar';
import { EscolhaEstiloBoneco } from './EstiloBoneco';
import { definir3d } from '../app/boneco3d';
import { apagarEstiloBoneco } from '../app/estiloBoneco';

// Ajustes: exportar e importar em JSON, apagar tudo e refazer a triagem. Nada sai do aparelho sem a pessoa.
// R5c: a data da última cópia (dados.copia), o aviso quando o navegador nega o armazenamento persistente
// (dados.persistente), a autorização da foto (privacidade.foto), os termos e o "Avisar um problema".
// Visual novo, parte C (01/01/2027): o plano em blocos no alto, e embaixo "No treino", "Meus dados" e "Saúde e ajuda".
// "Apagar todos os dados" continua por último, confirmado num diálogo.
const ComGoogle = lazy(() => import('../google/ComGoogle').then((m) => ({ default: m.ComGoogle })));
const CORES = [
  ['light', 'Claras'],
  ['dark', 'Escuras'],
  ['', 'Do celular'],
] as const;
const OBJETIVO = { cutting: 'Manter o músculo enquanto perco peso', forca: 'Ficar mais forte', saude: 'Saúde e disposição', hipertrofia: 'Ganhar músculo' } as const;
export function Dados() {
  const { estado, carregado, persistente, erroCarga, cargaFalhou, substituir, limpar } = useApp();
  const navigate = useNavigate();
  const arquivo = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [erro, setErro] = useState('');
  /** Os dados de antes de trazer uma cópia, ou de voltar a uma: o "Desfazer" ao lado da mensagem. Depois, a folha "Voltar a como estava". */
  const [desfazer, setDesfazer] = useState<{ estado: Estado; ultimaCopia: string } | null>(null);
  // lote 5 do redesign: a cópia e o apagar abrem em folhas; apagar é o único diálogo de confirmação
  const tema = useTema();
  const [folha, setFolha] = useState<'guardar' | 'trazer' | 'foto' | 'aviso' | 'apagar' | 'voltar' | null>(null);
  const [aviso, setAviso] = useState(estadoDoAviso);
  const [comGoogle, setComGoogle] = useState(() => GOOGLE && !!entrouComGoogle());
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [copiaLida, setCopiaLida] = useState<CopiaLida | null>(null);
  const [mandar] = useState(podeMandarCopia);
  const [ultimaCopia, setUltimaCopia] = useState(() => lerLocal(LOCAL.ultimaCopia));
  const [fotoEm, setFotoEm] = useState(() => lerLocal(LOCAL.fotoConsentimento));
  const [consultada, setConsultada] = useState<boolean | null>(null);
  useEffect(() => {
    // Só consulta (não pede): o pedido acontece quando a pessoa salva algo (estado.tsx).
    let vivo = true;
    void consultarPersistencia().then((p) => vivo && setConsultada(p));
    return () => {
      vivo = false;
    };
  }, []);
  // O dado antigo que o app não leu: ainda na chave principal (cargaFalhou) ou já guardado à parte, depois de um salvar.
  const [naoLidos, setNaoLidos] = useState<unknown[]>([]);
  // As cópias automáticas (storage/copias.ts) e, se a versão de hoje já lê o dado antigo, ele também.
  const [copias, setCopias] = useState<CopiaLegivel[]>([]);
  const [relerCopias, setRelerCopias] = useState(0);
  useEffect(() => {
    let vivo = true;
    void Promise.all([lerIlegivel(), lerCopias(), lerNaoLidas()])
      .then(([bruto, lista, naoLidas]) => {
        if (!vivo) return;
        const lido = bruto === undefined ? undefined : migrar(bruto);
        setNaoLidos([...(lido && !lido.ok ? [bruto] : []), ...naoLidas]);
        setCopias(lido?.ok ? [{ em: RESERVA, motivo: 'ilegivel', estado: lido.estado }, ...lista] : lista);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [cargaFalhou, relerCopias]);
  // a resposta de uma ação (exportado, importado, autorização retirada) aparece presa acima da navegação e some sozinha
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 8000);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(
    () => () => {
      if (GOOGLE && lerLocal(LOCAL.google)) void import('../google/ligacao').then((m) => m.soltar()).catch(() => undefined);
    },
    [],
  );
  if (!carregado) return null;
  const guardaPermanente = persistente ?? consultada;

  const temDados = Object.keys(estado).length > 1;

  const exportar = () => {
    baixarCopia(estado);
    setUltimaCopia(lerLocal(LOCAL.ultimaCopia));
    setErro('');
    setMsg(RESPOSTA_DA_COPIA.baixada);
  };

  /** Pelo compartilhar do celular. Quem desiste no meio continua na folha. */
  const mandarCopia = async () => {
    const d = await guardarCopia(estado);
    if (d === 'cancelada') setMsg('A cópia não foi mandada.');
    if (d === 'cancelada' || d === 'aberta') return;
    setUltimaCopia(lerLocal(LOCAL.ultimaCopia));
    setErro('');
    setMsg(RESPOSTA_DA_COPIA[d]);
    setFolha(null);
  };

  const exportarNaoLido = async () => {
    setMsg('');
    try {
      const guardado = cargaFalhou ? await lerBruto() : undefined;
      const brutos = [...(guardado === undefined ? [] : [guardado]), ...naoLidos];
      if (!brutos.length) {
        setErro('Não há dados antigos guardados neste aparelho.');
        return;
      }
      // um arquivo só, mesmo com mais de um dado: o celular pode barrar o segundo arquivo seguido
      baixarCopia(brutos.length === 1 ? brutos[0] : brutos, new Date(), false);
      setErro('');
      setMsg('Arquivo exportado com os dados que o app não conseguiu ler. Guarde-o: ele tem seus dados de saúde.');
    } catch {
      setErro('Não foi possível ler os dados deste aparelho.');
    }
  };

  /** Lê o arquivo escolhido e mostra o que ele traz, sem trocar nada ainda. */
  const escolher = async (f: File | undefined) => {
    setNomeArquivo(f?.name ?? '');
    setCopiaLida(null);
    setErro('');
    if (!f) return;
    let r: ReturnType<typeof lerCopia>;
    try {
      r = lerCopia(await f.text());
    } catch {
      r = { ok: false, erro: 'Não deu para ler o arquivo.' };
    }
    if (arquivo.current?.files?.[0] !== f) return; // a pessoa já escolheu outro, ou fechou a folha
    if (r.ok) setCopiaLida(r);
    else setErro(`Não foi possível importar. ${r.erro} Seus dados atuais não foram alterados.`);
  };

  /** Troca os dados e deixa o "Desfazer" à mão. Se não der para guardar os de hoje, não troca nada e diz por quê. */
  const trocar = async (novo: Estado, motivo?: 'programa') => {
    // com o "Desfazer" à mão, a troca ainda não vai ao Google Drive
    if (entrouComGoogle()) await (await import('../google/ligacao')).segurar();
    if (!(await substituir(novo, motivo))) {
      setErro('Não deu para guardar os dados de hoje antes da troca, e nada mudou. Exporte uma cópia, libere espaço no aparelho e tente de novo.');
      return false;
    }
    setDesfazer({ estado, ultimaCopia });
    setRelerCopias((n) => n + 1);
    return true;
  };

  /** Troca os dados pelos da cópia que a tela acabou de mostrar. */
  const importar = async (c: CopiaLida) => {
    fecharTrazer();
    if (!(await trocar(c.estado))) return;
    // o que está no aparelho agora é o que está nesta cópia: a data dela é a da última cópia (data no futuro não vale)
    if (c.feitaEm && Date.parse(c.feitaEm) <= Date.now()) gravarLocal(LOCAL.ultimaCopia, c.feitaEm);
    else apagarLocal(LOCAL.ultimaCopia);
    setUltimaCopia(lerLocal(LOCAL.ultimaCopia));
    setMsg('Dados importados.');
  };
  const voltarAtras = async () => {
    setErro('');
    if (!desfazer || !(await trocar(desfazer.estado))) return;
    if (desfazer.ultimaCopia) gravarLocal(LOCAL.ultimaCopia, desfazer.ultimaCopia);
    else apagarLocal(LOCAL.ultimaCopia);
    setUltimaCopia(desfazer.ultimaCopia);
    setDesfazer(null);
    setMsg('Tudo como estava antes.');
  };
  const voltarA = async (c: CopiaLegivel) => {
    const soPrograma = c.motivo === 'programa';
    setErro('');
    setFolha(null);
    const ok = soPrograma ? await trocar(comProgramaDeAntes(estado, c.estado), 'programa') : await trocar(comCopiaDeAntes(estado, c, agoraIso()));
    if (ok) setMsg(soPrograma ? 'Programa de antes de volta.' : 'Dados de volta.');
  };

  /** Fechar sem importar esquece o arquivo: a folha reabre vazia, e o erro dele não fica na página. */
  const fecharTrazer = () => {
    setNomeArquivo('');
    setCopiaLida(null);
    setErro('');
    setFolha(null);
  };

  const apagar = async () => {
    // antes: o que está no Drive não pode voltar para o aparelho que acabou de ser limpo
    const saiu = entrouComGoogle() && (await import('../google/ligacao')).sair();
    await limpar();
    await saiu;
    const faltaSair = lerLocal(LOCAL.googleSair);
    apagarTodosLocais();
    if (faltaSair) gravarLocal(LOCAL.googleSair, faltaSair);
    aplicarTema();
    void desligarAviso(); // o endereço de aviso deste aparelho também some
    apagarEstiloBoneco();
    definir3d(true);
    setFolha(null);
    // a abertura diz que apagou (pacote D2): antes a pessoa caía nela sem nenhuma palavra sobre o que aconteceu
    navigate('/', { state: { apagou: true } });
  };

  const r = estado.rotina;
  const proprio = estado.treinoProprio;
  const locais = estado.locais ?? [];
  const evitando = [...(estado.restricoes?.evitarEquipamentos ?? []).map((i) => NOME_CURTO[i]), ...(estado.restricoes?.evitarExercicios ?? []).map((i) => POR_ID[i]?.nome ?? i)];
  const erroNaPagina = erro && folha !== 'trazer';

  return (
    <div className={estado.programa ? 'wrap app com-nav ajustes' : 'wrap app ajustes'} data-cor="peito">
      {!estado.programa && <Topo direita={<Link to="/">Início</Link>} />}
      <main className="conteudo dados">
        {r ? (
          <div className="alto-do-plano">
            <Titulo>Meu plano</Titulo>
            <ul className="blocos" aria-label="Meu plano">
              {proprio ? (
                <Bloco para="/trazer?passo=conferir" valor={`${treinosPorSemana(proprio.dias)}x`} titulo="por semana" desenho={<DesenhoDias dias={treinosPorSemana(proprio.dias)} />} />
              ) : (
                <Bloco para="/comecar/rotina?de=dados" valor={`${r.diasSemana} dias`} titulo="por semana" desenho={<DesenhoDias dias={r.diasSemana} />} />
              )}
              <Bloco para="/comecar/rotina?de=dados&foco=minutos" valor={`${r.minutosSessao} min`} titulo="por treino" desenho={<DesenhoMinutos minutos={r.minutosSessao} />} />
              <Bloco para="/comecar/rotina?de=dados&foco=objetivo" valor={OBJETIVO[r.objetivo ?? 'hipertrofia']} titulo="Objetivo" desenho={<DesenhoAlvo />} />
              {locais.length > 0 && <Bloco para="/locais" valor={locais.map((l) => l.nome).join(', ')} titulo="Meus locais" desenho={<Icone nome="map-pin" />} />}
              {estado.programa &&
                (proprio ? (
                  <Bloco para="/comecar/rotina?de=dados&foco=divisao" valor="Músculos em foco" titulo={r.prioridades.map((g) => NOME_GRUPO[g]).join(', ') || 'Nenhum'} largo />
                ) : (
                  <Bloco para="/comecar/rotina?de=dados&foco=divisao" valor="Divisão e foco" titulo={[estado.programa.programa.divisao, ...r.prioridades.map((g) => NOME_GRUPO[g])].join(', ')} largo />
                ))}
              {estado.programa &&
                (proprio ? (
                  <Bloco para="/trazer?passo=resultado" valor="O treino que você trouxe" titulo="Ver como está e mudar" largo />
                ) : (
                  <Bloco para="/trazer?passo=contar" valor="Já tenho um treino" titulo="Trazer o meu e ver como está" largo />
                ))}
              {estado.programa && <Bloco para="/comecar/restricoes" valor="O que evitar" titulo={evitando.length ? resumoDoQueEvita(evitando) : 'Nada marcado'} largo />}
            </ul>
          </div>
        ) : (
          <Titulo>Ajustes</Titulo>
        )}
        <AvisoSalvar />
        {erroCarga && (
          <div className="caixa-erro" role="alert">
            {erroCarga}
          </div>
        )}
        {(cargaFalhou || naoLidos.length > 0) && (
          <div className="warnbox pilha" role="note">
            <p>Os dados que o app não conseguiu ler continuam guardados neste aparelho. Exporte-os para não perdê-los.</p>
            <button type="button" className="btn sec" onClick={() => void exportarNaoLido()}>
              Exportar esses dados
            </button>
          </div>
        )}
        <p role="status" className="status aviso-preso">
          {msg}
        </p>
        {erroNaPagina && (
          <div className="caixa-erro" role="alert">
            {erro}
          </div>
        )}

        <Grupo rotulo="No treino">
          {avisoDisponivel() && (
            <ul className="linhas-dados">
              <LinhaDados aoTocar={() => setFolha('aviso')} titulo="Aviso do descanso">
                {aviso === 'ligado' ? 'Ligado' : 'Desligado'}
              </LinhaDados>
            </ul>
          )}
          <fieldset className="campo cores-da-tela">
            <legend>Cores da tela</legend>
            <div className="escolha-junta">
              {CORES.map(([t, nome]) => (
                <label key={t}>
                  <input type="radio" name="cores" checked={tema === t} onChange={() => definirTema(t)} />
                  <span>{nome}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <EscolhaEstiloBoneco />
        </Grupo>

        <Grupo rotulo="Meus dados">
          <p>
            <b>{comGoogle ? 'Tudo fica neste aparelho e no seu Google Drive.' : 'Tudo fica guardado só neste aparelho.'}</b>{' '}
            {/* o texto da foto, com o selo dele (a regra e a fonte), vem inteiro de privacidade.tsx */}
            <PorQue essencial regras={[]} titulo="O que sai deste aparelho" rotulo="o que sai daqui">
              <p>
                <TextoFotoCurto />
              </p>
              {GOOGLE && (
                <p>
                  <TextoGoogleCurto />
                </p>
              )}
              {AVISO_CHAVE && (
                <p>
                  <TextoAvisoCurto />
                </p>
              )}
            </PorQue>
          </p>
          {guardaPermanente === false && (
            <div className="warnbox" role="note">
              <p>
                <b>Este navegador pode apagar seus dados.</b> Guarde uma cópia.{' '}
                <PorQue essencial regras={['dados.persistente']} titulo="O navegador e os seus dados">
                  <p>
                    Este navegador não garantiu guardar seus dados de forma permanente: ele pode apagá-los se faltar espaço. Instalar o app na
                    tela inicial ajuda; exportar uma cópia protege.
                  </p>
                </PorQue>
              </p>
            </div>
          )}
          {GOOGLE && (
            <Suspense fallback={null}>
              <ComGoogle aoMudar={setComGoogle} aoVoltar={voltarA} />
            </Suspense>
          )}
          <p className="ajuda">Última cópia: {textoUltimaCopia(ultimaCopia || undefined, agoraIso())}</p>
          <div className="dois-botoes">
            <button type="button" className="btn sec" aria-haspopup="dialog" onClick={() => setFolha('guardar')}>
              Guardar uma cópia
            </button>
            <button type="button" className="btn sec" aria-haspopup="dialog" onClick={() => setFolha('trazer')}>
              Trazer uma cópia
            </button>
          </div>
          {desfazer && !estado.sessaoAtual && (
            <button type="button" className="link-botao desfazer-geracao" onClick={() => void voltarAtras()}>
              Desfazer a troca
            </button>
          )}
          {copias.length > 0 && (
            <ul className="linhas-dados">
              <LinhaDados aoTocar={() => setFolha('voltar')} titulo="Voltar a como estava">
                {copias.some((c) => c.motivo === 'programa') ? 'Programa de antes e cópias automáticas' : 'Cópias automáticas deste aparelho'}
              </LinhaDados>
            </ul>
          )}
        </Grupo>

        <Grupo rotulo="Saúde e ajuda">
          <ul className="linhas-dados">
            <LinhaDados para="/comecar/triagem" titulo="Refazer as perguntas de saúde" />
            <LinhaDados para="/entenda" titulo="Entenda o treino">
              O porquê e as fontes
            </LinhaDados>
            {fotoEm && (
              <LinhaDados aoTocar={() => setFolha('foto')} titulo="Foto do equipamento">
                Autorizada em {dataCurta(fotoEm)}
              </LinhaDados>
            )}
            <LinhaDados para="/termos" titulo="Termos de uso e privacidade" />
          </ul>
        </Grupo>

        <AvisarProblema />

        <button type="button" className="btn sec perigo-sec" aria-haspopup="dialog" onClick={() => setFolha('apagar')} disabled={!temDados}>
          Apagar todos os dados
        </button>

        <p className="muted">
          Versão {__VERSAO__} · {new Date(__DATA_BUILD__).toLocaleDateString('pt-BR')}
        </p>

        {folha === 'guardar' && (
          <Folha titulo="Guardar uma cópia" aoFechar={() => setFolha(null)}>
            <p>
              O navegador pode apagar dados de sites pouco usados. Instale o app na tela inicial e exporte uma cópia de vez em quando.
            </p>
            <p>
              <b>Última cópia: {textoUltimaCopia(ultimaCopia || undefined, agoraIso())}</b>
              {ultimaCopia ? ` (${dataCurta(ultimaCopia)}).` : '.'}
            </p>
            {guardaPermanente === true && <p>Este navegador aceitou guardar seus dados de forma permanente.</p>}
            {mandar && (
              <>
                <button type="button" className="btn" onClick={() => void mandarCopia()} disabled={!temDados}>
                  Guardar uma cópia
                </button>
                <p className="ajuda">{AVISO_DA_COPIA}</p>
                {msg && (
                  <p className="status" role="status">
                    {msg}
                  </p>
                )}
              </>
            )}
            <button
              type="button"
              className={mandar ? 'btn sec' : 'btn'}
              onClick={() => {
                exportar();
                setFolha(null);
              }}
              disabled={!temDados}
            >
              Exportar meus dados (JSON)
            </button>
          </Folha>
        )}
        {folha === 'trazer' && (
          <Folha titulo="Trazer uma cópia" aoFechar={fecharTrazer}>
            <p>Importar substitui os dados deste aparelho pelos do arquivo.</p>
            {/* pacote D2 (22/11/2026): o que está no aparelho vai ser substituído; antes de escolher o arquivo, a tela
                oferece guardar o que há hoje */}
            {temDados && (
              <button type="button" className="btn sec" onClick={exportar}>
                Guardar antes os dados de hoje
              </button>
            )}
            {msg && (
              <p className="status" role="status">
                {msg}
              </p>
            )}
            {erro && (
              <div className="caixa-erro" role="alert">
                {erro}
              </div>
            )}
            <div className="arquivo-campo">
              <input
                id="arquivo"
                ref={arquivo}
                type="file"
                accept="application/json,.json,text/plain,.txt"
                className="sr"
                aria-label="Arquivo exportado pelo treino-mvp"
                onChange={(e) => void escolher(e.target.files?.[0])}
              />
              <label htmlFor="arquivo" className="btn sec">
                Escolher o arquivo
              </label>
              <span className="arquivo-nome">{nomeArquivo ? `Escolhido: ${nomeArquivo}` : 'Nenhum arquivo escolhido.'}</span>
            </div>
            {copiaLida && (
              <p role="status">
                <b>
                  {copiaLida.feitaEm ? `Cópia de ${dataCurta(copiaLida.feitaEm)}` : 'Cópia sem data'}, com {emTreinos(copiaLida.estado)}.
                </b>{' '}
                Neste aparelho: {emTreinos(estado)}.
              </p>
            )}
            <button
              type="button"
              className="btn"
              disabled={!copiaLida}
              aria-describedby={nomeArquivo ? undefined : 'falta-arquivo'}
              onClick={() => copiaLida && void importar(copiaLida)}
            >
              Importar dados
            </button>
            {!nomeArquivo && (
              <p className="falta" id="falta-arquivo">
                Falta escolher o arquivo.
              </p>
            )}
          </Folha>
        )}
        {folha === 'voltar' && <ComoEstava copias={copias} estado={estado} treinos={emTreinos} aoVoltar={(c) => void voltarA(c)} aoFechar={() => setFolha(null)} />}
        {folha === 'foto' && fotoEm && (
          <Folha titulo="Foto do equipamento" aoFechar={() => setFolha(null)}>
            <p>
              Você autorizou o envio das fotos à Anthropic, nos EUA, em {dataCurta(fotoEm)}. Se retirar, a foto pede a autorização de novo
              antes do próximo envio.
            </p>
            <button
              type="button"
              className="btn sec"
              onClick={() => {
                apagarLocal(LOCAL.fotoConsentimento);
                setFotoEm('');
                setErro('');
                setMsg('Autorização da foto retirada.');
                setFolha(null);
              }}
            >
              Retirar a autorização da foto
            </button>
          </Folha>
        )}
        {folha === 'aviso' && (
          <Folha titulo="Aviso do descanso" aoFechar={() => setFolha(null)}>
            <p>
              <TextoAvisoCurto />
            </p>
            <button
              type="button"
              className="btn sec"
              onClick={() => {
                void (aviso === 'ligado' ? desligarAviso().then(estadoDoAviso) : ligarAviso()).then((e) => {
                  setAviso(e);
                  setFolha(null);
                });
              }}
            >
              {aviso === 'ligado' ? 'Desligar o aviso' : 'Ligar o aviso'}
            </button>
          </Folha>
        )}
        {folha === 'apagar' && (
          <Folha titulo="Apagar todos os dados?" aoFechar={() => setFolha(null)} rotuloFechar="Voltar">
            <p>O perfil, o programa e os treinos saem deste aparelho e não voltam.</p>
            {comGoogle && <p>A cópia no seu Google Drive continua lá. Para apagá-la também, toque antes em “Google Drive”, em Ajustes.</p>}
            {/* pacote D2 (22/11/2026): duas saídas (apagar ou "Voltar", no alto); eram três, com um "Cancelar" a mais.
                "Guardar uma cópia antes" deixou de ser só uma frase: é um botão, e a folha continua aberta */}
            {msg && (
              <p className="status" role="status">
                {msg}
              </p>
            )}
            <div className="pilha">
              <button type="button" className="btn sec" onClick={exportar}>
                Guardar uma cópia antes
              </button>
              <button type="button" className="btn perigo" onClick={apagar}>
                Apagar tudo
              </button>
            </div>
          </Folha>
        )}
      </main>
      {estado.programa && <NavInferior atual="dados" />}
    </div>
  );
}

/** A reserva do dado ilegível não guarda a data. */
const RESERVA = 'reserva';

/** "3 treinos", "nenhum treino e 1 em andamento": o que se perde ou se ganha na troca. */
function emTreinos(e: Estado): string {
  const n = e.historico.length;
  return `${n === 0 ? 'nenhum treino' : n === 1 ? '1 treino' : `${n} treinos`}${e.sessaoAtual ? ' e 1 em andamento' : ''}`;
}

/** Um assunto de Ajustes: o título e uma caixa com o que se muda ali. */
function Grupo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="grupo-dados" aria-labelledby={id}>
      <h2 id={id} className="secao">
        {rotulo}
      </h2>
      <div className="caixa-dados">{children}</div>
    </section>
  );
}

/** Um bloco do plano: o que vale hoje, em letra grande, e um toque para mudar. */
function Bloco({ para, valor, titulo, desenho, largo }: { para: string; valor: string; titulo: string; desenho?: ReactNode; largo?: boolean }) {
  return (
    <li className={largo ? 'largo' : undefined}>
      <Link to={para}>
        {desenho && <span className="bloco-desenho">{desenho}</span>}
        <span>
          <b>{valor}</b> <small>{titulo}</small>
        </span>
        <Icone nome={largo ? 'chevron-right' : 'pencil'} />
      </Link>
    </li>
  );
}

const resumoDoQueEvita = (nomes: string[]) => nomes.slice(0, 2).join(', ') + (nomes.length > 2 ? ` e mais ${nomes.length - 2}` : '');

/** Sete traços, um por dia; os cheios são quantos a pessoa treina, não quais. */
const DesenhoDias = ({ dias }: { dias: number }) => (
  <svg viewBox="0 0 74 28" aria-hidden="true">
    {Array.from({ length: 7 }, (_, i) => (
      <rect key={i} x={i * 11} width="8" height="28" rx="3" className={i < dias ? 'cheio' : undefined} />
    ))}
  </svg>
);
/** Uma volta é uma hora; acima disso o anel fica inteiro. */
const DesenhoMinutos = ({ minutos }: { minutos: number }) => (
  <svg viewBox="0 0 44 44" aria-hidden="true">
    <circle cx="22" cy="22" r="17" className="anel" />
    <circle cx="22" cy="22" r="17" className="anel cheio" pathLength="60" strokeDasharray={`${Math.min(60, minutos)} 60`} transform="rotate(-90 22 22)" />
  </svg>
);
const DesenhoAlvo = () => (
  <svg viewBox="0 0 44 44" aria-hidden="true">
    <circle cx="22" cy="22" r="18" className="alvo" />
    <circle cx="22" cy="22" r="8" className="alvo" />
  </svg>
);
