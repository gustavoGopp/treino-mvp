import { expect, test, type Page } from './base';
import { abrirExercicio, abrirLista, ana, detalhesDo, escolherPeso, esperaPeso, folhaPronta, marcarItem, noTempoDeTreino, experiencia, regioes, rotina, pesoDaSerie, porQueDaSugestao, pronto, sobreOPrograma, terminarTreino, triagem, triagemNenhuma, verAvisos, verOTreino } from './jornada';

test('do zero ao programa em menos de 5 minutos (persona Ana)', async ({ page }) => {
  const inicio = Date.now();
  await ana(page);
  expect(Date.now() - inicio).toBeLessThan(5 * 60_000);

  // Vai direto ao treino: abas por dia e a lista com séries × repetições; o resto fica na folha de cada exercício.
  for (const dia of ['Corpo todo A', 'Corpo todo B', 'Corpo todo C']) await expect(page.getByRole('tab', { name: dia, exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Corpo todo A', exact: true })).toHaveAttribute('aria-selected', 'true');
  const painel = page.getByRole('tabpanel');
  // Pacote 2 (15/11/2026): o 1º do Corpo todo A é o goblet (dois lados, 8–15); antes era o búlgaro ("8–12 cada lado").
  // O "cada lado" segue conferido no exercício de um lado só do dia, a remada unilateral.
  await expect(painel.locator('.series').first()).toHaveText(/^\d séries? de 8 a 15$/);
  // lote M3 (22/11/2026): a semana leve do começo se anuncia, a zero toque (a Ana é iniciante: fase de aprendizado)
  await expect(page.getByText('Começo leve: menos séries nas 2 primeiras semanas.')).toBeVisible();
  await expect(painel.getByRole('button', { name: /Remada unilateral com halter apoiada no banco/ }).locator('.series')).toHaveText(/^\d séries? de 8 a 12 cada lado$/);
  // Exercício com animação mostra a imagem.
  await expect(painel.locator('.miniatura svg').first()).toBeVisible();
  // Desde 22/11/2026 todo exercício tem animação aprovada: nenhum dia tem miniatura vazia.
  await expect(painel.locator('.miniatura.vazia')).toHaveCount(0);
  // Semana 1 (fase de aprendizado da iniciante): RIR 3–4. Sessão de textos (16/11/2026): o porquê do exercício, com o
  // selo de evidência, saiu da folha e está em "Entenda o treino" → "Os exercícios" (conferido no fim deste teste).
  let folha = await abrirExercicio(page, /Agachamento goblet/);
  await expect(folha.locator('.sub-rx')).toContainText('Pare com 3 ou 4 sobrando');
  await expect(folha.locator('.selo, .porque')).toHaveCount(0);
  await folha.getByRole('button', { name: 'Fechar' }).click();
  // Outro dia.
  await page.getByRole('tab', { name: 'Corpo todo B', exact: true }).click();
  await expect(painel.locator('.miniatura.vazia')).toHaveCount(0);
  // O stiff (bilateral) no B desde a sessão de equipamento mínimo: o stiff unilateral saiu para a flexão deslizante no A.
  await expect(painel.getByRole('button', { name: /Stiff com halteres/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  folha = await abrirExercicio(page, /Agachamento goblet/);
  await folha.getByRole('link', { name: 'Ver como fazer', exact: true }).click();
  await expect(page).toHaveURL(/\/guia\/goblet\?de=programa&dia=corpo-a&ex=goblet$/);
  await expect(page.getByRole('heading', { name: 'Agachamento goblet com calcanhar elevado' })).toBeVisible();

  // Avisos de meta por músculo em "Entenda o treino" → "O seu programa" (era a folha "Sobre o programa").
  const sobre = await sobreOPrograma(page);
  await expect(sobre.getByText(/Abaixo da meta/).first()).toBeVisible();
  // R5b: "Como está o seu programa", a saída do avaliador, com o selo e o próximo passo de cada achado.
  await expect(sobre.getByRole('heading', { name: 'Como está o seu programa' })).toBeAttached();
  await expect(sobre.getByText(/^(Está bom|Dá para melhorar)/)).toBeVisible();
  await expect(sobre.getByText(/Foco abaixo da meta: .* Para chegar lá, mais minutos, mais dias ou menos grupos de foco\./)).toBeVisible();
  await expect(sobre.locator('.selo').first()).toBeVisible();
  // R5b: o porquê do exercício começa pelo específico (a vaga, o músculo, o foco, as séries da semana e por que ganhou).
  const exercicio = await porQueDaSugestao(page, 'Agachamento goblet com calcanhar elevado');
  await expect(exercicio.getByText(/^Vaga de agachar, para o quadríceps, o seu foco: \d+ das \d+ séries da semana/)).toBeVisible();
  await expect(exercicio.locator('.selo').first()).toBeVisible();
});

test('divisão: escolhida em Ajustes, sem nada marcado, com a recomendada explicada, e a escolha vira o programa', async ({ page }) => {
  await ana(page, { minutos: '60' });
  // Saiu do cadastro (design v2, item E): no cadastro não aparece.
  await page.goto('/dados');
  await page.getByRole('link', { name: 'Divisão e foco' }).click();
  const divisao = page.getByRole('group', { name: /Como prefere dividir/ });
  await expect(divisao).toBeVisible();
  for (const r of await divisao.getByRole('radio').all()) await expect(r).not.toBeChecked();
  await expect(divisao.getByText('Recomendada', { exact: true })).toBeVisible();
  await expect(divisao.getByText(/cerca de 8 exercícios por treino/).first()).toBeVisible();
  // Iniciante: as metas cabem em 1 sessão por músculo, então a clássica aparece, com o aviso das faltas.
  await expect(divisao.getByText(/faltar a um dia tira a semana inteira/)).toBeVisible();
  await divisao.getByLabel(/Superior\/Inferior \+ Corpo todo/).check();
  // Mudar os dias limpa a escolha (a divisão é de um número de dias).
  await page.getByRole('group', { name: /Quantos dias/ }).getByLabel('4 dias').check();
  for (const r of await divisao.getByRole('radio').all()) await expect(r).not.toBeChecked();
  await page.getByRole('group', { name: /Quantos dias/ }).getByLabel('3 dias').check();
  await divisao.getByLabel(/Superior\/Inferior \+ Corpo todo/).check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  for (const dia of ['Superior A', 'Inferior A', 'Corpo todo']) await expect(page.getByRole('tab', { name: dia, exact: true })).toBeVisible();
  // A escolha fica salva na rotina.
  await page.goto('/comecar/rotina?de=dados');
  await expect(page.getByRole('group', { name: /Como prefere dividir/ }).getByLabel(/Superior\/Inferior \+ Corpo todo/)).toBeChecked();
});

test('divisão sem nada para puxar: a recomendada é a de corpo todo, como o programa (divisao.sem-puxar)', async ({ page }) => {
  // Conferência regra por regra (pacote D3, 23/11/2026): só com o banco reto, nada puxa; a tela marcava como recomendada a
  // Superior/Inferior, e o programa saía em Corpo todo 4x.
  await ana(page, { equipamentoExtra: (p) => marcarItem(p, 'Halteres fixos', false).then(() => undefined) });
  await page.goto('/dados');
  await page.getByRole('link', { name: 'Divisão e foco' }).click();
  await page.getByRole('group', { name: /Quantos dias/ }).getByLabel('4 dias').check();
  const divisao = page.getByRole('group', { name: /Como prefere dividir/ });
  await expect(divisao.locator('label', { hasText: 'Corpo todo 4x' }).getByText('Recomendada', { exact: true })).toBeVisible();
  await expect(divisao.getByText('Recomendada', { exact: true })).toHaveCount(1);
  await expect(divisao.getByText(/sem exercício de puxar no seu equipamento/)).toBeVisible();
  // Com 6 dias, nenhuma das duas oferecidas é a recomendada: deixando o app escolher, ele usa o Corpo todo 6x.
  await page.getByRole('group', { name: /Quantos dias/ }).getByLabel('6 dias').check();
  await expect(divisao.getByText('Recomendada', { exact: true })).toHaveCount(0);
});

// 01/01/2027, no GitHub (PR 13): havia um vão de 48 px embaixo da barra; quando a rolagem chegava ao fim, a barra subia e o
// toque em "Continuar" caía fora do botão.
for (const [width, height] of [[206, 420], [360, 640], [412, 839]] as const)
  test(`"Continuar" fica no mesmo lugar até o fim da rolagem (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: 'Começar', exact: true }).click();
    await triagemNenhuma(page);
    await experiencia(page);
    await rotina(page);
    // a tela do lugar é a que rola no cadastro novo (01/01/2027)
    await page.getByRole('button', { name: 'Academia completa' }).click();
    await expect(page.getByRole('button', { name: 'Gerar meu programa' })).toBeVisible();
    const { rola, presa, lugares } = await page.evaluate(() => {
      const fim = document.documentElement.scrollHeight - window.innerHeight;
      const barra = document.querySelector('.acao-fixa')!;
      const presa = getComputedStyle(barra).position === 'sticky';
      const lugares = [fim - 120, fim - 24, fim].map((y) => {
        window.scrollTo({ top: y, behavior: 'instant' });
        // com zoom de 200% (206 × 420) a barra presa cobriria as respostas: ela fica no fim da página e anda só o que se rola
        return Math.round(barra.querySelector('button')!.getBoundingClientRect().top + (presa ? 0 : window.scrollY));
      });
      return { rola: fim, presa, lugares };
    });
    expect(rola, 'a tela rola').toBeGreaterThan(120);
    expect(presa).toBe(width > 279);
    expect(new Set(lugares).size, `o botão andou: ${lugares.join(', ')}`).toBe(1);
  });

test('triagem com "sim" bloqueia, e confirmar a liberação desbloqueia', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagem(page, { simEm: ['coração'] });

  await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
  const continuar = page.getByRole('button', { name: 'Continuar com a liberação' });
  await expect(continuar).toBeDisabled();
  await page.reload();
  // Sem a confirmação, nada foi salvo: a triagem continua pendente.
  await expect(page).toHaveURL(/\/comecar\/triagem$/);
  await triagem(page, { simEm: ['coração'] });
  await page.getByLabel('Confirmo que fui avaliado e liberado').check();
  await continuar.click();
  await noTempoDeTreino(page);
});

// M6, pedido 11: antes, quem tinha um "sim" e ainda não tinha a liberação só podia marcar a caixinha ou mudar as respostas.
test('M6: quem ainda não foi avaliado guarda as respostas, e ao voltar cai na pausa, sem refazer as perguntas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagem(page, { simEm: ['Dor no peito'] });
  await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
  await page.getByRole('button', { name: 'Vou procurar avaliação e volto depois' }).click();
  await expect(page.getByRole('status')).toContainText('Respostas guardadas neste aparelho.');
  // o programa continua pausado: nada adiante abre, e a volta ao app cai na mesma tela, com o "sim" à vista
  await page.goto('/comecar/nivel');
  await expect(page).toHaveURL(/\/comecar\/triagem$/);
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
  await expect(page.locator('.warnbox')).toContainText('Você sente dor no peito');
  // com a liberação, segue como sempre
  await page.getByLabel('Confirmo que fui avaliado e liberado').check();
  await page.getByRole('button', { name: 'Continuar com a liberação' }).click();
  await noTempoDeTreino(page);
});

// M6 (seguranca.triagem.pressao): a persona fictícia de 55 anos, com a pressão alta controlada por remédio e sem
// restrição do médico, responde a verdade e chega ao programa, com os cuidados à vista. Antes, parava na pausa.
test('M6: quem tem pressão alta controlada responde a verdade e chega ao programa, com os cuidados', async ({ page }) => {
  await ana(page, {
    passarTriagem: async (p) => {
      await triagem(p, { simEm: ['Pressão alta', 'Remédio para doença crônica'] });
      // sem as respostas do seguimento, não segue
      await expect(p.getByRole('button', { name: 'Continuar' })).toBeDisabled();
      await p.getByRole('group', { name: 'A sua pressão está controlada?' }).getByRole('button', { name: 'Sim', exact: true }).click();
      await p.getByRole('group', { name: 'Algum médico pediu para você evitar ou limitar exercício?' }).getByRole('button', { name: 'Não', exact: true }).click();
      await p.getByRole('group', { name: 'O remédio é só o da pressão?' }).getByRole('button', { name: 'Sim', exact: true }).click();
      await p.getByRole('button', { name: 'Continuar' }).click();
      await expect(p.getByRole('heading', { name: 'Pode seguir, com estes cuidados' })).toBeVisible();
      await expect(p.locator('.cuidados-pressao').getByRole('listitem')).toHaveCount(4);
      await expect(p.locator('.cuidados-pressao')).toContainText('Não prenda o ar para fazer força.');
      await p.getByRole('button', { name: 'Entendi, continuar' }).click();
      await noTempoDeTreino(p);
    },
  });
  await expect(page.getByRole('button', { name: /^Começar o treino/ })).toBeVisible();
  // os cuidados são o 1º aviso do programa novo, e ficam em "Entenda o treino"
  await expect(page.locator('.aviso-linha')).toContainText('Pressão alta: treine com estes cuidados.');
  const avisos = await verAvisos(page);
  await expect(avisos.getByRole('region', { name: 'Pressão alta: os cuidados' }).getByRole('listitem')).toHaveCount(4);
  await page.goto('/entenda');
  await page.locator('main > details > summary', { hasText: 'Por que o app pergunta e sugere' }).click();
  await expect(page.getByRole('list', { name: 'Os seus cuidados com a pressão' }).getByRole('listitem')).toHaveCount(4);
});

test('M6: pressão alta não controlada, "não sei" ou com restrição do médico continua pausando o programa', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagem(page, { simEm: ['Pressão alta'] });
  const controlada = page.getByRole('group', { name: 'A sua pressão está controlada?' });
  const restricao = page.getByRole('group', { name: 'Algum médico pediu para você evitar ou limitar exercício?' });
  const pausa = page.getByRole('heading', { name: 'Vamos pausar o programa automático' });
  for (const [c, r] of [['Não sei', 'Não'], ['Não', 'Não'], ['Sim', 'Sim']] as const) {
    await controlada.getByRole('button', { name: c, exact: true }).click();
    await restricao.getByRole('button', { name: r, exact: true }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(pausa).toBeVisible();
    await expect(page.locator('.warnbox')).toContainText('Algum médico já disse que você tem pressão alta?');
    await page.getByRole('button', { name: 'Revisar respostas' }).click();
    await triagem(page);
  }
});

test('a saúde numa tela só: as perguntas inteiras a um toque, "Não tem certeza? Marque.", e marcar uma troca o "Não, nenhuma" por "Continuar"', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  // sessão de textos (16/11/2026): a explicação da pergunta saiu da tela ("por que perguntamos") e está em "Entenda o
  // treino" → "Por que o app pergunta e sugere" (tests/e2e/entenda.spec.ts)
  await expect(page.getByRole('button', { name: 'por que perguntamos' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver as perguntas completas' }).click();
  const completas = page.getByRole('dialog', { name: 'As 10 perguntas completas' });
  await expect(completas.getByRole('listitem')).toHaveCount(10);
  // M6: coração e pressão alta são duas perguntas
  await expect(completas).toContainText('Algum médico já disse que você tem problema no coração?');
  await expect(completas).toContainText('Algum médico já disse que você tem pressão alta?');
  await expect(completas).toContainText('Você está grávida ou teve bebê nos últimos 6 meses?');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Não tem certeza? Marque.')).toBeVisible();
  // a resposta do botão é sempre a das marcas: com uma marcada não há "Não, nenhuma", e sem nenhuma ele volta
  const peito = page.getByRole('checkbox', { name: 'Dor no peito' });
  await peito.check();
  await expect(page.getByRole('button', { name: 'Não, nenhuma' })).toHaveCount(0);
  await peito.uncheck();
  await expect(page.getByRole('button', { name: 'Não, nenhuma' })).toBeVisible();
  // marcar uma e continuar leva direto à pausa; "Revisar respostas" volta com a marca; nada é salvo no 1º cadastro
  await peito.check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
  await page.getByRole('button', { name: 'Revisar respostas' }).click();
  await expect(peito).toBeChecked();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toBeVisible();
});

test('"sim" só no osteoarticular pede as regiões e a dor de hoje, e o aviso diz o motivo verdadeiro', async ({ page }) => {
  await ana(page, {
    passarTriagem: async (p) => {
      await triagem(p, { simEm: ['osso, articulação'] });
      // sem região não segue; uma região aberta e sem nota também não conta
      const continuar = p.getByRole('button', { name: 'Continuar' });
      await expect(continuar).toBeDisabled();
      await p.getByRole('button', { name: 'Ombro' }).click();
      await p.getByRole('button', { name: 'Voltar ao corpo' }).click();
      await expect(continuar).toBeDisabled();
      // uma região a mais, tirada, não fica; e uma aberta sem nota segura o "Continuar" mesmo com outra já respondida
      await p.getByRole('button', { name: 'Joelho' }).click();
      await p.getByRole('group', { name: /E hoje, dói no joelho/ }).getByRole('button', { name: '4', exact: true }).click();
      await expect(continuar).toBeEnabled();
      await p.getByRole('button', { name: 'Punho' }).click();
      await expect(continuar).toBeDisabled();
      await p.getByRole('button', { name: 'Voltar ao corpo' }).click();
      await expect(continuar).toBeEnabled();
      await p.getByRole('button', { name: 'Joelho, dor 4' }).click();
      await p.getByRole('button', { name: 'Tirar esta região' }).click();
      await expect(continuar).toBeDisabled();
      await regioes(p, { Ombro: 7 });
      await noTempoDeTreino(p);
    },
  });
  // lote 3 do redesign: o resumo da dor da triagem é o 1º aviso do programa novo, com o selo, até o 1º treino
  await expect(page.locator('.aviso-linha')).toContainText('Pela triagem: ombro (dor 7 hoje).');
  const avisos = await verAvisos(page);
  await expect(avisos.getByRole('region', { name: /Pela triagem/ })).toContainText('Ombro, dor 7 hoje: os exercícios que carregam a região ficam de fora.');
  await page.keyboard.press('Escape');
  await sobreOPrograma(page);
  await expect(page.getByText(/peito 0 de \d+ séries por semana\. Os exercícios que carregam o ombro saíram por causa da dor no ombro \(7 hoje\)/)).toBeVisible();
  await expect(page.getByText(/Procure avaliação profissional\. Quando a dor baixar/)).toBeVisible();
});

// Critério 1, refeito no lote M1 da análise crítica (19/11/2026). Antes, o teste conferia "até 11 toques" e pulava a tela
// de equipamento, que é justamente onde a porta emperrava: 13 toques na academia completa, 21 no condomínio e 24 em casa
// (docs/revisoes/analise-critica/relatorio.md). Agora a conta inclui essa tela, nos quatro atalhos, e a meta é 15.
const contarToques = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __toques: number; __caracteres: number };
    w.__toques = 0;
    w.__caracteres = 0;
    addEventListener('pointerdown', () => w.__toques++, true);
    addEventListener('beforeinput', (e) => (w.__caracteres += ((e as InputEvent).data ?? '').length), true);
    addEventListener('keydown', (e) => e.key.length === 1 && w.__caracteres++, true);
  });
  return () => page.evaluate(() => {
    const w = window as unknown as { __toques: number; __caracteres: number };
    return { toques: w.__toques, caracteres: w.__caracteres };
  });
};
/** Da abertura até a tela de equipamento, sem nenhuma condição de saúde: 3 dias de 45 min, com dois grupos de foco. */
const ateOEquipamento = async (page: Page, quem: 'treina' | 'nunca') => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);
  if (quem === 'nunca') await experiencia(page, 'Nunca treinei', null);
  else await experiencia(page);
  await rotina(page);
  await expect(page.getByRole('heading', { name: 'Onde você treina?' })).toBeVisible();
};

for (const lugar of ['Academia completa', 'Condomínio com multifuncional', 'Casa com halteres e elásticos', 'Corpo livre'])
  test(`da abertura ao programa em até 15 toques e 0 caractere, contando a tela de equipamento: ${lugar} (critério 1)`, async ({ page }) => {
    const contagem = await contarToques(page);
    await ateOEquipamento(page, 'treina');
    await page.getByRole('button', { name: lugar }).click();
    await page.getByRole('button', { name: 'Gerar meu programa' }).click();
    // o programa sai na hora: nenhuma folha de detalhe, nenhum "falta pouco"
    await verOTreino(page);
    const { toques, caracteres } = await contagem();
    expect(caracteres).toBe(0);
    // Começar, "Não, nenhuma", 3 no nível, Continuar, 3 dias, 45 min, Pernas, Glúteos, Continuar, o lugar, "Gerar" e "Ver o treino de hoje": 14
    expect(toques).toBeLessThanOrEqual(15);
  });

test('"Nunca treinei" não pergunta da pausa nem da técnica, chega ao programa em menos toques e cai no aprendizado, não na volta de pausa', async ({ page }) => {
  const contagem = await contarToques(page);
  await ateOEquipamento(page, 'nunca');
  await page.getByRole('button', { name: 'Condomínio com multifuncional' }).click();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  // visual novo, parte C (01/01/2027): o programa fica pronto com os mesmos 11 toques; "Ver o treino de hoje" é o 12º
  await expect(page.getByRole('heading', { name: 'Seu treino está pronto' })).toBeVisible();
  expect((await contagem()).toques).toBeLessThanOrEqual(11);
  await verOTreino(page);
  // nenhum exercício com 1 série (a volta de pausa dava "1 ×" a quem nunca tinha treinado)
  const series = await page.locator('.treino-lista li, [role="tabpanel"] li').allTextContents();
  expect(series.length).toBeGreaterThan(0);
  for (const t of series) expect(t).not.toMatch(/(^|\D)1\s*×/);
  // na volta ao cadastro, a resposta está lá e as duas perguntas continuam fora
  await page.goto('/comecar/nivel');
  const nunca = page.getByRole('group', { name: /sem parar/ }).getByRole('button', { name: 'Nunca treinei' });
  await expect(nunca).toHaveAttribute('aria-pressed', 'true');
  await nunca.click();
  await expect(page.getByRole('heading', { name: 'Seu nível: Iniciante' })).toBeVisible();
});

// Lote M1: o programa saiu de um kit que o app supôs. Ele diz isso, leva ao ajuste, e o erro do palpite se corrige na
// hora de anotar a carga, com uma pergunta só.
test('kit típico de casa: o programa diz que supôs o kit, e "Meus pesos são outros" corrige os halteres no treino', async ({ page }) => {
  await ateOEquipamento(page, 'treina');
  await page.getByRole('button', { name: 'Casa com halteres e elásticos' }).click();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
  const linha = page.locator('.aviso-linha');
  await expect(linha).toContainText('Montado para um kit típico de casa.');
  await linha.getByRole('button', { name: 'Ajustar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Editar: Meu local' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marcados (2)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('list', { name: 'Marcados' })).toContainText('Halteres fixos');
  await page.goto('/programa');
  await page.getByRole('button', { name: /^Começar/ }).click();
  // a estante é a do kit (2 a 10 kg, de 2 em 2), com as saídas embaixo
  const pesos = page.getByRole('group', { name: 'Pesos' }).getByRole('button');
  await pesoDaSerie(page).click();
  await folhaPronta(page);
  await expect(pesos).toHaveText(['2 kg', '4 kg', '6 kg', '8 kg', '10 kg']);
  await expect(page.getByRole('button', { name: 'Digitar outro peso' })).toBeVisible();
  await page.getByRole('button', { name: 'Meus pesos são outros' }).click();
  const folha = page.getByRole('dialog', { name: 'Seus halteres' });
  await folhaPronta(page);
  await expect(folha).toContainText('O app supôs halteres até 10 kg.');
  await expect(folha.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await folha.getByLabel('16 kg', { exact: true }).check();
  await folha.getByRole('button', { name: 'Guardar' }).click();
  await expect(folha).toHaveCount(0);
  await pesoDaSerie(page).click();
  await expect(pesos).toHaveText(['2 kg', '4 kg', '6 kg', '8 kg', '10 kg', '12 kg', '14 kg', '16 kg']);
  // a correção ficou no local: o programa deixa de dizer "kit típico", e a lista de cargas continua a nova depois de recarregar
  await page.reload();
  await pesoDaSerie(page).click();
  await expect(pesos).toHaveCount(8);
  await page.keyboard.press('Escape');
  await terminarTreino(page);
  await page.goto('/programa');
  await expect(page.getByText('Montado para um kit típico')).toHaveCount(0);
});

// Peso livre (pedido do Gustavo, 26/11/2026; progressao.incremento.halteres): a lista de halteres "de 2 em 2" não tinha 9,
// e nada passava do mais pesado. "Digitar outro peso" aceita qualquer valor, e ele entra na lista.
test('"Digitar outro peso" registra qualquer carga, fora do passo e acima do mais pesado da lista', async ({ page }) => {
  await ateOEquipamento(page, 'treina');
  await page.getByRole('button', { name: 'Casa com halteres e elásticos' }).click();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
  await page.getByRole('button', { name: /^Começar/ }).click();
  const folha = page.getByRole('dialog', { name: 'Qual peso?' });
  for (const [digitado, kg] of [['9', '9'], ['35', '35'], ['22.5', '22,5']] as const) {
    await pesoDaSerie(page).click();
    await folhaPronta(page);
    await folha.getByRole('button', { name: 'Digitar outro peso' }).click();
    await folha.getByLabel('Carga usada').fill(digitado);
    await folha.getByRole('button', { name: 'Pronto' }).click();
    await expect(folha).toHaveCount(0);
    await esperaPeso(page, kg);
  }
  // o peso digitado entra na estante, no lugar dele, e vem marcado
  await pesoDaSerie(page).click();
  await expect(folha.getByRole('group', { name: 'Pesos' }).getByRole('button')).toHaveText(['2 kg', '4 kg', '6 kg', '8 kg', '10 kg', '22,5 kg']);
  await expect(folha.getByRole('button', { name: '22,5 kg' })).toHaveAttribute('aria-pressed', 'true');
});

test('atalho "academia completa": nada vem marcado, o toque marca o conjunto e os detalhes vêm com valores típicos', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/inventario');
  for (const a of ['Casa com halteres e elásticos', 'Condomínio com multifuncional', 'Academia completa'])
    await expect(page.getByRole('button', { name: a })).toHaveAttribute('aria-pressed', 'false');
  // A esteira saiu da lista (continua só na foto).
  await expect(page.getByLabel('Esteira', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Academia completa' }).click();
  await expect(page.getByRole('button', { name: 'Academia completa' })).toHaveAttribute('aria-pressed', 'true');
  // lote 3 do redesign: o que o app supôs em 1 linha; conferir abre os marcados
  await expect(page.locator('.supos')).toContainText(/\d+ itens marcados/);
  // a Ana já tinha itens, então a lista já vem aberta (no cadastro novo, "Conferir os N itens ›" abre)
  await abrirLista(page);
  const marcados = page.getByRole('list', { name: 'Marcados' });
  await expect(marcados).toContainText('Leg press');
  // O que a Ana já tinha marcado continua marcado.
  await expect(marcados).toContainText('Halteres fixos');
  const asVezes = page.getByRole('group', { name: /Às vezes tem/ });
  for (const x of ['Kettlebell', 'Elásticos', 'Bola suíça', 'Suspensão (TRX) ou argolas']) await expect(asVezes.getByLabel(x, { exact: true })).not.toBeChecked();
  // Decisão do Gustavo de 22/11/2026: o cadastro não pergunta a menor anilha (leg press, hack, smith…); vale o padrão
  // de 2 kg, a carga se anota livremente no treino, e a pergunta fica em "Meus locais" (ver o teste seguinte).
  await expect(page.getByRole('group', { name: 'Qual a menor anilha?' })).toHaveCount(0);
  // Design v2 (item D): os detalhes vêm com valores típicos, editáveis; o lado conservador nos "sim ou não".
  await expect((await detalhesDo(page, 'Polia simples')).getByRole('group', { name: 'Onde fica a polia?' }).getByLabel('Regulável')).toBeChecked();
  await pronto(page);
  await expect((await detalhesDo(page, 'Voador')).getByRole('group', { name: /O voador também vira/ }).getByLabel('Não')).toBeChecked();
  await pronto(page);
  await expect((await detalhesDo(page, 'Banco regulável')).getByRole('group', { name: /O banco também declina/ }).getByLabel('Não')).toBeChecked();
  await pronto(page);
  // tocar de novo desmarca na hora
  await marcarItem(page, 'Leg press', false);
  await expect(marcados.getByLabel('Leg press', { exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
});

test('academia completa: a menor anilha fica em "Meus locais", e no treino a carga por anilha aceita qualquer valor digitado', async ({ page }) => {
  await ateOEquipamento(page, 'treina');
  await page.getByRole('button', { name: 'Academia completa' }).click();
  await expect(page.getByRole('group', { name: 'Qual a menor anilha?' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
  // em "Meus locais" a pergunta continua, sem resposta marcada
  await page.goto('/locais/local-1');
  const anilha = page.getByRole('group', { name: 'Qual a menor anilha?' });
  await expect(anilha).toBeVisible();
  for (const r of await anilha.getByRole('radio').all()) await expect(r).not.toBeChecked();
  // no treino: o 1º exercício do dia A é o leg press; a carga é o total das anilhas, e dá para digitar um valor fora do passo
  await page.goto('/programa');
  await page.getByRole('button', { name: /^Começar/ }).click();
  await expect(page.getByRole('heading', { name: 'Leg press' })).toBeVisible();
  await expect(pesoDaSerie(page)).toHaveAccessibleName(/escolher o peso/);
  await pesoDaSerie(page).click();
  const folha = page.getByRole('dialog', { name: 'Qual peso?' });
  await folhaPronta(page);
  await folha.getByRole('button', { name: 'Digitar outro peso' }).click();
  await folha.getByLabel('Total de anilhas, somando os dois lados').fill('15');
  await folha.getByRole('button', { name: 'Pronto' }).click();
  await expect(folha).toHaveCount(0);
  await esperaPeso(page, '15');
  // a estante anda de par em par da menor anilha (2 kg de cada lado)
  await escolherPeso(page, '16');
  await esperaPeso(page, '16');
});

test('lote 3: a busca acha o item pelo nome em qualquer categoria, e o detalhe que falta abre sozinho ao gerar', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/inventario');
  await page.getByLabel('Procurar', { exact: true }).fill('extensora');
  await expect(page.locator('.grade-2 .item-eq')).toHaveCount(1);
  await page.locator('.grade-2').getByLabel('Cadeira extensora', { exact: true }).check();
  await page.getByLabel('Procurar', { exact: true }).fill('xyz');
  await expect(page.getByText('Nada com “xyz”. Confira a escrita ou procure pela categoria.')).toBeVisible();
  // marcar a polia simples abre os detalhes; fechar sem responder e gerar abre de novo, com o erro
  const polia = await marcarItem(page, 'Polia simples');
  await expect(polia.getByRole('group', { name: 'Onde fica a polia?' })).toBeVisible();
  await polia.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await expect(page.getByRole('dialog', { name: 'Polia simples' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Marcados' }).getByText('falta completar')).toBeVisible();
  // lote M1: ela já tinha fechado esta folha sem responder, então o campo diz o que falta
  await expect(page.getByRole('dialog', { name: 'Polia simples' }).locator('.erro')).toHaveText('Diga onde fica a polia (no alto, embaixo ou regulável).');
});

// Lote M1 da análise crítica (19/11/2026): antes, o toque em "Gerar meu programa" pintava de vermelho, de uma vez,
// campos que a pessoa nunca tinha visto, e a mensagem não saía enquanto ela preenchia.
test('o erro do detalhe só aparece no campo que a pessoa mexeu ou tentou fechar, e some ao corrigir', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/inventario');
  await page.getByRole('button', { name: 'Casa com halteres e elásticos' }).click();
  await page.getByRole('group', { name: /Às vezes tem/ }).getByLabel('Kettlebell', { exact: true }).check();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  // a folha do que falta abre sozinha, e a tela diz quanto falta; o campo, que ela ainda não viu, não vem em vermelho
  const folha = page.getByRole('dialog', { name: 'Kettlebell' });
  await expect(folha).toBeVisible();
  await folhaPronta(page);
  await expect(page.getByRole('alert')).toContainText('Há 1 detalhe para completar.');
  await expect(folha.locator('.erro')).toHaveCount(0);
  // "Pronto" sem responder: a folha fica e diz o que falta
  await folha.getByRole('button', { name: 'Pronto' }).click();
  await expect(folha.locator('.erro')).toHaveText('Marque pelo menos um peso de kettlebell.');
  // corrigiu: o erro do campo e o aviso da tela somem na hora, sem novo toque em "Gerar"
  await folha.getByLabel('8 kg', { exact: true }).check();
  await expect(folha.locator('.erro')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await folha.getByRole('button', { name: 'Pronto' }).click();
  await expect(folha).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Marcados' }).getByText('falta completar')).toHaveCount(0);
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
});

test('escolher uma opção calculada gera o programa de novo com o novo perfil', async ({ page }) => {
  await ana(page, { minutos: '40' });
  // Os ajustes entram na linha de aviso (um por vez); nenhuma opção vem escolhida.
  await expect(page.getByRole('tab', { name: 'Corpo todo A', exact: true })).toBeVisible();
  await expect(page.locator('.aviso-linha')).toContainText(/abaixo da meta\.|passa do tempo\./);
  await expect(page.locator('.aviso-linha').getByRole('button', { name: 'Ajustar', exact: true })).toBeVisible();
  let avisos = await verAvisos(page);
  await avisos.getByRole('region', { name: 'Ajustes possíveis' }).getByRole('button', { name: /^4 treinos de 40 min/ }).click();
  await expect(page.getByRole('status')).toContainText('4 treinos de 40 min');
  await expect((await sobreOPrograma(page)).getByRole('list', { name: 'Resumo' })).toContainText('4x por semana');
  await page.goto('/programa');
  // Com 4 dias, a recomendada é Superior/Inferior 2x.
  await expect(page.getByRole('tab', { name: 'Superior A', exact: true })).toBeVisible();

  // "Manter" tira o aviso da tela; dá para trazê-lo de volta em "Entenda o treino" → "O seu programa".
  if (await page.locator('.aviso-linha').filter({ hasText: /abaixo da meta\.|passa do tempo\./ }).isVisible()) {
    avisos = await verAvisos(page);
    await avisos.getByRole('button', { name: /^Manter/ }).click();
    await expect(page.locator('.aviso-linha')).toHaveCount(0);
    await (await sobreOPrograma(page)).getByRole('button', { name: 'Ver ajustes possíveis' }).click();
    await expect(page).toHaveURL(/\/programa$/);
    avisos = await verAvisos(page);
    await expect(avisos.getByRole('region', { name: 'Ajustes possíveis' })).toBeVisible();
  }
});

test('recarregar a página mantém perfil, inventário e programa', async ({ page }) => {
  await ana(page);
  const antes = await page.locator('main').innerText();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  // as miniaturas chegam num pedaço próprio, alguns milissegundos depois (lote técnico do redesign)
  await expect.poll(() => page.locator('main').innerText()).toBe(antes);
  // A raiz abre direto no programa.
  await page.goto('/');
  await expect(page).toHaveURL(/\/programa$/);
  // E as respostas continuam nas telas do perfil.
  await page.goto('/comecar/inventario');
  await expect(page.getByRole('list', { name: 'Marcados' })).toContainText('Halteres fixos');
  await expect((await detalhesDo(page, 'Halteres fixos')).getByRole('group', { name: 'O mais pesado' }).getByLabel('12 kg', { exact: true })).toBeChecked();
});

test('Ajustes mostra a versão do app e a data da publicação', async ({ page }) => {
  // R3: para a pessoa conferir se o celular já está com a versão nova.
  await page.goto('/dados');
  await expect(page.getByText(/^Versão ([0-9a-f]{7}|local) · \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
});

test('exportar, apagar e importar devolve o mesmo estado', async ({ page }) => {
  await ana(page);
  const programa = await page.locator('main').innerText();
  await page.getByRole('link', { name: 'Ajustes' }).click();

  // lote 5 do redesign: guardar, trazer e apagar abrem em folhas
  await page.getByRole('button', { name: 'Guardar uma cópia' }).click();
  await folhaPronta(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar meus dados (JSON)' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^treino-mvp-\d{4}-\d{2}-\d{2}\.json$/);
  const arquivo = await download.path();
  const exportado = JSON.parse(await (await import('node:fs/promises')).readFile(arquivo, 'utf8'));

  await page.getByRole('button', { name: 'Apagar todos os dados' }).click();
  await folhaPronta(page);
  const apagar = page.getByRole('dialog', { name: 'Apagar todos os dados?' });
  await expect(apagar).toContainText('O perfil, o programa e os treinos saem deste aparelho e não voltam.');
  await apagar.getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByRole('heading', { name: 'Treine onde estiver, com o que tiver' })).toBeVisible();

  await page.goto('/dados');
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  await page.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles(arquivo);
  await page.getByRole('button', { name: 'Importar dados' }).click();
  await expect(page.getByRole('status')).toHaveText('Dados importados.');

  await page.getByRole('button', { name: 'Guardar uma cópia' }).click();
  await folhaPronta(page);
  const [download2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar meus dados (JSON)' }).click()]);
  const reexportado = JSON.parse(await (await import('node:fs/promises')).readFile(await download2.path(), 'utf8'));
  // as datas de mudança (versão 14) são as da importação, menos a da saúde: a resposta antiga não passa por nova
  const { mudou, ...dados } = exportado.estado;
  const { mudou: mudouDepois, ...dadosDepois } = reexportado.estado;
  expect(dadosDepois).toEqual(dados);
  expect(mudouDepois.triagem).toBe(mudou.triagem);
  expect(Object.keys(mudouDepois).sort()).toEqual(Object.keys(mudou).sort());

  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Treino' }).click();
  expect(await page.locator('main').innerText()).toBe(programa);
});

test('importar um arquivo inválido não altera os dados', async ({ page }) => {
  await ana(page);
  await page.goto('/dados');
  await page.getByRole('button', { name: 'Trazer uma cópia' }).click();
  await folhaPronta(page);
  await page.getByLabel('Arquivo exportado pelo treino-mvp').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"outro"}') });
  // desde a cópia segura (31/12/2026), o erro aparece ao escolher o arquivo, e o botão continua apagado
  await expect(page.getByRole('button', { name: 'Importar dados' })).toBeDisabled();
  await expect(page.getByRole('alert')).toContainText('Seus dados atuais não foram alterados');
  await page.goto('/');
  await expect(page).toHaveURL(/\/programa$/);
});

test('equipamento por toque: anilhas com contador e valor fora da lista em "Outro"', async ({ page }) => {
  await ana(page);
  await page.goto('/comecar/inventario');
  // lote M1 da análise crítica: "manopla" não é palavra de quem começa; o cartão diz "Halteres de montar" e a folha explica
  await marcarItem(page, 'Halteres de montar');
  const detalhes = page.getByRole('region', { name: 'Detalhes: Halteres de montar' });
  await expect(detalhes).toContainText('A manopla é a barrinha curta do halter de montar');
  await detalhes.getByRole('group', { name: 'Quantas manoplas (as barrinhas)?' }).getByLabel('2').check();
  await detalhes.getByRole('group', { name: 'Peso de cada manopla' }).getByLabel('Outro').check();
  await detalhes.getByLabel('Peso de cada manopla: outro valor').fill('1.8');
  await detalhes.getByRole('button', { name: 'Mais anilhas de 5 kg' }).click();
  await detalhes.getByRole('button', { name: 'Mais anilhas de 5 kg' }).click();
  await expect(detalhes.getByLabel('Quantidade de anilhas de 5 kg')).toHaveText('4');
  await pronto(page);
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await verOTreino(page);
  await page.goto('/comecar/inventario');
  await detalhesDo(page, 'Halteres de montar');
  await expect(page.getByLabel('Peso de cada manopla: outro valor')).toHaveValue('1.8');
  await expect(page.getByLabel('Quantidade de anilhas de 5 kg')).toHaveText('4');
});

test('catálogo do R0c: equipamento novo sem desenho, estações do multifuncional e a montagem segura na folha do exercício', async ({ page }) => {
  await ana(page, {
    equipamentoExtra: async (p) => {
      // Lote 5 do redesign: todo item tem o desenho realista dele (um SVG próprio), com o nome sempre escrito.
      await marcarItem(p, 'Hack ou pendular');
      const desenho = p.locator('label.item-eq', { has: p.getByLabel('Hack ou pendular', { exact: true }) }).locator('img.icone-eq');
      await expect(desenho).toHaveAttribute('src', '/equipamento/hack.svg');
      await expect.poll(() => desenho.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
      // Multifuncional: sem estação marcada, a tela pede uma (a folha dele abre de novo ao gerar).
      const multi = await marcarItem(p, 'Multifuncional');
      await multi.getByRole('button', { name: 'Fechar' }).click();
      await p.getByRole('button', { name: 'Gerar meu programa' }).click();
      await expect(p.getByText('Marque pelo menos uma estação do multifuncional.')).toBeVisible();
      await p.getByRole('group', { name: 'Quais estações o seu tem?' }).getByLabel('Extensora').check();
      await pronto(p);
      // Polia simples: a altura (no alto, embaixo ou regulável).
      const polia = await marcarItem(p, 'Polia simples');
      await polia.getByRole('group', { name: 'Onde fica a polia?' }).getByLabel('Embaixo').check();
      await pronto(p);
    },
  });
  const painel = page.getByRole('tabpanel');
  // A iniciante agacha no hack (estável), animado desde 22/11/2026: a folha traz a nota de montagem segura do guia.
  // lote 4 do redesign: a lista abre a folha do exercício; lote 2: a montagem segura vem sempre aberta.
  const cartao = await abrirExercicio(page, /Agachamento no hack/);
  await expect(cartao.getByText('Montagem segura')).toBeVisible();
  await expect(cartao.getByText(/solte a trava de segurança/)).toBeVisible();
  // as alternativas ficam à vista, e um toque troca (01/01/2027)
  await expect(cartao.locator('.opcoes-de-troca li > button').first()).toBeVisible();
  await cartao.getByRole('button', { name: 'Fechar' }).click();
  // A extensora vem da estação do multifuncional (no dia B).
  await page.getByRole('tab', { name: 'Corpo todo B', exact: true }).click();
  await expect(painel.getByRole('button', { name: /Cadeira extensora/ })).toBeVisible();
});

test('lote 3: "o que evitar" fica em Ajustes e gera o programa de novo sem o exercício escolhido', async ({ page }) => {
  await ana(page);
  // Pacote 2 (15/11/2026): o exercício a evitar é o goblet, que está no programa da Ana (antes, o búlgaro, que saiu dele:
  // com o búlgaro, a última verificação passaria sem provar nada).
  await expect(page.getByRole('tabpanel').getByRole('button', { name: /Agachamento goblet com calcanhar elevado/ })).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Ajustes' }).click();
  await page.getByRole('link', { name: 'O que evitar' }).click();
  await expect(page.getByRole('heading', { name: 'O que evitar' })).toBeVisible();
  await page.getByLabel('Agachamento goblet com calcanhar elevado', { exact: true }).check();
  await page.getByRole('button', { name: 'Salvar e gerar o programa' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  await expect(page.getByRole('tabpanel').getByRole('button', { name: /Agachamento goblet com calcanhar elevado/ })).toHaveCount(0);
});

// 01/01/2027: uma pergunta por tela, no endereço (?passo=...), para o "voltar" do celular valer.
test('cadastro: o "voltar" do celular volta uma pergunta, com a resposta guardada, e recarregar no meio não trava', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);
  await page.getByRole('button', { name: 'Mais de 2 anos' }).click();
  await page.getByRole('button', { name: /^Estou treinando/ }).click();
  await expect(page.getByRole('heading', { name: /confiança na técnica/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: /^Estou treinando/ })).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Mais de 2 anos' })).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await page.reload(); // as respostas só são guardadas no "Continuar" do nível: volta à 1ª pergunta
  await noTempoDeTreino(page);
  await expect(page).toHaveURL(/\/comecar\/nivel$/);

  // o nível pode baixar, um degrau por toque, e voltar ao sugerido
  await page.getByRole('button', { name: 'Mais de 2 anos' }).click();
  await page.getByRole('button', { name: /^Estou treinando/ }).click();
  await page.getByRole('button', { name: 'Sim', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Seu nível: Avançado' })).toBeVisible();
  const leve = page.getByRole('button', { name: 'Começar num nível mais leve' });
  await leve.click();
  await expect(page.getByRole('heading', { name: 'Seu nível: Intermediário' })).toBeVisible();
  await leve.click();
  await expect(page.getByRole('heading', { name: 'Seu nível: Iniciante' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao sugerido: avançado' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Não, monte um para mim' }).click(); // "Você já tem um treino?"

  // dias e minutos seguem sozinhos na 1ª vez; já respondidos, esperam o "Continuar"
  await page.getByRole('button', { name: '4 dias' }).click();
  await page.getByRole('button', { name: '60 min' }).click();
  await expect(page.getByText('Cerca de 8 exercícios por treino')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Priorizar algum grupo?' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: '60 min' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '45 min' }).click();
  await expect(page.getByText('Cerca de 6 exercícios por treino')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  // a prioridade, tocando no corpo: a coxa de frente acende "Pernas"
  await expect.poll(() => page.locator('.corpo-do-foco img').evaluateAll((l) => l.every((i) => (i as HTMLImageElement).complete))).toBe(true);
  const frente = page.locator('.corpo-do-foco > div').first();
  const { width, height } = (await frente.boundingBox())!;
  await frente.click({ position: { x: width * 0.44, y: height * 0.6 } });
  await expect(page.getByRole('button', { name: 'Pernas', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Onde você treina?' })).toBeVisible();
});

// 01/01/2027 (revisão do começo novo): a tela dos cuidados guardava uma cópia das respostas, e o "voltar" do celular a reabria.
test('saúde: mudar uma resposta e voltar pelo celular não libera pelas respostas de antes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagem(page, { simEm: ['Pressão alta'] });
  const controlada = page.getByRole('group', { name: 'A sua pressão está controlada?' });
  await controlada.getByRole('button', { name: 'Sim', exact: true }).click();
  await page.getByRole('group', { name: /limitar exercício/ }).getByRole('button', { name: 'Não', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Pode seguir, com estes cuidados' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await controlada.getByRole('button', { name: 'Não', exact: true }).click();
  await page.goBack(); // a tela dos cuidados, no histórico: as respostas de agora pausam, e ela não abre mais
  await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
  // a liberação marcada vale só para as respostas que estavam na tela
  await page.getByLabel('Confirmo que fui avaliado e liberado').check();
  await page.getByRole('button', { name: 'Revisar respostas' }).click();
  await page.getByRole('checkbox', { name: 'Dor no peito' }).check();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
  await expect(page.getByText('Você sente dor no peito em repouso')).toBeVisible();
  await expect(page.getByLabel('Confirmo que fui avaliado e liberado')).not.toBeChecked();
});

test('"Seu treino está pronto" diz o que foi montado, e não o que foi pedido', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);
  await experiencia(page);
  await rotina(page, '3', '90', ['Costas']);
  await page.getByRole('button', { name: 'Corpo livre' }).click();
  await page.getByRole('button', { name: 'Gerar meu programa' }).click();
  await expect(page.getByRole('heading', { name: 'Seu treino está pronto' })).toBeVisible();
  // sem nada para puxar, não há exercício de costas, e o treino é mais curto que os 90 minutos pedidos
  await expect(page.locator('.frase')).toHaveText(/^3 treinos por semana, de \d+ a \d+ min cada\.$/);
  await expect(page.locator('.frase')).not.toContainText('90');
});

test('cadastro: um toque duplo numa resposta não responde a pergunta seguinte', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await triagemNenhuma(page);
  const tempo = page.getByRole('button', { name: 'Mais de 2 anos' });
  const { x, y, width, height } = (await tempo.boundingBox())!;
  await tempo.click();
  await page.mouse.click(x + width / 2, y + height / 2, { delay: 20 });
  await expect(page.getByRole('heading', { name: 'Você está treinando agora?' })).toBeVisible();
  await page.evaluate(() => new Promise((ok) => setTimeout(ok, 700)));
  await expect(page.getByRole('heading', { name: 'Você está treinando agora?' })).toBeVisible();
});
