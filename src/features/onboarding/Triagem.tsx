import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ARTICULACOES, type Articulacao } from '../../domain/biblioteca';
import {
  avaliarTriagem,
  CUIDADOS_PRESSAO,
  PERGUNTAS,
  RESPOSTA_IDS,
  respostasNenhuma,
  SEGUIMENTO_PRESSAO,
  type DorRegiao,
  type PerguntaId,
  type Pressao,
  type Respostas,
} from '../../domain/triagem';
import { agoraIso, useApp } from '../app/estado';
import { Marcar } from '../app/ui';
import { Folha } from '../app/Folha';
import { lerLocal, LOCAL } from '../app/local';
import { Icone } from '../app/icones';
import { RegioesDoCorpo } from './RegioesDoCorpo';
import { Continuar, Etapa, useSubtela } from './Etapa';

// Passo 2: triagem no estilo do PAR-Q+ (seguranca.triagem). Perguntas próprias do app (seguranca.triagem.texto).
// Qualquer "sim" bloqueia o programa automático até a pessoa confirmar a liberação. "Sim" só no osteoarticular
// abre a escolha de regiões e a nota da dor de hoje, de 0 a 10 (seguranca.triagem.osteoarticular). É o único lugar
// do cadastro onde a dor é perguntada (seguranca.dor.programa). Desde o lote M6 (22/11/2026): coração e pressão
// alta são duas perguntas; a pressão alta abre o seguimento e, controlada e sem restrição, libera com cuidados
// (seguranca.triagem.pressao); e a pausa tem a saída para quem ainda não foi avaliado (pedido 11).
// Desde 01/01/2027 (aprovado pelo Gustavo; docs/revisoes/abertura/README.md), a pergunta e as marcas ficam numa tela só: as
// 10 condições são cartões de marcar, "Não tem certeza? Marque." fica escrito em cima, e as perguntas inteiras ficam a um
// toque (seguranca.triagem.nenhuma). O que cada resposta faz não mudou.

export { NOME_ARTICULACAO } from './articulacoes';

// M6, pedido 11 (22/11/2026). TEXTO DE SEGURANÇA: só muda com a revisão do Gustavo.
export const SAIDA_SEM_AVALIACAO = 'Vou procurar avaliação e volto depois';
export const RESPOSTAS_GUARDADAS = 'Respostas guardadas neste aparelho. Quando tiver a liberação, abra o app e confirme aqui.';

const SIM_NAO = [
  { id: 'sim', texto: 'Sim' },
  { id: 'nao', texto: 'Não' },
] as const;
const SIM_NAO_NAO_SEI = [...SIM_NAO, { id: 'nao-sei', texto: 'Não sei' }] as const;

/** Uma pergunta do seguimento da pressão, com as respostas lado a lado. */
function Pergunta<T extends string>({ texto, ajuda, opcoes, valor, aoEscolher }: { texto: string; ajuda?: string; opcoes: readonly { id: T; texto: string }[]; valor: T | undefined; aoEscolher: (v: T) => void }) {
  return (
    <fieldset className="pergunta-curta">
      <legend>{texto}</legend>
      {ajuda && <p className="ajuda">{ajuda}</p>}
      <div>
        {opcoes.map((o) => (
          <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => aoEscolher(o.id)}>
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
type SimNao = (typeof SIM_NAO)[number]['id'];
const simNao = (v: boolean | undefined): SimNao | undefined => (v === undefined ? undefined : v ? 'sim' : 'nao');

type Resposta = { respostas: Respostas; dores: DorRegiao[]; pressao?: Pressao };
/** O que vai para o estado guardado: sem lista vazia de dores e sem a pressão de quem não a marcou. */
const paraGuardar = (r: Resposta) => ({ respostas: r.respostas, ...(r.dores.length ? { dores: r.dores } : {}), ...(r.pressao ? { pressao: r.pressao } : {}) });

export function Triagem() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  const [subtela, abrir] = useSubtela();
  const salva = estado.triagem;
  // As que valem; as outras viram "não".
  const [marcadas, setMarcadas] = useState<PerguntaId[]>(() =>
    PERGUNTAS.filter((p) => (p.id === 'pressao' ? !!salva?.pressao : salva?.respostas[p.id])).map((p) => p.id),
  );
  // O seguimento da pressão alta (seguranca.triagem.pressao): cada resposta fica vazia até a pessoa escolher.
  const [pressao, setPressao] = useState<Partial<Pressao>>(() => salva?.pressao ?? {});
  // Região marcada → nota de hoje (undefined = ainda sem nota, por exemplo num estado antigo).
  const [dores, setDores] = useState<Partial<Record<Articulacao, number | undefined>>>(() =>
    Object.fromEntries((salva?.dores ?? []).map((d) => [d.articulacao, d.nota])),
  );
  // M6 (pedido 11): quem guardou respostas que pausam o programa volta direto para a tela da pausa, sem refazer as perguntas.
  const [deAntes] = useState<Resposta | null>(() =>
    salva && avaliarTriagem(salva).bloqueado ? { respostas: salva.respostas, dores: salva.dores ?? [], ...(salva.pressao ? { pressao: salva.pressao } : {}) } : null,
  );
  const [revisando, setRevisando] = useState(!deAntes);
  const [liberado, setLiberado] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [completas, setCompletas] = useState(false);

  const osteo = marcadas.includes('osteoarticular');
  const regioes = ARTICULACOES.filter((a) => a in dores);
  const semNota = regioes.filter((a) => dores[a] === undefined);
  const comPressao = marcadas.includes('pressao');
  const comRemedio = marcadas.includes('medicamento');
  const faltaPressao = comPressao && (pressao.controlada === undefined || pressao.restricao === undefined);
  const faltaRemedio = comPressao && comRemedio && pressao.soRemedioDaPressao === undefined;

  /** As marcadas são "sim", as outras "não". Nada enquanto falta responder alguma coisa. */
  const montar = (): Resposta | null => {
    if (!marcadas.length || (osteo && (!regioes.length || semNota.length)) || faltaPressao || faltaRemedio) return null;
    const p: Pressao | undefined = comPressao
      ? { controlada: pressao.controlada!, restricao: pressao.restricao!, ...(comRemedio ? { soRemedioDaPressao: pressao.soRemedioDaPressao! } : {}) }
      : undefined;
    return {
      respostas: Object.fromEntries(RESPOSTA_IDS.map((id) => [id, marcadas.includes(id)])) as Respostas,
      dores: osteo ? regioes.map((a) => ({ articulacao: a, nota: dores[a]! })) : [],
      ...(p ? { pressao: p } : {}),
    };
  };
  // A pausa e os cuidados saem sempre do que está marcado agora, nunca de uma cópia: pelo "voltar" e "avançar" do celular, a
  // pessoa mudava uma resposta e chegava de novo à tela de antes, que liberava pelas respostas antigas (01/01/2027).
  const agora = montar();
  const conta = agora && avaliarTriagem(agora);
  const bloqueio = !revisando ? deAntes : conta?.bloqueado ? agora : null;
  const cuidados = !conta?.bloqueado && conta?.cuidadosPressao ? agora : null;
  /** Mudar qualquer resposta desfaz a liberação marcada para as respostas de antes. */
  const mudou = () => {
    setRevisando(true);
    setLiberado(false);
    setGuardado(false);
  };
  const marcar = (id: PerguntaId, v: boolean) => {
    mudou();
    setMarcadas((m) => (v ? [...m, id] : m.filter((x) => x !== id)));
  };
  const responderPressao = (r: Partial<Pressao>) => {
    mudou();
    setPressao((x) => ({ ...x, ...r }));
  };

  const nenhuma = () => {
    const respostas = respostasNenhuma();
    atualizar((s) => ({ ...s, triagem: { respostas } }));
    navigate('/comecar/nivel');
  };

  /** O que falta perguntar sobre o que foi marcado: a região, depois a pressão. */
  const seguir = (de: 'saude' | 'corpo' | 'pressao') => {
    if (de === 'saude' && osteo) abrir('corpo');
    else if (de !== 'pressao' && comPressao) abrir('pressao');
    else concluir();
  };

  /** O resto (bloqueio, liberação, dor, pressão) segue as regras. */
  const concluir = () => {
    if (!agora || !conta) return;
    if (conta.bloqueado) {
      mudou();
      // Ao refazer a triagem com um programa já montado, as respostas antigas (sem "sim") continuavam salvas, e bastava
      // sair desta tela para o programa seguir como se nada tivesse mudado. As novas ficam salvas, sem a liberação, e o
      // programa aparece pausado até a pessoa confirmar. No 1º cadastro nada é salvo, como antes.
      atualizar((s) => (s.triagem ? { ...s, triagem: paraGuardar(agora) } : s));
      return abrir('pausa');
    }
    // Liberado com cuidados: a pessoa lê os cuidados antes de seguir; as respostas só são guardadas no "Entendi".
    if (conta.cuidadosPressao) return abrir('cuidados');
    atualizar((s) => ({ ...s, triagem: paraGuardar(agora) }));
    navigate('/comecar/nivel');
  };

  const seguirComCuidados = () => {
    if (!cuidados) return;
    atualizar((s) => ({ ...s, triagem: paraGuardar(cuidados) }));
    navigate('/comecar/nivel');
  };

  const confirmarLiberacao = () => {
    if (!bloqueio) return;
    atualizar((s) => ({
      ...s,
      triagem: {
        ...paraGuardar(bloqueio),
        liberacaoConfirmada: true,
        liberacaoConfirmadaEm: agoraIso(),
      },
    }));
    navigate('/comecar/nivel');
  };

  /** A 3ª saída da pausa (pedido 11): guarda as respostas, sem a liberação, para a pessoa voltar depois da avaliação. */
  const voltarDepois = () => {
    if (!bloqueio) return;
    atualizar((s) => ({ ...s, triagem: paraGuardar(bloqueio) }));
    if (estado.nivel) navigate('/programa');
    else setGuardado(true);
  };

  // Uma tela que pede o que ainda não há (o app recarregou no meio, por exemplo) volta para a pergunta.
  const podeAbrir: Record<string, boolean> = { '': true, corpo: osteo, pressao: comPressao, pausa: !!bloqueio, cuidados: !!cuidados };
  if (!podeAbrir[subtela]) return <Navigate to="/comecar/triagem" replace />;
  // M6 (pedido 11): com respostas guardadas que pausam o programa, a triagem abre na pausa.
  const tela = !subtela && !revisando ? 'pausa' : subtela;
  const antesDaConta = comPressao ? 'pressao' : osteo ? 'corpo' : '';
  const DEPOIS = ['remada'] as const;

  if (tela === 'cuidados')
    return (
      <Etapa id="triagem" tela={tela} n={1} titulo="Pode seguir, com estes cuidados" voltar={() => abrir('pressao')} depois={DEPOIS}>
        <p className="lede">Pressão alta controlada e sem restrição do médico.</p>
        <ul className="lista cuidados-pressao">
          {CUIDADOS_PRESSAO.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className="ajuda">Depois, os cuidados ficam em “Entenda o treino”, em Ajustes.</p>
        <Continuar aoTocar={seguirComCuidados}>Entendi, continuar</Continuar>
      </Etapa>
    );

  if (tela === 'pausa' && bloqueio) {
    const r = avaliarTriagem(bloqueio);
    const revisar = () => {
      setRevisando(true);
      setGuardado(false);
      abrir('');
    };
    return (
      <Etapa id="triagem" tela={tela} n={1} titulo="Vamos pausar o programa automático" voltar={revisando ? () => abrir(antesDaConta) : revisar} depois={DEPOIS}>
        <div className="warnbox seguranca">
          <p>Você respondeu “sim” em:</p>
          <ul className="lista">
            {r.motivos.map((m) => (
              <li key={m}>{PERGUNTAS.find((p) => p.id === m)!.texto}</li>
            ))}
          </ul>
        </div>
        <p>{r.mensagem}</p>
        <p className="ajuda">As respostas e a data da confirmação ficam {lerLocal(LOCAL.google) ? 'neste aparelho e no seu Google Drive' : 'só neste aparelho'}.</p>
        <Marcar marcado={liberado} aoMudar={setLiberado}>
          Confirmo que fui avaliado e liberado por um médico ou profissional de Educação Física
        </Marcar>
        <div className="pilha">
          <button type="button" className="btn" disabled={!liberado} onClick={confirmarLiberacao}>
            Continuar com a liberação
          </button>
          <button type="button" className="btn ter" onClick={voltarDepois}>
            {SAIDA_SEM_AVALIACAO}
          </button>
          {guardado && (
            <p role="status" className="ajuda">
              {RESPOSTAS_GUARDADAS}
            </p>
          )}
          <button type="button" className="btn ter" onClick={revisar}>
            Revisar respostas
          </button>
        </div>
      </Etapa>
    );
  }

  if (tela === 'corpo')
    return (
      <Etapa id="triagem" tela={tela} n={1} titulo="Quais regiões?" voltar={() => abrir('')} depois={DEPOIS}>
        <RegioesDoCorpo
          dores={dores}
          aoMudar={(d) => {
            mudou();
            setDores(d);
          }}
          aoSeguir={() => seguir('corpo')}
        />
      </Etapa>
    );

  if (tela === 'pressao')
    return (
      <Etapa id="triagem" tela={tela} n={1} titulo="Sobre a pressão" voltar={() => abrir(osteo ? 'corpo' : '')} depois={DEPOIS}>
        <Pergunta
          texto={SEGUIMENTO_PRESSAO.controlada}
          ajuda={SEGUIMENTO_PRESSAO.controladaAjuda}
          opcoes={SIM_NAO_NAO_SEI}
          valor={pressao.controlada}
          aoEscolher={(v) => responderPressao({ controlada: v })}
        />
        <Pergunta
          texto={SEGUIMENTO_PRESSAO.restricao}
          opcoes={SIM_NAO}
          valor={simNao(pressao.restricao)}
          aoEscolher={(v) => responderPressao({ restricao: v === 'sim' })}
        />
        {comRemedio && (
          <Pergunta
            texto={SEGUIMENTO_PRESSAO.remedio}
            opcoes={SIM_NAO}
            valor={simNao(pressao.soRemedioDaPressao)}
            aoEscolher={(v) => responderPressao({ soRemedioDaPressao: v === 'sim' })}
          />
        )}
        <Continuar desligado={faltaPressao || faltaRemedio} aoTocar={() => seguir('pressao')} />
      </Etapa>
    );

  return (
    <Etapa id="triagem" n={1} titulo="Alguma destas vale para você?" voltar="/" depois={DEPOIS}>
      <p className="ajuda">Hoje, ou algo que um médico já disse. Não tem certeza? Marque.</p>
      <div className="condicoes" role="group" aria-label="As 10 condições">
        {PERGUNTAS.map((p) => (
          <label key={p.id}>
            <input type="checkbox" checked={marcadas.includes(p.id)} onChange={(e) => marcar(p.id, e.target.checked)} />
            <span>{p.curta}</span>
            <span className="sinal" aria-hidden="true">
              <Icone nome="check" />
            </span>
          </label>
        ))}
      </div>
      <button type="button" className="btn ter" aria-haspopup="dialog" onClick={() => setCompletas(true)}>
        Ver as perguntas completas
      </button>
      {completas && (
        <Folha titulo="As 10 perguntas completas" aoFechar={() => setCompletas(false)}>
          <ol className="lista">
            {PERGUNTAS.map((p) => (
              <li key={p.id}>{p.texto}</li>
            ))}
          </ol>
          <p className="ajuda">São perguntas próprias do app, no estilo do PAR-Q+; não é o questionário oficial.</p>
        </Folha>
      )}
      {/* O botão fica no fim dos cartões, não grudado embaixo: a pessoa passa pelos 10 antes de responder. */}
      <button type="button" className="btn" onClick={marcadas.length ? () => seguir('saude') : nenhuma}>
        {marcadas.length ? 'Continuar' : 'Não, nenhuma'}
      </button>
    </Etapa>
  );
}
