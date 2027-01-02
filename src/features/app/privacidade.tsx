import { Link } from 'react-router-dom';
import { FOTO_LIGADA } from './contato';
import { AVISO_CHAVE } from '../treino/aviso';
import { GOOGLE } from './local';
import { Selo } from './ui';

// Os textos do que sai do aparelho (R5c): a foto (privacidade.foto) e o aviso do descanso.

/**
 * O que sai do aparelho, em uma frase curta (boas-vindas e Ajustes). O texto longo, com a caixa de consentimento,
 * fica na tela da foto; o completo, nos termos.
 */
export function TextoFotoCurto() {
  // Desde o lote M4 (23/11/2026), o aviso do descanso também pode sair do aparelho: a frase não diz mais "a única coisa".
  if (!FOTO_LIGADA)
    return AVISO_CHAVE ? (
      <>{GOOGLE ? 'Sem entrar com Google, nada do treino nem da saúde sai do aparelho.' : 'Nada do treino nem da saúde sai do aparelho.'} Por enquanto, o reconhecimento pela foto está desligado.</>
    ) : (
      <>{GOOGLE ? 'Sem entrar com Google, nada sai do aparelho' : 'Nada sai do aparelho'}: por enquanto, o reconhecimento pela foto está desligado.</>
    );
  return (
    <>
      A foto do equipamento só sai do aparelho se você usar: ela vai reduzida e sem a localização para a
      Anthropic, empresa dos EUA que faz o reconhecimento. O servidor do app não guarda a foto; a Anthropic diz que apaga o que
      recebe em até 30 dias, com exceções (veja os <Link to="/termos#foto">termos</Link>). <Selo id="privacidade.foto" />
    </>
  );
}

/**
 * O aviso do descanso (lote M4, passo 2), em "o que sai daqui": o que vai para o servidor, e quando. Sem a chave do
 * aviso no build, o recurso não existe e este texto não aparece.
 */
export function TextoAvisoCurto() {
  return (
    <>
      Se você ligar o aviso do descanso: quando você sai do app no meio de um descanso, vão para o servidor do app o endereço de
      aviso deste celular e o tempo que falta. Nada do treino nem da saúde vai junto. O endereço fica embaralhado numa fila (da
      Upstash, empresa dos EUA) só até o aviso sair, e o aviso chega pelo serviço de avisos do seu celular (Apple ou Google).{' '}
      <Selo id="privacidade.aviso-descanso" />
    </>
  );
}

/** "Entrar com Google", em "o que sai daqui". */
export function TextoGoogleCurto() {
  return (
    <>
      Se você entrar com Google: o cadastro, os treinos, as notas de dor e as respostas de saúde vão para o seu Google Drive.{' '}
      <Selo id="privacidade.google" />
    </>
  );
}

/** Os itens do "para onde vai a foto", na caixa de consentimento e nos termos. */
export function ParaOndeVaiAFoto() {
  return (
    <ul className="lista">
      <li>No seu celular, cada foto é reduzida e perde a localização (GPS) e os outros dados da câmera.</li>
      <li>
        Ela vai para a <b>Anthropic, empresa dos EUA</b>, que faz o reconhecimento. A Anthropic guarda o dado nos EUA e pode
        processá-lo também em outros países.
      </li>
      <li>
        A Anthropic diz que apaga o que recebe <b>em até 30 dias</b>, salvo se o envio for marcado como violação da política de uso
        dela (aí pode guardar até 2 anos) ou se a lei exigir, e que <b>não usa</b> o conteúdo para treinar os modelos dela.
      </li>
      <li>O servidor do app não guarda a foto e não registra a imagem (só quantas fotos foram enviadas).</li>
      <li>Evite fotografar pessoas, documentos ou o que você não quer mostrar.</li>
    </ul>
  );
}
