import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Escreve no build o que public/sw-instalar.js usa: a lista dos .js do app que têm o nome mudado com o conteúdo (os sem
 * revisão) e um arquivo só com o texto de todos. Com os demais (o index.html, as letras, os ícones), fica o Workbox.
 */
export function escreverInstalacao(lista: { url: string; revision: string | null }[], pasta = 'dist') {
  const arquivos = lista.filter((a) => a.revision === null && a.url.endsWith('.js')).map((a) => a.url);
  writeFileSync(`${pasta}/instalacao.json`, JSON.stringify(arquivos));
  writeFileSync(`${pasta}/instalacao-pacote.json`, JSON.stringify(Object.fromEntries(arquivos.map((a) => [a, readFileSync(`${pasta}/${a}`, 'utf8')]))));
}
