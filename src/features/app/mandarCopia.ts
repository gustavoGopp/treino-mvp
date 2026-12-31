import { exportarJson, nomeDoArquivo } from '../../storage/arquivo';
import { baixarCopia } from './copia';
import { gravarLocal, LOCAL } from './local';

// A cópia pelo compartilhar do celular (31/12/2026). Fora do pacote inicial: quem usa carrega junto (tests/e2e/orcamento.spec.ts).

/** O aviso que fica junto do botão de guardar a cópia. Texto aprovado pelo Gustavo em 31/12/2026: só muda com o ok dele. */
export const AVISO_DA_COPIA = 'O arquivo leva cargas, dores anotadas e as respostas de saúde. Mande só para você.';

// O compartilhar do navegador só aceita alguns tipos de arquivo, e o .json não está entre eles (MDN, "Navigator: share()",
// lido em 31/12/2026). O .txt está: a cópia mandada tem o mesmo conteúdo do .json, com outro nome.
const arquivoDaCopia = (texto: string, agora: Date) => new File([texto], nomeDoArquivo(agora, 'txt'), { type: 'text/plain' });

/** Dá para mandar a cópia pelo compartilhar? Só em aparelho de toque: no computador, o arquivo baixado serve melhor. */
export function podeMandarCopia(): boolean {
  try {
    return !!window.matchMedia?.('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [arquivoDaCopia('{}', new Date())] });
  } catch {
    return false;
  }
}

export type DestinoDaCopia = 'mandada' | 'baixada' | 'cancelada' | 'aberta';

/**
 * Guarda uma cópia pelo compartilhar do celular (Drive, iCloud, WhatsApp…); onde ele não existe, ou recusa o arquivo, baixa.
 * A data da última cópia só muda quando a cópia saiu: quem fecha a tela de compartilhar continua com a data de antes.
 */
export async function guardarCopia(estado: unknown, agora = new Date()): Promise<DestinoDaCopia> {
  if (podeMandarCopia()) {
    try {
      await navigator.share({ files: [arquivoDaCopia(exportarJson(estado, agora.toISOString()), agora)] });
      gravarLocal(LOCAL.ultimaCopia, agora.toISOString());
      return 'mandada';
    } catch (e) {
      // AbortError: a pessoa desistiu, ou o celular não tem para onde mandar
      if ((e as Error).name === 'AbortError') return 'cancelada';
      // InvalidStateError: a tela de compartilhar já está aberta (toque duplo)
      if ((e as Error).name === 'InvalidStateError') return 'aberta';
    }
  }
  baixarCopia(estado, agora);
  return 'baixada';
}

/** A resposta na tela. O navegador só conta que a pessoa escolheu um destino, não que o arquivo chegou lá. */
export const RESPOSTA_DA_COPIA: Record<DestinoDaCopia, string> = {
  mandada: 'Cópia mandada. Confira se ela chegou.',
  baixada: 'Arquivo exportado. Guarde-o num lugar seguro: ele tem seus dados de saúde.',
  cancelada: 'A cópia não foi mandada. Em “Meus dados” dá para baixar o arquivo.',
  aberta: '',
};
