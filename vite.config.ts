/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { enxugar } from './scripts/animacao-nova/enxugar.mjs';

// Versão mostrada em "Meus dados" (R3): o commit publicado e a data do build, para a pessoa ver se o app atualizou.
// Na Vercel vem de VERCEL_GIT_COMMIT_SHA; localmente, do git; sem os dois, "local".
const commit = () => {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
};

// A prévia local (`npm run preview`, usada pelo e2e) responde com os mesmos cabeçalhos da produção (vercel.json):
// assim a Content-Security-Policy é exercitada por toda a suíte, com o service worker e os desenhos do guia.
const cabecalhosDaVercel = (): Record<string, string> => {
  const v = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  return Object.fromEntries(v.headers.filter((h) => h.source === '/(.*)').flatMap((h) => h.headers.map((c) => [c.key, c.value])));
};

// O pacote do app leva só o que o desenho lê dos dados do motor do Boneco (src/engine/novo/dados/): os textos de
// fonte, de onde cada medida saiu e o que a ficha da técnica pede ficam nos arquivos, para a conferência, as folhas e
// os testes, mas não vão para o celular. O que sai e por quê está em scripts/animacao-nova/enxugar.mjs; a regressão do
// motor (tests/motor/motor-novo.spec.ts) monta o motor com a mesma função e compara com as animações aprovadas.
// Desde 20/11/2026 só os objetos eram enxugados (cada máquina trazia de 2 a 3 kB comprimidos de texto); no pacote D4
// (23/11/2026) entraram as fichas de movimento e as tabelas do corpo (medida em tests/e2e/orcamento.spec.ts).
const enxugarDadosDoMotor = (): Plugin => ({
  name: 'enxugar-dados-do-motor',
  apply: 'build',
  enforce: 'pre',
  transform(code, id) {
    const enxuto = enxugar(id, code);
    return enxuto === null ? null : { code: enxuto, map: null };
  },
});

export default defineConfig({
  preview: { headers: cabecalhosDaVercel() },
  // O Worker do Boneco carrega cada exercício do motor novo só quando ele é pedido (um arquivo por exercício): para
  // isso o pacote do Worker precisa ser um módulo, que aceita ser dividido em partes.
  // um arquivo de movimento com menos de 4 kB viraria texto dentro do JavaScript, que a política de segurança não deixa ler
  build: { assetsInlineLimit: (arquivo) => (arquivo.endsWith('.bin') ? false : undefined) },
  worker: { format: 'es', plugins: () => [enxugarDadosDoMotor()] },
  define: {
    // "Entrar com Google" (01/01/2027) só aparece com o cadastro do app no Google feito, e só na produção: o Google devolve a
    // pessoa a um endereço fixo.
    __GOOGLE__: JSON.stringify(['GOOGLE_WEB_ID', 'GOOGLE_WEB_SEGREDO', 'GOOGLE_TV_ID', 'GOOGLE_TV_SEGREDO'].every((v) => process.env[v]) && (process.env.VERCEL_ENV ?? 'production') === 'production'),
    __VERSAO__: JSON.stringify(commit().slice(0, 7) || 'local'),
    __DATA_BUILD__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    enxugarDadosDoMotor(),
    react(),
    VitePWA({
      // A versão nova espera (31/12/2026): com a troca automática, o arquivo de uma tela ainda não aberta sumia do aparelho
      // no meio do treino, e o fim do treino caía em "Algo deu errado". Quem registra e decide a hora de trocar é
      // src/features/app/VersaoNova.tsx.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon-64.png', 'apple-touch-icon.png', 'fonts/OFL.txt', 'licencas/lucide-ISC.txt', 'licencas/three.txt'],
      workbox: {
        // a 1ª instalação já cuida da página aberta, para o app funcionar sem rede sem precisar reabrir
        clientsClaim: true,
        // o wav é o som do fim do descanso (lote M4): tem de tocar sem rede
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wav}'],
        // lote 5: os 49 desenhos do equipamento (cerca de 860 kB) ficam fora da instalação; são guardados quando aparecem
        // o trecho que recebe o aviso de fim do descanso (lote M4, passo 2): public/sw-descanso.js
        // a ida e a volta do Google passam pelo servidor
        navigateFallbackDenylist: [/^\/api\//],
        importScripts: ['sw-descanso.js'],
        globIgnores: ['equipamento/**', 'miniaturas/**', 'abertura/**', 'sw-descanso.js'],
        runtimeCaching: [
          { urlPattern: /\/equipamento\/[a-z_]+\.svg$/, handler: 'CacheFirst', options: { cacheName: 'equipamento' } },
          // o movimento em 3D (o corpo, 1,2 MB, e cerca de 17 kB por exercício) e as imagens paradas: guardados quando
          // aparecem. O nome do .bin muda com o conteúdo; o da imagem não, daí ela ser conferida a cada uso.
          { urlPattern: /\/assets\/[^/]+\.bin$/, handler: 'CacheFirst', options: { cacheName: 'movimento-3d', expiration: { maxEntries: 220 } } },
          { urlPattern: /\/miniaturas\/[a-z0-9-]+\.webp$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'miniaturas-3d' } },
          // a pessoa em 3D da abertura e do cadastro (2,6 MB no total, uma cena por vez)
          { urlPattern: /\/abertura\/[a-z-]+\.webp$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'abertura' } },
        ],
      },
      manifest: {
        name: 'treino-mvp',
        short_name: 'Treino',
        description: 'Treino de hipertrofia com o equipamento que você tem.',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        background_color: '#F6F6F4',
        theme_color: '#FFFFFF',
        // 01/01/2027: a pessoa em 3D de costas, escolhida pelo Gustavo (scripts/icone/icones.py); "any" e
        // "maskable" em arquivos separados, como o Chrome pede
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/repo/**/*.test.ts'],
    // Um núcleo fica livre para o processo principal: com todos ocupados pelos testes pesados do gerador, ele demorava a
    // responder e o Vitest acusava "Timeout calling onTaskUpdate" (2 de 3 rodadas na main de 09/11; 0 de 3 assim).
    // No GitHub (4 núcleos, com cobertura), dois ficam livres desde 23/11/2026: depois do pacote D3, que deixou o gerador
    // mais pesado, o mesmo erro voltou em 2 de 3 rodadas da main (527 e 529), com todos os testes passando.
    maxWorkers: Math.max(1, availableParallelism() - (process.env.CI ? 2 : 1)),
    coverage: {
      include: ['src/domain/**'],
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 90 },
    },
  },
});
