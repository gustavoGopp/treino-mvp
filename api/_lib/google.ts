import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

// "Entrar com Google" (01/01/2027; escolha do Gustavo). O servidor só troca e renova a permissão: os treinos vão do aparelho
// direto para o Drive da pessoa e nunca passam por aqui. Nada é guardado no servidor: a permissão que dura fica cifrada num
// cookie do próprio aparelho, que o código da página não lê. Nenhum token entra nos registros.

export const ESCOPO = 'https://www.googleapis.com/auth/drive.appdata';
export type Chaves = { web: { id: string; segredo: string }; tv: { id: string; segredo: string } };
type Cliente = keyof Chaves;
type Buscar = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
export type Mundo = { chaves: Chaves | null; origem: string; buscar: Buscar; agora: () => number };

const CAMINHO = '/api/google';
const COOKIE = { permissao: 'treino-google', ida: 'treino-google-ida', codigo: 'treino-google-codigo' } as const;
/** O navegador limita a 400 dias; cada renovação recomeça a conta. */
const DURA_SEG = 400 * 24 * 60 * 60;

const cifra = (c: Chaves) => Buffer.from(hkdfSync('sha256', c.web.segredo, 'treino-mvp', 'cookie do google', 32));
export function trancar(c: Chaves, dado: unknown): string {
  const iv = randomBytes(12);
  const k = createCipheriv('aes-256-gcm', cifra(c), iv);
  const corpo = Buffer.concat([k.update(JSON.stringify(dado), 'utf8'), k.final()]);
  return Buffer.concat([iv, k.getAuthTag(), corpo]).toString('base64url');
}
export function destrancar<T>(c: Chaves, texto: string | undefined): T | null {
  if (!texto) return null;
  try {
    const b = Buffer.from(texto, 'base64url');
    const k = createDecipheriv('aes-256-gcm', cifra(c), b.subarray(0, 12), { authTagLength: 16 });
    k.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([k.update(b.subarray(28)), k.final()]).toString('utf8')) as T;
  } catch {
    return null; // mexido, ou de outra chave
  }
}

const guardar = (nome: string, valor: string, seg: number) => `${nome}=${valor}; Path=${CAMINHO}; Max-Age=${seg}; HttpOnly; Secure; SameSite=Lax`;
const apagar = (nome: string) => guardar(nome, '', 0);
function lerCookie(req: Request, nome: string): string | undefined {
  const par = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${nome}=`));
  return par?.slice(nome.length + 1) || undefined;
}
function responder(corpo: unknown, status = 200, cookies: string[] = []): Response {
  const h = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(corpo), { status, headers: h });
}
function mandarPara(url: string, cookies: string[]): Response {
  const h = new Headers({ location: url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
}

type Resposta = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string } & Record<string, unknown>;
async function google(m: Mundo, caminho: string, campos: Record<string, string>): Promise<{ ok: boolean; status: number; j: Resposta }> {
  const r = await m.buscar(`https://oauth2.googleapis.com/${caminho}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(campos).toString(),
  });
  return { ok: r.ok, status: r.status, j: ((await r.json().catch(() => ({}))) ?? {}) as Resposta };
}
const daChave = (c: Chaves, cliente: Cliente) => ({ client_id: c[cliente].id, client_secret: c[cliente].segredo });
/** Na tela do Google, a pessoa pode desmarcar a permissão do Drive e seguir: sem ela, não há o que guardar. */
const temEscopo = (j: Resposta) => (j.scope ?? '').split(' ').includes(ESCOPO);

type Ida = { estado: string; prova: string; ate: number };
type Permissao = { renovar: string; cliente: Cliente };

/** GET: a ida para o Google (`?acao=entrar`) e a volta dele (`?code=…&state=…`). Sempre termina num redirecionamento. */
export async function navegar(req: Request, m: Mundo): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const voltar = (como: 'ok' | 'negado' | 'erro', cookies: string[] = []) => mandarPara(`${m.origem}/dados?google=${como}`, [apagar(COOKIE.ida), ...cookies]);
  if (!m.chaves) return voltar('erro');
  const retorno = `${m.origem}${CAMINHO}`;

  if (q.get('acao') === 'entrar') {
    const ida: Ida = { estado: randomBytes(24).toString('base64url'), prova: randomBytes(48).toString('base64url'), ate: m.agora() + 10 * 60_000 };
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: m.chaves.web.id,
      redirect_uri: retorno,
      response_type: 'code',
      scope: ESCOPO,
      access_type: 'offline',
      // sem isto, quem entra pela 2ª vez não recebe a permissão que dura
      prompt: 'consent',
      state: ida.estado,
      code_challenge: createHash('sha256').update(ida.prova).digest('base64url'),
      code_challenge_method: 'S256',
    }).toString();
    return mandarPara(url.toString(), [guardar(COOKIE.ida, trancar(m.chaves, ida), 600)]);
  }

  const ida = destrancar<Ida>(m.chaves, lerCookie(req, COOKIE.ida));
  const estado = Buffer.from(q.get('state') ?? '');
  const esperado = Buffer.from(ida?.estado ?? '');
  if (!ida || ida.ate < m.agora() || estado.length !== esperado.length || !timingSafeEqual(estado, esperado)) return voltar('erro');
  if (q.get('error')) return voltar(q.get('error') === 'access_denied' ? 'negado' : 'erro');
  const code = q.get('code');
  if (!code) return voltar('erro');
  try {
    const { ok, j } = await google(m, 'token', { ...daChave(m.chaves, 'web'), grant_type: 'authorization_code', code, code_verifier: ida.prova, redirect_uri: retorno });
    if (!ok || !j.refresh_token) return voltar('erro');
    if (!temEscopo(j)) return voltar('negado');
    return voltar('ok', [guardar(COOKIE.permissao, trancar(m.chaves, { renovar: j.refresh_token, cliente: 'web' } satisfies Permissao), DURA_SEG)]);
  } catch {
    return voltar('erro');
  }
}

/** POST: renovar a permissão, sair, desligar todos os aparelhos e a entrada por código (iPhone com o app instalado). */
export async function pedir(req: Request, m: Mundo): Promise<Response> {
  // só a própria página pede: outro site não pode usar o cookie da pessoa
  if (req.headers.get('origin') !== m.origem) return responder({ codigo: 'pedido' }, 403);
  if (!m.chaves) return responder({ codigo: 'desligado' }, 503);
  let acao: unknown;
  try {
    acao = ((await req.json()) as { acao?: unknown } | null)?.acao;
  } catch {
    return responder({ codigo: 'pedido' }, 400);
  }
  const permissao = destrancar<Permissao>(m.chaves, lerCookie(req, COOKIE.permissao));
  try {
    switch (acao) {
      case 'renovar': {
        if (!permissao) return responder({ codigo: 'entrar' }, 401);
        const { ok, status, j } = await google(m, 'token', { ...daChave(m.chaves, permissao.cliente), grant_type: 'refresh_token', refresh_token: permissao.renovar });
        // a pessoa tirou a permissão, ou ela venceu por falta de uso
        if (j.error === 'invalid_grant') return responder({ codigo: 'entrar' }, 401, [apagar(COOKIE.permissao)]);
        if (!ok || !j.access_token) throw new Error(`google ${status}`);
        return responder({ token: j.access_token, segundos: j.expires_in ?? 0 }, 200, [guardar(COOKIE.permissao, trancar(m.chaves, { ...permissao, renovar: j.refresh_token ?? permissao.renovar }), DURA_SEG)]);
      }
      case 'sair':
        return responder({ ok: true }, 200, [apagar(COOKIE.permissao), apagar(COOKIE.codigo)]);
      case 'desligar-todos': {
        // desfaz a permissão no Google: vale para todos os aparelhos da pessoa
        if (!permissao) return responder({ codigo: 'entrar' }, 401);
        const { ok, j } = await google(m, 'revoke', { token: permissao.renovar });
        if (!ok && j.error !== 'invalid_token') throw new Error('revogar');
        return responder({ ok: true }, 200, [apagar(COOKIE.permissao)]);
      }
      case 'codigo': {
        const { ok, j } = await google(m, 'device/code', { client_id: m.chaves.tv.id, scope: ESCOPO });
        const { device_code, user_code, verification_url, expires_in, interval } = j;
        if (!ok || typeof device_code !== 'string' || typeof user_code !== 'string' || typeof verification_url !== 'string') throw new Error('codigo');
        const seg = Number(expires_in) || 900;
        return responder({ codigo: user_code, endereco: verification_url, segundos: seg, intervalo: Number(interval) || 5 }, 200, [guardar(COOKIE.codigo, trancar(m.chaves, { device: device_code }), seg)]);
      }
      case 'esperar': {
        const c = destrancar<{ device: string }>(m.chaves, lerCookie(req, COOKIE.codigo));
        if (!c) return responder({ situacao: 'venceu' });
        const { ok, j } = await google(m, 'token', { ...daChave(m.chaves, 'tv'), device_code: c.device, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' });
        if (ok && j.refresh_token)
          return temEscopo(j)
            ? responder({ situacao: 'ok' }, 200, [apagar(COOKIE.codigo), guardar(COOKIE.permissao, trancar(m.chaves, { renovar: j.refresh_token, cliente: 'tv' } satisfies Permissao), DURA_SEG)])
            : responder({ situacao: 'negado' }, 200, [apagar(COOKIE.codigo)]);
        if (j.error === 'authorization_pending') return responder({ situacao: 'espere' });
        if (j.error === 'slow_down') return responder({ situacao: 'espere', devagar: true });
        return responder({ situacao: j.error === 'access_denied' ? 'negado' : 'venceu' }, 200, [apagar(COOKIE.codigo)]);
      }
      default:
        return responder({ codigo: 'pedido' }, 400);
    }
  } catch {
    console.log(JSON.stringify({ evento: 'google', acao, falhou: true })); // sem token, sem IP
    return responder({ codigo: 'falhou' }, 502);
  }
}
