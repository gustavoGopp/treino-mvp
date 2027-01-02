import { expect, type Locator, type Page } from '@playwright/test';

// Percorre o onboarding pela interface, como uma pessoa faria. Usado pelos testes E2E e pelo GIF do devlog.
// Persona fictícia Ana (tests/personas): iniciante, halteres fixos de 1 a 12 kg e banco reto, 3 x 45 min, prioridade pernas e glúteos.
// Desde o R1, quem não tem condição nenhuma passa pela triagem com "Nenhuma se aplica a mim" e não digita nada.

export type Opcoes = { simEm?: string[]; pausa?: number };

const grupo = (page: Page | Locator, nome: string | RegExp) => page.getByRole('group', { name: nome });

const LIMPO = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Triagem com alguma condição (01/01/2027, uma tela só): marca as que valem e toca em "Continuar". Se a marca pede mais (a
 * região, a pressão), para ali para o teste seguir.
 */
export async function triagem(page: Page, { simEm = [], pausa = 0 }: Opcoes = {}) {
  await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toBeVisible();
  for (const s of simEm) {
    await page.getByRole('group', { name: 'As 10 condições' }).getByRole('checkbox', { name: new RegExp(LIMPO(s)) }).check();
    if (pausa) await page.waitForTimeout(pausa / 3);
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toHaveCount(0);
}

/** Triagem de quem não tem nenhuma condição: as 10 à vista, e um toque em "Não, nenhuma". */
export async function triagemNenhuma(page: Page) {
  await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'As 10 condições' }).getByRole('checkbox')).toHaveCount(10);
  await page.getByRole('button', { name: 'Não, nenhuma' }).click();
}

/** As regiões e a nota da dor de hoje de cada uma ("Quais regiões?"); segue com "Continuar". */
export async function regioes(page: Page, notas: Record<string, number>) {
  for (const [regiao, nota] of Object.entries(notas)) {
    await page.getByRole('group', { name: 'Regiões' }).getByRole('button', { name: regiao }).click();
    await page.getByRole('group', { name: new RegExp(`E hoje, dói n[oa] ${regiao}`, 'i') }).getByRole('button', { name: String(nota), exact: true }).click();
    await expect(page.getByRole('group', { name: 'Regiões' }).getByRole('button', { name: `${regiao}, dor ${nota}` })).toBeEnabled();
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
}

/** A primeira pergunta do tempo de treino está na tela. */
export const noTempoDeTreino = (page: Page) => expect(page.getByRole('heading', { name: /Há quanto tempo você treina musculação sem parar/ })).toBeVisible();

/** O tempo de treino, uma pergunta por tela, até "Seu nível", e segue. Sem `parou`, é de quem nunca treinou. */
export async function experiencia(page: Page, tempo = 'Menos de 6 meses', parou: string | RegExp | null = /^Estou treinando/, tecnica = 'Sim', nivel = 'Iniciante', treino: 'Não, monte um para mim' | 'Sim, quero trazer o meu' = 'Não, monte um para mim') {
  await grupo(page, /sem parar/).getByRole('button', { name: tempo }).click();
  if (parou) {
    await grupo(page, /treinando agora/).getByRole('button', { name: parou }).click();
    await grupo(page, /confiança na técnica/).getByRole('button', { name: tecnica, exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: `Seu nível: ${nivel}` })).toBeVisible();
  // quem já treina diz se tem um treino (01/01/2027); refazer o nível pelo programa não pergunta
  const pergunta = !!parou && !page.url().includes('de=programa');
  await page.getByRole('button', { name: 'Continuar' }).click();
  if (pergunta) await grupo(page, 'Você já tem um treino?').getByRole('button', { name: treino }).click();
}

/** Dias, minutos e prioridade no cadastro, uma pergunta por tela, até "Onde você treina?". */
export async function rotina(page: Page, dias = '3', minutos = '45', grupos: string[] = ['Pernas', 'Glúteos']) {
  await grupo(page, /Quantos dias/).getByRole('button', { name: `${dias} dias` }).click();
  const g = grupo(page, /Quantos minutos/);
  if (['30', '45', '60', '75', '90'].includes(minutos)) await g.getByRole('button', { name: `${minutos} min` }).click();
  else {
    await g.getByRole('button', { name: 'Outro' }).click();
    await page.getByLabel('Outro: quantos minutos?').fill(minutos);
    await page.getByRole('button', { name: 'Continuar' }).click();
  }
  for (const x of grupos) await grupo(page, /Priorizar/).getByRole('button', { name: x, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Priorizar algum grupo?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Onde você treina?' })).toBeVisible();
}


export async function ana(
  page: Page,
  {
    pausa = 0,
    minutos = '45',
    divisao,
    equipamentoExtra,
    passarTriagem,
  }: { pausa?: number; minutos?: string; divisao?: string; equipamentoExtra?: (page: Page) => Promise<void>; passarTriagem?: (page: Page) => Promise<void> } = {},
) {
  const p = () => (pausa ? page.waitForTimeout(pausa) : Promise.resolve());
  await page.goto('/');
  // Cada tela do cadastro espera meio segundo antes de aceitar toque, contra o toque duplo (conferido em
  // onboarding.spec.ts). Aqui o cadastro é só o caminho até o que o teste confere: sem a entrada, 5 s a menos em cada um.
  if (!pausa)
    await page.evaluate(() => {
      const folha = new CSSStyleSheet(); // e não uma <style>: a política de segurança da página a recusa
      folha.replaceSync('.palco-tela{animation:none!important}');
      document.adoptedStyleSheets = [folha];
    });
  await p();
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  if (passarTriagem) await passarTriagem(page);
  else await triagemNenhuma(page);
  await p();

  await noTempoDeTreino(page);
  await experiencia(page);
  await p();
  // A divisão saiu do cadastro (design v2, item E): é escolhida depois, em "Ajustes".
  await rotina(page, '3', minutos);
  await p();

  // lote 3 do redesign: item por item; marcar um item com detalhes abre a folha dele
  const halteres = await marcarItem(page, 'Halteres fixos');
  await grupo(halteres, 'O mais leve').getByLabel('1 kg', { exact: true }).check();
  await grupo(halteres, 'O mais pesado').getByLabel('12 kg', { exact: true }).check();
  await grupo(halteres, 'De quanto em quanto').getByLabel('1 kg', { exact: true }).check();
  await pronto(page);
  await marcarItem(page, 'Banco reto');
  if (equipamentoExtra) await equipamentoExtra(page);
  await p();
  // lote 3 do redesign: o "Tudo certo?" saiu; o equipamento gera o programa
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
  if (divisao) await escolherDivisao(page, divisao);
}

/** O fim do cadastro: "Seu treino está pronto", e dali o treino de hoje (visual novo, parte C). */
export async function verOTreino(page: Page) {
  await expect(page.getByRole('heading', { name: 'Seu treino está pronto' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver o treino de hoje' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
}

/** Escolhe a divisão em "Ajustes" → "Divisão e foco" e aceita a versão nova do programa. */
export async function escolherDivisao(page: Page, divisao: string) {
  await page.goto('/dados');
  await page.getByRole('link', { name: 'Divisão e foco' }).click();
  await grupo(page, /Como prefere dividir/).getByLabel(divisao).check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  const atualizar = page.getByRole('button', { name: 'Atualizar', exact: true });
  if (await atualizar.isVisible()) await atualizar.click();
}

// Treino (o visual "Ficha de treino"): a lista do treino, no alto, leva a qualquer exercício e termina o treino (com
// confirmação); "Trocar" fica ao lado do nome do exercício.
/**
 * Espera a folha aberta terminar de subir (200 ms), para o toque não cair no meio do movimento. Olha as folhas que estão
 * na página a cada instante (26/11/2026): antes, esperava a animação do elemento achado no começo, e se a tela redesenhava
 * a folha nesse meio tempo, o elemento antigo saía da página com a animação parada, e o teste esperava para sempre (o
 * cenário "estreito · cadastro" ficou 2 min parado uma vez; 5 de 5 passavam em 10 s).
 */
export async function folhaPronta(page: Page) {
  await page.locator('.folha').last().waitFor();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.folha')).every((f) => f.getAnimations().every((a: Animation) => a.playState !== 'running')));
}
/** O botão do alto que abre a lista do treino ("1 de 6"). */
export const botaoDaLista = (page: Page) => page.getByRole('button', { name: /ver a lista do treino$/ });
/** Abre a lista do treino e devolve a folha. */
export async function listaDoTreino(page: Page) {
  await botaoDaLista(page).click();
  await folhaPronta(page);
  return page.getByRole('dialog');
}
/** Vai, pela lista, ao exercício da posição `n` (a 1ª é 1) ou ao de antes/depois do aberto (`+1`, `-1` em `passo`). */
export async function irAoExercicio(page: Page, n: number) {
  await (await listaDoTreino(page)).getByRole('listitem').nth(n - 1).getByRole('button').click();
}
export async function andarNaLista(page: Page, passo: 1 | -1) {
  const folha = await listaDoTreino(page);
  const abertos = await folha.getByRole('listitem').evaluateAll((l) => l.flatMap((e, k) => (e.querySelector('[aria-current]') ? [k] : [])));
  const de = passo > 0 ? Math.max(...abertos) : Math.min(...abertos);
  await folha.getByRole('listitem').nth(de + passo).getByRole('button').click();
  // a folha ainda fechando mostra a marca do exercício de antes: uma 2ª chamada em seguida leria a lista velha
  await expect(folha).toHaveCount(0);
}
/** O ladrilho do peso (ou da dificuldade) e o das repetições da série. */
export const pesoDaSerie = (page: Page) => page.locator('.registro > .ladrilhos .peso-da-serie');
export const repsDaSerie = (page: Page) => page.locator('.registro > .ladrilhos .reps-da-serie');
/** Espera o peso preenchido na série ("8", "22,5"). */
export const esperaPeso = (page: Page, kg: string) => expect(pesoDaSerie(page)).toHaveAccessibleName(new RegExp(`: ${kg} kg`));
/** Escolhe o peso na estante: pelo número, ou o n-ésimo dela (a partir de 1). */
export async function escolherPeso(page: Page, qual: string | { index: number }) {
  await pesoDaSerie(page).click();
  await folhaPronta(page);
  const estante = page.getByRole('dialog').getByRole('group', { name: 'Pesos' });
  await (typeof qual === 'string' ? estante.getByRole('button', { name: `${qual} kg`, exact: true }) : estante.getByRole('button').nth(qual.index - 1)).click();
}
/** Escolhe um peso só se a tela ainda pede um. */
export async function pesoSeFaltar(page: Page, qual: string | { index: number } = { index: 1 }) {
  if (/escolher o peso/.test((await pesoDaSerie(page).getAttribute('aria-label')) ?? '')) await escolherPeso(page, qual);
}
/** Soma (ou tira) repetições na série. */
export async function mudarReps(page: Page, mais: number) {
  const agora = Number(/(\d+)$/.exec((await repsDaSerie(page).getAttribute('aria-label'))!)![1]);
  await repsDaSerie(page).click();
  await folhaPronta(page);
  await page.getByRole('dialog').getByRole('group', { name: 'Repetições' }).getByRole('button', { name: String(agora + mais), exact: true }).click();
}
/** "Fiz a série" e, se o descanso abriu, "Quantas ainda conseguiria?" (na dupla, a mesma resposta para os dois). */
export async function fizASerie(page: Page, sobrando = '2') {
  // logo depois de "Começar agora", o botão está embaixo do mesmo dedo: o app ignora o toque duplo
  await lerAntesDeTocar(page);
  await page.getByRole('button', { name: 'Fiz a série' }).click();
  await page.getByText(/^Série \d+ (salva|anotada)/).or(page.getByText('Séries completas.')).first().waitFor();
  await responderReserva(page, sobrando);
}
export async function responderReserva(page: Page, sobrando: string) {
  for (const notas of await page.locator('.reserva-notas:visible').all()) await notas.getByRole('radio', { name: sobrando === '4' ? '4 ou mais' : sobrando, exact: true }).check();
}
/** O guia completo do exercício aberto no treino: o "Como fazer" e, dentro dele, o guia inteiro. */
export async function abrirGuiaCompleto(page: Page) {
  // no descanso, o desenho de "a seguir" abre o mesmo "Como fazer"
  await page.getByRole('button', { name: /^(Como fazer|Ver o movimento)/ }).click();
  await folhaPronta(page);
  await page.getByRole('dialog', { name: 'Como fazer' }).getByRole('link', { name: 'Ver o guia completo' }).click();
  // o endereço muda antes de o guia chegar: um "voltar" nesse meio tempo encontraria o "Como fazer" ainda aberto
  await expect(page.getByRole('dialog', { name: 'Como fazer' })).toHaveCount(0);
}
/** O botão principal do descanso: "Começar agora", "Próximo exercício" ou "Fazer o que faltou". */
export const seguirDoDescanso = (page: Page) => page.locator('.descanso-acao').getByRole('button');
/**
 * O tempo de uma pessoa ler o que abriu antes de tocar. O app ignora de propósito um 2º toque no mesmo lugar em menos de
 * meio segundo, quando a tela trocou embaixo do dedo (TOQUE_DUPLO em Treino.tsx).
 */
export const lerAntesDeTocar = (page: Page) => page.waitForTimeout(550);
/** Termina o treino pela lista, confirmando (sem série, "Guardar mesmo assim"; registro.treino-feito). */
export async function terminarTreino(page: Page) {
  await (await listaDoTreino(page)).getByRole('button', { name: 'Terminar o treino agora' }).click();
  await folhaPronta(page);
  await lerAntesDeTocar(page);
  await page.getByRole('dialog', { name: 'Terminar o treino agora?' }).getByRole('button', { name: /^(Terminar o treino|Guardar mesmo assim)$/ }).click();
}
/** Abre a folha de troca do exercício. */
export async function abrirTrocar(page: Page) {
  await page.getByRole('button', { name: 'Trocar', exact: true }).click();
  await folhaPronta(page);
  return page.getByRole('region', { name: 'Trocar exercício' });
}
/** Vai ao próximo exercício: pelo botão que aparece quando o exercício acabou, ou pela lista. */
export async function proximoExercicio(page: Page) {
  const fora = page.getByRole('navigation', { name: 'Exercícios' }).getByRole('button', { name: 'Próximo exercício' });
  if (await fora.isVisible()) return fora.click();
  await andarNaLista(page, 1);
}

// Sessão de textos (16/11/2026, decisão do Gustavo): a explicação saiu das telas e mora em "Entenda o treino" (Meus
// dados). Os ajudantes abaixo abrem a página e o bloco pedido; quem chama no meio de um fluxo volta depois com
// `page.goto(...)` (o treino em andamento fica guardado no aparelho).
/** Abre "Entenda o treino" e o bloco pedido (pelo começo do título), e devolve o bloco aberto. */
export async function entenda(page: Page, bloco: RegExp | string) {
  await page.goto('/entenda');
  await expect(page.getByRole('heading', { name: 'Entenda o treino' })).toBeVisible();
  const d = page.locator('main > details').filter({ has: page.locator(':scope > summary', { hasText: bloco }) });
  await d.locator(':scope > summary').click();
  return d;
}
/**
 * O motivo da carga sugerida de um exercício (antes: o "por quê?" ao lado de "1ª vez: comece leve." ou de "Hoje: 9 kg"),
 * em "Entenda o treino" → "Os exercícios". Devolve o bloco do exercício aberto.
 */
export async function porQueDaSugestao(page: Page, exercicio: RegExp | string = /./) {
  const bloco = await entenda(page, /^Os exercícios/);
  const ex = bloco.locator('details').filter({ has: page.locator(':scope > summary', { hasText: exercicio }) }).first();
  await ex.locator(':scope > summary').click();
  return ex;
}

// Início (redesign, lote 4): cada exercício da lista abre uma folha com o resto; "Sobre o programa" e os avisos também.
/** Abre a folha de um exercício da lista do dia e devolve a folha. */
export async function abrirExercicio(page: Page, nome: string | RegExp) {
  await page.getByRole('tabpanel').getByRole('button', { name: nome }).first().click();
  await folhaPronta(page);
  const folha = page.getByRole('dialog').last();
  // o "prefiro este" fica a um toque, embaixo das trocas; os motivos do exercício estão em "Entenda o treino"
  const bloco = folha.locator('summary', { hasText: 'Dizer qual você prefere' });
  if (await bloco.count()) await bloco.click();
  return folha;
}
/**
 * "O seu programa" (o resumo, a fase, a avaliação, os avisos e o porquê), em "Entenda o treino", com os blocos de dentro
 * abertos. Até 16/11/2026 era a folha "Sobre o programa" do início.
 */
export async function sobreOPrograma(page: Page) {
  const bloco = await entenda(page, 'O seu programa');
  // "Como está o seu programa" chega num pedaço à parte
  await expect(bloco.getByText(/^(Está bom|Dá para melhorar)/)).toBeVisible();
  for (const rotulo of [/^Avisos \(\d+\)$/, /^Limites e observações \(\d+\)$/]) {
    const dentro = bloco.locator('summary', { hasText: rotulo });
    if (await dentro.count()) await dentro.click();
  }
  return bloco;
}

/** Abre um bloco que abre no lugar (um `summary`), pelo começo do rótulo. */
export async function abrirBloco(onde: Page | Locator, rotulo: RegExp | string) {
  await onde.locator('summary', { hasText: rotulo }).click();
}
/** Abre a folha dos avisos pelo "Ver" (ou "Mais N avisos") da linha do aviso e devolve a folha. */
export async function verAvisos(page: Page) {
  await page.locator('.aviso-linha').getByRole('button', { name: /^(Ver|Ajustar|Mais \d+ avisos?)$/ }).click();
  await folhaPronta(page);
  // com um bloco só (os ajustes), o título da folha é o do bloco
  return page.getByRole('dialog', { name: /^(Avisos|Ajustes possíveis)$/ });
}

// Equipamento (redesign, lote 3): o lugar primeiro; "Item por item" abre os marcados, a busca, as categorias e a grade.
/** Abre a lista item por item, se ainda estiver fechada. */
export async function abrirLista(page: Page) {
  const b = page.getByRole('button', { name: 'Item por item' });
  if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click();
}
/**
 * Marca (ou desmarca) um item pela grade, procurando a categoria pelos chips (sem digitar). Se o item tem detalhes, a
 * folha dele abre: devolve a folha, pronta para tocar.
 */
export async function marcarItem(page: Page, nome: string, marcado = true) {
  await abrirLista(page);
  const caixa = page.locator('.grade-2').getByLabel(nome, { exact: true });
  const chips = page.getByRole('group', { name: 'Categorias' }).getByRole('button');
  for (let i = 0; i < (await chips.count()) && !(await caixa.count()); i++) await chips.nth(i).click();
  await caixa.setChecked(marcado);
  const folha = page.getByRole('dialog', { name: nome });
  if (marcado && (await folha.count())) await folhaPronta(page);
  return folha;
}
/** Abre os detalhes de um item marcado ("Mudar") e devolve a folha. */
export async function detalhesDo(page: Page, nome: string) {
  await abrirLista(page);
  await page.getByRole('button', { name: `Mudar ${nome}` }).click();
  await folhaPronta(page);
  return page.getByRole('dialog', { name: nome });
}
/** Fecha a folha de detalhes do item ("Pronto"). */
export async function pronto(page: Page) {
  await page.getByRole('dialog').last().getByRole('button', { name: 'Pronto' }).click();
}

