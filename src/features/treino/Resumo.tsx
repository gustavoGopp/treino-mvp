import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import { noticiaDoTreino } from '../../domain/acompanhamento/noticia';
import { compromissoDoTreino, proximaDataSugerida } from '../../domain/acompanhamento/agenda';
import { cartaoDaSemana, semanasSeguidas, treinoNaSemanaEmPalavras } from '../../domain/acompanhamento/resumo-da-semana';
import { paradaAnterior, proximoDia, resumoSessao, sugestaoDoExercicio, textoCarga } from '../../domain/sessao';
import { aCarga, metaDoExercicio, paraCarga } from '../../domain/sessao/meta';
import { localDaSessao, programaDe } from '../../storage/esquema';
import { AvisoSalvar } from '../app/avisos';
import { agoraIso, fusoDoAparelho, useApp } from '../app/estado';
import { hojeDoTreino, inventarioDoTreino, opcoesDaCarga } from './acoes';
import { apagarUltimoTreino, podeVoltarAoTreino, voltarAoTreino } from './durante';
import { semanaDoEstado } from '../acompanhamento/acoes';
import { marcarHojeFoi } from '../acompanhamento/acoes-da-semana';
import { corDo } from '../app/cor';
import { Icone } from '../app/icones';
import { SemanaLeve } from '../acompanhamento/SemanaLeve';
import { mandarCartao } from '../acompanhamento/cartao';
import { Titulo } from '../app/ui';
import { CopiaNoFim } from './CopiaNoFim';
import type { Sugestao } from '../../domain/progressao';
import type { Meta } from '../../domain/progressao/meta';
import { treinosDaSemana } from '../trazer/dias';

// Fim do treino: resumo e a sugestão de cada exercício para a próxima vez (decisão 9 do M5). Lote 4 do redesign: primeiro
// "O que mudou hoje" (a semana e uma notícia), depois "Hoje foi" e a próxima vez, só com o que muda (28/12/2026;
// docs/revisoes/carga-com-motivo). O motivo, com o selo, fica em "Entenda o treino". Sem confete e sem som.
const ACAO: Record<string, string> = {
  subir: 'Subir',
  manter: 'Manter',
  reduzir: 'Reduzir',
  voltar: 'Voltar à anterior',
  estagnado: 'Estagnado',
  ajustar: 'Ajustar',
  interromper: 'Trocar',
  calibrar: 'Acertar o peso', // lote M3: "Calibrar" não é palavra de quem começa
};

const HOJE_FOI = [
  ['leve', 'leve'],
  ['normal', 'normal'],
  ['pesado', 'pesado demais'],
] as const;

/** A próxima vez de um exercício, em palavras. A dor, a parada e o acerto do peso seguem com o texto de sempre. */
function proximaEmPalavras(sug: Sugestao, meta: Meta | undefined, exId: string): string {
  const c = sug.proxima && textoCarga(sug.proxima, exId);
  const p = sug.proxima;
  if (sug.acao === 'subir' && !p) return 'passe para a versão livre, sem ajuda';
  if (sug.acao === 'reduzir' && !p) return 'mesma carga: não há menor aqui';
  if (p?.tipo === 'degrau' && ['subir', 'reduzir', 'voltar'].includes(sug.acao)) return `${sug.acao === 'subir' ? 'sobe' : 'desce'} a dificuldade: ${c}`;
  if (p?.tipo === 'contrapeso' && (sug.acao === 'subir' || sug.acao === 'reduzir')) return `${sug.acao === 'subir' ? 'menos' : 'mais'} ajuda: ${c}`;
  if (p && sug.acao === 'subir') return `sobe ${paraCarga(p, exId)}`;
  if (p && sug.acao === 'reduzir') return `desce ${paraCarga(p, exId)}`;
  if (p && sug.acao === 'voltar') return `volta ${aCarga(p, exId)}`;
  if (sug.acao === 'manter')
    return meta?.reps && (meta.modo === 'mais' || meta.modo === 'repetir') ? `${textoCarga(meta.carga, exId)}, ${meta.modo === 'mais' ? 'buscando' : 'repetindo'} ${meta.reps.join(', ')}` : 'mesma carga';
  return `${ACAO[sug.acao]}${c ? ` · próxima: ${c}` : ''}`;
}

/** "2026-11-23T18:30": a data e a hora no relógio do aparelho, no formato do campo de data e hora. */
function horaLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function baixar(blob: Blob, nome: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Resumo() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  // os exercícios que o sinal de alerta encerrou, para "Toquei sem querer" reabrir
  const marcados = (useLocation().state as { marcados?: number[] } | null)?.marcados;
  // "Apagar este treino" (registro.treino-feito; R5a): o mínimo funcional, com confirmação; a tela é pedido ao design.
  const [apagar, setApagar] = useState(false);
  // lote M5: o cartão da semana e o compromisso do próximo treino
  const [aviso, setAviso] = useState('');
  const [quando, setQuando] = useState<string | null>(null);
  const s = estado.historico.at(-1);
  const programa = programaDe(estado);
  if (!s || !programa) return <Navigate to="/programa" replace />;
  const fuso = fusoDoAparelho();
  const hoje = hojeDoTreino(estado, s, fuso)!;
  const dia = hoje.dias.find((d) => d.id === s.diaId) ?? hoje.dias[0]!;
  const r = resumoSessao(s);
  const itens = s.exercicios
    .filter((e) => e.series.length > 0)
    .map((e) => {
      const orig = dia.exercicios.find((x) => x.exId === (e.noLugarDe ?? e.exId));
      const alvo = { exId: e.exId, reps: (e.noLugarDe ? POR_ID[e.exId]?.faixaReps : orig?.reps) ?? [8, 12], rir: orig?.rir ?? [1, 2] };
      const x = { ...(alvo as { exId: string; reps: [number, number]; rir: [number, number] }), ...(orig ? { series: orig.series } : {}) };
      const onde = [inventarioDoTreino(estado, s), opcoesDaCarga(estado, s, fuso)] as const;
      const sug = sugestaoDoExercicio(estado.historico, x, ...onde);
      // na volta de uma pausa e na última semana que pede mais reserva, a carga nova só é promessa se valer com a reserva normal
      const depois = programa.dias.find((d) => d.id === s.diaId)?.exercicios.find((y) => y.exId === (e.noLugarDe ?? e.exId))?.rir;
      const quebra = sug.acao === 'subir' && (onde[1].semPromessa || onde[1].semMeta) && depois && sugestaoDoExercicio(estado.historico, { ...x, rir: depois }, ...onde).acao !== 'subir';
      return { e, minimo: x.reps[0], sug: quebra ? { acao: 'manter' as const, motivo: sug.motivo, regraId: sug.regraId } : sug, meta: quebra ? undefined : metaDoExercicio(estado.historico, x, ...onde) };
    });
  // "O que mudou hoje" (lote 4; agente 1, 4.1): a semana já com o treino de hoje e a melhor notícia do dia.
  const semana = semanaDoEstado(estado, agoraIso(), fuso);
  const noticia = noticiaDoTreino(estado.historico, s.id, (x) => localDaSessao(estado, x), {
    minimoDe: (exId) => itens.find((x) => x.e.exId === exId)?.minimo,
    ...(hoje.voltaDoCadastro ? { voltaDoCadastro: hoje.voltaDoCadastro } : {}),
  });
  // Só o que muda (e o exercício da notícia); os que ficam com a mesma carga viram uma linha, se forem mais de 2.
  const iguais = itens.filter((i) => i.sug.acao === 'manter' && i.e.exId !== noticia?.exId);
  const juntos = iguais.length > 2 ? iguais.length : 0;
  const aVista = juntos ? itens.filter((i) => !iguais.includes(i)) : itens;
  // Lote M5. O cartão só leva frequência (cartaoDaSemana). Treino encerrado por um sinal de alerta não oferece cartão nem agenda.
  const cartao = semana && !s.encerradaPorAlerta ? cartaoDaSemana(semana, semanasSeguidas(estado.historico, agoraIso(), fuso)) : null;
  const proximo = proximoDia(programa, estado.historico);
  const sugerido = proximaDataSugerida(horaLocal(new Date(s.inicio)), treinosDaSemana(estado) ?? programa.dias.length);
  const dataDoProximo = quando ?? sugerido;
  const porNaAgenda = () => {
    const ics = compromissoDoTreino({ nome: proximo.nome, inicioLocal: dataDoProximo, minutos: estado.rotina?.minutosSessao ?? 60, criadoEm: agoraIso() });
    if (!ics) return setAviso('Escolha o dia e a hora.');
    baixar(new Blob([ics], { type: 'text/calendar' }), 'proximo-treino.ics');
    setAviso('Compromisso criado. Abra o arquivo para pôr na sua agenda.');
  };

  const voltar = () => {
    atualizar((e) => voltarAoTreino(e, s.id, agoraIso(), marcados));
    navigate('/treino', { replace: true });
  };

  // o que estava no treino e ficou sem nenhuma série. Não conta como falta o que parou por segurança, hoje ou no treino
  // anterior (o app manda pular), nem o que deu lugar a outro numa troca.
  const antes = estado.historico.filter((h) => h.id !== s.id);
  const saiuNaTroca = (k: number) => s.exercicios.some((t, j) => j > k && t.noLugarDe === (s.exercicios[k]!.noLugarDe ?? s.exercicios[k]!.exId));
  const faltou = s.exercicios.filter((e, k) => !e.series.length && !e.interrompido && !saiuNaTroca(k) && !paradaAnterior(antes, e.exId)).map((e) => POR_ID[e.exId]?.nome.toLowerCase());
  // o placar do treino: os números de hoje são o maior elemento da tela
  const placar = (
    <div className={`numeros num${s.encerradaPorAlerta ? '' : ' placar'}`}>
      <div>
        <b>{r.series}</b>
        <span className="rotulo">{r.series === 1 ? 'série' : 'séries'}</span>
      </div>
      {r.minutos !== undefined && (
        <div>
          <b>{r.minutos}</b>
          <span className="rotulo">{r.minutos === 1 ? 'minuto' : 'minutos'}</span>
        </div>
      )}
      <div>
        <b>{itens.length}</b>
        <span className="rotulo">{itens.length === 1 ? 'exercício' : 'exercícios'}</span>
      </div>
    </div>
  );

  return (
    <div className="wrap app">
      <main className="conteudo fim-do-treino">
        {s.encerradaPorAlerta ? (
          <>
            <AvisoSalvar />
            <p className="rotulo subtitulo">{dia.nome}</p>
            <Titulo>Treino encerrado por segurança</Titulo>
          </>
        ) : (
          <>
            {/* o treino de hoje, uma peça por série, na cor do músculo */}
            <div className="noite">
              <p className="subtitulo">{dia.nome}</p>
              <Titulo>Treino concluído</Titulo>
              <div className="pilha-do-treino" role="img" aria-label={`Uma peça por série: ${itens.map(({ e }) => `${e.series.length} de ${POR_ID[e.exId]?.nome.toLowerCase()}`).join(', ')}`}>
                {itens.flatMap(({ e }, n) => e.series.map((_, k) => <i key={`${n}-${k}`} data-cor={corDo(e.exId)} />))}
              </div>
              {placar}
              {faltou.length > 0 && <p>Faltou: {faltou.join(', ')}.</p>}
            </div>
            <AvisoSalvar />
          </>
        )}
        {/* sinal de cauda equina (seguranca.alerta.musculoesqueletico): atendimento urgente, sem esperar o sintoma passar */}
        {s.encerradaPorAlerta && s.alerta === 'cauda-equina' && (
          <div className="caixa-erro" role="alert">
            <p>
              Pare o treino. Esse sinal pede atendimento urgente: <b>procure um pronto-socorro agora</b>.
            </p>
          </div>
        )}
        {s.encerradaPorAlerta && !s.alerta && (
          <div className="caixa-erro" role="alert">
            <p>
              Pare o treino agora e descanse. Se o sintoma não passar em poucos minutos ou for forte, ligue para o SAMU: <b>192</b>. Antes de
              voltar a treinar, procure avaliação.
            </p>
            {/* o número a um toque (o texto da orientação não muda) */}
            <a className="btn ligar" href="tel:192">
              Ligar para o SAMU: 192
            </a>
          </div>
        )}
        {/* pacote D2 (22/11/2026, decisão do Gustavo): o toque errado num sinal de alerta se desfaz aqui, depois da
            orientação de segurança, por 15 minutos */}
        {s.encerradaPorAlerta && podeVoltarAoTreino(estado, s.id, agoraIso()) && (
          <button
            type="button"
            className="link-botao"
            onClick={voltar}
          >
            Toquei sem querer. Voltar ao treino
          </button>
        )}
        {s.encerradaPorAlerta && placar}
        {(semana || noticia) && (
          <section className="mudou" aria-labelledby="mudou">
            <h2 id="mudou" className="sr">O que mudou hoje</h2>
            {/* lote M5: o treino de hoje dentro da semana, em palavras ("2º treino da semana. Falta 1."); antes, "A sua
                semana · 2 de 3". O toque continua levando à semana. */}
            {semana && semana.feitos > 0 && (
              <Link className="faixa-semana" to="/semana">
                <b>{treinoNaSemanaEmPalavras(semana)}</b>
                <span className="seta" aria-hidden="true">
                  <Icone nome="chevron-right" />
                </span>
              </Link>
            )}
            {noticia && <p className="melhorou">{noticia.texto}</p>}
          </section>
        )}
        <fieldset className="campo hoje-foi">
          <legend>Hoje foi</legend>
          <div className="opcoes linha">
            {HOJE_FOI.map(([v, t]) => (
              <button key={v} type="button" className="btn sec pequeno" aria-pressed={s.hojeFoi === v} onClick={() => atualizar((e) => marcarHojeFoi(e, s.id, v))}>
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        {/* encerrado por um sinal de alerta: a tela não fala em carga para a próxima vez */}
        {!s.encerradaPorAlerta && (
          <section aria-labelledby="proxima" className="pilha">
            <h2 id="proxima" className="rotulo">
              Próxima vez
            </h2>
            <ul className="lista-proxima">
              {/* a chave leva a posição: o mesmo exercício pode aparecer duas vezes no treino (feito e, depois, como alternativa de outra vaga) */}
              {aVista.map(({ e, sug, meta }, i) => (
                <li key={`${e.exId}-${i}`} className="resumo-ex">
                  <b>{POR_ID[e.exId]?.nome}</b>
                  <span>{proximaEmPalavras(sug, meta, e.exId)}</span>
                </li>
              ))}
              {juntos > 0 && (
                <li className="resumo-ex">
                  <b>{aVista.length ? `Os outros ${juntos}` : `Os ${juntos} exercícios`}</b>
                  <span>mesma carga</span>
                </li>
              )}
            </ul>
          </section>
        )}
        {cartao && (
          <button
            type="button"
            className="btn sec"
            onClick={() => {
              void mandarCartao(cartao)
                .then((r) => setAviso(r === 'salvo' ? 'Imagem salva. Mande para quem você quiser.' : ''))
                .catch(() => setAviso('Não deu para montar a imagem.'));
            }}
          >
            Mandar a minha semana
          </button>
        )}
        {!s.encerradaPorAlerta && sugerido && (
          <section aria-labelledby="quando" className="pilha quando-proximo">
            <h2 id="quando" className="rotulo">
              Quando é o próximo?
            </h2>
            <label className="campo">
              <span className="sr">Dia e hora do próximo treino</span>
              <input type="datetime-local" value={dataDoProximo} onChange={(e) => setQuando(e.target.value)} />
            </label>
            <button type="button" className="btn sec" onClick={porNaAgenda}>
              Pôr na agenda
            </button>
          </section>
        )}
        <p role="status" className="status">
          {aviso}
        </p>
        {/* a tela de um treino encerrado por alerta fica só com a orientação de segurança */}
        {!s.encerradaPorAlerta && <CopiaNoFim estado={estado} />}
        <SemanaLeve />
        {apagar ? (
          <div className="warnbox" role="group" aria-label="Apagar este treino?">
            <p>
              Apagar este treino? As séries dele saem do histórico, e o próximo treino volta a ser {dia.nome}.
            </p>
            <div className="dois">
              <button type="button" className="btn sec" autoFocus onClick={() => setApagar(false)}>
                Manter
              </button>
              <button
                type="button"
                className="btn ter"
                onClick={() => {
                  atualizar((e) => apagarUltimoTreino(e, s.id));
                  navigate('/programa', { replace: true });
                }}
              >
                Apagar
              </button>
            </div>
          </div>
        ) : (
          <>
          {!s.encerradaPorAlerta && podeVoltarAoTreino(estado, s.id, agoraIso()) && (
            <button type="button" className="link-sec" onClick={voltar}>
              Terminei sem querer. Voltar ao treino
            </button>
          )}
          <button type="button" className="link-sec" onClick={() => setApagar(true)}>
            Apagar este treino
          </button>
          </>
        )}
        {/* a ação principal do fim do treino fica presa embaixo, à vista sem rolar */}
        <div className="acao-fixa">
          <Link className="btn" to="/programa">
            Voltar ao início
          </Link>
        </div>
      </main>
    </div>
  );
}
