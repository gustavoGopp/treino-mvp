import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BIBLIOTECA, type Exercicio } from '../../domain/biblioteca';
import { capacidades, ITEM_IDS, type ItemId } from '../../domain/taxonomia/equipamentos';
import { inventarioDeTodos, primeiroPassoPendente, programaDe } from '../../storage/esquema';
import { agoraIso, comProgramaNovo, useApp } from '../app/estado';
import { corDo, NOME_DA_COR } from '../app/cor';
import { Icone } from '../app/icones';
import { Titulo, Topo } from '../app/ui';
import { MiniaturaAoChegar } from '../programa/MiniaturaDe';
import { NOME_CURTO } from './inventarioForm';

// "O que evitar" (lote 3 do redesign; pedido 5): saiu do cadastro e fica em Ajustes. Equipamentos que a pessoa tem
// mas prefere não usar e exercícios a evitar; ao salvar, o programa é gerado de novo. Sem nada aqui, vale "nada a evitar".

export function Restricoes() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  const salva = estado.restricoes;
  const [evitarEq, setEvitarEq] = useState<ItemId[]>(salva?.evitarEquipamentos ?? []);
  const [evitarEx, setEvitarEx] = useState<string[]>(salva?.evitarExercicios ?? []);

  const inventario = useMemo(() => inventarioDeTodos(estado), [estado]);
  const meusItens = ITEM_IDS.filter((id) => inventario && id in inventario);
  const possiveis = useMemo(() => {
    const caps = capacidades(inventario ?? {});
    // o treino que a pessoa trouxe pode ter um exercício que o equipamento cadastrado não diz
    const dela = new Set(estado.treinoProprio?.dias.flatMap((d) => d.exercicios.map((x) => x.exId)));
    return BIBLIOTECA.filter((e) => dela.has(e.id) || e.requer.some((g) => g.every((c) => caps.has(c)))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [inventario, estado.treinoProprio]);

  const pendente = primeiroPassoPendente(estado);
  if (pendente) return <Navigate to={pendente.rota} replace />;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    atualizar((s) => {
      const restricoes = {
        evitarExercicios: evitarEx.filter((id) => possiveis.some((p) => p.id === id)).sort(),
        evitarEquipamentos: ITEM_IDS.filter((id) => evitarEq.includes(id) && meusItens.includes(id)),
      };
      return { ...comProgramaNovo({ ...s, restricoes }, agoraIso()), ajustes: undefined };
    });
    navigate('/programa');
  };

  // primeiro o que está no programa de hoje, com o desenho; o resto do que dá para fazer com o equipamento fica fechado. O
  // que já está marcado saiu do programa, então aparece junto com os do programa: é o que a pessoa veio conferir ou tirar.
  const noPrograma = new Set([...(programaDe(estado)?.dias ?? []).flatMap((d) => d.exercicios.map((x) => x.exId)), ...(salva?.evitarExercicios ?? [])]);
  const doPrograma = possiveis.filter((x) => noPrograma.has(x.id));
  const outros = possiveis.filter((x) => !noPrograma.has(x.id));
  const linha = (ex: Exercicio) => (
    <li key={ex.id} data-cor={corDo(ex.id)}>
      <label className="linha-evitar">
        <MiniaturaAoChegar exId={ex.id} />
        <span>
          <b>{ex.nome}</b>
          <small>{NOME_DA_COR[corDo(ex.id)]}</small>
        </span>
        <input type="checkbox" checked={evitarEx.includes(ex.id)} aria-label={ex.nome} onChange={(ev) => setEvitarEx((x) => (ev.target.checked ? [...x, ex.id] : x.filter((y) => y !== ex.id)))} />
      </label>
    </li>
  );

  return (
    <div className="wrap app">
      <Topo voltar={{ para: '/dados', rotulo: 'Ajustes' }} />
      <main className="conteudo">
        <Titulo>O que evitar</Titulo>
        <p className="ajuda">Toque no que você não quer no treino.</p>
        <form onSubmit={enviar} noValidate className="form">
          {meusItens.length > 0 && (
            <fieldset className="campo">
              <legend>Aparelhos</legend>
              <div className="evitar-aparelhos">
                {meusItens.map((id) => (
                  <label key={id} className="chip-evitar">
                    <input type="checkbox" checked={evitarEq.includes(id)} onChange={(ev) => setEvitarEq((x) => (ev.target.checked ? [...x, id] : x.filter((y) => y !== id)))} />
                    <span>{NOME_CURTO[id]}</span>
                    <Icone nome="x" />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className="campo">
            <legend>Exercícios</legend>
            <ul className="lista-de-exercicios">{doPrograma.map(linha)}</ul>
          </fieldset>
          {outros.length > 0 && (
            <details className="campo dobra evitar">
              <summary>Outros exercícios</summary>
              <ul className="lista-de-exercicios">{outros.map(linha)}</ul>
            </details>
          )}
          <div className="acao-fixa">
            <button type="submit" className="btn">
              Salvar e gerar o programa
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
