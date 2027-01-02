import type { BrowserContext } from '@playwright/test';

/**
 * Um Google de mentira: a tela de permissão, a renovação (api/google.ts) e a pasta do app no Drive são respondidas aqui. Nada
 * sai da máquina. Cada contexto do navegador é um aparelho.
 */
type Arquivo = { name: string; texto: string; v: number };
export class Google {
  arquivos = new Map<string, Arquivo>();
  permissao = true;
  cheio = false;
  negar = false;
  n = 0;
  acoes: string[] = [];
  /** Os aparelhos que entraram (o cookie do servidor). */
  dentro = new Set<BrowserContext>();
  /** Para a entrada por código: quantas esperas até a pessoa digitar. */
  esperas = 1;

  async ligar(c: BrowserContext) {
    await c.route('**/api/google**', async (rota) => {
      const r = rota.request();
      if (r.method() === 'GET') {
        if (!this.negar) this.dentro.add(c);
        return rota.fulfill({ status: 302, headers: { location: `/dados?google=${this.negar ? 'negado' : 'ok'}` } });
      }
      const { acao } = r.postDataJSON() as { acao: string };
      this.acoes.push(acao);
      const json = (corpo: unknown, status = 200) => rota.fulfill({ status, json: corpo });
      if (acao === 'codigo') return json({ codigo: 'ABCD-EFGH', endereco: 'https://www.google.com/device', segundos: 900, intervalo: 0.2 });
      if (acao === 'esperar') {
        if (this.esperas-- > 0) return json({ situacao: 'espere' });
        this.dentro.add(c);
        return json({ situacao: 'ok' });
      }
      if (acao === 'sair') this.dentro.delete(c);
      if (acao === 'desligar-todos') this.dentro.clear();
      if (acao === 'renovar') return this.dentro.has(c) ? json({ token: 'curta', segundos: 3599 }) : json({ codigo: 'entrar' }, 401);
      return json({ ok: true });
    });
    await c.route('https://www.googleapis.com/**', async (rota) => {
      const r = rota.request();
      const u = new URL(r.url());
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const json = (corpo: unknown, status = 200) => rota.fulfill({ status, headers: cors, json: corpo });
      if (r.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cors });
      if (!this.dentro.has(c)) return json({}, 401);
      const id = /files\/([^/?]+)/.exec(u.pathname)?.[1];
      if (r.method() !== 'GET' && r.method() !== 'DELETE' && this.cheio) return json({ error: { errors: [{ reason: 'storageQuotaExceeded' }] } }, 403);
      if (r.method() === 'POST') {
        const partes = r.postData()!.split('\r\n');
        this.arquivos.set(`f${this.n++}`, { name: (JSON.parse(partes[3]!) as { name: string }).name, texto: partes[7]!, v: 1 });
        return json({});
      }
      if (!id) return json({ files: [...this.arquivos].map(([i, a]) => ({ id: i, name: a.name, version: String(a.v) })) });
      const a = this.arquivos.get(id);
      if (!a) return json({}, 404);
      if (r.method() === 'DELETE') this.arquivos.delete(id);
      if (r.method() === 'PATCH') this.arquivos.set(id, { ...a, texto: r.postData()!, v: a.v + 1 });
      if (u.searchParams.get('alt') === 'media') return rota.fulfill({ headers: cors, body: a.texto });
      return r.method() === 'DELETE' ? rota.fulfill({ status: 204, headers: cors }) : json({ version: String(a.v) });
    });
  }
  treinos = () => (JSON.parse([...this.arquivos.values()].find((a) => a.name === 'atual.json')?.texto ?? '{"estado":{"historico":[]}}') as { estado: { historico: unknown[] } }).estado.historico.length;
}
