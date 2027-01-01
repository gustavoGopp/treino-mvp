import { expect, test, type Page } from './base';
import { botaoEntendi } from './base';
import { ana, abrirTrocar, folhaPronta, maisOpcoes, marcarItem, proximoExercicio, terminarTreino, porQueDaSugestao } from './jornada';
import { semToquePequeno } from './toque';

// M5: treinar com o app. Persona fictícia Ana (halteres de 1 a 12 kg e banco reto).

/** Registra todas as séries do exercício atual: carga (se ainda não houver), RIR 2 e pula o descanso. */
async function fazerExercicio(page: Page) {
  const registro = page.getByRole('region', { name: /^Série \d/ });
  const nome = await page.locator('.ex-sessao h1').innerText();
  // com o exercício completo, "Pular" já leva ao próximo (31/12/2026)
  while ((await registro.isVisible()) && (await page.locator('.ex-sessao h1').innerText()) === nome) {
    const carga = page.getByLabel('Carga', { exact: true });
    if ((await carga.count()) && (await carga.evaluate((e) => e.tagName === 'SELECT')) && !(await carga.inputValue())) await carga.selectOption({ index: 6 });
    if ((await page.getByRole('button', { name: 'Mais carga' }).count()) && (await page.locator('.carga-valor').first().innerText()) === '—')
      await page.getByRole('button', { name: 'Mais carga' }).click();
    const rir = registro.getByRole('radio', { name: '2', exact: true });
    if (!(await rir.isChecked())) await rir.check();
    await registro.getByRole('button', { name: /^Série feita/ }).click();
    const pular = page.getByRole('button', { name: 'Pular' });
    if (await pular.isVisible()) await pular.click();
  }
}

async function comecar(page: Page, dia = 'Corpo todo A') {
  await page.getByRole('tab', { name: dia, exact: true }).click();
  await page.getByRole('button', { name: `Começar o treino ${dia}` }).click();
  await expect(page).toHaveURL(/\/treino$/);
}

test('sessão completa: registra as séries, descansa e recebe a sugestão para a próxima vez', async ({ page }) => {
  await ana(page);
  await comecar(page);
  // Pacote 2 (15/11/2026): o 1º exercício do Corpo todo A da Ana é o goblet (a ordem de referência); era o búlgaro.
  await expect(page.getByRole('heading', { name: 'Agachamento goblet com calcanhar elevado' })).toBeVisible();
  // 1ª vez: a 1ª série calibra a carga (progressao.calibracao, R1b).
  await expect(page.getByText('1ª vez: comece leve.')).toBeVisible();
  // sessão de textos (16/11/2026): o motivo saiu da tela do treino e está em "Entenda o treino" → "Os exercícios"
  await expect(page.getByRole('button', { name: 'por quê?' })).toHaveCount(0);
  await expect(await porQueDaSugestao(page, 'Agachamento goblet com calcanhar elevado')).toContainText(/1ª vez neste exercício: comece com uma carga que pareça fácil/);
  await page.goto('/treino');
  await expect(page.getByText('Aqueça antes: 1–2 séries leves, sem contar.')).toBeVisible();

  // 1ª série: sem carga e sem RIR o botão não deixa salvar.
  const feita = page.getByRole('button', { name: /^Série feita/ });
  await expect(feita).toBeDisabled();
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('button', { name: 'Mais uma repetição' }).click();
  await page.getByRole('radio', { name: '1', exact: true }).check();
  await feita.click();

  // Descanso começa sozinho, com ±15 s.
  const descanso = page.getByRole('region', { name: 'Descanso' });
  await expect(descanso).toBeVisible();
  await expect(descanso.getByRole('timer')).toHaveText(/^1:4\d$/);
  await descanso.getByRole('button', { name: '+15 s' }).click();
  await expect(descanso.getByRole('timer')).toHaveText(/^(2:0\d|1:59)$/);
  await descanso.getByRole('button', { name: 'Pular' }).click();
  // 8 kg × 9 com 1 de reserva (10 até a falha), para a faixa 8 a 15 sobrando 3 ou 4 do goblet: abaixo do que a tela
  // mostra (de 11 a 19 até a falha), pesada. A série fica como acerto da carga. (Até 22/11/2026 o exemplo era com 2 de
  // reserva: hoje isso está dentro da meta mostrada, e a carga fica; lote M3, tests/unit/calibracao.test.ts.)
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('8 kg × 9 · sobrando 1 · acertando o peso');

  // 2ª série vem com a carga calibrada (Brzycki, para baixo no inventário: 6 kg; eram 7 kg na faixa 8–12 do búlgaro,
  // até o pacote 2, de 15/11/2026).
  await expect(page.getByText('Ficou pesada: na próxima série, 6 kg.')).toBeVisible();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('6');
  await page.getByRole('button', { name: 'Mais uma repetição' }).click();
  await page.getByRole('button', { name: 'Mais uma repetição' }).click();
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await feita.click();
  await page.getByRole('region', { name: 'Descanso' }).getByRole('button', { name: 'Pular' }).click();
  // 6 kg × 11 com 2 de reserva: dentro da meta mostrada (13 até a falha), vira a série de trabalho (sem a marca de acerto).
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('6 kg × 11 · sobrando 2');
  // frontend novo: o "Desfazer a última série" saiu do meio da tela e mora no "⋯" (Mais opções)
  await expect((await maisOpcoes(page)).getByRole('button', { name: 'Desfazer a última série' })).toBeVisible();
  await page.keyboard.press('Escape');

  // com o exercício completo, "Pular" já leva ao próximo; no fim, não há mais nada a seguir
  for (let k = 0; k < 6; k++) await fazerExercicio(page);
  await page.getByRole('main').getByRole('button', { name: 'Terminar treino' }).click();

  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
  await expect(page.locator('.subtitulo')).toContainText('Corpo todo A');
  // lote 4 do redesign: "O que mudou hoje" primeiro, com a semana já contando o treino de hoje.
  // Lote M5 (22/11/2026): em palavras; antes, "A sua semana · 1 de 3".
  await expect(page.getByRole('region', { name: 'O que mudou hoje' }).getByRole('link', { name: '1º treino da semana. Faltam 2.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Próxima vez' })).toBeVisible();
  // carga com motivo (28/12/2026): a carga e o que buscar. Antes, só "Manter"
  await expect(page.locator('.resumo-ex').first()).toContainText(/6 kg, (buscando|repetindo) \d+/);
  await expect(page.getByRole('main')).not.toContainText('Manter');
  // sessão de textos (16/11/2026): o motivo da sugestão, com o selo, saiu do fim do treino e está em "Entenda o treino"
  await expect(page.locator('.resumo-ex').first().getByRole('button', { name: 'por quê?' })).toHaveCount(0);
  const motivo = await porQueDaSugestao(page, 'Agachamento goblet com calcanhar elevado');
  await expect(motivo.locator('.selo').first()).toBeVisible();
  await page.goto('/treino/fim');
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();

  // De volta ao início: o próximo da rotação vem selecionado, e o histórico sobrevive ao recarregar.
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await expect(page.getByRole('tab', { name: 'Corpo todo B', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Começar o treino Corpo todo B' })).toBeVisible();

  // Treino A de novo: agora a carga sugerida aparece.
  await comecar(page, 'Corpo todo A');
  await expect(page.getByText(/^Hoje:/)).toBeVisible();
  await expect(page.getByLabel('Carga', { exact: true })).toHaveValue('6');
});

test('treino em andamento sobrevive a fechar o app', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('6');
  await page.getByRole('radio', { name: '3', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Continuar o treino em andamento' })).toBeVisible();
  await page.getByRole('link', { name: 'Continuar o treino em andamento' }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('6 kg');
});

test('trocar pela alternativa vale só para esta sessão', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await (await abrirTrocar(page)).getByRole('button').first().click();
  // o exercício trocado é o 1º do dia: o goblet desde o pacote 2 (15/11/2026); antes, o búlgaro
  await expect(page.getByText(/No lugar de agachamento goblet/)).toBeVisible();
});

test('dor acima de 5 encerra o exercício e oferece a alternativa', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: '7', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Pare este exercício e use a alternativa');
  // Auditoria de 12/11/2026: antes da 1ª série, a nota não ia para lugar nenhum; agora fica no exercício.
  await expect(page.getByRole('alert')).toContainText('Nota 7 guardada neste exercício.');
  await expect(page.getByText('Exercício encerrado.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Trocar exercício' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Exercício encerrado.')).toBeVisible();
});

// Auditoria de 12/11/2026: com o halter mais leve (ou a placa 1), a orientação mandava reduzir a carga em 10–20%.
test('dor de 3 a 5 com o halter mais leve: a orientação não manda reduzir a carga', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('1');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: '4', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Não há carga menor aqui: encurte a amplitude ou desacelere.');
  await expect(page.getByRole('alert')).not.toContainText('Reduza a carga');
});

// Auditoria de 12/11/2026: a nota de 3 a 5 dada antes da 1ª série vivia só na tela e se perdia ao abrir o guia.
test('a nota de dor dada antes da 1ª série sobrevive à ida ao guia e entra na série registrada', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: '4', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Nota 4 guardada na próxima série que você registrar.');
  await page.getByRole('link', { name: 'Ver como fazer' }).click();
  await expect(page).toHaveURL(/\/guia\/.+de=treino/);
  await page.goBack();
  await expect(page).toHaveURL(/\/treino$/);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 4');
});

test('dor no peito encerra o treino e orienta ligar para o SAMU', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('button', { name: 'Tontura, dor no peito, falta de ar ou coração irregular' }).click();
  await expect(page.getByRole('heading', { name: 'Treino encerrado por segurança' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('192');
});

// seguranca.alerta.cardiovascular (17/11/2026): a regra dizia "bloqueia novos treinos até a pessoa confirmar avaliação", e
// o app só orientava. Agora o início não deixa começar um treino até a confirmação, como na triagem.
test('depois da dor no peito, o início só deixa treinar de novo com a confirmação da avaliação', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByRole('button', { name: 'Senti algo' }).click();
  await page.getByRole('button', { name: 'Tontura, dor no peito, falta de ar ou coração irregular' }).click();
  await page.getByRole('link', { name: 'Voltar ao início' }).click();

  const bloqueio = page.getByRole('region', { name: 'Treino pausado por segurança' });
  await expect(bloqueio).toContainText('Só volte a treinar depois de uma avaliação.');
  await expect(page.getByRole('button', { name: /^Começar o treino/ })).toHaveCount(0);
  const voltar = bloqueio.getByRole('button', { name: 'Voltar a treinar' });
  await expect(voltar).toBeDisabled();
  await semToquePequeno(page);
  // recarregar não desfaz o bloqueio
  await page.reload();
  await expect(bloqueio).toBeVisible();
  await expect(page.getByRole('button', { name: /^Começar o treino/ })).toHaveCount(0);

  await bloqueio.getByRole('checkbox', { name: 'Confirmo que fui avaliado e liberado por um médico' }).check();
  await voltar.click();
  await expect(bloqueio).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Começar o treino/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Começar o treino/ })).toBeVisible();
});

// seguranca.alerta.musculoesqueletico (17/11/2026): a regra dizia que os sinais de cauda equina pedem atendimento urgente,
// e nenhuma tela os mostrava. Agora o "Senti algo" tem o sinal, em palavras simples, e ele encerra o treino.
test('dormência entre as pernas ou descontrole da urina ou das fezes encerra o treino e manda a um pronto-socorro', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByRole('button', { name: 'Senti algo' }).click();
  const encerra = page.getByRole('group', { name: 'Encerra o treino de hoje' });
  await semToquePequeno(page);
  await encerra.getByRole('button', { name: 'Dormência entre as pernas ou descontrole da urina ou das fezes' }).click();
  await expect(page.getByRole('heading', { name: 'Treino encerrado por segurança' })).toBeVisible();
  const alerta = page.getByRole('alert');
  await expect(alerta).toContainText('atendimento urgente');
  await expect(alerta).toContainText('procure um pronto-socorro agora');
  // a orientação do coração (esperar o sintoma passar, SAMU) não aparece aqui
  await expect(alerta).not.toContainText('Se o sintoma não passar');
  // e o treino fica guardado como encerrado por esse sinal
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('procure um pronto-socorro agora');
  // este sinal não bloqueia o próximo treino: a regra dele pede atendimento urgente, não a confirmação
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await expect(page.getByRole('button', { name: /^Começar o treino/ })).toBeVisible();
});

// Pacote 2 (15/11/2026): o 1º exercício do Corpo todo A da Ana passou a ser o goblet (dois lados, 8–15); antes era o
// búlgaro (um lado só, 8–12). O teste do guia aberto pelo treino segue no 1º exercício do dia, e o "cada lado" da
// prescrição é conferido no teste seguinte, com o afundo do Corpo todo C.
test('R1: aberto pelo treino, o guia do goblet mostra a prescrição da semana da Ana (RIR 3–4), não a da referência', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await expect(page.getByRole('heading', { name: 'Agachamento goblet com calcanhar elevado' })).toBeVisible();
  // o goblet é de dois lados: a meta do treino não diz "cada lado"
  const meta = (await page.locator('p.meta').first().innerText()).trim();
  const series = meta.match(/^(\d+) séries? de 8 a 15$/)![1]!;
  await expect(page.locator('.rir-meta')).toContainText('meta de hoje: 3 ou 4');
  await page.getByRole('link', { name: 'Ver como fazer' }).click();
  await expect(page).toHaveURL(/\/guia\/goblet\?de=treino/);
  // sessão de textos (16/11/2026): a linha da prescrição saiu do guia (ela está na tela do treino, de onde a pessoa
  // veio); o que o guia ainda diz da prescrição é a carga da lista de conferência, com o RIR desta semana
  expect(Number(series)).toBeGreaterThan(0);
  await expect(page.getByTestId('prescricao')).toHaveCount(0);
  await page.locator('summary', { hasText: /^Conferir \(\d+\)$/ }).click();
  // Nada da prescrição do programa de referência (para o goblet, "3 × 8–15 · RIR 1–2 · 2 min"; para os exercícios de
  // um lado só, "por perna").
  await expect(page.locator('body')).not.toContainText('RIR 1–2');
  await expect(page.locator('body')).not.toContainText('por perna');
  // O checklist pede a carga para o RIR desta semana, e as abas são as do dia dela.
  await expect(page.getByText('Carga para parar com 3 ou 4 sobrando')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Torso A' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Voltar ao treino' }).click();
  await expect(page).toHaveURL(/\/treino$/);
});

// O exercício de um lado só: o afundo, 1º do Corpo todo C da Ana. Até o pacote 2 (15/11/2026) esta parte era conferida
// no búlgaro, que saiu do programa dela.
test('R1: no exercício de um lado só (o afundo), o treino e o guia dizem "cada lado" na prescrição da Ana, não "por perna"', async ({ page }) => {
  await ana(page);
  await comecar(page, 'Corpo todo C');
  await expect(page.getByRole('heading', { name: 'Afundo estático com halteres', level: 1 })).toBeVisible();
  const meta = (await page.locator('p.meta').first().innerText()).trim();
  const series = meta.match(/^(\d+) séries? de 8 a 12 cada lado$/)![1]!;
  await expect(page.locator('.rir-meta')).toContainText('meta de hoje: 3 ou 4');
  await page.getByRole('link', { name: 'Ver como fazer' }).click();
  await expect(page).toHaveURL(/\/guia\/afundo\?de=treino/);
  // sessão de textos (16/11/2026): a linha da prescrição saiu do guia; o "cada lado" fica na tela do treino (acima)
  expect(Number(series)).toBeGreaterThan(0);
  await expect(page.getByTestId('prescricao')).toHaveCount(0);
  await page.locator('summary', { hasText: /^Conferir \(\d+\)$/ }).click();
  // Nada da prescrição do programa de referência ("2 × 8–12 por perna · RIR 1–2 · 1,5 min").
  await expect(page.locator('body')).not.toContainText('RIR 1–2');
  await expect(page.locator('body')).not.toContainText('por perna');
  await expect(page.getByText('Carga para parar com 3 ou 4 sobrando')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao treino' }).click();
  await expect(page).toHaveURL(/\/treino$/);
});

// Design v2 (item I): o botão mais tocado do app aparece sem rolar, em toda série, num celular comum e num pequeno.
for (const largura of [412, 360]) {
  test(`"Série feita" visível sem rolar nas 2 séries, a ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 360 ? 740 : 839 });
    await ana(page);
    await comecar(page);
    const feita = page.getByRole('button', { name: /^Série feita/ });
    for (let serie = 0; serie < 2; serie++) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(feita).toBeInViewport({ ratio: 1 });
      const carga = page.getByLabel('Carga', { exact: true });
      if (!(await carga.inputValue())) await carga.selectOption({ index: 6 });
      await page.getByRole('region', { name: /^Série \d/ }).getByRole('radio', { name: '2', exact: true }).check();
      await feita.click();
      const pular = page.getByRole('button', { name: 'Pular' });
      if (await pular.isVisible()) await pular.click();
    }
  });
}

// Lote 2 do redesign: terminar no meio pede confirmação, e "Senti algo" continua ao alcance com a confirmação aberta.
test('terminar no meio do treino pede confirmação; "Continuar treinando" volta ao exercício', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await (await maisOpcoes(page)).getByRole('button', { name: 'Terminar o treino agora' }).click();
  const confirma = page.getByRole('dialog', { name: 'Terminar o treino agora?' });
  // R5a (registro.treino-feito): sem nenhuma série, a confirmação oferece descartar.
  await expect(confirma).toContainText('Nenhuma série registrada');
  await expect(confirma.getByRole('button', { name: 'Descartar este treino' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Senti algo' })).toBeVisible();
  await confirma.getByRole('button', { name: 'Continuar treinando' }).click();
  await expect(confirma).toBeHidden();
  await expect(page).toHaveURL(/\/treino$/);
  // o 1º exercício do dia (o goblet desde o pacote 2, de 15/11/2026; antes, o búlgaro)
  await expect(page.getByRole('heading', { name: 'Agachamento goblet com calcanhar elevado' })).toBeVisible();
  await terminarTreino(page);
  await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
});

// Lote 2 do redesign: depois de "Série feita", "Desfazer" fica 5 s à vista; desfazer apaga a série e para o descanso.
test('"Desfazer" por 5 s depois de salvar a série apaga a série e para o descanso', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  const barra = page.getByRole('status').filter({ hasText: 'Série 1 salva' });
  await expect(barra).toBeVisible();
  await expect(page.getByRole('region', { name: 'Descanso' })).toBeVisible();
  await barra.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Descanso' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Série 1/ })).toBeVisible();
  // sem desfazer, a barra some sozinha em 5 s e a série fica (a série volta ao começo: carga e reserva de novo)
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Série 1 salva' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Série 1 salva' })).toBeHidden({ timeout: 7000 });
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('8 kg × 8');
});

// Pedido do Gustavo (26/11/2026; registro.treino-feito): uma série marcada errado se corrige ou se apaga, não só a última.
test('uma série feita se corrige e se apaga pela lista "Séries feitas"', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  const feitas = page.getByRole('list', { name: 'Séries feitas' }).first();
  await expect(feitas).toContainText('8 kg × 8');
  await feitas.getByRole('button', { name: 'Corrigir a 1ª série' }).click();
  const folha = page.getByRole('dialog', { name: 'Corrigir a 1ª série' });
  await folhaPronta(page);
  await folha.getByLabel('Carga', { exact: true }).fill('9');
  await folha.getByLabel('Repetições').fill('12');
  await folha.getByRole('group', { name: 'Quantas ainda conseguiria?' }).getByLabel('1', { exact: true }).check();
  await folha.getByRole('button', { name: 'Guardar a correção' }).click();
  await expect(folha).toHaveCount(0);
  await expect(feitas).toContainText('9 kg × 12 · sobrando 1');
  // a sugestão da próxima série sai do valor corrigido: o "A seguir" deixa de mostrar a carga que vinha de 8 kg × 8
  await expect(page.locator('.aseguir')).not.toContainText('6 kg × 8');
  // a reserva respondida sem querer volta a ficar em branco
  await feitas.getByRole('button', { name: 'Corrigir a 1ª série' }).click();
  await folhaPronta(page);
  await folha.getByRole('button', { name: 'Deixar em branco' }).click();
  await folha.getByLabel('Carga', { exact: true }).fill('0.001');
  await expect(folha.getByRole('button', { name: 'Guardar a correção' })).toBeDisabled();
  await folha.getByLabel('Carga', { exact: true }).fill('9');
  await folha.getByRole('button', { name: 'Guardar a correção' }).click();
  await expect(feitas).not.toContainText('sobrando');
  // a correção ficou guardada: continua depois de recarregar
  await page.reload();
  await expect(page.getByRole('list', { name: 'Séries feitas' }).first()).toContainText('9 kg × 12');
  // apagar pede confirmação
  await page.getByRole('list', { name: 'Séries feitas' }).first().getByRole('button', { name: 'Corrigir a 1ª série' }).click();
  await folhaPronta(page);
  await page.getByRole('dialog', { name: 'Corrigir a 1ª série' }).getByRole('button', { name: 'Apagar esta série' }).click();
  await page.getByRole('group', { name: 'Apagar esta série?' }).getByRole('button', { name: 'Apagar', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toHaveCount(0);
});

// seguranca.montagem: no exercício com travas ou ancoragem, a montagem segura fica a um toque na tela da série e abre o
// guia ampliado, com a nota logo abaixo do Boneco. Até 22/11/2026 (ligação das 81 animações) estes exercícios eram cartão
// de texto, com a montagem sempre aberta; na 1ª vez o guia ampliado abre sozinho, com a nota.
test('exercício com montagem segura: a nota fica a um toque na tela da série, no guia ampliado', async ({ page }) => {
  await ana(page, { equipamentoExtra: async (p) => void (await marcarItem(p, 'Barra fixa')) });
  await comecar(page);
  for (let i = 0; i < 3; i++) await proximoExercicio(page);
  await expect(page.getByRole('heading', { name: /Barra fixa só na descida/, level: 1 })).toBeVisible();
  const folha = page.getByRole('dialog', { name: 'Como fazer' });
  // (na 1ª vez a folha abre sozinha, e os testes a fecham em "Entendi": base.ts)
  await page.getByRole('button', { name: /^Montagem segura/ }).click();
  await expect(folha.locator('.nota-guia')).toContainText(/barra bem presa/);
  await expect(page.getByRole('button', { name: 'Senti algo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(folha).toBeHidden();
});

// Segurança: "Senti algo" abre e fecha a própria folha, e de qualquer outra folha (o "⋯", a troca) vai direto para ela.
test('"Senti algo" abre e fecha a folha, e passa por cima de qualquer outra folha do treino', async ({ page }) => {
  await ana(page);
  await comecar(page);
  const senti = page.getByRole('button', { name: 'Senti algo' });
  const folha = page.getByRole('dialog', { name: 'O que você sentiu?' });
  await senti.click();
  await expect(folha).toBeVisible();
  await senti.click();
  await expect(folha).toBeHidden();
  await maisOpcoes(page);
  await senti.click();
  await expect(page.getByRole('dialog', { name: 'Mais opções' })).toBeHidden();
  await expect(folha).toBeVisible();
  await senti.click();
  await abrirTrocar(page);
  await senti.click();
  await expect(page.getByRole('region', { name: 'Trocar exercício' })).toBeHidden();
  await expect(folha).toBeVisible();
});

// Auditoria de 12/11/2026: o descanso vivia só na tela do treino. Abrir o guia no meio do descanso parava o
// temporizador; e, ao passar de zero com "−15 s", o aviso já marcado para o horário antigo ainda tocava.
// Lote M4 (22/11/2026): o aviso deixou de ser bipes do Web Audio e passou a ser um som de arquivo. O teste conferia
// os osciladores e o fechamento do contexto de áudio, que não existem mais; agora conta as vezes em que o arquivo toca.
const contarSom = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __som: string[] };
    w.__som = [];
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__som.push(new URL(this.src).pathname);
      return Promise.resolve();
    };
  });
/** Quanto falta, em ms, para o fim do descanso guardado (o horário que a tela marcou para o som). */
const faltaParaOFim = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('treino-mvp:descanso')!) as { fim: number }).fim - Date.now());
const som = (page: Page) => page.evaluate(() => (window as unknown as { __som: string[] }).__som);

test('no fim do descanso toca o som de arquivo, uma vez, e o rótulo diz a hora do fim', async ({ page }) => {
  await contarSom(page);
  await page.clock.install();
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  const descanso = page.getByRole('region', { name: 'Descanso' });
  await expect(descanso.getByText(/^Descanso até \d\d:\d\d$/)).toBeVisible();
  // a hora mostrada é a do relógio do aparelho mais o tempo que falta
  const esperado = await page.evaluate((resta) => {
    const [m, s] = resta.split(':').map(Number);
    return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(Date.now() + (m! * 60 + s!) * 1000);
  }, (await descanso.getByRole('timer').textContent())!);
  const mostrado = (await descanso.getByText(/^Descanso até/).textContent())!.slice(-5);
  const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  expect(Math.abs(minutos(mostrado) - minutos(esperado)) % (24 * 60)).toBeLessThanOrEqual(1);
  expect(await som(page)).toEqual([]);
  // o relógio salta até meio segundo depois do fim (um salto maior contaria como página parada, e som atrasado não toca)
  await page.clock.fastForward((await faltaParaOFim(page)) + 500);
  await expect(descanso.getByText('Hora da próxima série')).toBeVisible();
  expect(await som(page)).toEqual(['/sons/fim-descanso.wav']);
});

test('o descanso sobrevive à ida ao guia e o som marcado não toca quando o tempo passa de zero', async ({ page }) => {
  await contarSom(page);
  await page.clock.install();
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption('8');
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  const descanso = page.getByRole('region', { name: 'Descanso' });
  await expect(descanso).toBeVisible();

  // vai ao guia e volta: o descanso continua contando
  await page.getByRole('link', { name: 'Ver como fazer' }).click();
  await expect(page).toHaveURL(/\/guia\/.+de=treino/);
  await page.goBack();
  await expect(page).toHaveURL(/\/treino$/);
  await expect(descanso).toBeVisible();
  await expect(descanso.getByRole('timer')).toHaveText(/^\d:\d\d$/);
  // recarregar a página também não perde o descanso
  await page.reload();
  await expect(descanso).toBeVisible();

  // "−15 s" até passar de zero: o som marcado para o horário antigo não toca, nem depois de esse horário chegar
  for (let i = 0; i < 12 && !(await descanso.getByText('Hora da próxima série').isVisible()); i++) await descanso.getByRole('button', { name: '−15 s' }).click();
  await expect(descanso.getByText('Hora da próxima série')).toBeVisible();
  // O último horário marcado ficou a até 15 s daqui. Saltos de 3 s, para o som antigo, se ainda estivesse marcado, sair
  // dentro da tolerância de atraso (5 s) e ser contado. Conferido em 22/11/2026: sem o desmarcar, este teste falha.
  for (let i = 0; i < 6; i++) await page.clock.fastForward(3000);
  expect(await som(page)).toEqual([]);
  // "Ok" encerra o descanso, e ele não volta ao recarregar
  await descanso.getByRole('button', { name: 'Ok' }).click();
  await expect(descanso).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: /^Série 2/ })).toBeVisible();
  await expect(descanso).toHaveCount(0);
});

// Lote M2 da análise crítica, adiantado a pedido do Gustavo em 22/11/2026 ("quando clicar você consegue entrar já na
// animação"). Antes, o toque no Boneco só pausava, e para ver grande a pessoa saía do treino pelo livro do cabeçalho.
for (const [largura, altura] of [[360, 640], [375, 667], [390, 664], [412, 839]] as const)
  test(`um toque no Boneco amplia o guia por cima do treino, com metade da tela ou mais, a ${largura} × ${altura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await ana(page);
    await comecar(page);
    // de repouso, o Boneco está sempre lá (a 390 × 664 ele sumia e ficava um vazio no lugar)
    const pequeno = page.getByRole('button', { name: 'Ampliar o guia' });
    await expect(pequeno).toBeVisible();
    await expect.poll(() => pequeno.getByRole('img').evaluate((e) => e.childElementCount)).toBeGreaterThan(0);
    await pequeno.click();
    const folha = page.getByRole('dialog', { name: 'Como fazer' });
    await folhaPronta(page);
    const grande = folha.getByRole('img', { name: /^O Boneco fazendo/ });
    await expect.poll(() => grande.evaluate((e) => e.childElementCount)).toBeGreaterThan(0);
    // o desenho ocupa metade da tela ou mais, e o Boneco fica pelo menos duas vezes mais alto que no repouso
    const palco = await folha.locator('.palco-grande').boundingBox();
    expect(palco!.height).toBeGreaterThanOrEqual(altura * 0.5);
    // as abas e a legenda vêm junto; a pausa é um botão próprio, de 44 px ou mais
    await expect(folha.getByRole('group', { name: 'O que o guia mostra' }).getByRole('button', { name: 'Erros' })).toBeVisible();
    const pausa = folha.getByRole('button', { name: 'Pausar o guia' });
    expect((await pausa.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await pausa.click();
    const quadro = await grande.innerHTML();
    await page.evaluate(() => new Promise((ok) => setTimeout(ok, 500)));
    expect(await grande.innerHTML()).toBe(quadro);
    await folha.getByRole('button', { name: 'Tocar o guia' }).click();
    await expect.poll(() => grande.innerHTML()).not.toBe(quadro);
    // a velocidade e o ângulo, como no guia completo: "Lento" liga a câmera lenta, e outro ângulo troca o desenho
    const lento = folha.getByRole('button', { name: 'Lento' });
    await lento.click();
    await expect(lento).toHaveAttribute('aria-pressed', 'true');
    const angulos = folha.getByRole('group', { name: 'Ângulo' }).getByRole('button');
    expect(await angulos.count()).toBeGreaterThanOrEqual(2);
    const nomeDoOutro = (await folha.getByRole('group', { name: 'Ângulo' }).locator('button[aria-pressed="false"]').first().innerText()).trim();
    const outro = folha.getByRole('group', { name: 'Ângulo' }).getByRole('button', { name: nomeDoOutro, exact: true });
    const antesDoAngulo = await grande.getAttribute('viewBox');
    const htmlAntes = await grande.innerHTML();
    await outro.click();
    await expect(outro).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await grande.getAttribute('viewBox')) !== antesDoAngulo || (await grande.innerHTML()) !== htmlAntes).toBe(true);
    await semToquePequeno(page);
    // fechar volta ao treino, no mesmo exercício, com o Boneco de repouso se mexendo de novo
    await folha.getByRole('button', { name: 'Fechar' }).click();
    await expect(folha).toHaveCount(0);
    await expect(page.getByRole('region', { name: /^Série 1/ })).toBeVisible();
    const repouso = await pequeno.getByRole('img').innerHTML();
    await expect.poll(() => pequeno.getByRole('img').innerHTML()).not.toBe(repouso);
  });

// Lote M2, item 2 ("a cabeça"): o rótulo da fase não cobre o desenho do Boneco em nenhum dos cinco tamanhos do aceite.
// A medida é a do estudo (scripts/design/medir-treino.mjs): nenhum traço do desenho (fora rótulos, chão e trajetória)
// encosta na caixa do rótulo, ao longo de uma volta do movimento. Onde o palco não cabe (celular muito baixo), o Boneco
// de repouso some inteiro e o rótulo some junto: nada é coberto.
for (const [largura, altura] of [[320, 568], [360, 640], [375, 667], [390, 664], [412, 839]] as const)
  test(`o rótulo da fase não cobre o Boneco a ${largura} × ${altura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await ana(page);
    await comecar(page);
    await expect(page.getByRole('region', { name: /^Série 1/ })).toBeVisible();
    const cobre = () =>
      page.evaluate(() => {
        const palco = document.querySelector('.palco-btn:not(.palco-grande)');
        const rot = palco?.querySelector('.fase-do-movimento')?.getBoundingClientRect();
        if (!palco || !rot || rot.height === 0) return false;
        return Array.from(palco.querySelectorAll('svg path')).some((e) => {
          if (/n-rot|n-chao|n-traj/.test(e.getAttribute('class') ?? '')) return false;
          const r = e.getBoundingClientRect();
          return r.height > 0 && r.left < rot.right && r.right > rot.left && r.top < rot.bottom && r.bottom > rot.top;
        });
      });
    // uma volta do movimento, em 12 instantes
    for (let i = 0; i < 12; i++) {
      expect(await cobre(), `instante ${i}`).toBe(false);
      await page.evaluate(() => new Promise((ok) => setTimeout(ok, 300)));
    }
  });

// Lote M2, item 3 ("o descanso como hora de aprender"): no descanso, um toque no Boneco do "a seguir" abre o guia
// ampliado, e o relógio continua correndo por baixo.
test('no descanso, o Boneco do "a seguir" abre o guia ampliado e o relógio segue correndo', async ({ page }) => {
  await ana(page);
  await comecar(page);
  await page.getByLabel('Carga', { exact: true }).selectOption({ index: 2 });
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: /^Série feita/ }).click();
  const descanso = page.getByRole('region', { name: 'Descanso' });
  await expect(descanso).toBeVisible();
  const relogio = descanso.getByRole('timer');
  const antes = await relogio.innerText();
  await descanso.getByRole('button', { name: /^Ver o movimento de agachamento goblet/ }).click();
  const folha = page.getByRole('dialog', { name: 'Como fazer' });
  await folhaPronta(page);
  await expect.poll(() => folha.getByRole('img', { name: /^O Boneco fazendo/ }).evaluate((e) => e.childElementCount)).toBeGreaterThan(0);
  await semToquePequeno(page);
  await folha.getByRole('button', { name: 'Fechar' }).click();
  await expect(folha).toHaveCount(0);
  await expect(descanso).toBeVisible();
  await expect.poll(() => relogio.innerText()).not.toBe(antes);
});

// Ideia B do estudo da tela do treino (docs/revisoes/melhorias/m2/), escolhida pelo Gustavo em 22/11/2026: na 1ª vez da
// pessoa num exercício, o guia grande abre sozinho; "Entendi" leva ao registro. Da 2ª vez em diante, não abre.
test('na 1ª vez de um exercício o guia grande abre sozinho, uma vez; depois de feito, não abre mais', async ({ page }) => {
  await ana(page);
  // este teste confere a própria folha: desliga o toque automático em "Entendi" dos outros testes
  await page.removeLocatorHandler(botaoEntendi(page));
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await page.getByRole('button', { name: /^Começar/ }).click();
  const folha = page.getByRole('dialog', { name: 'Como fazer' });
  await expect(folha).toBeVisible();
  await folhaPronta(page);
  await expect.poll(() => folha.getByRole('img', { name: /^O Boneco fazendo/ }).evaluate((e) => e.childElementCount)).toBeGreaterThan(0);
  await expect(folha.getByRole('button', { name: 'Lento' })).toBeVisible();
  await semToquePequeno(page);
  await botaoEntendi(page).click();
  await expect(folha).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Série 1/ })).toBeVisible();
  // recarregar a página no mesmo exercício não abre de novo
  await page.reload();
  await expect(page.getByRole('region', { name: /^Série 1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ampliar o guia' })).toBeVisible();
  await expect(folha).toHaveCount(0);
  // aberto pelo toque, o guia não tem "Entendi": fecha pelo "Fechar"
  await page.getByRole('button', { name: 'Ampliar o guia' }).click();
  await expect(folha).toBeVisible();
  await expect(botaoEntendi(page)).toHaveCount(0);
  await folhaPronta(page);
  await folha.getByRole('button', { name: 'Fechar' }).click();
  // faz o exercício e termina o treino; no treino seguinte do mesmo dia, o goblet já não é novidade
  await fazerExercicio(page);
  // "Pular" já levou ao próximo, que também é de 1ª vez
  await folhaPronta(page);
  await botaoEntendi(page).click();
  await terminarTreino(page);
  await page.goto('/programa');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await page.getByRole('button', { name: /^Começar/ }).click();
  await expect(page.getByRole('heading', { name: 'Agachamento goblet com calcanhar elevado' })).toBeVisible();
  await expect(page.getByRole('region', { name: /^Série 1/ })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

