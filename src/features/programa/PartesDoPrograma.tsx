import { Link } from 'react-router-dom';
import type { MensagemDeVolta } from '../../domain/acompanhamento/volta';
import type { DiaPrograma } from '../../domain/gerador';
import type { Opcao } from '../../domain/gerador/opcoes';
import { faixaPorExtenso } from '../../domain/numero';
import { CUIDADOS_PRESSAO, efeitoDaDor } from '../../domain/triagem';
import type { Estado } from '../../storage/esquema';
import { EFEITO_DA_DOR, NOME_ARTICULACAO } from '../onboarding/articulacoes';
import { Icone } from '../app/icones';

// Partes da tela do programa que aparecem de vez em quando: só baixam quando são precisas (o limite de peso da 1ª tela).

/**
 * A volta de uma pausa (readaptacao.durante-uso) é o próprio cartão de hoje (lote 4; agente 1, 4.4): o dia, as séries e a
 * reserva de hoje; a mensagem inteira, com o selo, fica no "por quê?".
 */
export function Volta({
  m,
  porQueLeve,
  dia,
  tempo,
  normal,
  respondida,
  refazer,
  agoraNao,
}: {
  m: MensagemDeVolta;
  /** A linha da semana leve da volta, com o motivo; ausente na pausa de 14 a 20 dias. */
  porQueLeve: string | null;
  dia: DiaPrograma;
  /** Quanto o treino deve levar, por extenso (tempo.calibracao). */
  tempo: string;
  normal: DiaPrograma;
  respondida: boolean;
  refazer: () => void;
  agoraNao: () => void;
}) {
  const series = dia.exercicios.reduce((t, x) => t + x.series, 0);
  const total = normal.exercicios.reduce((t, x) => t + x.series, 0);
  const rirs = dia.exercicios.map((x) => x.rir);
  const rir: [number, number] = [Math.min(...rirs.map((x) => x[0])), Math.max(...rirs.map((x) => x[1]))];
  return (
    <>
      <h2 id="hoje-t">{m.titulo}</h2>
      <p className="apoio num">
        <b>{dia.nome}</b> · {dia.exercicios.length} exercícios · {tempo}
      </p>
      <dl className="volta-numeros">
        <div>
          <dt>Séries no {dia.nome}</dt>
          <dd>
            <span className="barra-volta" aria-hidden="true">
              <i style={{ width: `${Math.round((series / Math.max(1, total)) * 100)}%` }} />
            </span>
            {series} de {total}
          </dd>
        </div>
        <div>
          <dt>Reserva</dt>
          <dd>{faixaPorExtenso(rir)} repetições</dd>
        </div>
      </dl>
      {porQueLeve && <p className="ajuda comeco-leve">{porQueLeve}</p>}
      {m.refazerNivel && !respondida && (
        <div className="opcoes linha">
          <button type="button" className="btn sec pequeno" onClick={refazer}>
            Refazer o nível
          </button>
          <button type="button" className="btn sec pequeno" onClick={agoraNao}>
            Agora não
          </button>
        </div>
      )}
    </>
  );
}

export function Ajustes({ opcoes, escolher }: { opcoes: Opcao[]; escolher: (o: Opcao) => void }) {
  return (
    <section className="box ajustes" aria-labelledby="ajustes">
      <h2 id="ajustes">Ajustes possíveis</h2>
      <p className="ajuda">
        Tocar numa opção gera o programa de novo.
      </p>
      <ul className="opcoes-ajuste">
        {opcoes.map((o) => (
          <li key={o.id + o.titulo}>
            <button type="button" className="opcao-ajuste com-seta" onClick={() => escolher(o)}>
              <b>{o.titulo}</b>
              <span>{o.texto}</span>
              <Icone nome="chevron-right" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** O resumo da dor da triagem (seguranca.dor.programa), até o 1º treino. */
export function PelaTriagem({ dores: doresTriagem }: { dores: NonNullable<Estado['triagem']>['dores'] & object }) {
  return (
    <section className="box" aria-labelledby="dor-triagem">
      <h2 id="dor-triagem">
        Pela triagem
      </h2>
      <ul className="lista">
        {doresTriagem.map((d) => (
          <li key={d.articulacao}>
            {NOME_ARTICULACAO[d.articulacao]}, {d.nota === undefined ? 'sem a nota de hoje' : `dor ${d.nota} hoje`}: {EFEITO_DA_DOR[efeitoDaDor(d.nota)]}.
          </li>
        ))}
      </ul>
      {doresTriagem.some((d) => d.nota === undefined) && (
        <p className="ajuda">
          Para dar a nota de hoje, volte à <Link to="/comecar/triagem">triagem</Link>.
        </p>
      )}
    </section>
  );
}

/** Os cuidados de quem tem pressão alta controlada (seguranca.triagem.pressao), até o 1º treino. */
export function CuidadosPressao() {
  return (
    <section className="box" aria-labelledby="cuidados-pressao">
      <h2 id="cuidados-pressao">Pressão alta: os cuidados</h2>
      <ul className="lista">
        {CUIDADOS_PRESSAO.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </section>
  );
}

/** O tempo real dos treinos (tempo.calibracao): a proposta de ajustar a estimativa. */
export function TempoProposto({ texto, soOTempo, aceitar, recusar }: { texto: string; soOTempo: boolean; aceitar: () => void; recusar: () => void }) {
  return (
    <section className="box volta" aria-labelledby="tempo-real">
      <h2 id="tempo-real">O tempo dos seus treinos</h2>
      <p>
        {texto}
      </p>
      <p className="ajuda">
        {soOTempo
          ? 'Só o tempo mostrado muda; os exercícios ficam. Para treinar mais, aumente os minutos na rotina.'
          : 'Com o ajuste, o que cabe nos seus minutos pode mudar; o programa só muda quando você atualizar.'}
      </p>
      <div className="opcoes linha">
        <button
          type="button"
          className="btn sec pequeno"
          onClick={aceitar}
        >
          Ajustar
        </button>
        <button type="button" className="btn sec pequeno" onClick={recusar}>
          Não
        </button>
      </div>
    </section>
  );
}

/** Os lugares e as trocas do lugar de hoje (local.treino-do-dia), abertos pela linha discreta do cartão. */
export function OndeHoje({ locais, hoje, escolher, trocas }: { locais: { id: string; nome: string }[]; hoje: string | undefined; escolher: (id: string) => void; trocas: { vaga: string; motivo: string }[] }) {
  return (
    <fieldset className="campo">
      <legend className="sr">Onde vou treinar hoje?</legend>
      <div className="opcoes">
        {locais.map((l) => (
          <button key={l.id} type="button" className="btn sec pequeno" aria-pressed={l.id === hoje} onClick={() => escolher(l.id)}>
            {l.nome}
          </button>
        ))}
      </div>
      {trocas.length > 0 && (
        <>
          <ul className="trocas-local" aria-label={`Trocas em ${locais.find((l) => l.id === hoje)?.nome}`}>
            {trocas.map((t) => (
              <li key={t.vaga}>{t.motivo.charAt(0).toUpperCase() + t.motivo.slice(1)}.</li>
            ))}
          </ul>
          <p className="ajuda">Séries, reserva e descanso continuam os mesmos. Num aparelho novo, a 1ª série acerta a carga.</p>
        </>
      )}
      <Link className="link-sec" to="/locais">
        Meus locais
      </Link>
    </fieldset>
  );
}
