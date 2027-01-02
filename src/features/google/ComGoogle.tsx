import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { CopiaLegivel } from '../../storage/lerCopias';
import { estaInstalado } from '../app/avisos';
import { agoraIso, useApp } from '../app/estado';
import { Folha } from '../app/Folha';
import { LinhaDados } from '../dados/LinhaDados';
import { ehIphone } from '../treino/aviso';
import { AUTORIZACAO } from './autorizacao';
import { type Codigo, driveDaPessoa, Falha, gravarLigacao, lerLigacao, servidor } from './drive';
import { apagarDoDrive, atualizarAgora, ligar, saoMeus, sair, useSituacao, type Situacao } from './ligacao';
import { diasGuardados, lerArquivo } from './sincronizar';

const treinos = (n: number) => (n === 1 ? '1 treino' : `${n} treinos`);
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function comoEsta(s: Situacao, em?: string): string {
  const ultima = em ? ` Última vez: ${quando(em)}.` : '';
  switch (s.como) {
    case 'atualizando':
      return 'Atualizando…';
    case 'segurado':
      return `Atualiza quando você sair de Ajustes.${ultima}`;
    case 'treino-aberto':
      return `Atualiza quando o treino terminar.${ultima}`;
    case 'rede':
      return `Sem internet. Atualiza quando ela voltar.${ultima}`;
    case 'app-antigo':
      return 'Seu outro aparelho tem uma versão mais nova do app. Feche e abra o app aqui para atualizar.';
    case 'ilegivel':
      return 'O app não conseguiu ler o que está no seu Drive, e não mexeu lá. Seus treinos continuam neste aparelho.';
    case 'perguntar':
      return 'Falta uma resposta sua.';
    case 'entrar':
      return `Entre de novo para continuar atualizando.${ultima}`;
    case 'cheio':
      return `Seu Google Drive está cheio. Libere espaço nele.${ultima}`;
    case 'erro':
      return `Não deu para atualizar agora.${ultima}`;
    default:
      return em ? `Atualizado em ${quando(em)}` : 'Atualizando…';
  }
}

/** "Entrar com Google" em Ajustes: a linha e a folha dela. `aoVoltar` troca os dados pelos de um dia guardado. */
export function ComGoogle({ aoMudar, aoVoltar }: { aoMudar: (comCopia: boolean) => void; aoVoltar: (c: CopiaLegivel) => Promise<void> }) {
  const [q, setQ] = useSearchParams();
  const volta = q.get('google');
  const [aberta, setAberta] = useState(!!volta);
  const [ligado, setLigado] = useState(() => !!lerLigacao()?.ligado);
  const [erro, setErro] = useState('');
  const situacao = useSituacao();

  // sem a permissão, não dá para dizer que há uma cópia no Drive: ela pode ter sido apagada por outro aparelho
  const comCopia = ligado && situacao.como !== 'entrar';
  useEffect(() => aoMudar(comCopia), [aoMudar, comCopia]);
  useEffect(() => {
    if (!volta) return;
    setQ({}, { replace: true });
    // só vale a volta de quem aceitou neste aparelho: um link de fora não liga nada
    if (volta === 'ok' && lerLigacao()) {
      ligar();
      setLigado(true);
    } else if (volta === 'negado') setErro(NEGADO);
    else if (volta !== 'entrar') setErro('Não deu para entrar. Tente de novo.');
    // uma vez, na volta do Google
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volta]);

  const texto = comoEsta(situacao, lerLigacao()?.em);
  return (
    <>
      <ul className="linhas-dados">
        {ligado ? (
          <LinhaDados aoTocar={() => setAberta(true)} titulo="Google Drive">
            {texto}
          </LinhaDados>
        ) : (
          <LinhaDados aoTocar={() => setAberta(true)} titulo="Entrar com Google">
            Para usar em mais de um aparelho
          </LinhaDados>
        )}
      </ul>
      {aberta && (
        <Folha titulo={ligado ? 'Google Drive' : 'Entrar com Google'} aoFechar={() => setAberta(false)}>
          {erro && (
            <div className="caixa-erro" role="alert">
              {erro}
            </div>
          )}
          {ligado ? (
            <Ligado
              texto={texto}
              situacao={situacao}
              aoErrar={setErro}
              aoSair={() => {
                setLigado(false);
                setErro('');
                setAberta(false);
              }}
              aoVoltar={async (c) => {
                setAberta(false);
                await aoVoltar(c);
              }}
            />
          ) : (
            <Entrar
              aoErrar={setErro}
              aoEntrar={() => {
                ligar();
                setLigado(true);
              }}
            />
          )}
        </Folha>
      )}
    </>
  );
}
const NEGADO = 'O Google não deu a permissão. Entre de novo e deixe marcada a permissão do Google Drive.';

/**
 * No navegador, a pessoa vai à tela do Google e volta. No iPhone com o app na tela de início, a volta cairia no Safari, que não
 * divide nada com o app: ali a entrada é por código, digitado na página do Google. O código fica anotado: o iPhone pode fechar o app enquanto isso.
 */
function Entrar({ aoErrar, aoEntrar }: { aoErrar: (e: string) => void; aoEntrar: () => void }) {
  const [codigo, setCodigo] = useState<Codigo | null>(() => {
    const c = lerLigacao()?.codigo;
    return c && c.ate > Date.now() ? c : null;
  });
  const [pedindo, setPedindo] = useState(false);
  const fim = useRef({ aoErrar, aoEntrar });
  fim.current = { aoErrar, aoEntrar };

  const entrar = async () => {
    aoErrar('');
    gravarLigacao({ aceitoEm: agoraIso() });
    if (!(ehIphone() && estaInstalado())) {
      window.location.assign('/api/google?acao=entrar');
      return;
    }
    setPedindo(true);
    try {
      const { segundos, ...c } = await servidor<Omit<Codigo, 'ate'> & { segundos: number }>('codigo');
      const novo = { ...c, ate: Date.now() + segundos * 1000 };
      gravarLigacao({ aceitoEm: agoraIso(), codigo: novo });
      setCodigo(novo);
    } catch (e) {
      aoErrar(e instanceof Falha && e.motivo === 'rede' ? 'Sem internet. Tente quando ela voltar.' : 'Não deu para entrar. Tente de novo.');
    }
    setPedindo(false);
  };

  useEffect(() => {
    if (!codigo) return;
    let marcado: ReturnType<typeof setTimeout>;
    let vivo = true;
    let espera = codigo.intervalo;
    const ver = async () => {
      // sem internet por um instante (a pessoa está na página do Google): tenta na próxima
      const r = await servidor<{ situacao: 'ok' | 'espere' | 'negado' | 'venceu'; devagar?: true }>('esperar').catch(() => ({ situacao: 'espere' as const, devagar: undefined }));
      if (!vivo) return;
      if (r.situacao === 'ok') return fim.current.aoEntrar();
      if (r.situacao !== 'espere') {
        setCodigo(null);
        gravarLigacao(null);
        return fim.current.aoErrar(r.situacao === 'negado' ? NEGADO : 'O código venceu. Entre de novo.');
      }
      if (r.devagar) espera += 5;
      marcado = setTimeout(() => void ver(), espera * 1000);
    };
    marcado = setTimeout(() => void ver(), espera * 1000);
    return () => {
      vivo = false;
      clearTimeout(marcado);
    };
  }, [codigo]);

  if (codigo)
    return (
      <>
        <p>Digite este código na página do Google e volte aqui:</p>
        <p className="codigo-google">{codigo.codigo}</p>
        <a className="btn" href={codigo.endereco} target="_blank" rel="noreferrer">
          Abrir a página do Google
        </a>
        <p role="status" className="ajuda">
          Esperando você entrar…
        </p>
      </>
    );
  return (
    <>
      <p>{AUTORIZACAO}</p>
      <button type="button" className="btn" disabled={pedindo} onClick={() => void entrar()}>
        Aceitar e entrar com Google
      </button>
    </>
  );
}

function Ligado({ texto, situacao, aoErrar, aoSair, aoVoltar }: { texto: string; situacao: Situacao; aoErrar: (e: string) => void; aoSair: () => void; aoVoltar: (c: CopiaLegivel) => Promise<void> }) {
  const { estado } = useApp();
  const [dias, setDias] = useState<{ id: string; dia: string }[] | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const fazer = async (f: () => Promise<void>, falhou: string) => {
    setOcupado(true);
    aoErrar('');
    try {
      await f();
    } catch (e) {
      aoErrar(e instanceof Falha && e.motivo === 'rede' ? 'Sem internet. Tente quando ela voltar.' : falhou);
      setOcupado(false);
      return;
    }
    setOcupado(false);
  };

  if (situacao.como === 'perguntar')
    return (
      <>
        <p>
          <b>Estes treinos são da mesma pessoa?</b> Neste Google Drive há {treinos(situacao.la)}; neste aparelho, {treinos(situacao.aqui)}. Se você juntar, ficam todos.
        </p>
        <button type="button" className="btn" onClick={saoMeus}>
          São meus: juntar
        </button>
        <button type="button" className="btn sec" onClick={() => void sair().then(aoSair)}>
          Não são: sair do Google
        </button>
      </>
    );
  if (confirmar)
    return (
      <>
        <p>As cópias no Google Drive somem, e todos os seus aparelhos saem do Google. Os treinos de cada aparelho continuam nele.</p>
        <button type="button" className="btn perigo" disabled={ocupado} onClick={() => void fazer(async () => {
          await apagarDoDrive();
          aoSair();
        }, 'Não deu para apagar tudo. Tente de novo.')}>
          Apagar do Google Drive
        </button>
        <button type="button" className="btn sec" onClick={() => setConfirmar(false)}>
          Voltar
        </button>
      </>
    );
  return (
    <>
      <p role="status">{texto}</p>
      {situacao.como === 'entrar' ? (
        <Entrar aoErrar={aoErrar} aoEntrar={ligar} />
      ) : situacao.como === 'em-dia' && estado.programa ? (
        <Link className="btn" to="/programa">
          Ver meu treino
        </Link>
      ) : (
        <button type="button" className="btn" disabled={situacao.como === 'atualizando'} onClick={() => void atualizarAgora()}>
          Atualizar agora
        </button>
      )}
      {dias ? (
        dias.length ? (
          <ul className="lista-copias">
            {dias.map((d) => (
              <li key={d.id}>
                <p id={`dia-${d.dia}`}>
                  <b>{d.dia.split('-').reverse().join('/')}</b>
                </p>
                <button
                  type="button"
                  className="btn sec pequeno"
                  aria-describedby={`dia-${d.dia}`}
                  disabled={ocupado || !!estado.sessaoAtual}
                  onClick={() =>
                    void fazer(async () => {
                      const l = lerArquivo(await driveDaPessoa.ler(d.id));
                      if (typeof l === 'string') throw new Falha('erro');
                      await aoVoltar({ em: l.em, motivo: 'troca', estado: l.estado });
                    }, 'Não deu para abrir este dia.')
                  }
                >
                  Voltar a este dia
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ajuda">Ainda não há dias anteriores guardados.</p>
        )
      ) : (
        situacao.como !== 'entrar' && (
          <button type="button" className="btn sec" disabled={ocupado} onClick={() => void fazer(async () => setDias(diasGuardados(await driveDaPessoa.listar())), 'Não deu para ver os dias guardados.')}>
            Ver os dias anteriores
          </button>
        )
      )}
      <button type="button" className="btn sec" onClick={() => void sair().then(aoSair)}>
        Sair do Google neste aparelho
      </button>
      {situacao.como !== 'entrar' && (
        <button type="button" className="btn sec perigo-sec" onClick={() => setConfirmar(true)}>
          Apagar do Google Drive
        </button>
      )}
    </>
  );
}
