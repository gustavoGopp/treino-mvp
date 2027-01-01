import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from './estado';

// A versão nova do app espera a hora certa (31/12/2026). O service worker novo baixa tudo por trás e fica à espera; a
// troca só acontece ao abrir o app ou ao voltar para ele, numa tela em que nada está sendo preenchido e sem treino
// aberto. Antes, ela acontecia na hora em que ficava pronta e apagava os arquivos da versão em uso.

/**
 * O pedido de troca espera a tela assentar. O navegador para o service worker antigo para pôr o novo; se a página pede um
 * arquivo nesse instante (ao abrir uma tela), o antigo volta a funcionar e a troca fica para quando ele descansar. Medido
 * em 31/12/2026, pedindo na hora: falhava em 1 de cada 5 vezes nos testes.
 */
const ASSENTAR_MS = 1000;
/** As telas em que recarregar não perde nada. */
const TELAS_DE_PASSAGEM = ['/', '/programa', '/semana'];

export const podeTrocarDeVersao = (o: { treinoAberto: boolean; caminho: string; folhaAberta: boolean }) =>
  !o.treinoAberto && !o.folhaAberta && TELAS_DE_PASSAGEM.includes(o.caminho);

export function VersaoNova() {
  const { estado } = useApp();
  const { pathname } = useLocation();
  const agora = useRef({ treinoAberto: false, caminho: '' });
  agora.current = { treinoAberto: !!estado.sessaoAtual, caminho: pathname };
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    let registro: ServiceWorkerRegistration | undefined;
    let trocando = false;
    let marcado: ReturnType<typeof setTimeout> | undefined;
    const pode = () => !trocando && !!registro?.waiting && podeTrocarDeVersao({ ...agora.current, folhaAberta: !!document.querySelector('.folha') });
    const trocar = () => {
      if (!pode()) return;
      clearTimeout(marcado);
      marcado = setTimeout(() => {
        // em 1 segundo dá para abrir um treino ou uma folha: aí fica para a próxima volta
        if (!pode()) return;
        trocando = true;
        // se a troca atrasar e a pessoa já estiver treinando, recarregar não perde a série: o treino aberto fica no aparelho
        sw.addEventListener('controllerchange', () => window.location.reload(), { once: true });
        registro!.waiting!.postMessage({ type: 'SKIP_WAITING' });
      }, ASSENTAR_MS);
    };
    const aoVoltar = () => {
      if (document.visibilityState !== 'visible') return;
      trocar();
      // quem nunca fecha o app também recebe a versão nova: ela baixa agora e entra na próxima volta
      if (!trocando) void registro?.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', aoVoltar);
    // sem service worker (aba anônima, navegador antigo), o app funciona igual, só que com rede
    void sw.register('/sw.js', { scope: '/' }).then(
      (r) => {
        registro = r;
        trocar();
      },
      () => {},
    );
    return () => {
      clearTimeout(marcado);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, []);
  return null;
}
