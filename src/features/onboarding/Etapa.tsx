import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { PASSOS, primeiroPassoPendente, type PassoId } from '../../storage/esquema';
import { useApp } from '../app/estado';
import { Icone } from '../app/icones';
import { Titulo } from '../app/ui';
import { pedirImagens } from './Cena';

// A moldura das telas do cadastro (aprovada pelo Gustavo em 01/01/2027): uma pergunta por tela, num palco escuro cuja luz
// cresce a cada resposta. As telas de dentro de um passo ficam no endereço (?passo=...), para o "voltar" do celular valer.

/** saúde, tempo de treino, dias, minutos, prioridade e lugar */
const TOTAL = 6;

/** A tela aberta dentro do passo, e como ir a outra. O resto do endereço (?de=programa) continua. */
export function useSubtela(): [string, (tela: string) => void] {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const busca = new URLSearchParams(search);
  return [
    busca.get('passo') ?? '',
    (tela) => {
      if (tela) busca.set('passo', tela);
      else busca.delete('passo');
      const s = busca.toString();
      navigate(pathname + (s ? `?${s}` : ''));
    },
  ];
}

export function Etapa({
  id,
  tela = '',
  n,
  titulo,
  voltar,
  depois = [],
  children,
}: {
  id: PassoId;
  /** a tela de dentro do passo: quando muda, a tela entra de novo e o título recebe o foco */
  tela?: string;
  n: number;
  /** sem ele, a tela põe o seu, no lugar que quiser (o nível) */
  titulo?: ReactNode;
  /** para onde o "Voltar" do alto leva */
  voltar: string | (() => void);
  /** as imagens do que vem depois, pedidas com esta tela já aberta */
  depois?: Parameters<typeof pedirImagens>[0];
  children: ReactNode;
}) {
  const { estado, carregado } = useApp();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [tela]);
  const pedir = depois.join();
  useEffect(() => pedirImagens(pedir.split(',').filter(Boolean) as typeof depois), [pedir]);
  if (!carregado) return null;
  // um passo de antes que ficou pendente: a pessoa vai para ele
  const pendente = primeiroPassoPendente(estado);
  const lugar = (x: PassoId) => PASSOS.findIndex((p) => p.id === x);
  if (pendente && lugar(pendente.id) < lugar(id)) return <Navigate to={pendente.rota} replace />;
  const andou = `${Math.round((n / TOTAL) * 100)}%`;
  const luz = (0.3 + 0.1 * n).toFixed(2);
  return (
    <div className="wrap app palco" style={{ '--luz': luz } as React.CSSProperties}>
      <header className="palco-alto">
        {typeof voltar === 'string' ? (
          <Link to={voltar} aria-label="Voltar">
            <Icone nome="chevron-left" />
          </Link>
        ) : (
          <button type="button" aria-label="Voltar" onClick={voltar}>
            <Icone nome="chevron-left" />
          </button>
        )}
        <div className="palco-caminho" role="img" aria-label={`Passo ${n} de ${TOTAL}`}>
          <i style={{ '--andou': andou } as React.CSSProperties} />
        </div>
        {estado.programa && !pendente && <Link to="/programa">Meu programa</Link>}
      </header>
      <main key={tela} className="conteudo palco-tela">
        {titulo && <Titulo>{titulo}</Titulo>}
        {children}
      </main>
    </div>
  );
}

/** Opções em linhas: o toque já responde e leva à tela seguinte. */
export function Linhas<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
}: {
  rotulo: string;
  opcoes: readonly { id: T; texto: string; apoio?: string }[];
  valor: T | undefined;
  aoEscolher: (v: T) => void;
}) {
  return (
    <div className="linhas" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => aoEscolher(o.id)}>
          {o.texto}
          {o.apoio && <small> {o.apoio}</small>}
        </button>
      ))}
    </div>
  );
}

/** O pé da tela, com a ação principal ao alcance do polegar. */
export function Continuar({ aoTocar, desligado, children = 'Continuar' }: { aoTocar: () => void; desligado?: boolean; children?: ReactNode }) {
  return (
    <div className="acao-fixa">
      <button type="button" className="btn" disabled={desligado} onClick={aoTocar}>
        {children}
      </button>
    </div>
  );
}
