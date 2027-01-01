import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BIBLIOTECA, type Exercicio } from '../../domain/biblioteca';
import { NOME_MUSCULO_CURTO } from '../../domain/gerador';
import { programaDe } from '../../storage/esquema';
import { corDo, NOME_DA_COR, type Cor } from '../app/cor';
import { useApp } from '../app/estado';
import { Icone } from '../app/icones';
import { focoInteiro, NavInferior, Titulo } from '../app/ui';
import { linkDoGuiaSolto } from '../guia/link';
import { MiniaturaDe } from '../programa/MiniaturaDe';

// A aba Exercícios (visual novo, parte B, 01/01/2027): todos os exercícios do app, com busca e grupo muscular. Serve para ver
// como se faz; quem escolhe o treino continua sendo o gerador, e a troca fica na lista do treino.
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CORES = Object.keys(NOME_DA_COR) as Cor[];
const musculosDe = (e: Exercicio) => {
  const nomes = e.musculos.primarios.map((m) => NOME_MUSCULO_CURTO[m]).join(', ');
  return nomes.charAt(0).toUpperCase() + nomes.slice(1);
};
// na ordem dos grupos da tela e, dentro do grupo, na ordem alfabética (sem depender do idioma do aparelho)
const TODOS = BIBLIOTECA.map((e) => ({ e, cor: corDo(e.id), nome: normalizar(e.nome), texto: normalizar(`${e.nome} ${musculosDe(e)} ${NOME_DA_COR[corDo(e.id)]}`) })).sort(
  (a, b) => CORES.indexOf(a.cor) - CORES.indexOf(b.cor) || (a.nome < b.nome ? -1 : 1),
);

/** Onde a pessoa estava na lista, para a volta do guia cair no mesmo lugar. Vale enquanto o app está aberto. */
let lugar: { busca: string; cor: Cor | ''; y: number } = { busca: '', cor: '', y: 0 };

/** A miniatura só quando a linha chega perto da tela: são 171, e cada uma é uma imagem ou um desenho do motor. */
function MiniaturaAoChegar({ exId }: { exId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [perto, setPerto] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (perto || !ref.current) return;
    const o = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setPerto(true), { rootMargin: '300px' });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [perto]);
  return perto ? <MiniaturaDe exId={exId} /> : <div ref={ref} className="miniatura" aria-hidden="true" />;
}

export function Exercicios() {
  const { estado } = useApp();
  const [busca, setBusca] = useState(lugar.busca);
  const [cor, setCor] = useState<Cor | ''>(lugar.cor);
  const programa = programaDe(estado);
  useEffect(() => {
    if (lugar.y) window.scrollTo?.(0, lugar.y);
    lugar = { ...lugar, y: 0 }; // vale uma volta só: quem chega pela barra de baixo começa do alto
  }, []);
  const mudar = (b: string, c: Cor | '') => {
    setBusca(b);
    setCor(c);
    lugar = { busca: b, cor: c, y: 0 };
  };
  if (!programa) return <Navigate to="/" replace />;
  const noPrograma = new Set(programa.dias.flatMap((d) => d.exercicios.map((x) => x.exId)));
  const palavras = normalizar(busca).split(/\s+/).filter(Boolean);
  const achados = TODOS.filter((x) => (!cor || x.cor === cor) && palavras.every((p) => x.texto.includes(p)));

  return (
    <div className="wrap app com-nav">
      <main className="conteudo exercicios">
        <Titulo>Exercícios</Titulo>
        <input type="search" className="busca-exercicio" placeholder="Buscar" aria-label="Buscar exercício" value={busca} onChange={(e) => mudar(e.target.value, cor)} />
        <div className="chips grupos-musculares" role="group" aria-label="Grupo muscular" onFocus={focoInteiro}>
          <button type="button" className="chip" aria-pressed={!cor} onClick={() => mudar(busca, '')}>
            Todos
          </button>
          {CORES.map((c) => (
            <button key={c} type="button" className="chip" data-cor={c} aria-pressed={cor === c} onClick={() => mudar(busca, cor === c ? '' : c)}>
              {NOME_DA_COR[c]}
            </button>
          ))}
        </div>
        <p className="ajuda" role="status">
          {achados.length === 0 ? 'Nenhum exercício com esse nome.' : achados.length === 1 ? '1 exercício' : `${achados.length} exercícios`}
        </p>
        <ul className="lista-de-exercicios">
          {achados.map(({ e, cor: c }) => {
            const linha = (
              <>
                <MiniaturaAoChegar exId={e.id} />
                <span>
                  <b>{e.nome}</b>
                  <small>
                    {musculosDe(e)}
                    {noPrograma.has(e.id) && ', no seu programa'}
                  </small>
                </span>
              </>
            );
            return (
              <li key={e.id} data-cor={c}>
                {e.animacaoId ? (
                  <Link to={linkDoGuiaSolto(e.animacaoId, 'exercicios', e.id)} onClick={() => (lugar = { ...lugar, y: window.scrollY })}>
                    {linha}
                    <Icone nome="chevron-right" />
                  </Link>
                ) : (
                  <div>{linha}</div>
                )}
              </li>
            );
          })}
        </ul>
      </main>
      <NavInferior atual="exercicios" />
    </div>
  );
}
