import { Link, Navigate } from 'react-router-dom';
import type { Musculo } from '../../domain/biblioteca';
import { programaDe } from '../../storage/esquema';
import { Corpo, useNivelAnimado, type Nivel } from '../acompanhamento/Corpo';
import { NOME_DA_COR, corDo } from '../app/cor';
import { useApp } from '../app/estado';
import { Titulo } from '../app/ui';

// "Seu treino está pronto" (visual novo, parte C): o fim do cadastro. O corpo enche com os músculos que o programa treina,
// e embaixo vão os dias. Só mostra o que o gerador montou; nada se escolhe aqui.
export function Pronto() {
  const { estado, carregado } = useApp();
  const programa = programaDe(estado);
  const nivel: Nivel = {};
  for (const [m, meta] of Object.entries(programa?.metas ?? {}) as [Musculo, number][]) nivel[m] = meta > 0 ? Math.min(1, (programa!.volumeSemanal[m] ?? 0) / meta) : 0;
  const cheio = useNivelAnimado(nivel);
  if (!carregado) return null;
  // com um treino aberto, o programa novo só é montado depois dele, e a tela do programa diz isso; sem nenhum dia
  // possível, ela diz o motivo
  if (!programa?.dias.length || estado.sessaoAtual) return <Navigate to="/programa" replace />;
  const grupos = (ids: string[]) => {
    const g = [...new Set(ids.map((id) => NOME_DA_COR[corDo(id)].toLowerCase()))];
    return g.length > 3 ? `${g.slice(0, 2).join(', ')} e mais` : g.join(', ');
  };
  return (
    <div className="wrap app">
      <main className="conteudo pronto">
        <Titulo>Seu treino está pronto</Titulo>
        <p className="lede">{programa.dias.length} {programa.dias.length === 1 ? 'treino' : 'treinos'} por semana</p>
        <div className="corpos">
          <Corpo vista="frontal" nivel={cheio} />
          <Corpo vista="posterior" nivel={cheio} />
        </div>
        <ul className="dias-prontos" aria-label="Os treinos">
          {programa.dias.map((d) => (
            <li key={d.id}>
              <b>{d.nome}</b>
              <small>{grupos(d.exercicios.map((x) => x.exId))}</small>
            </li>
          ))}
        </ul>
        <div className="acao-fixa">
          <Link className="btn" to="/programa">
            Ver o treino de hoje
          </Link>
        </div>
      </main>
    </div>
  );
}
