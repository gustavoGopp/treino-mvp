// "Assa" os 171 exercícios para o palco 3D do app: calcula, com o motor do app, onde está cada osso e cada peça do
// aparelho em 33 pontos de cada trecho do movimento (o certo e cada erro) e guarda num arquivo por exercício
// (src/engine/tresd/dados/<id>.bin). O celular só lê o arquivo e mistura os dois pontos vizinhos: não calcula movimento nenhum.
// Uso: node scripts/animacao-3d/assar.mjs             (calcula tudo e grava)
//      node scripts/animacao-3d/assar.mjs conferir    (calcula tudo e falha se algum arquivo estiver diferente)
//      node scripts/animacao-3d/assar.mjs id id       (só esses exercícios)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fechar, abrir } from './arquivo.mjs';

const PASTA = new URL('../../src/engine/tresd/dados/', import.meta.url);
const ids = process.argv.slice(2).filter((a) => a !== 'conferir');
const conferir = process.argv.includes('conferir');

if (isMainThread) {
  const { MOTOR } = await import('./motor.mjs');
  const todos = ids.length ? ids : Object.keys(MOTOR.EXERCICIOS);
  mkdirSync(PASTA, { recursive: true });
  const n = Math.min(availableParallelism(), todos.length);
  let feitos = 0;
  let proximo = 0;
  const errado = [];
  await Promise.all(
    Array.from(
      { length: n },
      () =>
        new Promise((ok, falhou) => {
          const w = new Worker(new URL(import.meta.url));
          const dar = () => (proximo < todos.length ? w.postMessage(todos[proximo++]) : (w.terminate(), ok()));
          w.on('error', falhou);
          w.on('message', ({ id, dados }) => {
            const arquivo = new URL(`${id}.bin`, PASTA);
            // compara o conteúdo, e não os bytes: o gzip muda de uma versão do Node para a outra
            if (!conferir) writeFileSync(arquivo, dados);
            else if (!existsSync(arquivo) || !abrir(readFileSync(arquivo)).equals(abrir(Buffer.from(dados)))) errado.push(id);
            feitos++;
            dar();
          });
          dar();
        }),
    ),
  );
  if (errado.length) {
    console.error(`diferentes do que o motor calcula: ${errado.sort().join(', ')}. Rode node scripts/animacao-3d/assar.mjs`);
    process.exit(1);
  }
  console.log(`${feitos} exercícios ${conferir ? 'conferidos' : 'gravados'}`);
} else {
  const { exercicio } = await import('./exercicio.mjs');
  parentPort.on('message', (id) => parentPort.postMessage({ id, dados: fechar(exercicio(id)) }));
}
