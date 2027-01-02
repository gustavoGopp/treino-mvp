import { useLayoutEffect, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Titulo, Topo } from '../app/ui';
import { Etapa } from '../onboarding/Etapa';

/** No cadastro, as telas de trazer o treino ficam no palco dele; por Ajustes, são telas comuns do app. */
export const useNoCadastro = () => useSearchParams()[0].get('de') === 'cadastro';

export function Moldura({ tela, n, titulo, voltar, children }: { tela: string; n: number; titulo: string; voltar: string; children: ReactNode }) {
  const noCadastro = useNoCadastro();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [tela]);
  if (noCadastro)
    return (
      <Etapa id={tela === 'resultado' ? 'inventario' : 'rotina'} tela={tela} n={n} titulo={titulo} voltar={voltar}>
        {children}
      </Etapa>
    );
  return (
    <div className="wrap app">
      <Topo voltar={{ para: voltar, rotulo: voltar === '/dados' ? 'Ajustes' : 'Voltar' }} />
      <main key={tela} className="conteudo">
        <Titulo>{titulo}</Titulo>
        {children}
      </main>
    </div>
  );
}
