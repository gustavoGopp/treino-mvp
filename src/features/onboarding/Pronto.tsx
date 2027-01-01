import { Link, Navigate } from 'react-router-dom';
import { NOME_GRUPO } from '../../domain/gerador/opcoes';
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
  const foco = (estado.rotina?.prioridades ?? []).map((g) => NOME_GRUPO[g]);
  const emLista = foco.length > 1 ? `${foco.slice(0, -1).join(', ')} e ${foco.at(-1)}` : foco[0];
  return (
    <div className="wrap app palco pronto">
      <main className="conteudo palco-tela">
        <Titulo>Seu treino está pronto</Titulo>
        <div className="cena">
          <Cena nome={cenaDoLugar(inventarioPrincipal(estado))} />
        </div>
        <p className="frase">
          {dias} {dias === 1 ? 'treino' : 'treinos'} por semana, {estado.rotina!.minutosSessao} minutos cada{emLista ? `, com prioridade em ${emLista}` : ''}.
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
