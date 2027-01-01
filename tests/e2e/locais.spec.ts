import { expect, test, type Page } from './base';
import { abrirExercicio, ana, escolherPeso, esperaPeso, marcarItem, mudarReps, seguirDoDescanso, terminarTreino } from './jornada';

// R1b: vários locais. A Ana (persona fictícia) cadastra a "Academia" como 2º local, escolhe onde treina hoje,
// vê a troca com o motivo e registra a 1ª série no aparelho novo, com a calibração da carga.
// Com PRINTS=1, guarda as imagens do devlog e da página de diagnóstico em reports/ (pasta fora do git).

const print = async (page: Page, nome: string) => {
  if (process.env.PRINTS) await page.screenshot({ path: `reports/r1b-${nome}.png`, fullPage: false });
};

/** O lugar de hoje é uma linha discreta (01/01/2027); os outros lugares e as trocas abrem num toque. */
const linhaDoLocal = (page: Page) => page.locator('.onde-hoje > summary');
async function ondeHoje(page: Page) {
  await expect(linhaDoLocal(page)).toBeVisible();
  const lugares = page.getByRole('group', { name: 'Onde vou treinar hoje?', exact: true });
  if (!(await lugares.isVisible())) await linhaDoLocal(page).click();
  await expect(lugares).toBeVisible();
  return lugares;
}

test('cadastra o 2º local, escolhe onde treinar hoje, vê a troca explicada e calibra a carga no aparelho novo', async ({ page }) => {
  await ana(page);

  // 1. Meus locais: o 1º local tem o nome neutro.
  // lote 4 do redesign: o convite saiu do início; os locais ficam em Ajustes.
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Ajustes' }).click();
  await page.getByRole('link', { name: 'Meus locais' }).click();
  await expect(page.getByRole('heading', { name: 'Meus locais' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Locais' })).toContainText('Meu local');
  await page.getByRole('link', { name: 'Novo local' }).click();

  // 2. O 2º local: nome por toque e a mesma tela de equipamento (atalhos e foto incluídos).
  await expect(page.getByRole('heading', { name: 'Novo local' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Onde você treina?' })).toBeVisible();
  await page.getByRole('button', { name: 'Salvar local' }).click();
  await expect(page.getByText(/Dê um nome ao local/)).toBeVisible();
  await page.getByRole('group', { name: 'Nome do local' }).getByRole('button', { name: 'Academia', exact: true }).click();
  for (const item of ['Leg press', 'Cadeira flexora', 'Barra fixa', 'Banco reto']) await marcarItem(page, item);
  await page.getByRole('button', { name: 'Salvar local' }).click();
  await expect(page.getByRole('heading', { name: 'Meus locais' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Locais' })).toContainText('Academia');

  // 3. Onde vou treinar hoje: um toque; a prévia mostra cada troca com o motivo.
  // lote 5 do redesign: Locais tem a barra de baixo, com Ajustes aceso, e o voltar "Ajustes" no alto
  const nav = page.getByRole('navigation', { name: 'Seções' });
  await expect(nav.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('header.top').getByRole('link', { name: 'Ajustes', exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'Treino' }).click();
  const onde = await ondeHoje(page);
  await expect(onde.getByRole('button', { name: 'Meu local' })).toHaveAttribute('aria-pressed', 'true');
  await onde.getByRole('button', { name: 'Academia' }).click();
  await expect(onde.getByRole('button', { name: 'Academia' })).toHaveAttribute('aria-pressed', 'true');
  // Pacote 2 (15/11/2026): o exercício de agachar da Ana é o goblet (antes, o búlgaro); na Academia, sem halteres, ele
  // vira o leg press, com o mesmo motivo.
  // sessão de textos (16/11/2026): a lista das trocas fica a um toque (a lista do dia, logo abaixo, já mostra os exercícios)
  await expect(linhaDoLocal(page)).toContainText(/Academia, \d+ trocas?/);
  const trocas = page.getByRole('list', { name: 'Trocas em Academia' });
  await expect(trocas).toContainText('Aqui não tem halteres: agachamento goblet com calcanhar elevado → leg press.');
  await onde.scrollIntoViewIfNeeded();
  await print(page, 'escolha-do-local');

  // 4. No treino: a troca com o motivo e a calibração na 1ª série.
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A em Academia' }).click();
  await expect(page.getByRole('heading', { name: 'Leg press' })).toBeVisible();
  await expect(page.getByText('Aqui não tem halteres: agachamento goblet com calcanhar elevado → leg press.')).toBeVisible();
  await expect(page.getByText('1ª vez: comece leve.')).toBeVisible();
  // sessão de textos (16/11/2026): o motivo da 1ª vez não fica mais a um toque na tela do treino (está em "Entenda o
  // treino"); a regra da calibração num aparelho novo continua conferida em tests/unit/calibracao.test.ts
  await print(page, 'troca-explicada');

  // 22/11/2026: a tela mostra o total das anilhas (os dois lados); a estante anda de par em par da menor anilha (2 + 2 kg)
  await escolherPeso(page, '16');
  await esperaPeso(page, '16');
  await mudarReps(page, 12);
  await page.getByRole('button', { name: 'Fiz a série' }).click();
  await page.getByRole('radio', { name: '4 ou mais' }).check();
  await seguirDoDescanso(page).click();

  // 16 kg de anilhas (8 por lado) × 20 com 4+ de reserva, na faixa 8–15 com RIR 3–4: leve demais → 2 passos do menor par (2 kg).
  await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('16 kg de anilhas × 20 · sobrando 4+ · acertando o peso');
  await expect(page.getByText('Ficou leve: na próxima série, 24 kg de anilhas.')).toBeVisible();
  await esperaPeso(page, '24');
  await print(page, 'calibracao');

  // 5. O local fica lembrado para a próxima vez, e a escolha continua visível.
  await terminarTreino(page);
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await expect((await ondeHoje(page)).getByRole('button', { name: 'Academia' })).toHaveAttribute('aria-pressed', 'true');
  await expect((await ondeHoje(page)).getByRole('button', { name: 'Meu local' })).toBeVisible();
});

test('"prefiro este" nas alternativas: um toque marca, outro desfaz, e o programa oferece a versão nova', async ({ page }) => {
  await ana(page);
  // O 1º exercício do Corpo todo A: o goblet desde o pacote 2 (15/11/2026); antes, o búlgaro. O 1º botão é o do próprio
  // exercício; o 2º é o de um equivalente (hoje, o agachamento com 2 halteres ao lado do corpo).
  const cartao = await abrirExercicio(page, /Agachamento goblet com calcanhar elevado/);
  const prefiro = cartao.getByRole('button', { name: /^Prefiro / }).nth(1);
  const nome = (await prefiro.innerText()).replace(/^Prefiro /, '');
  await prefiro.click();
  await expect(cartao.getByRole('button', { name: `Você prefere ${nome} · desfazer` })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Versão nova do programa.')).toBeVisible();
  await cartao.getByRole('button', { name: `Você prefere ${nome} · desfazer` }).click();
  await expect(cartao.getByRole('button', { name: `Prefiro ${nome}` })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);
});

// 01/01/2027 (docs/revisoes/duas-academias): alternar entre dois lugares sem recomeçar, à vista no cadastro e no treino.
test('pela tela do treino: cadastra a academia em poucos toques, ela vira a base, e dá para ir e voltar', async ({ page }) => {
  await ana(page);
  await page.getByRole('link', { name: 'Treinar em outro lugar' }).click();
  await expect(page.getByRole('heading', { name: 'Novo local' })).toBeVisible();
  // o toque no lugar sugere o nome, e o nome acompanha o lugar; o 1º lugar também ganha um
  await page.getByRole('button', { name: 'Condomínio com multifuncional' }).click();
  await expect(page.getByRole('textbox', { name: 'Nome do local' })).toHaveValue('Prédio');
  await page.getByRole('button', { name: 'Academia completa' }).click();
  await expect(page.getByRole('textbox', { name: 'Nome do local' })).toHaveValue('Academia');
  const primeiro = page.getByRole('textbox', { name: 'E o lugar que você já cadastrou?' });
  await primeiro.fill('academia');
  await page.getByRole('button', { name: 'Salvar local' }).click();
  await expect(page.getByText('Os dois lugares estão com o mesmo nome.')).toBeVisible();
  await primeiro.fill('Prédio');
  await page.getByRole('button', { name: 'Salvar local' }).click();

  const folha = page.getByRole('dialog', { name: 'Montar o treino pela Academia?' });
  await expect(folha).toContainText('A Academia tem mais opções que o Prédio.');
  await expect(folha.getByRole('button', { name: 'Agora não' })).toBeVisible();
  await print(page, 'base');
  await folha.getByRole('button', { name: 'Montar pela Academia' }).click();

  const onde = await ondeHoje(page);
  await expect(onde.getByRole('button', { name: 'Academia' })).toHaveAttribute('aria-pressed', 'true');
  await expect(linhaDoLocal(page)).not.toContainText('troca');
  await onde.getByRole('button', { name: 'Prédio' }).click();
  await expect(linhaDoLocal(page)).toContainText(/Prédio, \d+ trocas?/);
  await print(page, 'predio');
  await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);
  // o "voltar" não traz o formulário do local que já foi salvo
  await page.goBack();
  await expect(page).not.toHaveURL(/locais/);
  await page.goForward();

  // trocar a base de volta, em Meus locais: muda na hora, e o app volta a sugerir a mais completa
  await (await ondeHoje(page)).getByRole('link', { name: 'Meus locais' }).click();
  await expect(page.getByRole('list', { name: 'Locais' })).toContainText('o treino é montado por aqui');
  await page.getByRole('button', { name: 'Montar o treino pelo Prédio' }).click();
  await expect(page.getByText('Pronto: o treino agora é montado pelo Prédio.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Montar o treino pela Academia?' })).toBeVisible();
});

test('no cadastro: quem treina em mais um lugar já sai com os dois', async ({ page }) => {
  await ana(page, {
    equipamentoExtra: async (p) => {
      await p.getByLabel('Sim, em mais um').check();
      await expect(p.getByRole('button', { name: 'Gerar meu programa' })).toHaveCount(0);
      await p.getByRole('button', { name: 'Continuar' }).click();
      await expect(p.getByRole('heading', { name: 'Qual é o outro lugar?' })).toBeVisible();
      await p.getByRole('button', { name: 'Academia completa' }).click();
      await p.getByRole('button', { name: 'Salvar local' }).click();
      await p.getByRole('dialog').getByRole('button', { name: 'Agora não' }).click();
      await expect(p.getByRole('heading', { name: 'Seu treino está pronto' })).toBeVisible();
      // volta ao passo do equipamento, para a jornada seguir: com dois lugares, a pergunta não se repete
      await p.goto('/comecar/inventario');
      await expect(p.getByText('Você treina em mais algum lugar?')).toHaveCount(0);
    },
  });
  await expect((await ondeHoje(page)).getByRole('button', { name: 'Academia' })).toBeVisible();
});

test('com um treino aberto, a base nova espera, e as telas dizem isso', async ({ page }) => {
  await ana(page);
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await expect(page).toHaveURL(/treino/);
  await page.goto('/locais/novo');
  await page.getByRole('button', { name: 'Academia completa' }).click();
  await page.getByRole('button', { name: 'Salvar local' }).click();
  const folha = page.getByRole('dialog', { name: 'Montar o treino pela Academia?' });
  await expect(folha).toContainText('Há um treino aberto: a mudança vale depois dele');
  await folha.getByRole('button', { name: 'Montar pela Academia' }).click();
  await expect(page.getByRole('list', { name: 'Locais' })).toContainText('o treino vai ser montado por aqui');
});
