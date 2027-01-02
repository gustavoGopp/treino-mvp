import { Link, Navigate } from 'react-router-dom';
import { GRUPOS } from '../../domain/gerador';
import { NOME_GRUPO } from '../../domain/gerador/opcoes';
import { tempoPorExtenso } from '../../domain/acompanhamento/tempo';
import { inventarioPrincipal, programaDe } from '../../storage/esquema';
import { useApp } from '../app/estado';
import { Titulo } from '../app/ui';
import { Cena } from './Cena';
import { cenaDoLugar } from './lugares';

// "Seu treino está pronto": o fim do cadastro (desenho aprovado em 01/01/2027). O escuro do começo vira verde, com a pessoa
// treinando no lugar escolhido, e uma frase diz o que foi montado. Só mostra o que o gerador montou; nada se escolhe aqui.
export function Pronto() {
  const { estado, carregado } = useApp();
  const programa = programaDe(estado);
  if (!carregado) return null;
  // com um treino aberto, o programa novo só é montado depois dele, e a tela do programa diz isso; sem nenhum dia
  // possível, ela diz o motivo
  if (!programa?.dias.length || estado.sessaoAtual) return <Navigate to="/programa" replace />;
  const dias = programa.dias.length;
  // o que saiu do gerador, e não o que foi pedido: sem equipamento para um grupo, ele não aparece; e o tempo é o do treino mais longo
  const foco = (estado.treinoProprio ? [] : (estado.rotina?.prioridades ?? [])).filter((g) => GRUPOS[g].some((m) => (programa.volumeSemanal[m] ?? 0) > 0)).map((g) => NOME_GRUPO[g]);
  const tempo = tempoPorExtenso(Math.max(...programa.dias.map((d) => d.minutosEstimados)), false);
  const emLista = foco.length > 1 ? `${foco.slice(0, -1).join(', ')} e ${foco.at(-1)}` : foco[0];
  return (
    <div className="wrap app palco pronto">
      <main className="conteudo palco-tela">
        <Titulo>Seu treino está pronto</Titulo>
        <div className="cena">
          <Cena nome={cenaDoLugar(inventarioPrincipal(estado))} />
        </div>
        <p className="frase">
          {dias} {dias === 1 ? 'treino' : 'treinos'} por semana, {tempo} cada{emLista ? `, com prioridade em ${emLista}` : ''}.
        </p>
        <div className="acao-fixa">
          <Link className="btn" to="/programa">
            Ver o treino de hoje
          </Link>
        </div>
      </main>
    </div>
  );
}
