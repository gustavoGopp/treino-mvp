import { botaoEntendi, expect, test, tocarEmEntendi, type Page } from './base';
import { criterios as osQuatro, semPassarDaMargem } from './criterios';
import { pararNoSupino, supinoDoDiaSeguinte } from './apoio/parada';
import { abrirExercicio, abrirGuiaCompleto, abrirTrocar, ana, detalhesDo, entenda, folhaPronta, listaDoTreino, marcarItem, pesoDaSerie, pesoSeFaltar, pronto, proximoExercicio, repsDaSerie, seguirDoDescanso, sobreOPrograma, terminarTreino, verAvisos, verOTreino } from './jornada';

// Redesign (06/11/2026), lote 1: os 4 critérios (toque de 44 px, contraste, texto cortado e foco coberto) em todas as
// telas, nos 7 cenários que o protótipo mediu (docs/revisoes/redesign/proposta.md, seção 13). Os cenários de 320 px,
// zoom de 200% e letra a 125% vêm da crítica independente (G4 e a WCAG 1.4.10: o conteúdo cabe em 320 px sem rolar de
// lado). Uma combinação que o app de hoje ainda não cumpre fica como `fixme`, com o lote que reconstrói aquela tela;
// quando o lote entrar, o `fixme` sai.

type Cenario = { nome: string; largura?: number; altura?: number; tema: 'light' | 'dark'; letra?: number; margem?: true };
// No zoom de 200%, também a margem da página (desde 23/11/2026, pacote D4).
const CENARIOS: Cenario[] = [
  { nome: 'claro', tema: 'light' },
  { nome: 'escuro', tema: 'dark' },
  { nome: 'pequeno', largura: 360, altura: 740, tema: 'light' },
  { nome: 'baixo', largura: 412, altura: 640, tema: 'light' },
  { nome: 'estreito', largura: 320, altura: 640, tema: 'light' },
  { nome: 'zoom200', largura: 206, altura: 420, tema: 'light', margem: true },
  { nome: 'letra125', tema: 'light', letra: 125 },
];

// O que ainda falha no fim do lote 1 (medido em 06/11/2026), por cenário e grupo de telas, e o lote que reconstrói a tela.
// Lote 2 (06/11/2026): treino e guia passaram a cumprir os 4 critérios nos 7 cenários; sobram os de outros lotes.
const PENDENTE: Record<string, string> = {
};

// Pacote D4 (23/11/2026): no zoom de 200%, além dos 4 critérios, nada entra na margem da página (semPassarDaMargem, item 5
// de docs/verificacao/lista.md). Os dois casos que já passavam quando o teste nasceu (o "Fechar" das folhas, empurrado por
// uma palavra longa do título, e o cartão "Pessoa" do estilo do Boneco) foram consertados no mesmo dia: sem exceções.
const MARGEM_CONHECIDA = {};
let comMargem = false;

async function criterios(page: Page) {
  await osQuatro(page);
  if (comMargem) await semPassarDaMargem(page, MARGEM_CONHECIDA);
}

async function preparar(page: Page, c: Cenario) {
  await page.emulateMedia({ colorScheme: c.tema });
  if (c.largura) await page.setViewportSize({ width: c.largura, height: c.altura! });
  // a letra maior do sistema: o Android aumenta a letra base da página
  if (c.letra) await page.addInitScript((p) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${p}%`)), c.letra);
}

async function salvarSerie(page: Page) {
  // a tela do treino chega num pedaço próprio: espera a série antes de olhar a carga (o `count` não espera)
  await expect(page.getByRole('region', { name: /^Série \d/ })).toBeVisible();
  await pesoSeFaltar(page, { index: 6 });
  await page.getByRole('button', { name: 'Fiz a série' }).click();
}

async function comecar(page: Page, { barraFixa = false } = {}) {
  // R5-anim, lote 2 (10/11/2026): com a ponte com halter animada, o dia A da Ana só tem exercício sem animação se ela
  // tiver uma barra fixa (a barra só na descida, o 4º exercício).
  await ana(page, barraFixa ? { equipamentoExtra: async (p) => void (await marcarItem(p, 'Barra fixa')) } : {});
  await page.getByRole('button', { name: /^Começar o treino/ }).click();
  await expect(page).toHaveURL(/\/treino$/);
}

const GRUPOS: Record<string, (page: Page) => Promise<void>> = {
  // lote 3
  cadastro: async (page) => {
    await page.goto('/');
    await criterios(page); // boas-vindas
    await page.getByRole('button', { name: 'Começar', exact: true }).click();
    await criterios(page); // triagem em lista
    await page.getByRole('button', { name: 'Ver as perguntas completas' }).click();
    await folhaPronta(page);
    await criterios(page); // as 10 perguntas inteiras
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Sim, alguma (ou não tenho certeza)' }).click();
    await criterios(page); // a tela do "sim"
    // M6: o seguimento da pressão alta, os cuidados e a pausa com a saída para quem ainda não foi avaliado
    await page.locator('label.opcao', { hasText: 'Pressão alta' }).first().getByRole('checkbox').check();
    await page.locator('label.opcao', { hasText: 'Remédio para doença crônica' }).getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await criterios(page); // o seguimento com erro
    await page.getByRole('group', { name: 'A sua pressão está controlada?' }).getByLabel('Sim', { exact: true }).check();
    await page.getByRole('group', { name: 'Algum médico pediu para você evitar ou limitar exercício?' }).getByLabel('Não', { exact: true }).check();
    await page.getByRole('group', { name: 'O remédio é só o da pressão?' }).getByLabel('Sim', { exact: true }).check();
    await criterios(page); // o seguimento respondido
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Pode seguir, com estes cuidados' })).toBeVisible();
    await criterios(page); // os cuidados
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.locator('label.opcao', { hasText: 'Dor no peito' }).getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
    await criterios(page); // a pausa, com as três saídas
    await page.goto('/comecar/triagem');
    await page.getByRole('button', { name: 'Não, nenhuma' }).click();
    await page.getByRole('group', { name: /sem parar/ }).getByLabel('Menos de 6 meses').check();
    await page.getByRole('group', { name: /treinando agora/ }).getByLabel(/^Estou treinando/).check();
    await page.getByRole('group', { name: /confiança na técnica/ }).getByLabel(/^Sim/).check();
    await criterios(page); // nível
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('group', { name: /Quantos dias/ }).getByLabel('3 dias').check();
    await page.getByRole('group', { name: /Quantos minutos/ }).getByLabel('45 min', { exact: true }).check();
    await criterios(page); // rotina
    await page.getByRole('button', { name: 'Continuar' }).click();
    await criterios(page); // equipamento, vazio
    await page.getByRole('button', { name: 'Academia completa' }).click();
    await criterios(page); // equipamento, com a academia completa
    await page.getByRole('button', { name: /^Conferir os \d+ itens/ }).click();
    await criterios(page); // a lista: marcados, busca, categorias e grade
    await detalhesDo(page, 'Polia simples');
    await criterios(page); // a folha dos detalhes (era a pendência "Regulável" a 125%)
    await pronto(page);
    await page.getByRole('button', { name: 'Pela foto' }).click();
    await folhaPronta(page);
    await criterios(page); // a folha da foto
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Gerar meu programa' }).click();
    await expect(page.getByRole('heading', { name: 'Seu treino está pronto' })).toBeVisible();
    await criterios(page); // o fim do cadastro
    await verOTreino(page);
    await criterios(page); // o programa recém-gerado
  },
  // lote 4
  inicio: async (page) => {
    await ana(page);
    await criterios(page); // Seu treino
    await page.getByRole('tab').nth(1).click();
    await criterios(page); // outro dia
    await abrirExercicio(page, /./);
    await criterios(page); // a folha do exercício
    await page.keyboard.press('Escape');
    // sessão de textos (16/11/2026): "Sobre o programa" saiu do início; a página "Entenda o treino" entra em Ajustes
    if (await page.locator('.aviso-linha').count()) {
      await verAvisos(page);
      await criterios(page); // a folha dos avisos
      await page.keyboard.press('Escape');
    }
  },
  // lote 2
  treino: async (page) => {
    // A 1ª vez no exercício abre o guia grande sozinho (22/11/2026). Aqui a folha é conferida de propósito, parada: sem
    // isto, a conferência da série 1 às vezes começava com a folha ainda subindo e via os controles de trás "cobertos".
    await page.removeLocatorHandler(botaoEntendi(page));
    await comecar(page, { barraFixa: true });
    await expect(botaoEntendi(page)).toBeVisible();
    await folhaPronta(page);
    await criterios(page); // o guia grande da 1ª vez
    await botaoEntendi(page).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await tocarEmEntendi(page);
    await criterios(page); // série 1
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await criterios(page);
    await page.getByRole('button', { name: 'Senti algo' }).click();
    await abrirTrocar(page);
    await criterios(page);
    await page.keyboard.press('Escape');
    await listaDoTreino(page);
    await criterios(page); // a lista do treino
    await page.keyboard.press('Escape');
    await pesoDaSerie(page).click();
    await folhaPronta(page);
    await criterios(page); // a estante de pesos
    await page.keyboard.press('Escape');
    await repsDaSerie(page).click();
    await folhaPronta(page);
    await criterios(page); // as repetições
    await page.keyboard.press('Escape');
    await salvarSerie(page);
    await expect(page.getByRole('region', { name: 'Descanso' })).toBeVisible();
    await criterios(page); // descanso
    await seguirDoDescanso(page).click();
    await criterios(page); // série 2
    for (let i = 0; i < 3; i++) await proximoExercicio(page);
    await expect(page.getByRole('heading', { name: /Barra fixa só na descida/ })).toBeVisible();
    await criterios(page); // exercício com montagem segura (até 22/11/2026, o cartão de texto do exercício sem animação)
    await page.getByRole('button', { name: /^Montagem segura/ }).click();
    await expect(page.getByRole('dialog', { name: 'Como fazer' }).locator('.nota-guia')).toBeVisible();
    await criterios(page); // o guia ampliado, com a nota de montagem
  },
  // 28/12/2026: o exercício que parou por dor ou formigamento, no treino seguinte
  'parada-por-dor': async (page) => {
    await ana(page);
    await pararNoSupino(page, 'Formigamento ou dormência');
    await supinoDoDiaSeguinte(page);
    await expect(page.getByRole('region', { name: 'Aviso de segurança' })).toBeVisible();
    await criterios(page);
    await page.getByRole('button', { name: 'Estou sem sintoma: fazer mais leve' }).click();
    await criterios(page); // o registro, com a carga da volta
  },
  // lote 2
  guia: async (page) => {
    await comecar(page);
    await abrirGuiaCompleto(page);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const modo of ['Técnica', 'Erros', 'Músculos', 'Trajetória']) {
      await page.getByRole('button', { name: modo, exact: true }).click();
      await criterios(page);
    }
  },
  // lote 4
  'fim-e-semana': async (page) => {
    await comecar(page);
    await salvarSerie(page);
    await terminarTreino(page);
    await expect(page.getByRole('heading', { name: 'Treino concluído' })).toBeVisible();
    await criterios(page); // fim do treino
    await page.goto('/semana');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await criterios(page); // semana
    await page.getByRole('group', { name: 'Séries por músculo' }).getByRole('button').first().click();
    await criterios(page); // semana, com um músculo escolhido
    await page.locator('summary', { hasText: /^Evolução \(\d+\)$/ }).click();
    await page.locator('.lista-evolucao a').first().click();
    await expect(page).toHaveURL(/\/evolucao\//);
    await criterios(page); // evolução
    await page.goto('/exercicios');
    await expect(page.locator('.lista-de-exercicios li')).toHaveCount(171);
    await criterios(page); // a lista de exercícios
  },
  // lote 5
  'dados-e-locais': async (page) => {
    await ana(page);
    await page.goto('/dados');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await criterios(page);
    // lote 5: as folhas de Ajustes e o diálogo de apagar
    for (const linha of ['Guardar uma cópia', 'Trazer uma cópia', 'Apagar todos os dados']) {
      await page.getByRole('button', { name: linha }).click();
      await folhaPronta(page);
      await criterios(page);
      await page.keyboard.press('Escape');
    }
    await page.goto('/comecar/restricoes');
    await page.locator('.linha-evitar').first().click();
    await page.locator('.chip-evitar').first().click();
    await criterios(page); // o que evitar, com um aparelho e um exercício marcados
    await page.goto('/comecar/rotina?de=dados');
    await criterios(page); // a rotina aberta por Ajustes, com o objetivo e a divisão
    await page.goto('/locais');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await criterios(page);
    // 01/01/2027: o 2º lugar, com a folha da base, e "Meus locais" com a sugestão
    await page.goto('/locais/novo');
    await page.getByRole('button', { name: 'Academia completa' }).click();
    await criterios(page);
    await page.getByRole('button', { name: 'Salvar local' }).click();
    await folhaPronta(page);
    await criterios(page);
    await page.getByRole('button', { name: 'Agora não' }).click();
    await expect(page.getByRole('heading', { name: 'Montar o treino pela Academia?' })).toBeVisible();
    await criterios(page);
  },
  // sessão de textos (16/11/2026): a página que reúne as explicações, fechada, com cada bloco aberto e com uma regra aberta
  entenda: async (page) => {
    await ana(page);
    await page.goto('/entenda');
    await expect(page.getByRole('heading', { name: 'Entenda o treino' })).toBeVisible();
    await criterios(page);
    await sobreOPrograma(page);
    await criterios(page); // "O seu programa", com os avisos e os limites abertos
    for (const bloco of ['Como ler o treino', /^Os exercícios/, 'A sua semana e as pausas', 'Por que o app pergunta e sugere', 'Segurança']) {
      await entenda(page, bloco);
      await criterios(page);
    }
    const regras = await entenda(page, 'Todas as regras e as fontes');
    await expect(regras.locator('.regra-do-catalogo').first()).toBeVisible();
    await regras.locator('.regra-do-catalogo > summary').first().click();
    await expect(regras.locator('.regra-do-catalogo .sentido').first()).toBeVisible();
    await criterios(page);
  },
};

for (const c of CENARIOS)
  for (const [grupo, percorrer] of Object.entries(GRUPOS)) {
    test(`${c.nome} · ${grupo}: toque, contraste, texto cortado e foco coberto`, async ({ page }) => {
      const pendente = PENDENTE[`${c.nome}/${grupo}`];
      test.fixme(!!pendente, pendente);
      test.setTimeout(120_000);
      comMargem = !!c.margem;
      await preparar(page, c);
      await percorrer(page);
    });
  }
