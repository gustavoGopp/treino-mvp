// O pedaço do service worker que apressa a instalação (01/01/2027). O app tem mais de mil arquivos pequenos (um por
// exercício e por texto), e o Workbox os baixa um de cada vez: no endereço do app, a 1ª visita levava 147 s para ficar
// pronta sem rede. Aqui os .js vêm todos num arquivo só e são postos onde o Workbox os procura. Ele segue dono da
// instalação: confere a lista inteira, pula o que já está guardado e baixa o que faltar. Se algo aqui falhar, a instalação
// fica só mais lenta. Pedir os mil ao mesmo tempo foi medido e rende pouco: o navegador segura os pedidos do service worker.
// O build escreve a lista e o pacote (scripts/instalacao.ts).

// O pacote só serve a quem ainda tem menos da metade dos arquivos. Numa versão nova, a maior parte já está no aparelho (cerca
// de 3 em cada 4, porque o nome do pacote inicial muda a cada build e puxa o de quem o usa): o pacote inteiro gastaria mais
// dados, e ninguém está esperando, porque a versão de antes segue funcionando sem rede.
const METADE = 0.5;
// Se o pacote travar no meio, a instalação não fica presa a ele: 1,3 MB em 60 s é menos de 200 kbit/s.
const LIMITE_MS = 60_000;

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cofre = await caches.open(`workbox-precache-v2-${self.registration.scope}`);
      const resposta = await fetch('/instalacao.json', { cache: 'no-store', signal: AbortSignal.timeout(LIMITE_MS) });
      const endereco = (arquivo) => new URL(arquivo, self.registration.scope).href;
      const osQueFaltam = async (lista) => {
        const guardados = new Set((await cofre.keys()).map((r) => r.url));
        return lista.filter((a) => !guardados.has(endereco(a)));
      };
      const lista = await resposta.json();
      if ((await osQueFaltam(lista)).length < lista.length * METADE) return;
      const pacote = await (await fetch('/instalacao-pacote.json', { cache: 'no-store', signal: AbortSignal.timeout(LIMITE_MS) })).json();
      // de novo: o Workbox seguiu baixando enquanto o pacote vinha
      for (const arquivo of await osQueFaltam(lista)) {
        if (typeof pacote[arquivo] !== 'string') continue;
        // os mesmos cabeçalhos do servidor, com a política de segurança, que vale também para o Worker do Boneco
        const headers = new Headers(resposta.headers);
        for (const h of ['content-encoding', 'content-length', 'content-disposition', 'etag', 'last-modified']) headers.delete(h);
        headers.set('content-type', 'text/javascript; charset=utf-8');
        await cofre.put(endereco(arquivo), new Response(pacote[arquivo], { headers }));
      }
    })().catch(() => {}),
  );
});
