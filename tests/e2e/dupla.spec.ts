import { comHistorico, type SessaoFeita } from './apoio/historico';
import { expect, test, type Page } from './base';
import { criterios, semPassarDaMargem } from './criterios';
import { ana, folhaPronta, maisOpcoes, proximoExercicio } from './jornada';

// A dupla conduzida (tempo.superserie; docs/revisoes/dupla-conduzida, aprovada pelo Gustavo em 31/12/2026) na tela. A Ana é
// fictícia: na 4ª semana, o Corpo todo A abre com a dupla agachamento goblet (4 séries) e supino reto (2 séries), e segue
// com a ponte e a remada.
test.use({ timezoneId: 'America/Sao_Paulo' });
const GOBLET = 'Agachamento goblet com calcanhar elevado';
const SUPINO = 'Supino reto com halteres';
const semanas = (dia: number): SessaoFeita[] => ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02'].map((d, i) => ({ dia, quando: `${d}T13:00:00.000Z`, semana: i + 1 }));

const print = async (page: Page, nome: string) => {
  if (process.env.PRINTS) await page.screenshot({ path: `reports/dupla-${nome}.png` });
};
const agora = (page: Page, nome: string) => expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
const descansando = (page: Page) => page.getByRole('region', { name: 'Descanso' });
async function serie(page: Page) {
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: 'Série feita' }).click();
}
/** Os exercícios que o último treino guardado tem como encerrados por segurança (o aberto, se há um). */
const encerrados = (page: Page) =>
  page.evaluate(async () => {
    type S = { exercicios: { exId: string; interrompido?: boolean }[] };
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open('keyval-store');
      r.onsuccess = () => ok(r.result);
    });
    const e = await new Promise<{ sessaoAtual?: S; historico: S[] }>((ok) => {
      const r = db.transaction('keyval').objectStore('keyval').get('estado');
      r.onsuccess = () => ok(r.result);
    });
    return (e.sessaoAtual ?? e.historico.at(-1)!).exercicios.filter((x) => x.interrompido).map((x) => x.exId);
  });
async function comecar(page: Page, historico: SessaoFeita[]) {
  await page.clock.setFixedTime(new Date('2026-11-05T15:00:00.000Z'));
  await ana(page);
  await comHistorico(page, historico);
  await page.goto('/programa');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  if (process.env.PRINTS) await page.locator('.cartoes-ex').evaluate((e) => e.scrollIntoView());
  await print(page, 'lista');
  await page.getByRole('button', { name: 'Começar o treino Corpo todo A' }).click();
  await agora(page, GOBLET);
}

test('faz um, faz o outro e só então descansa; a série que sobra vai sozinha', async ({ page }) => {
  await comecar(page, semanas(0));
  await expect(page.getByText('Rodada 1 de 2')).toBeVisible();
  await expect(page.getByRole('button', { name: `Depois ${SUPINO}` })).toBeVisible();
  await expect(page.getByText(/^Aqueça os dois: /)).toBeVisible();
  await expect(page.locator('.onde-treino')).toContainText('1 e 2 de 6');
  await print(page, '1');
  await serie(page);

  // sem descanso: o outro já está na tela
  await agora(page, SUPINO);
  await expect(descansando(page)).toHaveCount(0);
  await expect(page.getByText('Série 1 salva')).toBeVisible();
  await expect(page.getByRole('button', { name: `Feito ${GOBLET}` })).toBeVisible();
  await print(page, '2');
  await serie(page);

  await expect(descansando(page)).toBeVisible();
  await expect(descansando(page).getByText('rodada 2 de 2')).toBeVisible();
  await expect(descansando(page).getByText('Depois, supino reto com halteres')).toBeVisible();
  await print(page, '3');
  // um toque registra a próxima do 1º, e a vez passa ao 2º, sem descanso
  await page.getByRole('button', { name: 'Série 2 feita' }).click();
  await agora(page, SUPINO);
  await expect(descansando(page)).toHaveCount(0);
  await serie(page);

  // só faltam 2 séries do goblet
  await expect(descansando(page).getByText('série 3 de 4')).toBeVisible();
  await page.getByRole('button', { name: 'Pular' }).click();
  await agora(page, GOBLET);
  await expect(page.getByRole('button', { name: `Terminou ${SUPINO}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fazer separado' })).toHaveCount(0);
  await print(page, '4');
  await serie(page);
  await page.getByRole('button', { name: 'Série 4 feita' }).click();
  // a dupla acabou: a seguir vem o exercício depois dela, e não o supino de novo
  await expect(descansando(page).getByText(/exercícios 3 e 4 de 6/)).toBeVisible();
  await page.getByRole('button', { name: 'Próximo exercício' }).click();
  await agora(page, 'Ponte de glúteo com halter');
  await expect(page.locator('.onde-treino')).toContainText('3 e 4 de 6');
});

test('"Fazer separado" termina um e depois o outro, com o descanso em cada série; e tem volta', async ({ page }) => {
  await comecar(page, semanas(0));
  await page.getByRole('button', { name: 'Fazer separado' }).click();
  await agora(page, GOBLET);
  await expect(page.getByText('Série 1 de 4')).toBeVisible();
  await page.getByRole('button', { name: 'Fazer em dupla' }).click();
  await expect(page.getByText('Rodada 1 de 2')).toBeVisible();
  await page.getByRole('button', { name: 'Fazer separado' }).click();
  await serie(page);
  await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
  // vale depois de recarregar, neste treino
  await page.reload();
  await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
  for (const n of [2, 3, 4]) await page.getByRole('button', { name: `Série ${n} feita` }).click();
  await page.getByRole('button', { name: 'Próximo exercício' }).click();
  await agora(page, SUPINO);
  await expect(page.getByText('Série 1 de 2')).toBeVisible();
});

test('pular um: o outro segue sozinho; voltar ao pulado refaz a dupla', async ({ page }) => {
  await comecar(page, semanas(0));
  await proximoExercicio(page);
  await agora(page, SUPINO);
  await expect(page.getByText('Série 1 de 2')).toBeVisible();
  await serie(page);
  await expect(descansando(page).getByText('série 2 de 2')).toBeVisible();
  await (await maisOpcoes(page)).getByRole('button', { name: 'Anterior' }).click();
  await agora(page, GOBLET);
  await expect(page.getByText('Rodada 1 de 2')).toBeVisible();
});

// Achados da revisão independente (31/12/2026)
test('fora da ordem, "Desfazer a última série" tira a que foi mesmo a última, e diz de qual é', async ({ page }) => {
  await comecar(page, semanas(0));
  await page.getByRole('button', { name: `Depois ${SUPINO}` }).click();
  await agora(page, SUPINO);
  await serie(page);
  await agora(page, GOBLET);
  await serie(page);
  // a segunda rodada também fora da ordem, e a página recarregada: a ordem continua valendo
  await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('button', { name: `Depois ${SUPINO}` }).click();
  await serie(page);
  await agora(page, GOBLET);
  await page.reload();
  // apagar uma do meio (a 1ª do supino) não muda qual foi a última
  await page.getByRole('button', { name: `Terminou ${SUPINO}` }).click();
  await page.getByRole('button', { name: 'Corrigir a 1ª série' }).click();
  await page.getByRole('button', { name: 'Apagar esta série' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Apagar/ }).click();
  for (const nome of [SUPINO, GOBLET]) await (await maisOpcoes(page)).getByRole('button', { name: `Desfazer a última série: ${nome.toLowerCase()}` }).click();
  await expect((await maisOpcoes(page)).getByRole('button', { name: /^Desfazer/ })).toHaveCount(0);
});

test('largar a dupla no meio da rodada volta ao que já começou, com o descanso dele; e o pulado vale depois de recarregar', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await agora(page, SUPINO);
  await page.getByRole('button', { name: 'Fazer separado' }).click();
  await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
  await page.getByRole('button', { name: 'Pular' }).click();
  await agora(page, GOBLET);
  await page.getByRole('button', { name: 'Fazer em dupla' }).click();
  await page.getByRole('button', { name: `Depois ${SUPINO}` }).click();
  await proximoExercicio(page);
  // o descanso já foi feito: não volta
  await agora(page, GOBLET);
  await expect(descansando(page)).toHaveCount(0);
  await page.reload();
  await agora(page, GOBLET);
  await expect(page.getByText('Série 2 de 4')).toBeVisible();
});

test('pular o 2º na vez dele: o 1º descansa antes da próxima série', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await agora(page, SUPINO);
  // vale também depois de "Desfazer" a série que fechou a rodada e de recarregar
  await serie(page);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await agora(page, SUPINO);
  await page.reload();
  await agora(page, SUPINO);
  await proximoExercicio(page);
  await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
});

test('apagar a série tira também o descanso dela', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await agora(page, SUPINO);
  await page.getByRole('button', { name: `Feito ${GOBLET}` }).click();
  await page.getByRole('button', { name: 'Corrigir a 1ª série' }).click();
  await page.getByRole('button', { name: 'Apagar esta série' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Apagar/ }).click();
  await page.getByRole('button', { name: 'Fazer separado' }).click();
  await expect(page.getByText('Série 1 de 4')).toBeVisible();
  await expect(descansando(page)).toHaveCount(0);
});

test('quem larga a dupla depois da própria série também descansa', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await agora(page, SUPINO);
  await page.getByRole('button', { name: `Feito ${GOBLET}` }).click();
  await page.getByRole('button', { name: 'Fazer separado' }).click();
  await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
  // a carga já escolhida continua valendo: a série sai com um toque
  await page.getByRole('button', { name: 'Série 2 feita' }).click();
  await expect(descansando(page).getByText('série 3 de 4')).toBeVisible();
});

test('quem já descansou não ganha outro descanso ao olhar o exercício pulado', async ({ page }) => {
  await comecar(page, semanas(0));
  await proximoExercicio(page);
  await agora(page, SUPINO);
  await serie(page);
  await page.getByRole('button', { name: 'Série 2 feita' }).click();
  await page.getByRole('button', { name: 'Pular' }).click();
  // com o supino completo, "Pular" já leva ao próximo (31/12/2026): são dois passos de volta até o goblet
  await agora(page, 'Ponte de glúteo com halter');
  await (await maisOpcoes(page)).getByRole('button', { name: 'Anterior' }).click();
  await agora(page, SUPINO);
  await (await maisOpcoes(page)).getByRole('button', { name: 'Anterior' }).click();
  await agora(page, GOBLET);
  await proximoExercicio(page);
  await agora(page, 'Ponte de glúteo com halter');
  await expect(descansando(page)).toHaveCount(0);
});

test('trocar o exercício tira o "Desfazer" da série salva, que apontaria para outro', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await agora(page, SUPINO);
  await expect(page.getByRole('button', { name: 'Desfazer', exact: true })).toBeVisible();
  await (await maisOpcoes(page)).getByRole('button', { name: 'Trocar exercício' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Flexão/ }).first().click();
  await expect(page.getByRole('button', { name: 'Desfazer', exact: true })).toHaveCount(0);
});

test('na 1ª vez num dos dois, um de cada vez', async ({ page }) => {
  await comecar(page, semanas(1));
  await page.getByRole('button', { name: 'Entendi' }).click({ timeout: 2000 }).catch(() => {});
  await expect(page.getByText('Hoje, um de cada vez. A dupla começa na próxima.')).toBeVisible();
  await expect(page.getByText('Série 1 de 4')).toBeVisible();
  await page.getByLabel('Carga', { exact: true }).selectOption('10');
  await serie(page);
  await expect(descansando(page)).toBeVisible();
});

test('"Desfazer" devolve a vez, e o treino reaberto no meio da rodada abre no que falta', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await agora(page, SUPINO);
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await agora(page, GOBLET);
  await serie(page);
  await agora(page, SUPINO);
  // sem a lembrança do exercício aberto (apagada do aparelho), a vez sai das séries feitas
  await page.evaluate(() => localStorage.removeItem('treino-mvp:exercicio-aberto'));
  await page.goto('/treino');
  await agora(page, SUPINO);
  await serie(page);
  // "Desfazer a última série" tira a do supino, que foi a última, e não a do goblet, que é o exercício da vez
  await (await maisOpcoes(page)).getByRole('button', { name: 'Desfazer a última série' }).click();
  await page.getByRole('button', { name: /^Descanso/ }).or(page.getByRole('button', { name: 'Pular' })).first().click();
  await agora(page, SUPINO);
  await expect(page.getByText('Rodada 1 de 2')).toBeVisible();
});

test('um toque duplo em "Série feita" não registra a série do outro', async ({ page }) => {
  await comecar(page, semanas(0));
  await serie(page);
  await serie(page);
  await page.getByRole('button', { name: 'Pular' }).click();
  await agora(page, GOBLET);
  await page.getByRole('radio', { name: '2', exact: true }).check();
  await page.getByRole('button', { name: 'Série feita' }).dblclick();
  await agora(page, SUPINO);
  await expect(descansando(page)).toHaveCount(0);
  await expect(page.getByText('Rodada 2 de 2')).toBeVisible();
});

test.describe('"Senti algo" na dupla', () => {
  const sentir = async (page: Page, o: string) => {
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: o, exact: true }).click();
  };
  const qual = (page: Page) => page.getByRole('dialog', { name: 'Em qual dos dois?' });

  test('dor do 1º, sentida já no 2º: encerra o 1º, e o 2º segue sozinho', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await agora(page, SUPINO);
    await sentir(page, '7');
    await folhaPronta(page);
    await print(page, 'qual');
    await qual(page).getByRole('button', { name: GOBLET }).click();
    const troca = page.getByRole('dialog', { name: 'Trocar só neste treino por:' });
    await expect(troca.getByRole('alert')).toContainText(`${GOBLET}: `);
    await expect(troca.getByRole('alert')).toContainText('Nota 7 guardada na série 1.');
    await page.keyboard.press('Escape');
    await agora(page, GOBLET);
    await expect(page.getByText('Exercício encerrado.')).toBeVisible();
    await page.getByRole('button', { name: 'Próximo exercício' }).click();
    await agora(page, SUPINO);
    await expect(page.getByText('Série 1 de 2')).toBeVisible();
  });

  // Achados da revisão independente da entrega de segurança (31/12/2026).
  test('a dor antes da 1ª série baixa a carga uma vez só, e a resposta do outro não esconde a orientação', async ({ page }) => {
    await comecar(page, semanas(0));
    const carga = page.getByLabel('Carga', { exact: true });
    await expect(carga).toHaveValue('10');
    await sentir(page, '4');
    await folhaPronta(page);
    await qual(page).getByRole('button', { name: GOBLET }).click();
    await expect(carga).toHaveValue('8');
    await serie(page);
    await agora(page, SUPINO);
    await sentir(page, '0');
    await expect(page.getByRole('alert')).toContainText([`${SUPINO}: Pode seguir.`]);
    await serie(page);
    await page.getByRole('button', { name: 'Pular' }).click();
    await agora(page, GOBLET);
    await expect(carga).toHaveValue('8');
    await expect(page.getByRole('alert').filter({ hasText: `${GOBLET}: Reduza a carga` })).toBeVisible();
  });

  // Achado grave da revisão de "o treino não tropeça" (01/01/2027): a série preenchida do outro guardava o peso de antes da dor.
  test('a dor do outro baixa a carga que ele já tinha preenchida', async ({ page }) => {
    await comecar(page, semanas(0));
    const carga = page.getByLabel('Carga', { exact: true });
    await serie(page);
    await agora(page, SUPINO);
    await serie(page);
    await page.getByRole('button', { name: 'Pular' }).click();
    await agora(page, GOBLET);
    await expect(carga).toHaveValue('10');
    await serie(page);
    await agora(page, SUPINO);
    await sentir(page, '4');
    await folhaPronta(page);
    await qual(page).getByRole('button', { name: GOBLET }).click();
    await serie(page);
    await page.getByRole('button', { name: 'Pular' }).click();
    await agora(page, GOBLET);
    await expect(carga).toHaveValue('8');
  });

  test('dor leve do outro: a orientação diz de qual é e continua à vista ao trocar de lado', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await sentir(page, '4');
    await qual(page).getByRole('button', { name: GOBLET }).click();
    await agora(page, SUPINO);
    await expect(page.getByRole('alert')).toContainText(`${GOBLET}: `);
    await page.getByRole('button', { name: `Feito ${GOBLET}` }).click();
    await agora(page, GOBLET);
    await expect(page.getByRole('alert')).toContainText(`${GOBLET}: `);
    await expect(page.getByRole('button', { name: 'Corrigir a 1ª série' })).toContainText('dor 4');
  });

  test('quem fecha sem responder tem a dor anotada nos dois', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await sentir(page, '7');
    await expect(qual(page)).toBeVisible();
    await page.keyboard.press('Escape');
    // com os dois encerrados, a alternativa é oferecida para um e depois para o outro
    const doSupino = page.getByRole('dialog', { name: `Trocar ${SUPINO.toLowerCase()} por:` });
    await expect(doSupino.getByRole('alert')).toContainText(`${SUPINO}: `);
    await expect(doSupino.getByRole('alert')).toContainText(`${GOBLET}: `);
    await doSupino.getByRole('button', { name: /Flexão/ }).first().click();
    const doGoblet = page.getByRole('dialog', { name: `Trocar ${GOBLET.toLowerCase()} por:` });
    await expect(doGoblet.getByRole('alert')).toContainText(`${GOBLET}: `);
    await page.keyboard.press('Escape');
    await agora(page, GOBLET);
    await expect(page.getByText('Exercício encerrado.')).toBeVisible();
    // a alternativa do supino é o que vem a seguir, e não o exercício depois da dupla
    await page.getByRole('button', { name: 'Próximo exercício' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /Flexão/ })).toBeVisible();
  });

  // Achado grave da revisão independente (31/12/2026): a dor só era guardada na resposta.
  for (const [oQue, sair] of [
    ['voltar do aparelho', (page: Page) => page.goBack()],
    ['recarregar', (page: Page) => page.reload()],
  ] as const)
    test(`quem sai com a pergunta aberta (${oQue}) não perde o sintoma: ele fica nos dois`, async ({ page }) => {
      await comecar(page, semanas(0));
      await serie(page);
      await sentir(page, 'Estalo com dor');
      await expect(qual(page)).toBeVisible();
      await sair(page);
      await page.goto('/treino');
      await agora(page, SUPINO);
      await expect(page.getByText('Exercício encerrado.')).toBeVisible();
      await (await maisOpcoes(page)).getByRole('button', { name: 'Anterior' }).click();
      await agora(page, GOBLET);
      await expect(page.getByText('Exercício encerrado.')).toBeVisible();
    });

  test('sinal que encerra só o exercício também pergunta, e a resposta poupa o outro', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await sentir(page, 'Estalo com dor');
    await qual(page).getByRole('button', { name: SUPINO }).click();
    await page.keyboard.press('Escape');
    await agora(page, SUPINO);
    await expect(page.getByText('Exercício encerrado.')).toBeVisible();
    // o goblet acabou de fazer a série dele: o descanso vem antes da próxima
    await page.getByRole('button', { name: 'Próximo exercício' }).click();
    await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
    await page.getByRole('button', { name: 'Pular' }).click();
    await agora(page, GOBLET);
  });

  test('um toque duplo no sintoma não responde a pergunta', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await sentir(page, 'Formigamento ou dormência');
    const botao = qual(page).getByRole('button', { name: GOBLET });
    await expect(botao).toBeDisabled();
    // o 2º toque, em cima do botão que acabou de aparecer
    const caixa = (await botao.boundingBox())!;
    await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await expect(qual(page).getByRole('button', { name: GOBLET })).toBeEnabled();
    await expect(qual(page)).toBeVisible();
  });

  test('dor num dos dois durante o descanso: o outro continua com o descanso que faltava', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await agora(page, SUPINO);
    await serie(page);
    await sentir(page, 'Estalo com dor');
    await qual(page).getByRole('button', { name: SUPINO }).click();
    await page.keyboard.press('Escape');
    await agora(page, SUPINO);
    await expect(descansando(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Próximo exercício' }).click();
    await expect(descansando(page).getByText('série 2 de 4')).toBeVisible();
  });

  test('sair com a pergunta aberta no meio do descanso para o relógio, e a tela diz que encerrou', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await agora(page, SUPINO);
    await serie(page);
    await expect(descansando(page)).toBeVisible();
    await sentir(page, 'Estalo com dor');
    await expect(qual(page)).toBeVisible();
    await page.reload();
    await expect(page.getByText('Exercício encerrado.')).toBeVisible();
    await expect(descansando(page)).toHaveCount(0);
  });

  test('os dois encerrados com o 1º aberto: a 2ª troca é a do outro, e não a da alternativa', async ({ page }) => {
    await comecar(page, semanas(0));
    await sentir(page, '7');
    await expect(qual(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: `Trocar ${GOBLET.toLowerCase()} por:` }).locator('.opcao-ajuste').first().click();
    await expect(page.getByRole('dialog', { name: `Trocar ${SUPINO.toLowerCase()} por:` })).toBeVisible();
  });

  test('com a pergunta aberta, "Senti algo" continua ao alcance, e a dor no peito encerra o treino', async ({ page }) => {
    await comecar(page, semanas(0));
    await sentir(page, '7');
    await expect(qual(page)).toBeVisible();
    // sem outra resposta, a 1ª dor vale para os dois
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await expect(page.getByRole('region', { name: 'Senti algo' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Exercício encerrado.')).toBeVisible();
    expect(await encerrados(page)).toEqual(['goblet', 'supino-reto']);
    await sentir(page, 'Tontura, dor no peito, falta de ar ou coração irregular');
    await expect(page).toHaveURL(/\/treino\/fim/);
  });

  test('dormência entre as pernas encerra os dois, e "Toquei sem querer" reabre os dois', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await sentir(page, 'Dormência entre as pernas ou descontrole da urina ou das fezes');
    await expect(page).toHaveURL(/\/treino\/fim/);
    expect(await encerrados(page)).toEqual(['goblet', 'supino-reto']);
    await page.getByRole('button', { name: 'Toquei sem querer. Voltar ao treino' }).click();
    await agora(page, SUPINO);
    await expect(page.getByText('Rodada 1 de 2')).toBeVisible();
    expect(await encerrados(page)).toEqual([]);
  });

  test('o que encerra o treino encerra com um toque, sem pergunta', async ({ page }) => {
    await comecar(page, semanas(0));
    await serie(page);
    await sentir(page, 'Tontura, dor no peito, falta de ar ou coração irregular');
    await expect(page).toHaveURL(/\/treino\/fim/);
    await expect(qual(page)).toHaveCount(0);
  });
});

test('a última série do treino, salva pela tela do descanso, não deixa um descanso sem nada a seguir', async ({ page }) => {
  await comecar(page, semanas(0));
  // os outros já feitos: desde 31/12/2026, o que ficou para trás é anunciado no fim da lista (nao-tropeca.spec.ts)
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open('keyval-store');
      r.onsuccess = () => ok(r.result);
    });
    const transacao = db.transaction('keyval', 'readwrite');
    const loja = transacao.objectStore('keyval');
    await new Promise<void>((ok) => {
      transacao.oncomplete = () => ok();
      const r = loja.get('estado');
      r.onsuccess = () => {
        const e = r.result as { sessaoAtual: { exercicios: { series: unknown[] }[] } };
        e.sessaoAtual.exercicios.slice(0, -1).forEach((x) => (x.series = Array.from({ length: 6 }, () => ({ carga: { tipo: 'kg', kg: 8 }, reps: 10, rir: 2 }))));
        loja.put(e, 'estado');
      };
    });
    db.close();
  });
  await page.reload();
  for (let k = 0; k < 5 && !(await page.locator('.onde-treino').innerText()).includes('6 de 6'); k++) await (await maisOpcoes(page)).getByRole('button', { name: 'Próximo', exact: true }).click();
  await expect(page.locator('.onde-treino')).toContainText('6 de 6');
  await serie(page);
  const total = Number((await descansando(page).getByText(/(série|rodada) 2 de \d/).innerText()).at(-1));
  for (let n = 2; n <= total; n++) await page.getByRole('button', { name: `Série ${n} feita` }).click();
  await expect(descansando(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Terminar treino' })).toBeVisible();
});

test('a lista do programa junta os dois da dupla', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-05T15:00:00.000Z'));
  await ana(page);
  // nas 2 primeiras semanas do iniciante não há dupla
  await expect(page.getByText('Dupla · faça os dois e descanse')).toHaveCount(0);
  await comHistorico(page, semanas(0));
  await page.goto('/programa');
  await page.getByRole('tab', { name: 'Corpo todo A', exact: true }).click();
  await expect(page.getByText('Dupla · faça os dois e descanse').first()).toBeVisible();
  await page.getByRole('button', { name: new RegExp(SUPINO) }).click();
  await expect(page.getByRole('dialog', { name: SUPINO })).toContainText(`Dupla com ${GOBLET.toLowerCase()}`);
});

// Medido em 31/12/2026: com os dois nomes na tela, o botão saía dela em celular baixo e na série que sobra.
test('"Série feita" fica à vista em toda a dupla, em quatro alturas de celular', async ({ page }) => {
  await comecar(page, semanas(0));
  const botao = page.getByRole('button', { name: 'Série feita' });
  const cabe = async (onde: string) => {
    for (const [width, height] of [[390, 844], [390, 664], [360, 740], [360, 640]] as const) {
      await page.setViewportSize({ width, height });
      await expect(botao, `${onde}, ${width} × ${height}`).toBeInViewport({ ratio: 1 });
    }
  };
  // as 2 rodadas e as 2 séries que sobram do goblet
  for (const [n, nome] of [GOBLET, SUPINO, GOBLET, SUPINO, GOBLET, GOBLET].entries()) {
    await agora(page, nome);
    await cabe(`série ${n + 1}`);
    await serie(page);
    const pular = page.getByRole('button', { name: 'Pular' });
    if (n !== 0 && n !== 2) await pular.click();
  }
});

for (const c of [
  { nome: 'claro', w: 412, h: 839 },
  { nome: 'escuro', w: 412, h: 839, escuro: true },
  { nome: 'baixo', w: 360, h: 640 },
  { nome: 'estreito', w: 320, h: 640 },
  { nome: 'zoom200', w: 206, h: 420 },
])
  test(`os critérios de tela na dupla: ${c.nome}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: c.w, height: c.h });
    await page.emulateMedia({ colorScheme: c.escuro ? 'dark' : 'light' });
    await comecar(page, semanas(0));
    await criterios(page);
    await serie(page);
    await agora(page, SUPINO);
    await criterios(page);
    if (c.nome === 'zoom200') await semPassarDaMargem(page);
    else if (c.nome !== 'estreito') await expect(page.getByRole('button', { name: 'Série feita' })).toBeInViewport({ ratio: 1 });
    await print(page, `criterios-${c.nome}`);
    await serie(page);
    await criterios(page);
  });
