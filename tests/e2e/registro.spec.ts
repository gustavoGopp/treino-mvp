import { expect, test, type Page } from './base';
import { execFileSync } from 'node:child_process';
import type { Estado } from '../../src/storage/esquema';
import { ana, lerAntesDeTocar, maisOpcoes, porQueDaSugestao } from './jornada';

// R5a, o registro que não engana (seguranca.dor.escala; registro.treino-feito), nas 6 personas fictícias. O estado de
// cada uma é gravado direto no aparelho (IndexedDB), com o cadastro feito e o programa do gerador, sem histórico
// (apoio/estados-personas.ts, rodado pelo vite-node: o Playwright não lê o JSON da biblioteca).
const NOMES = ['bruno', 'ana', 'diego', 'carla', 'elisa', 'fabio'] as const;
let ESTADOS: Record<string, Estado>;
test.beforeAll(() => {
  ESTADOS ??= JSON.parse(execFileSync('npx', ['vite-node', 'tests/e2e/apoio/estados-personas.ts'], { encoding: 'utf8' }));
});
const estadoDaPersona = (nome: string) => ESTADOS[nome]!;

async function semear(page: Page, estado: Estado) {
  await page.goto('/termos');
  await page.evaluate(async (e) => {
    const db = await new Promise<IDBDatabase>((ok, erro) => {
      const r = indexedDB.open('keyval-store');
      r.onupgradeneeded = () => r.result.createObjectStore('keyval');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
    await new Promise<void>((ok) => {
      const r = db.transaction('keyval', 'readwrite').objectStore('keyval').put(e, 'estado');
      // espera a transação fechar, não só o pedido: navegar antes disso podia perder a gravação (falha vista no GitHub em 22/11/2026)
      r.transaction!.oncomplete = () => ok();
    });
  }, estado);
  await page.goto('/programa');
}

/** O nome do 1º dia, pelo botão "Começar o treino …" (o próximo da rotação vem selecionado). */
async function comecar(page: Page): Promise<string> {
  const botao = page.getByRole('button', { name: /^Começar o treino / });
  await expect(botao).toBeVisible();
  const dia = (await botao.innerText()).replace(/^Começar o treino\s*/, '').trim();
  await botao.click();
  await expect(page).toHaveURL(/\/treino$/);
  return dia;
}

/**
 * Registra 1 série do exercício aberto, com a carga que vier (ou a mais leve da lista, ou um degrau), RIR 2.
 * Com `acimaDaMaisLeve`, escolhe uma carga que tenha outra menor abaixo (a 3ª da lista, ou 3 toques em "Mais carga").
 * Devolve se existe uma carga menor que a registrada (no 1º degrau do peso do corpo e do elástico, não existe).
 */
async function umaSerie(page: Page, { acimaDaMaisLeve = false } = {}): Promise<boolean> {
  const registro = page.getByRole('region', { name: /^Série \d/ });
  await expect(registro).toBeVisible();
  let temMenor = false;
  const carga = page.getByLabel('Carga', { exact: true });
  const mais = page.getByRole('button', { name: 'Mais carga' });
  if ((await carga.count()) && (await carga.evaluate((e) => e.tagName === 'SELECT'))) {
    if (acimaDaMaisLeve) {
      await carga.selectOption({ index: 3 });
      temMenor = true;
    } else if (!(await carga.inputValue())) await carga.selectOption({ index: 1 });
  } else if (await mais.count()) {
    if ((await page.locator('.carga-valor').first().innerText()) === '—') await mais.click();
    if (acimaDaMaisLeve) {
      await mais.click();
      await mais.click();
      temMenor = true;
    }
  }
  const rir = registro.getByRole('radio', { name: '2', exact: true });
  if (!(await rir.isChecked())) await rir.check();
  await registro.getByRole('button', { name: /^Série feita/ }).click();
  const pular = page.getByRole('button', { name: 'Pular' });
  if (await pular.isVisible()) await pular.click();
  return temMenor;
}

for (const nome of NOMES) {
  test.describe(`${nome}: o registro que não engana`, () => {
    test('a nota de dor 4 fica na série guardada e reduz a carga da próxima vez', async ({ page }) => {
      await semear(page, estadoDaPersona(nome));
      await comecar(page);
      // Uma carga com outra menor abaixo, para a redução ter para onde ir (auditoria de 12/11/2026: com a carga mais
      // leve, o app passou a dizer que não há carga menor, em vez de mandar reduzir).
      const escolhidaAcima = await umaSerie(page, { acimaDaMaisLeve: true });
      await page.getByRole('button', { name: 'Senti algo' }).click();
      await page.getByRole('region', { name: 'Senti algo' }).getByRole('button', { name: '4', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('Nota 4 guardada na série 1.');
      // A orientação na hora e a sugestão da próxima vez dizem a mesma coisa. Onde o teste escolheu a carga (lista ou
      // "Mais carga"), há uma menor e o app manda reduzir; no degrau do peso do corpo, depende do degrau de partida.
      await expect(page.getByRole('alert')).toContainText(/Reduza a carga em 10–20%|Não há carga menor aqui/);
      const temMenor = /Reduza a carga/.test(await page.getByRole('alert').innerText());
      if (escolhidaAcima) expect(temMenor).toBe(true);
      await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 4');
      // A nota sobrevive a fechar o app (está no treino salvo, não só na tela).
      await page.reload();
      await expect(page.getByRole('list', { name: 'Séries feitas' })).toContainText('dor 4');
      await (await maisOpcoes(page)).getByRole('button', { name: 'Terminar o treino agora' }).click();
      await lerAntesDeTocar(page);
      await page.getByRole('dialog', { name: 'Terminar o treino agora?' }).getByRole('button', { name: 'Terminar o treino', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
      // "Para a próxima vez": o exercício com dor vem com "Ajustar" (dor de 3 a 5: reduzir), pela regra de dor.
      const linha = page.locator('.resumo-ex').first();
      await expect(linha).toContainText('Ajustar');
      // sessão de textos (16/11/2026): o motivo saiu do fim do treino e está em "Entenda o treino" → "Os exercícios"
      await expect(linha.getByRole('button', { name: 'por quê?' })).toHaveCount(0);
      const exercicio = (await linha.locator('b').first().innerText()).trim();
      const motivo = await porQueDaSugestao(page, exercicio);
      await expect(motivo).toContainText(temMenor ? 'Dor entre 3 e 5/10: reduza a carga' : 'Dor entre 3 e 5/10, e não há carga menor aqui');
    });

    test('"Começar" e "Terminar" sem série mantém o mesmo dia e oferece descartar', async ({ page }) => {
      await semear(page, estadoDaPersona(nome));
      const dia = await comecar(page);
      await (await maisOpcoes(page)).getByRole('button', { name: 'Terminar o treino agora' }).click();
      await lerAntesDeTocar(page);
      const confirma = page.getByRole('dialog', { name: 'Terminar o treino agora?' });
      await expect(confirma).toContainText('Nenhuma série registrada');
      await confirma.getByRole('button', { name: 'Descartar este treino' }).click();
      await expect(page).toHaveURL(/\/programa$/);
      await expect(page.getByRole('button', { name: `Começar o treino ${dia}` })).toBeVisible();
      // "Guardar mesmo assim": fica no histórico, mas não conta, e o dia continua o mesmo.
      await comecar(page);
      await (await maisOpcoes(page)).getByRole('button', { name: 'Terminar o treino agora' }).click();
      await lerAntesDeTocar(page);
      await page.getByRole('dialog', { name: 'Terminar o treino agora?' }).getByRole('button', { name: 'Guardar mesmo assim' }).click();
      await page.getByRole('link', { name: 'Voltar ao início' }).click();
      await expect(page.getByRole('button', { name: `Começar o treino ${dia}` })).toBeVisible();
    });
  });
}

test('apagar o último treino, com confirmação, volta a rotação ao dia dele', async ({ page }) => {
  await semear(page, estadoDaPersona('ana'));
  const dia = await comecar(page);
  await umaSerie(page);
  await (await maisOpcoes(page)).getByRole('button', { name: 'Terminar o treino agora' }).click();
  await lerAntesDeTocar(page);
  await page.getByRole('dialog', { name: 'Terminar o treino agora?' }).getByRole('button', { name: 'Terminar o treino', exact: true }).click();
  await page.getByRole('button', { name: 'Apagar este treino', exact: true }).click();
  // frontend novo (revisão de 13/11/2026): a confirmação é um grupo com nome (não um alerta de segurança)
  await expect(page.getByRole('group', { name: 'Apagar este treino?' })).toContainText(`o próximo treino volta a ser ${dia}`);
  await page.getByRole('button', { name: 'Apagar', exact: true }).click();
  await expect(page).toHaveURL(/\/programa$/);
  await expect(page.getByRole('button', { name: `Começar o treino ${dia}` })).toBeVisible();
});

// R5a, a checagem lateral (proximos-passos.md, 2.6): a faixa "Versão nova do programa" que a frente C e o
// redesign viram no Bruno e na Carla vinha do estado semeado sem passar pelo esquema do app (a ordem das chaves do
// inventário muda o `entradasHash`). Com o inventário lido pelo esquema, ela não aparece; e quem faz o cadastro pela tela
// também não a vê, nem depois de recarregar (o app relê tudo pelo esquema).
for (const nome of NOMES)
  test(`${nome}: o estado semeado pelo esquema do app não mostra "versão nova"`, async ({ page }) => {
    await semear(page, estadoDaPersona(nome));
    await expect(page.getByRole('button', { name: /^Começar o treino / })).toBeVisible();
    await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);
  });

// Sessão de textos (16/11/2026): com 4 ou 5 dias, as abas cortavam o nome do dia ("Supe", "Inferic", "Empu"); a persona
// dos outros testes tem 3 dias e não mostrava o defeito. Vale para as 6 personas: todo nome inteiro, toda aba na tela.
for (const nome of NOMES)
  test(`${nome}: as abas dos dias mostram o nome inteiro de cada dia, todas dentro da tela`, async ({ page }) => {
    await semear(page, estadoDaPersona(nome));
    const abas = page.getByRole('tab');
    await expect(abas.first()).toBeVisible();
    const cortadas = await abas.evaluateAll((els) =>
      els
        .filter((e) => {
          const aba = e.getBoundingClientRect();
          const texto = e.querySelector('b')!.getBoundingClientRect();
          return texto.right > aba.right + 0.5 || texto.left < aba.left - 0.5 || aba.right > window.innerWidth || aba.left < 0 || e.scrollWidth > e.clientWidth + 1;
        })
        .map((e) => e.textContent),
    );
    expect(cortadas, 'abas com o nome cortado ou fora da tela').toEqual([]);
  });

test('o cadastro pela tela não mostra "versão nova", nem depois de recarregar', async ({ page }) => {
  await ana(page);
  await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  await expect(page.getByText('Versão nova do programa.')).toHaveCount(0);
});

