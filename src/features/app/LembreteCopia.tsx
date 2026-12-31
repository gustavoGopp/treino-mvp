import { useId, useState } from 'react';
import type { Estado } from '../../storage/esquema';
import { agoraIso } from './estado';
import { gravarLocal, lerLocal, LOCAL } from './local';
import { AVISO_DA_COPIA, guardarCopia, podeMandarCopia, RESPOSTA_DA_COPIA } from './mandarCopia';

/** O cartão do lembrete (dados.copia); quem decide se ele aparece é `avisos.tsx`. Guarda ali mesmo ou espera 7 dias. */
export function LembreteCopia({ estado }: { estado: Estado }) {
  const id = useId();
  const [ultima, setUltima] = useState(() => lerLocal(LOCAL.ultimaCopia));
  const [falhou, setFalhou] = useState('');
  const [adiado, setAdiado] = useState(false);
  const [feito, setFeito] = useState('');
  const [mandar] = useState(podeMandarCopia);
  if (feito)
    return (
      <p role="status" className="status">
        {feito}
      </p>
    );
  if (adiado) return null;
  return (
    <section className="aviso-instalar" aria-labelledby={id}>
      <h2 id={id} className="secao">
        Guarde uma cópia dos seus treinos
      </h2>
      <p>
        {ultima ? 'Há treinos novos desde a última cópia.' : 'Os dados ficam só neste aparelho, e o navegador pode apagá-los.'}
      </p>
      {mandar && <p className="ajuda">{AVISO_DA_COPIA}</p>}
      <div className="opcoes linha">
        <button
          type="button"
          className="btn sec pequeno"
          onClick={() => {
            void guardarCopia(estado).then((d) => {
              setUltima(lerLocal(LOCAL.ultimaCopia));
              // quem não mandou continua com os botões
              if (d === 'cancelada') setFalhou(RESPOSTA_DA_COPIA[d]);
              else setFeito(RESPOSTA_DA_COPIA[d]);
            });
          }}
        >
          {mandar ? 'Guardar' : 'Exportar'}
        </button>
        <button
          type="button"
          className="btn sec pequeno"
          onClick={() => {
            gravarLocal(LOCAL.copiaAdiada, agoraIso());
            setAdiado(true);
          }}
        >
          Agora não
        </button>
      </div>
      <p role="status" className="status">
        {falhou}
      </p>
    </section>
  );
}
