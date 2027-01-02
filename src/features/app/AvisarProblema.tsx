import { useId, useState } from 'react';
import { linkDoProblema, textoDoProblema } from '../../domain/dados/problema';
import { CONTATO_EMAIL } from './contato';

// Separado de privacidade.tsx (01/01/2027): a tela de erro vai no pacote inicial, e os textos da foto não.
// Não usa o react-router: a tela de erro o mostra fora do roteador.
const versaoEscrita = () => `${__VERSAO__}`;
const dataBuild = () => new Date(__DATA_BUILD__).toLocaleDateString('pt-BR');

/**
 * "Avisar um problema" (P5): a versão, o aparelho e a tela já escritos, sem dado de saúde. Com o e-mail configurado no
 * build (VITE_CONTATO_EMAIL), abre o e-mail pronto; sem ele, mostra o texto para copiar e mandar a quem passou o link.
 */
export function AvisarProblema({ erro }: { erro?: Error }) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState('');
  const texto = () =>
    textoDoProblema({
      versao: versaoEscrita(),
      publicadaEm: dataBuild(),
      aparelho: navigator.userAgent,
      tela: window.location.pathname,
      erro: erro ? { nome: erro.name, mensagem: erro.message } : undefined,
    });
  const link = CONTATO_EMAIL ? linkDoProblema(CONTATO_EMAIL, texto()) : null;
  const ajuda = 'Vão a versão do app, o modelo do aparelho e a tela. Não escreva nada sobre a sua saúde e não anexe o arquivo exportado.';

  if (link)
    return (
      <div className="pilha">
        <a className="btn sec" href={link}>
          Avisar um problema
        </a>
        <p className="ajuda">Abre o seu e-mail com a mensagem pronta. {ajuda}</p>
      </div>
    );

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto());
      setCopiado('Copiado. Cole numa mensagem para quem te mandou o link do app.');
    } catch {
      setCopiado('Não deu para copiar: selecione o texto acima e copie.');
    }
  };
  return (
    <div className="pilha">
      <button type="button" className="btn sec" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
        Avisar um problema
      </button>
      {aberto && (
        <div id={id} className="pilha">
          <p className="ajuda">Mande este texto para quem te passou o link do app, contando o que aconteceu. {ajuda}</p>
          <pre className="texto-problema" tabIndex={0} aria-label="Informações do problema">
            {texto()}
          </pre>
          <button type="button" className="btn sec pequeno" onClick={() => void copiar()}>
            Copiar as informações
          </button>
          <p role="status" className="status">
            {copiado}
          </p>
        </div>
      )}
    </div>
  );
}
