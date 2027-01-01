import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { lerCopias } from '../../storage/lerCopias';
import { lerIlegivel } from '../../storage/idb';
import { migrar } from '../../storage/migracao';

/** Quem já treinou e vê as boas-vindas perdeu algo de vista: se há uma cópia automática com treinos, a tela diz onde ela está. */
export function TreinosDeAntes() {
  const [ha, setHa] = useState(false);
  useEffect(() => {
    let vivo = true;
    void Promise.all([lerIlegivel(), lerCopias()])
      .then(([bruto, copias]) => {
        const lido = bruto === undefined ? undefined : migrar(bruto);
        const estados = [...(lido?.ok ? [lido.estado] : []), ...copias.map((c) => c.estado)];
        if (vivo) setHa(estados.some((e) => e.historico.length > 0));
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  return ha ? (
    <p className="treinos-de-antes">
      Seus treinos de antes estão neste aparelho. <Link to="/dados">Recuperar em Ajustes</Link>
    </p>
  ) : null;
}
