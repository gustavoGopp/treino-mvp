import { useId, useState } from 'react';
import { treinosSemCopia } from '../../domain/dados';
import { textoFaltaNaCopia } from '../../domain/dados/falta';
import type { Estado } from '../../storage/esquema';
import { agoraIso } from '../app/estado';
import { lerLocal, LOCAL } from '../app/local';
import { AVISO_DA_COPIA, guardarCopia, podeMandarCopia, RESPOSTA_DA_COPIA } from '../app/mandarCopia';

/** dados.copia: no fim do treino, quantos treinos faltam na última cópia e o botão que a manda pelo compartilhar do celular. */
export function CopiaNoFim({ estado }: { estado: Estado }) {
  const id = useId();
  const [ultima, setUltima] = useState(() => lerLocal(LOCAL.ultimaCopia));
  const [feito, setFeito] = useState('');
  const [mandar] = useState(podeMandarCopia);
  const faltam = treinosSemCopia(
    estado.historico.map((s) => s.fim),
    ultima || undefined,
    agoraIso(),
  );
  return (
    <section aria-labelledby={id} className="pilha copia-no-fim">
      <h2 id={id} className="rotulo">
        Cópia de segurança
      </h2>
      <p>
        {textoFaltaNaCopia(faltam, !!ultima)}
        {mandar && faltam > 0 && ' Mande para o seu Drive, iCloud ou WhatsApp.'}
      </p>
      <button
        type="button"
        className="btn sec"
        onClick={() => {
          void guardarCopia(estado).then((d) => {
            setUltima(lerLocal(LOCAL.ultimaCopia));
            if (d !== 'aberta') setFeito(RESPOSTA_DA_COPIA[d]);
          });
        }}
      >
        Guardar uma cópia
      </button>
      <p className="ajuda">{AVISO_DA_COPIA}</p>
      <p role="status" className="status">
        {feito}
      </p>
    </section>
  );
}
