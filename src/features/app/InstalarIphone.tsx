import { useId } from 'react';
import { agoraIso } from './estado';
import { gravarLocal, LOCAL } from './local';

/** Os passos para instalar no iPhone (dados.instalar-iphone). Só baixa em quem precisa deles. */
export function InstalarIphone({ aoEntender }: { aoEntender: () => void }) {
  const id = useId();
  return (
    <section className="aviso-instalar" aria-labelledby={id}>
      <h2 id={id} className="secao">
        Instale o app para não perder seus dados
      </h2>
      <p>O Safari apaga os dados de um site que fica 7 dias sem ser aberto.</p>
      <ol>
        <li>Toque em Compartilhar (o quadrado com a seta para cima).</li>
        <li>Toque em “Adicionar à Tela de Início”.</li>
        <li>Abra o app pelo ícone novo.</li>
      </ol>
      <p className="ajuda">Já tem treinos aqui? Exporte uma cópia antes, em “Ajustes”.</p>
      <button
        type="button"
        className="btn sec pequeno"
        onClick={() => {
          gravarLocal(LOCAL.avisoInstalar, agoraIso());
          aoEntender();
        }}
      >
        Entendi
      </button>
    </section>
  );
}
