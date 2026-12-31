import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from './estado';

// A versão nova do app espera a hora certa (31/12/2026). O service worker novo baixa tudo por trás e fica à espera; a
// troca só acontece ao abrir o app ou ao voltar para ele, numa tela em que nada está sendo preenchido e sem treino
// aberto. Antes, ela acontecia na hora em que ficava pronta e apagava os arquivos da versão em uso.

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
    const trocar = () => {
      const espera = registro?.waiting;
      if (trocando || !espera || !podeTrocarDeVersao({ ...agora.current, folhaAberta: !!document.querySelector('.folha') })) return;
      trocando = true;
      sw.addEventListener('controllerchange', () => window.location.reload(), { once: true });
      espera.postMessage({ type: 'SKIP_WAITING' });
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
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, []);
  return null;
}
