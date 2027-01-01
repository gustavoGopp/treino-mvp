import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from './base';
import { ana } from './jornada';

// Lote técnico do redesign (06/11/2026): orçamento do JavaScript que a 1ª tela baixa, medido no build de produção
// (dist/). Antes do lote, qualquer tela baixava o app inteiro: 1.065 KiB, 271,5 KiB comprimidos
// (docs/revisoes/redesign/lote-1/base.json). A meta aprovada é menos de 150 kB comprimidos na 1ª tela.

/** Soma, em kB comprimidos (gzip), os .js do app que a página pede até assentar. */
async function jsDaTela(page: Page, abrir: () => Promise<unknown>) {
  const arquivos = new Set<string>();
  const ouvir = (r: { url: () => string }) => {
    const m = new URL(r.url()).pathname.match(/^\/(assets\/[^/]+\.js)$/);
    if (m) arquivos.add(m[1]!);
  };
  page.on('request', ouvir);
  await abrir();
  await page.waitForLoadState('networkidle');
  page.off('request', ouvir);
  const kB = [...arquivos].reduce((s, f) => s + gzipSync(readFileSync(`dist/${f}`)).length, 0) / 1000;
  test.info().annotations.push({ type: 'orçamento', description: `${kB.toFixed(1)} kB em ${arquivos.size} arquivos` });
  console.log(`orçamento (${test.info().title.slice(0, 30)}…): ${kB.toFixed(1)} kB comprimidos em ${arquivos.size} arquivos`);
  return { kB, arquivos: [...arquivos] };
}

// Orçamento: era 150 kB (boas-vindas) e 200 kB (programa) no lote técnico do redesign (06/11/2026). Na junção com a
// main (08/11/2026), o R5-CL (32 exercícios e as regras deles, +8 kB só no regras.json) e o R5c (tela de erro, avisos,
// termos) somaram cerca de 20 kB ao pacote inicial; o desempenho medido segue de 90 a 100 (revisoes/redesign/medidas.md).
// Os limites passaram a 175 e 220 kB; voltar abaixo de 150 está no backlog (separar os textos das regras do pacote).
//
// Lote M1 da análise crítica (21/11/2026): a abertura passou a mostrar o Boneco em movimento ("é o produto"), e para isso
// baixa o motor. Medido: o pacote inicial, o único que a tela espera para aparecer, segue em 162,5 kB (o limite de 175
// não muda); o motor e o agachamento goblet somam 77,3 kB em 11 arquivos, baixados pelo Worker do Boneco depois que a
// tela já apareceu (o "Começar" fica visível em 98 ms, como antes; o 1º desenho, em 188 ms, e em 376 ms num processador
// 4 vezes mais lento). Total medido: 239,8 kB; o limite do total fica em 250. É o mesmo motor que a tela do programa
// pede um minuto depois (aí ele já está guardado). Um Boneco parado desenhado pelo motor custaria os mesmos 77 kB; a
// alternativa sem peso seria uma imagem pronta, que deixa de ser o desenho do motor.
// 22/11/2026, depois da junção com a main das animações (o motor cresceu cerca de 6 kB): total medido de 246,7 kB em 18
// arquivos, ainda abaixo de 250; o componente do Boneco da abertura saiu do pacote inicial (162,2 kB) para um arquivo à parte.
// Pacote D4 (23/11/2026): o build deixou de levar os textos de fonte das fichas de movimento e das tabelas do corpo
// (scripts/animacao-nova/enxugar.mjs). Medido antes e depois no mesmo commit: de 246,2 para 240,5 kB em 18 arquivos (o
// pacote inicial, 161,4, não muda). O limite do total desce de 250 para 245.
// No mesmo pacote, o guia passou a baixar só o texto do exercício aberto (src/conteudo/guia.ts), e o pacote inicial
// deixou de levar a lista dos 171 arquivos de texto que o guia pedia: de 161,4 para 158,4 kB, e o total, 237,5. Os
// limites descem para 163 (o pacote inicial, que era 175) e 242 (o total).
// 31/12/2026 (entrega de segurança): as regras novas levaram o pacote inicial a 163,9 kB, acima do limite. Em vez de subir o
// limite, o cartão de texto dos exercícios sem animação, que nenhum dos 171 usa hoje, foi para um arquivo à parte
// (features/programa/SemAnimacao.tsx): 159,3 kB o inicial, 238,4 o total, 275,4 o programa e 256,5 o guia.
// 01/01/2027 (a pessoa em 3D): estes testes medem o aparelho sem placa de vídeo, que continua com o desenho do motor e
// paga só a escolha entre os dois. Medido: 242,1 kB o total e 262,1 o guia; o pacote inicial, 161,5. Os limites sobem de
// 242 para 243 e de 260 para 264. O peso do 3D em si é medido em boneco-3d.spec.ts.
// 01/01/2027 (a abertura nova): a pessoa da abertura é uma folha de quadros pronta, e a tela não baixa mais o motor do Boneco.
// O total da boas-vindas é o pacote inicial mais a tela seguinte, pedida antes para o "Começar" responder na hora.
test('a boas-vindas espera só o pacote inicial, de menos de 163 kB comprimidos, e o total com a tela seguinte fica abaixo de 175 kB', async ({ page }) => {
  const { kB, arquivos } = await jsDaTela(page, () => page.goto('/'));
  const inicial = arquivos.filter((f) => /^assets\/index-/.test(f));
  expect(inicial, 'o pacote inicial é um arquivo só').toHaveLength(1);
  expect(gzipSync(readFileSync(`dist/${inicial[0]}`)).length / 1000, 'o pacote inicial').toBeLessThan(163);
  // o motor não entra no pacote inicial, e as outras telas e os textos do guia não vêm junto
  expect(readFileSync('dist/index.html', 'utf8')).not.toMatch(/boneco|ponte|movimento/);
  expect(arquivos.some((f) => /\/(Guia|Treino|Inventario|Dados|Programa)-/.test('/' + f)), arquivos.join(', ')).toBe(false);
  expect(kB, `JS da boas-vindas: ${arquivos.join(', ')}`).toBeLessThan(175);
});

// As cenas da abertura e do cadastro: cada uma é pedida perto da hora, e a instalação do app não as leva.
test('as imagens da abertura somam menos de 2,8 MB, a 1ª menos de 650 kB, e ficam fora da instalação', () => {
  const pesos = Object.fromEntries(readdirSync('dist/abertura').map((f) => [f, statSync(`dist/abertura/${f}`).size / 1000]));
  expect(pesos['hero.webp']).toBeLessThan(650);
  expect(Object.values(pesos).reduce((a, b) => a + b, 0)).toBeLessThan(2800);
  expect(readFileSync('dist/sw.js', 'utf8')).not.toContain('url:"abertura/');
});

// 16/11/2026, com o motor novo como único motor do app: o limite do programa passou de 220 para 285 kB. O motor novo
// (um corpo em três dimensões, com as tabelas de medidas) pesa mais que o de antes, e cada miniatura traz o arquivo do
// seu exercício: medido, 275 kB em 36 arquivos (o pacote inicial, 157; o motor, cerca de 70; os exercícios do dia e o
// que vem calculado para eles, cerca de 48). O número de antes (209 kB, com o motor de antes) é o que vale de
// comparação; enquanto os dois motores conviveram, este teste contava só 2 arquivos, porque o Worker demorava a começar
// e o teste parava de contar antes de o motor novo baixar. Baixar de novo está no backlog ("Da animação nova", Peso).
// 19/11/2026: o limite passou de 285 para 290 kB, por decisão do Gustavo ("pode subir o limite para 290 kB ou até mais
// se precisar"). O pintor por pares (src/engine/novo/pintor-por-pares.ts, cerca de 8 kB comprimidos) é baixado à parte,
// só quando o dia tem uma animação em que ele está ligado (src/engine/novo/pintor-ligado.ts), e com ele o programa
// passaria do limite de antes (docs/revisoes/animacao-nova/estudo-do-pintor.md, "Etapa 1" e "Etapa 2").
// Pacote D4 (23/11/2026): sem os textos de fonte das fichas de movimento e das tabelas do corpo no pacote
// (scripts/animacao-nova/enxugar.mjs), o programa foi de 289,1 para 277,5 kB em 36 arquivos, medido antes e depois no
// mesmo commit (o arquivo das tabelas, de 30,6 para 26,3; cada exercício do dia, cerca de 1,4 a menos). O limite desce de 290
// para 282: a folga de 4,5 kB é a de um exercício a mais no dia, não a de uma função nova no pacote inicial.
// Com o pacote inicial 3 kB menor (o guia baixa só o texto do exercício aberto), medido: 274,5 kB. O limite fica em 279.
test('quem volta: o programa baixa o pacote inicial e o motor das miniaturas, menos de 279 kB comprimidos', async ({ page, context }) => {
  await ana(page);
  const outra = await context.newPage();
  const { kB, arquivos } = await jsDaTela(outra, () => outra.goto('/programa'));
  await expect(outra.getByRole('heading', { name: 'Seu treino', exact: true })).toBeVisible();
  // os textos do guia e as outras telas não vêm junto
  expect(arquivos.some((f) => /\/(Guia|Treino|Inventario|Dados)-/.test('/' + f)), arquivos.join(', ')).toBe(false);
  expect(kB, `JS do programa: ${arquivos.join(', ')}`).toBeLessThan(279);
});

// Pacote D4 (23/11/2026): o guia baixava o texto dos 171 exercícios ao abrir um (191 arquivos, 457,0 kB comprimidos,
// medido no começo do pacote). Agora baixa o pacote inicial, a tela, o motor, o exercício aberto e o texto dele:
// 253,7 kB em 21 arquivos, medido no agachamento goblet (262,1 em 01/01/2027, com a escolha do 3D). Os limites (264 kB e 30 arquivos) deixam folga para um
// exercício com mais peças, e nenhuma para a volta dos textos de todos.
test('o guia baixa só o texto do exercício aberto: menos de 264 kB comprimidos, em até 30 arquivos', async ({ page }) => {
  const { kB, arquivos } = await jsDaTela(page, () => page.goto('/guia/goblet'));
  await expect(page.getByRole('heading', { name: 'Agachamento goblet com calcanhar elevado' })).toBeVisible();
  // dos arquivos de texto (os que trazem "onde sentir"), só o do exercício aberto. O "schema" cita o campo para conferir o
  // formato e não traz texto; é um arquivo à parte (menos de 1 kB) desde que o cartão de texto saiu do pacote inicial.
  const textos = arquivos.filter((f) => !/^assets\/(index|Guia|schema)-/.test(f) && /\bfeel:/.test(readFileSync(`dist/${f}`, 'utf8')));
  expect(textos, textos.join(', ')).toHaveLength(1);
  expect(textos[0]).toMatch(/^assets\/goblet-/);
  expect(arquivos.length, arquivos.join(', ')).toBeLessThanOrEqual(30);
  expect(kB, `JS do guia: ${arquivos.join(', ')}`).toBeLessThan(264);
});
