import { useId, useState } from 'react';
import { imagem3d, use3d } from '../app/boneco3d';
import { useEstiloBoneco } from '../app/estiloBoneco';
import { Icone } from '../app/icones';
import { comIdsUnicos, estiloDasListras } from './idsDoDesenho';
import { useDesenho } from './desenhoFora';

// Miniatura do exercício: o quadro parado do Boneco (quadroBoneco.ts), calculado no Worker para não travar a tela.
// Até chegar, um quadro vazio do mesmo tamanho. Desde 01/01/2027, com o movimento em 3D ligado (app/boneco3d.ts), é uma
// imagem pronta da pessoa em 3D: não baixa o motor nem a biblioteca 3D. Sem a imagem (sem rede), fica o Boneco.

// Sem animação: "guia em texto" quando há cartão de texto; "sem guia ainda" quando não há nada (design v2, item 4).
export const MiniaturaVazia = ({ temTexto }: { temTexto: boolean }) => (
  <div className={`miniatura vazia${temTexto ? '' : ' sem-guia'}`} aria-hidden="true">
    {temTexto && <Icone nome="file-text" />}
    <span>{temTexto ? 'guia em texto' : 'sem guia ainda'}</span>
  </div>
);

export function Miniatura({ animacaoId }: { animacaoId: string }) {
  const em3d = use3d();
  const [sem, setSem] = useState<string | null>(null);
  if (em3d && sem !== animacaoId)
    return (
      <div className="miniatura em3d" aria-hidden="true">
        <img src={imagem3d(animacaoId)} alt="" loading="lazy" decoding="async" onError={() => setSem(animacaoId)} />
      </div>
    );
  return <MiniaturaDoBoneco animacaoId={animacaoId} />;
}

function MiniaturaDoBoneco({ animacaoId }: { animacaoId: string }) {
  const estilo = useEstiloBoneco();
  const uid = useId();
  const q = useDesenho({ tipo: 'miniatura', animacaoId, estilo });
  if (!q) return <div className="miniatura" aria-hidden="true" />;
  return (
    <div className="miniatura" aria-hidden="true">
      <svg className={q.classe || undefined} viewBox={q.viewBox} style={estiloDasListras(uid)} dangerouslySetInnerHTML={{ __html: comIdsUnicos(q.html, uid) }} />
    </div>
  );
}
