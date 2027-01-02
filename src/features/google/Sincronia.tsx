import { useEffect } from 'react';
import { aoGravar, useApp } from '../app/estado';
import { lerLocal, LOCAL } from '../app/local';
import { atualizarAgora, terminarDeSair, usarApp } from './ligacao';

const DEPOIS_DE_MUDAR_MS = 3000;
const AO_VOLTAR_MS = 60_000;

/** Quando atualizar: ao abrir, ao voltar ao app, quando a internet volta e pouco depois de cada mudança. Não desenha nada. */
export function Sincronia() {
  const { juntarCom, cargaFalhou, erroAoSalvar } = useApp();
  useEffect(() => {
    usarApp({ juntarCom, cargaFalhou, erroAoSalvar });
    return () => void usarApp(undefined);
  }, [juntarCom, cargaFalhou, erroAoSalvar]);
  useEffect(() => {
    let marcado: ReturnType<typeof setTimeout> | undefined;
    let ultima = 0;
    const ja = () => {
      clearTimeout(marcado);
      marcado = undefined;
      ultima = Date.now();
      if (lerLocal(LOCAL.googleSair)) void terminarDeSair();
      void atualizarAgora();
    };
    const mudou = () => {
      clearTimeout(marcado);
      marcado = setTimeout(ja, DEPOIS_DE_MUDAR_MS);
    };
    const visivel = () => {
      // saiu do app com uma mudança à espera: vai agora
      if (document.visibilityState === 'hidden' ? marcado : Date.now() - ultima > AO_VOLTAR_MS) ja();
    };
    ja();
    aoGravar.add(mudou);
    window.addEventListener('online', ja);
    document.addEventListener('visibilitychange', visivel);
    return () => {
      clearTimeout(marcado);
      aoGravar.delete(mudou);
      window.removeEventListener('online', ja);
      document.removeEventListener('visibilitychange', visivel);
    };
  }, []);
  return null;
}
