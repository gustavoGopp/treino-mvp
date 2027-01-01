import { baseSugerida } from '../../domain/locais';
import type { Atalho } from '../../domain/taxonomia/atalhos';
import { localPorId, localPrincipal, NOME_LOCAL_PADRAO, perfilDe, type Estado } from '../../storage/esquema';
import { comProgramaNovo } from '../app/estado';

// A base do programa quando a pessoa treina em mais de um lugar (local.base; decisão do Gustavo de 01/01/2027, "um
// programa, base na mais completa").

/** O local que o app sugere como base, ou undefined se o de hoje já serve. */
export function sugestaoDeBase(e: Estado) {
  const perfil = perfilDe(e);
  const atual = localPrincipal(e);
  const id = perfil && atual ? baseSugerida(e.locais ?? [], atual.id, perfil) : null;
  return id ? localPorId(e, id) : undefined;
}

/**
 * O programa passa a ser montado por este local, na hora. A semana, a fila dos treinos e as cargas saem do histórico e
 * não mudam. Com um treino aberto, o programa espera: a tela do programa oferece "Atualizar" quando ele terminar.
 */
export const montarPor = (e: Estado, id: string, agora: string): Estado => comProgramaNovo({ ...e, localPrincipalId: id }, agora);

/** O nome que o toque em "Academia completa", "Condomínio" ou "Casa" sugere. */
export const NOME_DO_LUGAR: Partial<Record<Atalho['id'], string>> = { condominio: 'Prédio', academia: 'Academia', casa: 'Casa' };

/** "o Prédio", "a Academia": os nomes de um toque levam o artigo; num nome escrito pela pessoa, não dá para saber. */
const ARTIGO: Record<string, string> = { Prédio: 'o', Academia: 'a', Casa: 'a', Trabalho: 'o' };
export const comArtigo = (nome: string) => (ARTIGO[nome] ? `${ARTIGO[nome]} ${nome}` : nome === NOME_LOCAL_PADRAO ? 'o seu local de antes' : nome);
/** "pelo Prédio", "pela Academia", "por Clube". */
export const porOnde = (nome: string) => (ARTIGO[nome] ? `pel${ARTIGO[nome]} ${nome}` : `por ${nome}`);
