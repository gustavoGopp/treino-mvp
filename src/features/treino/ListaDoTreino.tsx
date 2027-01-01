import type { ItemDoTreino } from '../../domain/sessao/dupla';
import { acabou } from '../../domain/sessao/dupla';
import { corDo } from '../app/cor';
import { MiniaturaDe } from '../programa/MiniaturaDe';

/** O treino inteiro numa lista: o que já foi feito, o que falta, e um toque leva direto ao exercício. */
export function ListaDoTreino({ itens, abertos, aoAbrir }: { itens: ItemDoTreino[]; /** O exercício aberto (os dois, na dupla). */ abertos: readonly number[]; aoAbrir: (k: number) => void }) {
  return (
    <ol className="lista-do-treino">
      {itens.map((t, k) => {
        const feitas = t.feito.series.length;
        const situacao = t.feito.interrompido ? 'Encerrado' : acabou(t) ? 'Feito' : feitas ? `${feitas} de ${t.x.series} séries` : `${t.x.series} séries`;
        return (
          <li key={k} className={abertos.includes(k) ? 'agora' : undefined} data-cor={corDo(t.x.exId)}>
            <button type="button" className="cartao-ex-corpo" aria-current={abertos.includes(k) ? 'step' : undefined} onClick={() => aoAbrir(k)}>
              <MiniaturaDe exId={t.x.exId} />
              <b>{t.x.nome}</b>
              <span className="apoio">{situacao}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
