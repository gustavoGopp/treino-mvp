// O pedaço do service worker que apressa a instalação (01/01/2027). O app tem mais de mil arquivos pequenos (um por
// exercício e por texto), e o Workbox os baixa um de cada vez: no endereço do app, a 1ª visita levava 147 s para ficar
// pronta sem rede. Aqui eles vêm todos num arquivo só e são postos onde o Workbox os procura. Ele segue dono da
// instalação: confere a lista inteira, pula o que já está guardado e baixa o que faltar. Se algo aqui falhar, a instalação
// fica só mais lenta. Pedir os mil ao mesmo tempo foi medido e rende pouco: o navegador segura os pedidos do service worker.
// O build escreve a lista e o pacote (scripts/instalacao.ts).

// Numa versão nova, quase tudo já está no aparelho: com pouco a baixar, o pacote inteiro gastaria dados à toa.
const VALE_O_PACOTE = 200;

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cofre = await caches.open(`workbox-precache-v2-${self.registration.scope}`);
      const resposta = await fetch('/instalacao.json', { cache: 'no-store' });
      const endereco = (arquivo) => new URL(arquivo, self.registration.scope).href;
      const guardados = new Set((await cofre.keys()).map((r) => r.url));
      const faltam = (await resposta.json()).filter((a) => !guardados.has(endereco(a)));
      if (faltam.length < VALE_O_PACOTE) return;
      const pacote = await (await fetch('/instalacao-pacote.json', { cache: 'no-store' })).json();
      for (const arquivo of faltam) {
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
