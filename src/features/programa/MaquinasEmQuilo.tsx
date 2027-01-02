import { useState } from 'react';
import { POR_ID } from '../../domain/biblioteca';
import { numeroBr } from '../../domain/numero';
import type { MaquinaAnotada } from '../../domain/sessao/quilo';
import { Folha } from '../app/Folha';
import type { Estado } from '../../storage/esquema';
import { Marcar } from '../app/ui';
import { responderMaquinas } from './responderMaquinas';

/**
 * A pergunta da versão 11 (31/12/2026): o app pedia o número da placa e agora pede quilo. A pessoa marca em quais máquinas o
 * número que ela anotou já era quilo. Nada vem marcado: o app não adivinha. Fechar sem salvar deixa a pergunta para a próxima vez.
 */
export function MaquinasEmQuilo({
  maquinas,
  nomeDoLocal,
  aoSalvar,
  aoFechar,
}: {
  maquinas: MaquinaAnotada[];
  /** O nome do local, quando há mais de um. */
  nomeDoLocal: (localId: string) => string | undefined;
  /** `responder`: converte o histórico com o que a pessoa marcou. */
  aoSalvar: (responder: (e: Estado, agora: string) => Estado) => void;
  aoFechar: () => void;
}) {
  const [marcadas, setMarcadas] = useState<MaquinaAnotada[]>([]);
  const todas = marcadas.length === maquinas.length;
  return (
    <Folha titulo="Esses números eram quilos?" aoFechar={aoFechar} rotuloFechar="Depois">
      <p>Nas máquinas, o app pedia o número da placa. Agora pede quilos. Marque as máquinas em que você já anotava quilos.</p>
      <button type="button" className="btn ter pequeno" onClick={() => setMarcadas(todas ? [] : maquinas)}>
        {todas ? 'Desmarcar todas' : 'Marcar todas'}
      </button>
      <div className="pilha maquina-anotada">
        {maquinas.map((m) => {
          const local = nomeDoLocal(m.localId);
          return (
            <Marcar key={`${m.localId}|${m.exId}`} marcado={marcadas.includes(m)} aoMudar={(v) => setMarcadas((l) => (v ? [...l, m] : l.filter((x) => x !== m)))}>
              {POR_ID[m.exId]?.nome ?? m.exId}
              <small className="ajuda">
                último número: {numeroBr(m.numero)}
                {local ? ` · ${local}` : ''}
              </small>
            </Marcar>
          );
        })}
      </div>
      <p className="ajuda">As outras ficam no histórico como placa, e você escolhe o peso em quilos no próximo treino.</p>
      <button type="button" className="btn" onClick={() => aoSalvar((e, agora) => responderMaquinas(e, marcadas, agora))}>
        Salvar
      </button>
    </Folha>
  );
}
