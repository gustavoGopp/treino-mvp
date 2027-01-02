import type { z } from 'zod';
import { hashDasEntradas, minutos, type ExercicioPrescrito } from '../domain/gerador';
import { sanarInventario } from '../domain/taxonomia/equipamentos';
import { acertarIds } from './ids';
import { estadoSchema, localDoPrograma, NOME_LOCAL_PADRAO, perfilDe, VERSAO_ESTADO, type Estado } from './esquema';

// Migrações do estado guardado. Cada entrada leva da versão N para N + 1.
// Cada mudança de formato entra aqui, com teste em tests/unit/armazenamento.test.ts.
export type Migracao = (anterior: Record<string, unknown>) => Record<string, unknown>;
export const MIGRACOES: Record<number, Migracao> = {
  // 1 → 2 (M5): histórico de sessões de treino.
  1: (anterior) => ({ ...anterior, historico: [] }),
  // 2 → 3 (R0b): a rotina passa a aceitar 6 dias e a divisão escolhida. Nada é inventado: sem escolha,
  // vale a recomendada (para 2, 3 e 4 dias é a mesma estrutura de antes). O programa salvo não muda.
  2: (anterior) => ({ ...anterior }),
  // 3 → 4 (R0c): a polia simples troca "alturaRegulavel" por "altura" (alta, baixa ou regulável). Regulável vira
  // "regulavel"; fixa fica sem altura, porque o dado antigo não diz se ela fica no alto ou embaixo. A tela de
  // equipamento pede a altura e, até lá, a polia fixa continua sem abrir exercício, como antes.
  3: (anterior) => {
    const inv = anterior.inventario as Record<string, unknown> | undefined;
    const polia = inv?.polia_simples as Record<string, unknown> | undefined;
    if (!inv || !polia || !('alturaRegulavel' in polia)) return { ...anterior };
    const { alturaRegulavel, ...resto } = polia;
    return { ...anterior, inventario: { ...inv, polia_simples: { ...resto, ...(alturaRegulavel === true ? { altura: 'regulavel' } : {}) } } };
  },
  // 4 → 5 (R1): a dor passa a ser perguntada num lugar só, a triagem, com a nota de hoje por região
  // (seguranca.dor.programa). Nada é inventado: a região antiga da triagem entra sem nota (e continua excluída,
  // como antes, até a pessoa dar a nota); a nota que a pessoa deu em "Restrições" vem junto; a dor de
  // "Restrições" fora da triagem entra com a nota dela. A resposta da pergunta osteoarticular não muda.
  4: (anterior) => {
    const tri = anterior.triagem as (Record<string, unknown> & { regioes?: string[] }) | undefined;
    const res = anterior.restricoes as (Record<string, unknown> & { dores?: { articulacao: string; intensidade: number }[] }) | undefined;
    const notas = new Map((res?.dores ?? []).map((d) => [d.articulacao, d.intensidade]));
    const regioes = [...new Set([...(tri?.regioes ?? []), ...notas.keys()])].sort();
    const dores = regioes.map((a) => (notas.has(a) ? { articulacao: a, nota: notas.get(a)! } : { articulacao: a }));
    const sem = (o: Record<string, unknown>, k: string) => Object.fromEntries(Object.entries(o).filter(([c]) => c !== k));
    const saida: Record<string, unknown> = { ...anterior };
    if (tri) saida.triagem = { ...sem(tri, 'regioes'), ...(dores.length ? { dores } : {}) };
    if (res) saida.restricoes = sem(res, 'dores');
    return saida;
  },
  // 5 → 6 (R1b): vários locais de treino. O inventário de antes vira o 1º local, com um nome neutro que a pessoa
  // troca quando quiser, sem tocar em nenhum atributo. Nada mais é inventado: sem principal (vale o 1º), sem
  // "último local", sem preferência. As sessões antigas ficam sem local e contam como do 1º (o único que existia).
  5: (anterior) => {
    const { inventario, ...resto } = anterior;
    if (!inventario) return { ...resto };
    return { ...resto, locais: [{ id: 'local-1', nome: NOME_LOCAL_PADRAO, inventario }] };
  },
  // 6 → 7 (R2): acompanhamento. Os campos novos são todos opcionais e nascem vazios: nenhum "hoje foi" marcado, nenhuma
  // semana leve, nenhuma resposta e nenhuma margem de tempo. A semana do programa e as pausas saem do histórico que já
  // existe, sem gravar nada.
  6: (anterior) => ({ ...anterior }),
  // 7 → 8 (auditoria de 12/11/2026): a nota de dor dada antes da 1ª série fica no exercício da sessão (`dorSemSerie`).
  // O campo é opcional e nasce ausente: nada é inventado para as sessões antigas. A versão nova também cobre dois
  // campos que tinham entrado na 7 sem versão própria (`rotina.objetivo` e `respostas.semanaLeveEm`): um app da
  // versão 7 que ainda não conhece esses campos passa a recusar o dado, em vez de regravá-lo sem eles.
  // Também na 8: a sessão ganha `foraDaBiblioteca`, onde fica o exercício registrado cujo id saiu da biblioteca
  // (storage/ids.ts). Opcional e ausente nas sessões antigas.
  // E os inventários guardados com halteres de mínimo acima do máximo, passo fora do limite ou manoplas sem anilha,
  // que o esquema passa a recusar, são acertados antes (taxonomia/equipamentos.ts, sanarInventario).
  // Por fim, o programa passa a dizer com que margem de tempo foi estimado (`margemTempo`; tempo.calibracao), para os
  // minutos de uma fase saírem com a mesma margem. No programa antigo ela é reconhecida pelos próprios números: se os
  // minutos guardados do 1º dia batem com a margem pessoal e não com a padrão, o programa foi gerado com a pessoal.
  7: (anterior) => {
    const saida = comMargemDoPrograma(anterior);
    if (!Array.isArray(saida.locais)) return saida;
    const locais = saida.locais.map((l: unknown) => {
      const local = l as Record<string, unknown> | null;
      const inv = local?.inventario;
      return local && inv && typeof inv === 'object' && !Array.isArray(inv) ? { ...local, inventario: sanarInventario(inv as Record<string, unknown>) } : l;
    });
    return { ...saida, locais };
  },
  // 8 → 9 (sessão "treino para todos", pacote 5; decisão do Gustavo em 16/11/2026): o programa guardado passa a dizer o
  // nível para o qual foi montado (`programa.nivel`), porque a janela do aviso de "sem melhora" depende dele
  // (progressao.estagnacao). Nada é inventado: o nível só é gravado quando o programa guardado foi gerado com o cadastro
  // de agora (o hash das entradas bate). Se a pessoa mudou o cadastro e ainda não atualizou o programa, ele fica sem
  // nível, vale a janela de antes (3 sessões), e a tela do programa já oferece a versão nova.
  8: (anterior) => comNivelDoPrograma(anterior),
  // 9 → 10 (lote M6, a triagem; ok do Gustavo em 22/11/2026): a pressão alta ganha pergunta própria e seguimento
  // (`triagem.pressao`; seguranca.triagem.pressao). O campo é opcional e nasce ausente. Nada é inventado: o "sim" antigo
  // em "coração ou pressão alta" continua como "sim" em coração (segue bloqueando, e a liberação por caixinha de quem já
  // a tinha continua valendo); quem tem só pressão alta refaz a triagem quando quiser. A versão sobe para um app da
  // versão 9 recusar o dado novo, em vez de jogar fora o "sim" da pressão e liberar o programa sem as perguntas.
  9: (anterior) => ({ ...anterior }),
  // 10 → 11 (entrega "o treino não tropeça"; ok do Gustavo em 31/12/2026): a máquina passa a ser registrada em quilo
  // (cargas `pilha` e `ajuda`), a reserva pode ficar em branco, a série guarda a hora, e entram `trocasSempre` e
  // `maquinasEmKgEm`. Nada é inventado nem convertido aqui: o número da placa já anotado fica como está, e só a pessoa
  // diz se ele era quilo (domain/sessao/quilo.ts). A versão sobe para um app antigo recusar o dado, em vez de perdê-lo.
  10: (anterior) => ({ ...anterior }),
  // 11 → 12 (trazer o treino que a pessoa já faz; ok do Gustavo em 01/01/2027): entra `treinoProprio`, opcional e ausente.
  // Nada é convertido. A versão sobe para um app antigo recusar o dado: ele jogaria o campo fora, e o "Atualizar" dele
  // trocaria o treino da pessoa por um do gerador.
  11: (anterior) => ({ ...anterior }),
  // 12 → 13 ("Não tem nesta academia", 01/01/2027): cada local ganha `faltam`, opcional e ausente. Nada é convertido. A versão
  // sobe para um app antigo recusar o dado: ele jogaria a lista fora, e a máquina que não existe voltaria ao treino.
  12: (anterior) => ({ ...anterior }),
  // 13 → 14 ("Entrar com Google"; ok do Gustavo em 01/01/2027): entra `mudou`, a data da última mudança de cada parte, opcional
  // e ausente: nenhuma data é inventada para o que já existia. A versão sobe para um app antigo não regravar sem as datas.
  13: (anterior) => ({ ...anterior }),
};

/** 8 → 9: grava no programa salvo o nível do cadastro, quando o programa foi gerado com o cadastro de agora. */
function comNivelDoPrograma(anterior: Record<string, unknown>): Record<string, unknown> {
  const guardado = anterior.programa as { programa?: { entradasHash?: unknown; nivel?: unknown } } | undefined;
  if (!guardado?.programa || guardado.programa.nivel !== undefined) return { ...anterior };
  try {
    // O cadastro é lido pelo esquema de agora só para refazer o hash; se não for legível aqui, o esquema decide no fim.
    const lido = estadoSchema.safeParse(acertarIds({ ...anterior, versao: VERSAO_ESTADO }));
    if (!lido.success) return { ...anterior };
    const perfil = perfilDe(lido.data);
    const inventario = localDoPrograma(lido.data)?.inventario;
    if (!perfil || !inventario || hashDasEntradas(perfil, inventario) !== guardado.programa.entradasHash) return { ...anterior };
    return { ...anterior, programa: { ...guardado, programa: { ...guardado.programa, nivel: perfil.nivel } } };
  } catch {
    return { ...anterior }; // formato inesperado: o esquema decide
  }
}

/** 7 → 8: grava no programa salvo a margem pessoal de tempo, quando os minutos guardados mostram que ele a usou. */
function comMargemDoPrograma(anterior: Record<string, unknown>): Record<string, unknown> {
  const margem = anterior.margemTempo;
  const guardado = anterior.programa as { programa?: { dias?: { exercicios: ExercicioPrescrito[]; minutosEstimados: number }[]; margemTempo?: number } } | undefined;
  const dia = guardado?.programa?.dias?.[0];
  if (typeof margem !== 'number' || !guardado?.programa || !dia || guardado.programa.margemTempo !== undefined) return { ...anterior };
  try {
    if (minutos(dia.exercicios, margem) !== dia.minutosEstimados || minutos(dia.exercicios) === dia.minutosEstimados) return { ...anterior };
  } catch {
    return { ...anterior }; // formato inesperado: o esquema decide
  }
  return { ...anterior, programa: { ...guardado, programa: { ...guardado.programa, margemTempo: margem } } };
}

export type ResultadoMigracao = { ok: true; estado: Estado } | { ok: false; erro: string };

export function migrar(
  bruto: unknown,
  migracoes: Record<number, Migracao> = MIGRACOES,
  atual = VERSAO_ESTADO,
  esquema: z.ZodType<Estado, z.ZodTypeDef, unknown> = estadoSchema,
): ResultadoMigracao {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return { ok: false, erro: 'Os dados não estão no formato do app.' };
  let dados = bruto as Record<string, unknown>;
  const versao = dados.versao;
  if (typeof versao !== 'number' || !Number.isInteger(versao) || versao < 1)
    return { ok: false, erro: 'Os dados não têm uma versão reconhecida.' };
  if (versao > atual) return { ok: false, erro: 'Estes dados vêm de uma versão mais nova do app. Atualize o app e tente de novo.' };

  for (let v = versao; v < atual; v++) {
    const passo = migracoes[v];
    if (!passo) return { ok: false, erro: `Não há como converter dados da versão ${v}.` };
    dados = { ...passo(dados), versao: v + 1 };
  }

  // Ids de exercício renomeados ou que saíram da biblioteca não deixam o estado ilegível (storage/ids.ts).
  const r = esquema.safeParse(acertarIds(dados));
  if (!r.success) {
    const p = r.error.issues[0]!;
    return { ok: false, erro: `Dado inválido em "${p.path.join('.') || 'raiz'}": ${p.message}.` };
  }
  return { ok: true, estado: r.data };
}
