import { lazy, Suspense, useState, type ComponentType } from 'react';
import { avisarInstalar, lembrarCopia } from '../../domain/dados';
import type { Estado } from '../../storage/esquema';
import { baixarCopia } from './copia';
import { agoraIso, useApp } from './estado';
import { lerLocal, LOCAL } from './local';

// Avisos que protegem os dados (R5c): instalar no iPhone (dados.instalar-iphone) e o lembrete de cópia (dados.copia).

/** Aberto pela tela de início (iOS: navigator.standalone; os outros: display-mode standalone). */
export function estaInstalado(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
}

/**
 * O aparelho recusou a gravação (sem espaço, aba anônima): avisa em toda tela onde a pessoa registra ou confere algo,
 * com a saída ali mesmo, porque o que está na memória ainda pode ser exportado.
 */
export function AvisoSalvar() {
  const { erroAoSalvar, estado } = useApp();
  if (!erroAoSalvar) return null;
  return (
    <div className="caixa-erro pilha" role="alert">
      <p>
        <b>Não foi possível salvar neste aparelho.</b> Exporte uma cópia para não perder o que registrar.
      </p>
      <button type="button" className="btn sec" onClick={() => baixarCopia(estado)}>
        Exportar meus dados
      </button>
    </div>
  );
}

const Instalar = lazy<ComponentType<{ aoEntender: () => void }>>(() =>
  import('./InstalarIphone').then(
    (m) => ({ default: m.InstalarIphone }),
    () => ({ default: () => null }),
  ),
);

/** dados.instalar-iphone: no iPhone ou iPad aberto no navegador, os passos para instalar, até a pessoa tocar em "Entendi". */
export function AvisoInstalar() {
  const [visto, setVisto] = useState(() => !!lerLocal(LOCAL.avisoInstalar));
  const [mostrar] = useState(() =>
    avisarInstalar({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0, instalado: estaInstalado() }),
  );
  if (visto || !mostrar) return null;
  return (
    <Suspense fallback={null}>
      <Instalar aoEntender={() => setVisto(true)} />
    </Suspense>
  );
}

// Se o arquivo do cartão não vier (sem rede, ou o app foi atualizado com a tela aberta), o início segue sem o lembrete.
const Lembrete = lazy(() =>
  import('./LembreteCopia').then(
    (m) => ({ default: m.LembreteCopia }),
    () => ({ default: () => null }),
  ),
);

/** dados.copia: lembrete discreto de guardar uma cópia, no início. O cartão só é baixado quando há o que lembrar. */
export function LembreteCopia({ estado }: { estado: Estado }) {
  // decidido ao abrir a tela: depois do toque, o cartão continua ali para responder
  const [mostrar] = useState(() =>
    lembrarCopia({
      ultimaCopia: lerLocal(LOCAL.ultimaCopia) || undefined,
      adiadoEm: lerLocal(LOCAL.copiaAdiada) || undefined,
      fins: estado.historico.map((s) => s.fim),
      agora: agoraIso(),
    }),
  );
  return mostrar ? (
    <Suspense fallback={null}>
      <Lembrete estado={estado} />
    </Suspense>
  ) : null;
}
