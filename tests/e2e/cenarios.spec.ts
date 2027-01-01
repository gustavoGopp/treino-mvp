import { botaoEntendi, expect, test, tocarEmEntendi, type Page } from './base';
import { criterios as osQuatro, semPassarDaMargem } from './criterios';
import { pararNoSupino, supinoDoDiaSeguinte } from './apoio/parada';
import { mudarDiasEAtualizar } from './apoio/copias';
import { abrirExercicio, abrirGuiaCompleto, abrirTrocar, ana, detalhesDo, entenda, folhaPronta, listaDoTreino, marcarItem, pesoDaSerie, pesoSeFaltar, pronto, proximoExercicio, repsDaSerie, seguirDoDescanso, sobreOPrograma, terminarTreino, verAvisos, verOTreino, regioes, rotina, triagem, triagemNenhuma } from './jornada';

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
  // as telas do cadastro entram em meio segundo, sem aceitar toque, e a cor de um cartão marcado muda em 200 ms: a
  // conferência é da tela assentada (a espera que pulsa numa miniatura ainda fora da vista não tem fim, e não conta)
  await page.locator('.palco').evaluateAll((l) => Promise.all(l.flatMap((e) => e.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => undefined)))));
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
    await expect(page.getByRole('heading', { name: 'Alguma destas vale para você?' })).toBeVisible();
    await criterios(page); // as 10 condições
    await page.getByRole('button', { name: 'Ver as perguntas completas' }).click();
    await folhaPronta(page);
    await criterios(page); // as 10 perguntas inteiras
    await page.keyboard.press('Escape');
    // M6: o seguimento da pressão alta, os cuidados e a pausa com a saída para quem ainda não foi avaliado
    await page.getByRole('checkbox', { name: 'Pressão alta' }).check();
    await page.getByRole('checkbox', { name: 'Remédio para doença crônica' }).check();
    await criterios(page); // com condições marcadas
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Sobre a pressão' })).toBeVisible();
    await criterios(page); // o seguimento, sem resposta
    await page.getByRole('group', { name: 'A sua pressão está controlada?' }).getByRole('button', { name: 'Sim', exact: true }).click();
    await page.getByRole('group', { name: 'Algum médico pediu para você evitar ou limitar exercício?' }).getByRole('button', { name: 'Não', exact: true }).click();
    await page.getByRole('group', { name: 'O remédio é só o da pressão?' }).getByRole('button', { name: 'Sim', exact: true }).click();
    await criterios(page); // o seguimento respondido
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Pode seguir, com estes cuidados' })).toBeVisible();
    await criterios(page); // os cuidados
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(page.getByRole('heading', { name: 'Sobre a pressão' })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar' }).click();
    await triagem(page, { simEm: ['Dor no peito', 'osso, articulação'] });
    await expect(page.getByRole('heading', { name: 'Quais regiões?' })).toBeVisible();
    await criterios(page); // as regiões do corpo
    await page.getByRole('button', { name: 'Lombar' }).click();
    await criterios(page); // a nota da dor de uma região
    await page.getByRole('button', { name: 'Voltar ao corpo' }).click();
    await regioes(page, { Lombar: 7, Joelho: 4 });
    await page.getByRole('button', { name: 'Continuar' }).click(); // a pressão, já respondida
    await expect(page.getByRole('heading', { name: 'Vamos pausar o programa automático' })).toBeVisible();
    await criterios(page); // a pausa, com as três saídas
    await page.goto('/comecar/triagem');
    await triagemNenhuma(page);
    await expect(page.getByRole('heading', { name: /Há quanto tempo/ })).toBeVisible();
    await criterios(page); // há quanto tempo treina
    await page.getByRole('button', { name: 'Mais de 2 anos' }).click();
    await expect(page.getByRole('heading', { name: /treinando agora/ })).toBeVisible();
    await criterios(page); // treinando agora
    await page.getByRole('button', { name: /^Estou treinando/ }).click();
    await expect(page.getByRole('heading', { name: /confiança na técnica/ })).toBeVisible();
    await criterios(page); // a técnica
    await page.getByRole('button', { name: 'Sim', exact: true }).click();
    await expect(page.getByRole('heading', { name: /^Seu nível:/ })).toBeVisible();
    await criterios(page); // o nível, com o mais leve
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Você já tem um treino?' })).toBeVisible();
    await criterios(page); // quem já treina pode trazer o treino que faz
    await page.getByRole('button', { name: 'Não, monte um para mim' }).click();
    await rotina(page, '3', '50');
    for (const pergunta of [/Priorizar/, /Quantos minutos/, /Quantos dias/]) {
      await page.goBack();
      await expect(page.getByRole('heading', { name: pergunta })).toBeVisible();
      await criterios(page); // prioridade, minutos (com "Outro" aberto) e dias, já respondidos
    }
    await page.goto('/comecar/inventario');
    await expect(page.getByRole('heading', { name: 'Onde você treina?' })).toBeVisible();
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
    await mudarDiasEAtualizar(page);
    await page.goto('/dados');
    await page.getByRole('button', { name: 'Voltar a como estava' }).click();
    await folhaPronta(page);
    await criterios(page); // as cópias automáticas do aparelho
    await page.keyboard.press('Escape');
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
  // 01/01/2027: trazer o treino que a pessoa já faz
  trazer: async (page) => {
    await ana(page);
    await page.goto('/trazer?de=cadastro');
    await expect(page.getByRole('heading', { name: 'Você já tem um treino?' })).toBeVisible();
    await criterios(page);
    for (const de of ['&de=cadastro', '']) {
      await page.goto(`/trazer?passo=contar${de}`);
      await page.getByRole('textbox', { name: 'O seu treino' }).fill('Segunda: peito e tríceps\nsupino 4x10\nvoo do pato 3x10\nrosca direta\nQuarta: pernas\nleg press 4x10');
      await expect(page.getByText('4 exercícios em 2 treinos')).toBeVisible();
      await criterios(page); // contar
      await page.getByRole('button', { name: 'Conferir' }).click();
      await expect(page.getByRole('heading', { name: 'Entendi assim' })).toBeVisible();
      await criterios(page); // conferir, com uma dúvida, um não reconhecido e séries supostas
      await page.getByRole('button', { name: /^Rosca/ }).first().click();
      await folhaPronta(page);
      await criterios(page); // escolher o exercício
      await page.keyboard.press('Escape');
      if (!de) await page.getByRole('button', { name: 'Está certo' }).click();
    }
    await expect(page.getByRole('heading', { name: 'O que eu mudaria' })).toBeVisible();
    await page.getByRole('button', { name: 'Subiram' }).click();
    await criterios(page); // como está o treino
    await page.getByRole('button', { name: 'Com os ajustes' }).click();
    await page.getByRole('button', { name: /^Peito/ }).first().click();
    await criterios(page); // com os ajustes e um músculo escolhido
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
