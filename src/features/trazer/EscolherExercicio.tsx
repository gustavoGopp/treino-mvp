import { useState } from 'react';
import { BIBLIOTECA, POR_ID } from '../../domain/biblioteca';
import { NOME_MUSCULO_CURTO } from '../../domain/gerador';
import { lerTreino, semAcento } from '../../domain/treino-proprio/leitor';
import { corDo } from '../app/cor';
import { Folha } from '../app/Folha';
import { MiniaturaAoChegar } from '../programa/MiniaturaDe';

const musculos = (id: string) => POR_ID[id]!.musculos.primarios.map((m) => NOME_MUSCULO_CURTO[m]).join(', ');
const TODOS = BIBLIOTECA.map((e) => ({ id: e.id, texto: semAcento(`${e.nome} ${musculos(e.id)}`) }));
const COMUNS = ['supino-barra', 'puxada-frente', 'agachamento-barra', 'leg-press', 'stiff', 'desenvolvimento', 'elevacao-halteres', 'rosca-barra-w', 'triceps-corda', 'panturrilha-em-pe-maquina', 'abdominal-polia'].filter((id) => POR_ID[id]);

/** Pelo apelido que o leitor conhece ("serrote", "voador") e pelo nome ou músculo do app. */
function procurar(busca: string): string[] {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  const apelido = busca.trim().length > 2 ? lerTreino(busca).flatMap((d) => d.exercicios.flatMap((e) => e.duvida ?? (e.exId ? [e.exId] : []))) : [];
  return [...new Set([...apelido, ...TODOS.filter((x) => palavras.every((p) => x.texto.includes(p))).map((x) => x.id)])];
}

export function EscolherExercicio({ atual, aoEscolher, aoTirar, aoFechar }: { atual?: string | null; aoEscolher: (exId: string) => void; aoTirar?: () => void; aoFechar: () => void }) {
  const [busca, setBusca] = useState('');
  const parecidos = atual ? BIBLIOTECA.filter((e) => e.padrao === POR_ID[atual]!.padrao && e.id !== atual).map((e) => e.id) : COMUNS;
  const achados = busca.trim() ? procurar(busca) : parecidos;
  return (
    <Folha titulo={aoTirar ? 'Trocar por' : 'Qual exercício?'} aoFechar={aoFechar}>
      <input type="search" className="busca-exercicio" placeholder="Nome ou músculo" aria-label="Buscar exercício" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {aoTirar && (
        <button type="button" className="btn sec" onClick={aoTirar}>
          Tirar do treino
        </button>
      )}
      <p className="sr" role="status">
        {busca.trim() ? `${achados.length} exercícios` : ''}
      </p>
      {achados.length === 0 && <p className="ajuda">Nenhum exercício com esse nome. Tente o músculo.</p>}
      <ul className="lista-de-exercicios escolher-exercicio">
        {achados.slice(0, 40).map((id) => (
          <li key={id} data-cor={corDo(id)}>
            <button type="button" onClick={() => aoEscolher(id)}>
              <MiniaturaAoChegar exId={id} />
              <span>
                <b>{POR_ID[id]!.nome}</b>
                <small>{musculos(id).replace(/^./, (c) => c.toUpperCase())}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Folha>
  );
}
