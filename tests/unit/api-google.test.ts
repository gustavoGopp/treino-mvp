import { afterEach, describe, expect, it, vi } from 'vitest';
import { destrancar, ESCOPO, navegar, pedir, trancar, type Chaves, type Mundo } from '../../api/_lib/google';

// O servidor do "Entrar com Google", com um Google de mentira. Nenhum endereço de fora é chamado.
const chaves: Chaves = { web: { id: 'web-id', segredo: 'web-segredo' }, tv: { id: 'tv-id', segredo: 'tv-segredo' } };
const ORIGEM = 'https://app.exemplo';
type Chamada = { url: string; campos: Record<string, string> };
function mundo(respostas: { status?: number; corpo: unknown }[], mais: Partial<Mundo> = {}) {
  const chamadas: Chamada[] = [];
  const m: Mundo = {
    chaves,
    origem: ORIGEM,
    agora: () => 1_000_000,
    buscar: async (url, init) => {
      chamadas.push({ url, campos: Object.fromEntries(new URLSearchParams(init.body)) });
      const r = respostas.shift()!;
      return Response.json(r.corpo, { status: r.status ?? 200 });
    },
    ...mais,
  };
  return { m, chamadas };
}
const cookies = (r: Response) => Object.fromEntries(r.headers.getSetCookie().map((c) => [c.split('=')[0]!, c]));
const valor = (c: string) => c.slice(c.indexOf('=') + 1).split(';')[0]!;
const ir = (q: string, cookie = '') => new Request(`${ORIGEM}/api/google?${q}`, { headers: { cookie } });
const post = (acao: unknown, cookie = '', origin = ORIGEM) => new Request(`${ORIGEM}/api/google`, { method: 'POST', headers: { cookie, origin }, body: JSON.stringify({ acao }) });
const entrou = (cliente: 'web' | 'tv' = 'web') => `treino-google=${trancar(chaves, { renovar: 'RENOVAR-SECRETO', cliente })}`;
const registros = vi.spyOn(console, 'log').mockImplementation(() => {});
afterEach(() => {
  expect(JSON.stringify(registros.mock.calls)).not.toMatch(/SECRETO|segredo/);
  registros.mockClear();
});

describe('a ida e a volta do Google', () => {
  async function ida(m: Mundo) {
    const r = await navegar(ir('acao=entrar'), m);
    const c = cookies(r)['treino-google-ida']!;
    return { url: new URL(r.headers.get('location')!), cookie: `treino-google-ida=${valor(c)}`, c };
  }
  it('pede só a pasta do app, com a permissão que dura e as provas contra troca de conta', async () => {
    const { url, c } = await ida(mundo([]).m);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: 'web-id', scope: ESCOPO, access_type: 'offline', prompt: 'consent', redirect_uri: `${ORIGEM}/api/google`, code_challenge_method: 'S256' });
    expect(c).toMatch(/HttpOnly; Secure; SameSite=Lax/);
    expect(url.href).not.toContain('segredo');
  });
  it('na volta, guarda a permissão cifrada no cookie e manda para Ajustes', async () => {
    const { m, chamadas } = mundo([{ corpo: { refresh_token: 'RENOVAR-SECRETO', access_token: 'x', scope: ESCOPO } }]);
    const { url, cookie } = await ida(m);
    const r = await navegar(ir(`code=abc&state=${url.searchParams.get('state')}`, cookie), m);
    expect(r.headers.get('location')).toBe(`${ORIGEM}/dados?google=ok`);
    const c = cookies(r)['treino-google']!;
    expect(c).not.toContain('SECRETO');
    expect(destrancar(chaves, valor(c))).toEqual({ renovar: 'RENOVAR-SECRETO', cliente: 'web' });
    expect(chamadas[0]!.campos).toMatchObject({ code: 'abc', grant_type: 'authorization_code', client_secret: 'web-segredo' });
    expect(chamadas[0]!.campos.code_verifier!.length).toBeGreaterThanOrEqual(43);
  });
  it.each([
    ['outro estado', 'code=abc&state=outro', 'erro'],
    ['a pessoa recusou', 'error=access_denied&state=ESTADO', 'negado'],
    ['desmarcou o Drive', 'code=abc&state=ESTADO', 'negado'],
  ])('%s: nada é guardado', async (_, q, como) => {
    const { m } = mundo([{ corpo: { refresh_token: 'RENOVAR-SECRETO', scope: 'openid' } }]);
    const { url, cookie } = await ida(m);
    const r = await navegar(ir(q.replace('ESTADO', url.searchParams.get('state')!), cookie), m);
    expect(r.headers.get('location')).toBe(`${ORIGEM}/dados?google=${como}`);
    expect(cookies(r)['treino-google']).toBeUndefined();
  });
  it('sem o cookie da ida, com ele vencido, com o Google fora ou sem as chaves: erro', async () => {
    const { m } = mundo([], { buscar: () => Promise.reject(new Error('fora')) });
    const { url, cookie } = await ida(m);
    const q = `code=abc&state=${url.searchParams.get('state')}`;
    for (const [c, mm] of [['', m], [cookie, { ...m, agora: () => 1_000_000 + 11 * 60_000 }], [cookie, m], [cookie, { ...m, chaves: null }]] as const)
      expect((await navegar(ir(q, c), mm)).headers.get('location')).toBe(`${ORIGEM}/dados?google=erro`);
  });
});

describe('os pedidos do app', () => {
  it('só a própria página pede', async () => {
    const { m, chamadas } = mundo([]);
    expect((await pedir(post('renovar', entrou(), 'https://outro.exemplo'), m)).status).toBe(403);
    expect(chamadas).toHaveLength(0);
  });
  it('renovar devolve a permissão de 1 hora e nunca a que dura', async () => {
    const { m, chamadas } = mundo([{ corpo: { access_token: 'curta', expires_in: 3599 } }]);
    const r = await pedir(post('renovar', entrou('tv')), m);
    expect(await r.json()).toEqual({ token: 'curta', segundos: 3599 });
    expect(chamadas[0]!.campos).toMatchObject({ client_id: 'tv-id', refresh_token: 'RENOVAR-SECRETO' });
    expect(cookies(r)['treino-google']).toContain('Max-Age=34560000');
  });
  it('sem permissão, com ela mexida ou retirada no Google: pede para entrar de novo', async () => {
    expect((await pedir(post('renovar'), mundo([]).m)).status).toBe(401);
    expect((await pedir(post('renovar', 'treino-google=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'), mundo([]).m)).status).toBe(401);
    const r = await pedir(post('renovar', entrou()), mundo([{ status: 400, corpo: { error: 'invalid_grant' } }]).m);
    expect(r.status).toBe(401);
    expect(cookies(r)['treino-google']).toContain('Max-Age=0');
  });
  it('Google fora do ar: falha sem apagar a permissão', async () => {
    const r = await pedir(post('renovar', entrou()), mundo([{ status: 503, corpo: {} }]).m);
    expect(r.status).toBe(502);
    expect(r.headers.getSetCookie()).toEqual([]);
  });
  it('sair só limpa este aparelho; desligar todos desfaz no Google', async () => {
    const s = mundo([]);
    expect(cookies(await pedir(post('sair', entrou()), s.m))['treino-google']).toContain('Max-Age=0');
    expect(s.chamadas).toHaveLength(0);
    const d = mundo([{ corpo: {} }]);
    expect((await pedir(post('desligar-todos', entrou()), d.m)).status).toBe(200);
    expect(d.chamadas[0]).toEqual({ url: 'https://oauth2.googleapis.com/revoke', campos: { token: 'RENOVAR-SECRETO' } });
  });
  it('por código (iPhone): mostra o código, espera e guarda a permissão', async () => {
    const { m } = mundo([
      { corpo: { device_code: 'APARELHO-SECRETO', user_code: 'ABCD-EFGH', verification_url: 'https://www.google.com/device', expires_in: 1800, interval: 5 } },
      { status: 428, corpo: { error: 'authorization_pending' } },
      { status: 403, corpo: { error: 'slow_down' } },
      { corpo: { refresh_token: 'RENOVAR-SECRETO', scope: ESCOPO } },
    ]);
    const r = await pedir(post('codigo'), m);
    const texto = await r.text();
    expect(JSON.parse(texto)).toEqual({ codigo: 'ABCD-EFGH', endereco: 'https://www.google.com/device', segundos: 1800, intervalo: 5 });
    const c = `treino-google-codigo=${valor(cookies(r)['treino-google-codigo']!)}`;
    expect(await (await pedir(post('esperar', c), m)).json()).toEqual({ situacao: 'espere' });
    expect(await (await pedir(post('esperar', c), m)).json()).toEqual({ situacao: 'espere', devagar: true });
    const ok = await pedir(post('esperar', c), m);
    expect(await ok.json()).toEqual({ situacao: 'ok' });
    expect(destrancar(chaves, valor(cookies(ok)['treino-google']!))).toEqual({ renovar: 'RENOVAR-SECRETO', cliente: 'tv' });
  });
  it('código recusado, vencido ou nunca pedido', async () => {
    const c = `treino-google-codigo=${trancar(chaves, { device: 'd' })}`;
    expect(await (await pedir(post('esperar', c), mundo([{ status: 403, corpo: { error: 'access_denied' } }]).m)).json()).toEqual({ situacao: 'negado' });
    expect(await (await pedir(post('esperar', c), mundo([{ status: 400, corpo: { error: 'expired_token' } }]).m)).json()).toEqual({ situacao: 'venceu' });
    expect(await (await pedir(post('esperar'), mundo([]).m)).json()).toEqual({ situacao: 'venceu' });
  });
  it('pedido desconhecido, corpo que não é JSON e função sem as chaves', async () => {
    expect((await pedir(post('outra'), mundo([]).m)).status).toBe(400);
    expect((await pedir(new Request(`${ORIGEM}/api/google`, { method: 'POST', headers: { origin: ORIGEM }, body: '{' }), mundo([]).m)).status).toBe(400);
    expect((await pedir(post('renovar'), mundo([], { chaves: null }).m)).status).toBe(503);
  });
});
