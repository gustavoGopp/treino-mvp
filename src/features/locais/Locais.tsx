import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { comInventario, inventarioReal, localDoPrograma, localPorId, localPrincipal, novoLocalId, porQueNaoApagarLocal, NOME_LOCAL_PADRAO, primeiroPassoPendente, semLocal, type Estado, type Local } from '../../storage/esquema';
import { nomeDaFalta } from '../../domain/locais/opcoes-de-falta';
import { Folha } from '../app/Folha';
import { kitTipicoDe } from '../../domain/taxonomia/atalhos';
import { agoraIso, useApp } from '../app/estado';
import { NavInferior, Titulo, Topo } from '../app/ui';
import { Cena } from '../onboarding/Cena';
import { FormularioInventario } from '../onboarding/Inventario';
import { cenaDoLugar } from '../onboarding/lugares';
import { comInventarioEditado } from './editar';
import { comArtigo, montarPor, NOME_DO_LUGAR, porOnde, sugestaoDeBase } from './base';

// Vários locais de treino (R1b; local.treino-do-dia). Cada local tem um nome que a pessoa escolhe e o seu
// inventário. O programa é montado para o local principal; nos outros, o treino do dia troca o que não der.

/** Nomes para tocar (nada vem marcado); a pessoa pode escrever outro. */
const NOMES = ['Prédio', 'Academia', 'Casa', 'Trabalho'];

/** Por que o app sugere outra base: a mesma frase na folha do local novo e em "Meus locais". */
const porQueTrocarABase = (e: Estado, para: string) => {
  const t = `${comArtigo(para)} tem mais opções que ${comArtigo(localPrincipal(e)!.nome)}. Com o treino montado ${porOnde(para)}, você aproveita os dois lugares: no outro, o app troca o que faltar.`;
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}${e.historico.length ? ' A semana, o histórico e as cargas continuam.' : ''}${
    e.sessaoAtual ? ' Há um treino aberto: a mudança vale depois dele, quando você tocar em "Atualizar" no início.' : ''
  }`;
};

const quantos = (l: Local) => Object.keys(inventarioReal(l)).length;

export function Locais() {
  const { estado, atualizar } = useApp();
  const [aviso, setAviso] = useState('');
  const [apagando, setApagando] = useState<string | undefined>();
  const pendente = primeiroPassoPendente(estado);
  if (pendente) return <Navigate to={pendente.rota} replace />;
  const principal = localPrincipal(estado);
  const locais = estado.locais ?? [];
  const sugerida = sugestaoDeBase(estado);
  const usar = (id: string, nome: string) => {
    const montado = montarPor(estado, id, agoraIso()).programa?.localId === id;
    atualizar((s) => montarPor(s, id, agoraIso()));
    setAviso(
      montado
        ? `Pronto: o treino agora é montado ${porOnde(nome)}.`
        : estado.sessaoAtual
          ? `O treino vai ser montado ${porOnde(nome)}. Termine o treino aberto e toque em "Atualizar" no início.`
          : `O treino vai ser montado ${porOnde(nome)} quando o programa voltar.`,
    );
  };
  const jaMontado = localDoPrograma(estado)?.id === principal?.id;
  return (
    <div className="wrap app com-nav">
      <Topo voltar={{ para: '/dados', rotulo: 'Ajustes' }} />
      <main className="conteudo">
        <Titulo>Meus locais</Titulo>
        <p role="status" className="status">
          {aviso}
        </p>
        {sugerida && (
          <section className="box" aria-labelledby="base-sugerida">
            <h2 id="base-sugerida">Montar o treino {porOnde(sugerida.nome)}?</h2>
            <p>{porQueTrocarABase(estado, sugerida.nome)}</p>
            <div className="acoes-local">
              <button type="button" className="btn pequeno" onClick={() => usar(sugerida.id, sugerida.nome)}>
                Montar {porOnde(sugerida.nome)}
              </button>
            </div>
          </section>
        )}
        <ul className="pilha lista-locais" aria-label="Locais">
          {locais.map((l) => (
            <li key={l.id} className="box local">
              <h2>{l.nome}</h2>
              <p className="ajuda">
                {quantos(l) === 1 ? '1 equipamento' : `${quantos(l)} equipamentos`}
                {l.id === principal?.id && locais.length > 1 ? ` · o treino ${jaMontado ? 'é' : 'vai ser'} montado por aqui` : ''}
              </p>
              {!!l.faltam?.length && <p className="ajuda">Você marcou que não tem: {l.faltam.map((f) => nomeDaFalta(f).toLowerCase()).join(', ')}. Se tiver, toque em Editar e marque de novo.</p>}
              <div className="acoes-local">
                <Link className="btn sec pequeno" to={`/locais/${l.id}`} aria-label={`Editar ${l.nome}`}>
                  Editar
                </Link>
                {/* o da sugestão já tem o botão dele, em cima */}
                {l.id !== principal?.id && l.id !== sugerida?.id && (
                  <button type="button" className="btn sec pequeno" aria-label={`Montar o treino ${porOnde(l.nome)}`} onClick={() => usar(l.id, l.nome)}>
                    Montar o treino por aqui
                  </button>
                )}
                {/* pacote D2 (22/11/2026): não havia como apagar um local */}
                {!porQueNaoApagarLocal(estado, l.id) && (
                  <button type="button" className="btn sec pequeno perigo-sec" aria-haspopup="dialog" aria-label={`Apagar ${l.nome}`} onClick={() => setApagando(l.id)}>
                    Apagar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Link className="btn" to="/locais/novo">
          Novo local
        </Link>
        {apagando && localPorId(estado, apagando) && (
          <Folha titulo={`Apagar ${localPorId(estado, apagando)!.nome}?`} aoFechar={() => setApagando(undefined)} rotuloFechar="Voltar">
            <p>O local e o equipamento dele saem deste aparelho. Os treinos feitos nele continuam no histórico, e o programa não muda.</p>
            <button
              type="button"
              className="btn perigo"
              onClick={() => {
                const nome = localPorId(estado, apagando)!.nome;
                atualizar((s) => semLocal(s, apagando));
                setApagando(undefined);
                setAviso(`${nome} apagado.`);
              }}
            >
              Apagar o local
            </button>
          </Folha>
        )}
      </main>
      <NavInferior atual="dados" />
    </div>
  );
}

/** O nome de um local: os comuns a um toque, ou escrito. */
function NomeDoLocal({ id, rotulo, valor, aoMudar, erro }: { id: string; rotulo: string; valor: string; aoMudar: (v: string) => void; erro?: string }) {
  return (
    <div className={`campo${erro ? ' com-erro' : ''}`}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      {erro && (
        <p className="erro" id={`${id}-erro`}>
          {erro}
        </p>
      )}
      <div className="opcoes linha" role="group" aria-label={rotulo}>
        {NOMES.map((n) => (
          <button key={n} type="button" className="btn sec pequeno" aria-pressed={valor === n} onClick={() => aoMudar(n)}>
            {n}
          </button>
        ))}
      </div>
      <input id={id} type="text" maxLength={40} value={valor} aria-describedby={erro ? `${id}-erro` : undefined} aria-invalid={!!erro || undefined} onChange={(e) => aoMudar(e.target.value)} />
    </div>
  );
}

/** De onde a pessoa veio para "Novo local", e para onde volta depois de salvar. */
const ORIGEM = {
  cadastro: { para: '/pronto', rotulo: 'Agora não' },
  treino: { para: '/programa', rotulo: 'Treino' },
  locais: { para: '/locais', rotulo: 'Meus locais' },
} as const;

/** Cadastro de um local novo (/locais/novo) ou edição de um existente (/locais/:id): nome e a mesma tela de equipamento. */
export function EditarLocal() {
  const { id } = useParams();
  const [busca] = useSearchParams();
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  const novo = id === 'novo' || !id;
  const local = novo ? undefined : localPorId(estado, id);
  const de = busca.get('de');
  const destino = ORIGEM[novo && (de === 'cadastro' || de === 'treino') ? de : 'locais'];
  // o segundo passo do cadastro continua no palco dele, com os dois lugares lado a lado
  const noCadastro = destino === ORIGEM.cadastro;
  const origem = noCadastro && estado.treinoProprio ? { ...destino, para: '/trazer?passo=resultado&de=cadastro' } : destino;
  const [nome, setNome] = useState(local?.nome ?? '');
  /** O nome que o toque num lugar pôs: muda com o lugar, até a pessoa escrever o dela. */
  const [nomeSugerido, setNomeSugerido] = useState('');
  // "Meu local" não diz nada quando há dois botões lado a lado: junto com o 2º lugar, o 1º ganha um nome
  const semNome = novo && estado.locais?.length === 1 && estado.locais[0]!.nome === NOME_LOCAL_PADRAO ? estado.locais[0] : undefined;
  const [primeiro] = useState(semNome);
  const [nomePrimeiro, setNomePrimeiro] = useState(() => NOME_DO_LUGAR[kitTipicoDe(semNome?.inventario) ?? 'corpo'] ?? '');
  const [erros, setErros] = useState<{ nome?: string; primeiro?: string }>({});
  /** O local recém-salvo que o app sugere como base (local.base). */
  const [sugerida, setSugerida] = useState<{ id: string; nome: string } | undefined>();
  const pendente = primeiroPassoPendente(estado);
  if (pendente) return <Navigate to={pendente.rota} replace />;
  if (!novo && !local) return <Navigate to="/locais" replace />;

  // no lugar do formulário: o "voltar" não traz de volta um local que já foi salvo
  const sair = () => navigate(origem.para, { replace: true });
  // a folha põe um passo a mais no histórico (voltar.ts): ele sai primeiro, senão o "voltar" traria o formulário de volta
  const sairDaFolha = () => {
    setSugerida(undefined);
    if ((window.history.state as { folha?: boolean } | null)?.folha) window.addEventListener('popstate', () => setTimeout(sair, 0), { once: true });
    else sair();
  };
  const salvar = (inventario: Parameters<typeof comInventario>[2]) => {
    const n = nome.trim();
    const p = nomePrimeiro.trim();
    const igual = (x: string) => x.toLowerCase() === n.toLowerCase();
    const outros = (estado.locais ?? []).filter((l) => l.id !== local?.id && l.id !== primeiro?.id);
    if (!n || outros.some((l) => igual(l.nome))) {
      setErros({ nome: n ? 'Já existe um local com este nome.' : 'Dê um nome ao local, por exemplo "Prédio" ou "Academia do bairro".' });
      document.getElementById('nome-local')?.focus();
      return;
    }
    if (primeiro && igual(p || primeiro.nome)) {
      setErros({ primeiro: 'Os dois lugares estão com o mesmo nome.' });
      document.getElementById('nome-primeiro')?.focus();
      return;
    }
    const alvo = local?.id ?? novoLocalId(estado);
    const mudar = (s: Estado): Estado => {
      const comNome = primeiro && p ? comInventario(s, primeiro.id, primeiro.inventario, p) : s;
      // quem veio de "Treinar em outro lugar" vai treinar lá hoje
      return { ...comInventarioEditado(comNome, alvo, inventario, n), ...(novo && de === 'treino' ? { ultimoLocalId: alvo } : {}) };
    };
    atualizar(mudar);
    const s = novo ? sugestaoDeBase(mudar(estado)) : undefined;
    if (s?.id === alvo) setSugerida(s);
    else sair();
  };

  const nomes = (
    <>
        <NomeDoLocal
          id="nome-local"
          rotulo="Nome do local"
          valor={nome}
          erro={erros.nome}
          aoMudar={(v) => {
            setNome(v);
            setErros({});
          }}
        />
        {primeiro && (
          <NomeDoLocal
            id="nome-primeiro"
            rotulo="E o lugar que você já cadastrou?"
            valor={nomePrimeiro}
            erro={erros.primeiro}
            aoMudar={(v) => {
              setNomePrimeiro(v);
              setErros({});
            }}
          />
        )}
    </>
  );
  return (
    <div className={`wrap app${noCadastro ? ' palco' : ''}`}>
      <Topo voltar={origem} />
      <main className={`conteudo${noCadastro ? ' palco-tela' : ''}`}>
        <Titulo>{noCadastro ? 'Qual é o outro lugar?' : novo ? 'Novo local' : `Editar: ${local!.nome}`}</Titulo>
        {!novo && nomes}
        {!novo && <h2 className="secao">Equipamento</h2>}
        <FormularioInventario
          inicial={local && inventarioReal(local)}
          aoSalvar={salvar}
          textoBotao="Salvar local"
          perguntaNoTitulo={noCadastro}
          cena={
            noCadastro
              ? (lugar) => (
                  <div className="cena dupla">
                    <Cena nome={cenaDoLugar(localPrincipal(estado)?.inventario)} />
                    <Cena nome={lugar} />
                  </div>
                )
              : undefined
          }
          // num local novo, o toque no lugar já sugere o nome: o nome vem logo depois
          depoisDosLugares={novo && nomes}
          semMenorAnilha={origem !== ORIGEM.locais}
          aoTocarLugar={(lugar) => {
            if (!novo || (nome.trim() && nome !== nomeSugerido)) return;
            const sugestao = NOME_DO_LUGAR[lugar] ?? '';
            // não repete o nome do outro lugar
            const livre = sugestao !== nomePrimeiro.trim() && !(estado.locais ?? []).some((l) => l.nome === sugestao);
            setNome(livre ? sugestao : '');
            setNomeSugerido(livre ? sugestao : '');
            setErros({});
          }}
        />
        {sugerida && (
          <Folha titulo={`Montar o treino ${porOnde(sugerida.nome)}?`} aoFechar={sairDaFolha} rotuloFechar="Agora não">
            <p>{porQueTrocarABase(estado, sugerida.nome)}</p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                atualizar((s) => montarPor(s, sugerida.id, agoraIso()));
                sairDaFolha();
              }}
            >
              Montar {porOnde(sugerida.nome)}
            </button>
          </Folha>
        )}
      </main>
    </div>
  );
}
