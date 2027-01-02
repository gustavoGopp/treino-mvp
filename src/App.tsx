import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LimiteDoGuia } from './features/guia/LimiteDoGuia';
import { EstadoProvider } from './features/app/estado';
import { entrouComGoogle, GOOGLE, lerLocal, LOCAL } from './features/app/local';
import { LimiteDeErro, ProvaDeErro } from './features/app/TelaDeErro';
import { VersaoNova } from './features/app/VersaoNova';
import { PalcoDaRota } from './features/app/palco';
import { BoasVindas } from './features/onboarding/BoasVindas';
import { Programa } from './features/programa/Programa';

// Lote técnico do redesign (06/11/2026): cada rota é um pedaço próprio do JavaScript, baixado quando a pessoa chega
// nela (e guardado pelo service worker para o uso sem rede). Ficam no pacote inicial só as 1ªs telas: a boas-vindas
// (pessoa nova) e o programa (quem volta). Antes, toda tela baixava e processava o app inteiro (1 MB).
const tela = <K extends string>(carregar: () => Promise<Record<K, ComponentType>>, nome: K) => lazy(() => carregar().then((m) => ({ default: m[nome] })));
const Triagem = tela(() => import('./features/onboarding/Triagem'), 'Triagem');
const Nivel = tela(() => import('./features/onboarding/Nivel'), 'Nivel');
const Rotina = tela(() => import('./features/onboarding/Rotina'), 'Rotina');
const Inventario = tela(() => import('./features/onboarding/Inventario'), 'Inventario');
const Restricoes = tela(() => import('./features/onboarding/Restricoes'), 'Restricoes');
const Locais = tela(() => import('./features/locais/Locais'), 'Locais');
const EditarLocal = tela(() => import('./features/locais/Locais'), 'EditarLocal');
const Treino = tela(() => import('./features/treino/Treino'), 'Treino');
const Resumo = tela(() => import('./features/treino/Resumo'), 'Resumo');
const Semana = tela(() => import('./features/acompanhamento/Semana'), 'Semana');
const Evolucao = tela(() => import('./features/acompanhamento/Evolucao'), 'Evolucao');
const Exercicios = tela(() => import('./features/exercicios/Exercicios'), 'Exercicios');
const Pronto = tela(() => import('./features/onboarding/Pronto'), 'Pronto');
const Trazer = tela(() => import('./features/trazer/Trazer'), 'Trazer');
const Dados = tela(() => import('./features/dados/Dados'), 'Dados');
const Guia = tela(() => import('./features/guia/Guia'), 'Guia');
const Termos = tela(() => import('./features/termos/Termos'), 'Termos');
const Entenda = tela(() => import('./features/entenda/Entenda'), 'Entenda');

// Enquanto o pedaço chega (em uso, do service worker, em milissegundos): só o fundo do app, sem spinner.
const Carregando = () => <div className="wrap app" aria-busy="true" />;

// Só em desenvolvimento: fora do bundle de produção.
const GeradorDev = import.meta.env.DEV ? lazy(() => import('./features/dev/GeradorDev').then((m) => ({ default: m.GeradorDev }))) : null;

/** O guia com a sua própria saída quando o pedaço dele não baixa (pacote D2): não derruba o app no meio do treino. */
function GuiaComLimite() {
  const { key, search } = useLocation();
  return (
    <LimiteDoGuia key={key} emTreino={/[?&]de=treino\b/.test(search)}>
      <Guia />
    </LimiteDoGuia>
  );
}

const Sincronia = tela(() => import('./features/google/Sincronia').catch(() => ({ Sincronia: () => null })), 'Sincronia');
/** Só quem entrou com o Google baixa o código da sincronia (o evento vem de features/google/ligacao.ts). */
function ComGoogle() {
  const entrou = () => entrouComGoogle() || !!lerLocal(LOCAL.googleSair);
  const [liga, setLiga] = useState(entrou);
  useEffect(() => {
    const ver = () => setLiga(entrou());
    window.addEventListener('treino-google', ver);
    return () => window.removeEventListener('treino-google', ver);
  }, []);
  return liga ? (
    <Suspense fallback={null}>
      <Sincronia />
    </Suspense>
  ) : null;
}

export function App() {
  // A tela de erro fica em volta de tudo: um erro em qualquer tela (ou na carga do estado) mostra a saída com "Exportar".
  return (
    <LimiteDeErro>
    <EstadoProvider>
      <BrowserRouter>
        <ProvaDeErro />
        <PalcoDaRota />
        <VersaoNova />
        {GOOGLE && <ComGoogle />}
        <Suspense fallback={<Carregando />}>
          <Routes>
            <Route path="/" element={<BoasVindas />} />
            <Route path="/comecar/triagem" element={<Triagem />} />
            <Route path="/comecar/nivel" element={<Nivel />} />
            <Route path="/comecar/rotina" element={<Rotina />} />
            <Route path="/comecar/inventario" element={<Inventario />} />
            <Route path="/comecar/restricoes" element={<Restricoes />} />
            <Route path="/trazer" element={<Trazer />} />
            <Route path="/pronto" element={<Pronto />} />
            <Route path="/programa" element={<Programa />} />
            <Route path="/locais" element={<Locais />} />
            <Route path="/locais/:id" element={<EditarLocal />} />
            <Route path="/treino" element={<Treino />} />
            <Route path="/treino/fim" element={<Resumo />} />
            <Route path="/semana" element={<Semana />} />
            <Route path="/evolucao/:exId" element={<Evolucao />} />
            <Route path="/exercicios" element={<Exercicios />} />
            <Route path="/dados" element={<Dados />} />
            <Route path="/guia" element={<Navigate to="/guia/supino-inclinado" replace />} />
            <Route path="/guia/:id" element={<GuiaComLimite />} />
            <Route path="/termos" element={<Termos />} />
            <Route path="/entenda" element={<Entenda />} />
            {GeradorDev && (
              <Route
                path="/dev/gerador"
                element={
                  <Suspense fallback={null}>
                    <GeradorDev />
                  </Suspense>
                }
              />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </EstadoProvider>
    </LimiteDeErro>
  );
}
