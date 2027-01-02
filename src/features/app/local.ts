// Conveniências do aparelho guardadas no localStorage, fora do estado versionado (src/storage/), como o convite da foto.
// Nada daqui é dado de saúde. "Apagar tudo" em Ajustes apaga também estas chaves.

declare const __GOOGLE__: boolean;

export const LOCAL = {
  /** Código de convite da foto (M4). */
  convite: 'treino-convite',
  /** Id aleatório do aparelho, só para o limite diário da foto. */
  aparelho: 'treino-aparelho',
  /** Data em que a pessoa autorizou o envio das fotos à Anthropic (privacidade.foto). */
  fotoConsentimento: 'treino-foto-consentimento',
  /** Data da última cópia exportada (dados.copia). */
  ultimaCopia: 'treino-ultima-copia',
  /** Data do último "Agora não" no lembrete de cópia (dados.copia). */
  copiaAdiada: 'treino-copia-adiada',
  /** Data do "Entendi" no aviso de instalar no iPhone (dados.instalar-iphone). */
  avisoInstalar: 'treino-aviso-instalar',
  /** A resposta ao "quer ser avisado no fim do descanso?" (lote M4): 'sim' ou 'nao'. */
  avisoDescanso: 'treino-aviso-descanso',
  /** O som do fim do descanso: 'nao' quando a pessoa o desligou (31/12/2026). */
  somDescanso: 'treino-som-descanso',
  /**
   * O treino aberto, para o app fechado no meio voltar igual (31/12/2026): o exercício aberto e a série preenchida, e o
   * relógio do descanso. A nota de dor nunca entra aqui.
   */
  treinoAberto: 'treino-mvp:exercicio-aberto',
  descanso: 'treino-mvp:descanso',
  /** O que a pessoa mudou no treino de hoje antes de começar (01/01/2027): trocas, ordem e o que não vai fazer. */
  ajustesDeHoje: 'treino-mvp:ajustes-de-hoje',
  /** O treino que a pessoa está contando ao app, antes de usá-lo (01/01/2027; features/trazer). */
  trazer: 'treino-mvp:trazer',
  /** A ligação com o Google Drive da pessoa (features/google/drive.ts): só datas. */
  google: 'treino-google',
  /** A pessoa saiu sem internet: falta tirar a permissão do navegador. */
  googleSair: 'treino-google-sair',
  /** As cores da tela: 'light', 'dark' ou nada (as do celular). */
  tema: 'treino-mvp:tema',
} as const;

/** "Entrar com Google" existe neste build (vite.config.ts): só com o cadastro do app no Google feito. */
export const GOOGLE: boolean = __GOOGLE__;

export type ChaveLocal = (typeof LOCAL)[keyof typeof LOCAL];

export function lerLocal(k: ChaveLocal): string {
  try {
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
}

export function gravarLocal(k: ChaveLocal, v: string): void {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sem armazenamento: segue sem lembrar */
  }
}

export function apagarLocal(k: ChaveLocal): void {
  try {
    localStorage.removeItem(k);
  } catch {
    /* nada a apagar */
  }
}

/** "Apagar tudo": tira do aparelho também as conveniências guardadas fora do estado. */
export function apagarTodosLocais(): void {
  for (const k of Object.values(LOCAL)) apagarLocal(k);
}

/** A pessoa entrou com Google neste aparelho (e não só aceitou). */
export const entrouComGoogle = () => GOOGLE && lerLocal(LOCAL.google).includes('"ligado"');

/** Data curta em pt-BR (dd/mm/aaaa) de uma data ISO; vazio se inválida. */
export function dataCurta(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString('pt-BR');
}
