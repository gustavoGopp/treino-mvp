import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import type { ExercicioNoLocal } from '../../domain/locais';
import { reservaPorExtenso, seriesPorExtenso, tempoNoRelogio as tempo } from '../../domain/numero';
import { opcoesDeFalta } from '../../domain/locais/opcoes-de-falta';
import { jaEOPrimeiro, parNaLista, vagaDe, type AjustesDeHoje } from '../../domain/sessao/ajustes';
import type { Estado } from '../../storage/esquema';
import { agoraIso } from '../app/estado';
import { corDo } from '../app/cor';
import { Folha } from '../app/Folha';
import { linkDoGuia } from '../guia/link';
import { trocaNosProximos } from '../treino/acoes-na-troca';
import { TrocarExercicio } from '../treino/TrocarExercicio';
import { MiniaturaDe } from './MiniaturaDe';
import { GuiaSemAnimacao } from './SemAnimacao';

const NotaDoExercicio = lazy(() => import('../guia/NotaDoGuia').then((m) => ({ default: m.NotaDoExercicio })));

/** O que a pessoa muda só para hoje, antes de começar. Ausente com um treino em andamento: lá, a troca é na tela do treino. */
type Hoje = { ajustes: AjustesDeHoje; aoMudar: (a: AjustesDeHoje, mensagem: string) => void; aoTrocarSempre: (alt: string) => void; /** "Não tem nesta academia" */ aoFaltar: () => void };

/**
 * A folha de um exercício do programa: como fazer, a meta de hoje, a troca (só hoje ou sempre), fazer primeiro e não fazer
 * hoje. Fica num arquivo próprio, que só baixa no toque (o limite de peso da tela do programa).
 */
export function FolhaDoExercicio({
  x,
  dia,
  diaId,
  estado,
  aoPreferir,
  aoFechar,
  trocado,
  hoje,
}: {
  x: ExercicioNoLocal;
  dia: ExercicioNoLocal[];
  diaId: string;
  estado: Estado;
  aoPreferir: (funcao: string, id: string) => void;
  aoFechar: () => void;
  /** "Trocar sempre": o exercício do programa que este substitui, e como voltar a ele. */
  trocado?: { de: string; desfazer: () => void };
  hoje?: Hoje;
}) {
  // a resposta do "Prefiro" aparece dentro da folha (a mensagem da página fica atrás do véu)
  const [preferiu, setPreferiu] = useState(false);
  const ex = POR_ID[x.exId];
  const n = dia.indexOf(x);
  const par = dia[parNaLista(dia, n)];
  const vaga = vagaDe(x);
  const nome = x.nome.toLowerCase();
  const comHistorico = estado.historico.some((s) => s.exercicios.some((e) => e.exId === x.exId && e.series.length));
  // as alternativas que já estão no treino de hoje não entram: o exercício ficaria duas vezes na lista
  const alternativas = x.alternativas.filter((id) => id !== x.exId && !dia.some((y) => y.exId === id));
  const trocadoHoje = hoje?.ajustes.trocas[vaga];
  const mudar = (com: Partial<AjustesDeHoje>, mensagem: string) => hoje?.aoMudar({ ...hoje.ajustes, ...com }, mensagem);
  return (
    <Folha titulo={x.nome} aoFechar={aoFechar}>
      <div className="ex-folha-topo" data-cor={corDo(x.exId)}>
        <MiniaturaDe exId={x.exId} />
        <div>
          <p className="series">
            {seriesPorExtenso(x.series, x.reps)}
            {x.unilateral && <small> cada lado</small>}
          </p>
          <p className="sub-rx">
            {reservaPorExtenso(x.rir)}, descanso {tempo(x.descansoSeg)}
            {x.dropSet && ', última série em drop set'}
          </p>
        </div>
      </div>
      {x.animacaoId && (
        <Link className="btn" to={linkDoGuia(x.animacaoId, { de: 'programa', diaId, exId: x.exId, vaga: x.noLugarDe })}>
          Ver como fazer
        </Link>
      )}
      {par && <p>Dupla com {par.nome.toLowerCase()}: faça um, faça o outro e só então descanse.</p>}
      {!x.animacaoId && <GuiaSemAnimacao exId={x.exId} ex={ex} />}
      {/* a montagem segura dos exercícios com travas ou ancoragem fica à vista também aqui (seguranca.montagem) */}
      {x.animacaoId && ex?.tags.includes('montagem') && (
        <Suspense fallback={null}>
          <NotaDoExercicio animacaoId={x.animacaoId} />
        </Suspense>
      )}
      {trocado && (
        <p className="ajuda">
          Você trocou {POR_ID[trocado.de]?.nome.toLowerCase()} por este em todos os treinos.{' '}
          <button type="button" className="link-botao" onClick={trocado.desfazer}>
            Voltar ao de antes
          </button>
        </p>
      )}
      {x.noLugarDe && !trocadoHoje && (
        <p className="ajuda">
          No lugar de {POR_ID[x.noLugarDe]?.nome.toLowerCase()}, pelo que tem aqui. <Link to="/locais">Meus locais</Link>
        </p>
      )}
      {hoje && trocadoHoje && (
        <p className="ajuda">
          No lugar de {POR_ID[vaga]?.nome.toLowerCase()}, só hoje.{' '}
          <button
            type="button"
            className="link-botao"
            onClick={() => {
              const { [vaga]: _, ...trocas } = hoje.ajustes.trocas;
              void _;
              mudar({ trocas }, 'Troca desfeita.');
            }}
          >
            Desfazer a troca
          </button>
        </p>
      )}
      {hoje && (
        <>
          <div className="pilha">
            <button type="button" className="acao-larga" disabled={jaEOPrimeiro(dia, n)} onClick={() => mudar({ primeiro: [...hoje.ajustes.primeiro.filter((v) => v !== vaga), vaga] }, `Hoje, ${nome} vem primeiro.`)}>
              Fazer primeiro
            </button>
            <button type="button" className="acao-larga" disabled={dia.length < 2} onClick={() => mudar({ fora: [...hoje.ajustes.fora, vaga] }, `Hoje, sem ${nome}.`)}>
              Não fazer hoje
            </button>
            {opcoesDeFalta(x.exId, {}).length > 0 && (
              <button type="button" className="acao-larga" onClick={hoje.aoFaltar}>
                Não tem nesta academia
                <small>Ajusta todos os treinos</small>
              </button>
            )}
          </div>
          {x.alternativas.length > 0 && (
            <>
              <h3>Trocar por</h3>
              <TrocarExercicio
                atual={x.exId}
                funcao={x.funcao}
                alternativas={alternativas}
                preferidos={estado.preferidos}
                podeSempre={(alt) => trocaNosProximos(estado, diaId, vaga, alt, agoraIso()) === 'pode'}
                guiaDe={(alt) => {
                  const animacaoId = POR_ID[alt]?.animacaoId;
                  return animacaoId ? linkDoGuia(animacaoId, { de: 'programa', diaId, exId: alt, vaga }) : undefined;
                }}
                aoPreferir={(f, id) => {
                  aoPreferir(f, id);
                  setPreferiu(true);
                }}
                aoTrocar={(alt, sempre) => (sempre ? hoje.aoTrocarSempre(alt) : mudar({ trocas: { ...hoje.ajustes.trocas, [vaga]: alt } }, `Hoje, ${POR_ID[alt]?.nome.toLowerCase()} no lugar de ${nome}.`))}
              />
            </>
          )}
        </>
      )}
      <p role="status" className="status">
        {preferiu ? `Preferência salva. Ela entra ${estado.treinoProprio ? '' : 'quando você atualizar o programa e '}nas trocas de local.` : ''}
      </p>
      {comHistorico && (
        <Link className="btn sec" to={`/evolucao/${x.exId}?de=programa`}>
          Ver a evolução deste exercício
        </Link>
      )}
    </Folha>
  );
}
