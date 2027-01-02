import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { primeiroPassoPendente } from '../../storage/esquema';
import { AvisoInstalar, AvisoSalvar } from '../app/avisos';
import { agoraIso, useApp } from '../app/estado';
import { GOOGLE } from '../app/local';
import { Icone } from '../app/icones';
import { semMovimento, usePalco } from '../app/palco';
import { Titulo } from '../app/ui';

// o desenho da pessoa vem à parte: quem já tem programa passa por aqui sem a ver, e não a baixa
const Cena = lazy(() => import('./Cena').then((m) => ({ default: m.Cena })));
const TreinosDeAntes = lazy(() => import('./TreinosDeAntes').then((m) => ({ default: m.TreinosDeAntes })));

// A abertura (desenho aprovado pelo Gustavo em 01/01/2027, 3ª versão; docs/revisoes/abertura/README.md): a pessoa em 3D na
// barra fixa, o título e o "Começar". A pedido dele, saíram daqui o aviso "O app orienta, não diagnostica", "o que o app não
// faz" e a linha dos dados no celular. O aviso e a privacidade continuam nos termos, com o link logo abaixo do botão, e em
// "Entenda o treino" (tests/e2e/abertura.spec.ts). Se já existe programa, abre direto nele.
export function BoasVindas() {
  const { estado, carregado, erroCarga, atualizar } = useApp();
  const navigate = useNavigate();
  const [parada, setParada] = useState(false);
  // quem acabou de apagar tudo em "Ajustes" chega aqui: a tela diz que apagou (pacote D2, 22/11/2026)
  const apagou = !!(useLocation().state as { apagou?: boolean } | null)?.apagou;
  const jaTem = !!estado.programa && !primeiroPassoPendente(estado);
  const mostrar = carregado && !jaTem;
  usePalco(mostrar ? 'noite' : undefined);
  // a tela seguinte já vem baixada: o "Começar" responde na hora
  useEffect(() => {
    if (mostrar) void import('./Triagem').catch(() => undefined);
  }, [mostrar]);
  if (!carregado) return null;
  if (jaTem) return <Navigate to="/programa" replace />;

  const comecar = () => {
    if (!estado.avisoAceitoEm) atualizar((e) => ({ ...e, avisoAceitoEm: agoraIso() }));
    navigate('/comecar/triagem');
  };

  return (
    <div className="wrap app palco abertura">
      <div className="heroi">
        <Suspense fallback={null}>
          <Cena nome="hero" parada={parada} />
        </Suspense>
      </div>
      <main className="conteudo palco-tela">
        {/* a 1ª tela inteira; o aviso do iPhone vem depois dela, fora do desenho, com o começo dele à vista */}
        <div className="abertura-tela">
          <div className="abertura-alto">
            {/* com "reduzir movimento" no celular, a pessoa já está parada */}
            {!semMovimento() && (
              <button type="button" aria-label={parada ? 'Continuar o movimento' : 'Parar o movimento'} onClick={() => setParada((p) => !p)}>
                <Icone nome={parada ? 'play' : 'pause'} />
              </button>
            )}
            <Link to="/dados">Ajustes</Link>
          </div>
          {erroCarga && (
            <div className="caixa-erro" role="alert">
              {erroCarga} Em <Link to="/dados">Ajustes</Link> você pode importar um backup.
            </div>
          )}
          {!apagou && (
            <Suspense fallback={null}>
              <TreinosDeAntes />
            </Suspense>
          )}
          <AvisoSalvar />
          {apagou && (
            <p className="status" role="status">
              Dados apagados deste aparelho.
            </p>
          )}
          <Titulo>Treine onde estiver, com o que tiver</Titulo>
          {/* a única ação da tela fica presa embaixo, à vista em qualquer altura de celular; o aceite vem logo abaixo dela */}
          <div className="acao-fixa acao-boas">
            <button type="button" className="btn" onClick={comecar}>
              Começar
            </button>
            {GOOGLE && !apagou && (
              <Link className="link-botao" to="/dados?google=entrar">
                Já uso o app: entrar com Google
              </Link>
            )}
            <p className="ajuda termos-linha">
              Ao começar, você concorda com os <Link to="/termos">termos de uso e o aviso de privacidade</Link>.
            </p>
          </div>
        </div>
        <AvisoInstalar />
      </main>
    </div>
  );
}
