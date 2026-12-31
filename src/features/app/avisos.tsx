import { lazy, Suspense, useId, useState } from 'react';
import { avisarInstalar, lembrarCopia } from '../../domain/dados';
import type { Estado } from '../../storage/esquema';
import { baixarCopia } from './copia';
import { agoraIso, useApp } from './estado';
import { gravarLocal, lerLocal, LOCAL } from './local';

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

/** dados.instalar-iphone: no iPhone ou iPad aberto no navegador, os passos para instalar, até a pessoa tocar em "Entendi". */
export function AvisoInstalar() {
  const id = useId();
  const [visto, setVisto] = useState(() => !!lerLocal(LOCAL.avisoInstalar));
  const [mostrar] = useState(() =>
    avisarInstalar({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0, instalado: estaInstalado() }),
  );
  if (visto || !mostrar) return null;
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
      <p className="ajuda">Já tem treinos aqui? Exporte uma cópia antes, em “Meus dados”.</p>
      <button
        type="button"
        className="btn sec pequeno"
        onClick={() => {
          gravarLocal(LOCAL.avisoInstalar, agoraIso());
          setVisto(true);
        }}
      >
        Entendi
      </button>
    </section>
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
