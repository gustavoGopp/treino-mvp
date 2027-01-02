import type { Base } from './juntar';
import { lerLocal, LOCAL, gravarLocal, apagarLocal } from '../app/local';

// O caminho até o Google: a permissão vem do servidor do app (api/google.ts) e vale cerca de 1 hora, só na memória; os
// arquivos vão e vêm direto entre o aparelho e a pasta do app no Drive da pessoa.

/** `entrar`: a permissão acabou. `cheio`: o Drive não tem espaço. `rede`: sem internet. */
export type Motivo = 'entrar' | 'cheio' | 'rede' | 'erro';
export class Falha extends Error {
  constructor(readonly motivo: Motivo) {
    super(motivo);
  }
}

const buscar = (url: string, init?: RequestInit): Promise<Response> =>
  fetch(url, init).catch(() => {
    throw new Falha('rede');
  });

export async function servidor<T>(acao: 'renovar' | 'sair' | 'desligar-todos' | 'codigo' | 'esperar'): Promise<T> {
  const r = await buscar('/api/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao }) });
  if (r.status === 401) throw new Falha('entrar');
  if (!r.ok) throw new Falha('erro');
  return (await r.json().catch(() => {
    throw new Falha('erro');
  })) as T;
}

let permissao: { token: string; ate: number } | undefined;
export const esquecerPermissao = () => (permissao = undefined);
async function token(): Promise<string> {
  if (!permissao || permissao.ate < Date.now()) {
    const { token, segundos } = await servidor<{ token: string; segundos: number }>('renovar');
    permissao = { token, ate: Date.now() + (segundos - 60) * 1000 };
  }
  return permissao.token;
}

const BASE = 'https://www.googleapis.com/';
async function drive(caminho: string, init: RequestInit = {}, denovo = true): Promise<Response> {
  const t = await token();
  const r = await buscar(BASE + caminho, { ...init, cache: 'no-store', headers: { ...init.headers, authorization: `Bearer ${t}` } });
  if (r.ok) return r;
  if (r.status === 401) {
    esquecerPermissao();
    if (denovo) return drive(caminho, init, false);
    throw new Falha('entrar');
  }
  const texto = await r.text().catch(() => '');
  if (/storageQuotaExceeded/.test(texto)) throw new Falha('cheio');
  if (/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(texto)) throw new Falha('entrar');
  throw new Falha('erro');
}

export type Arquivo = { id: string; name: string; version: string };
export type Drive = {
  listar: () => Promise<Arquivo[]>;
  ler: (id: string) => Promise<string>;
  versao: (id: string) => Promise<string>;
  criar: (nome: string, texto: string) => Promise<void>;
  trocar: (id: string, texto: string) => Promise<void>;
  apagar: (id: string) => Promise<void>;
};
const JSON_ = 'application/json';
export const driveDaPessoa: Drive = {
  listar: async () => {
    const r = await drive('drive/v3/files?spaces=appDataFolder&pageSize=1000&orderBy=createdTime&fields=files(id,name,version)');
    return ((await r.json()) as { files?: Arquivo[] }).files ?? [];
  },
  ler: async (id) => (await drive(`drive/v3/files/${id}?alt=media`)).text(),
  versao: async (id) => ((await (await drive(`drive/v3/files/${id}?fields=version`)).json()) as Arquivo).version,
  criar: async (nome, texto) => {
    const corte = `treino${crypto.randomUUID()}`;
    const parte = (t: string) => `--${corte}\r\ncontent-type: ${JSON_}; charset=UTF-8\r\n\r\n${t}\r\n`;
    await drive('upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST',
      headers: { 'content-type': `multipart/related; boundary=${corte}` },
      body: `${parte(JSON.stringify({ name: nome, parents: ['appDataFolder'] }))}${parte(texto)}--${corte}--`,
    });
  },
  trocar: async (id, texto) => void (await drive(`upload/drive/v3/files/${id}?uploadType=media&fields=id`, { method: 'PATCH', headers: { 'content-type': JSON_ }, body: texto })),
  apagar: async (id) => void (await drive(`drive/v3/files/${id}`, { method: 'DELETE' })),
};

/**
 * O que este aparelho lembra da ligação. Nenhum treino e nenhuma resposta: só datas.
 * `ligado` ausente: a pessoa aceitou e foi para a tela do Google. `base`: as datas da saúde e do "O que evitar" na última
 * vez em que este aparelho e o Drive ficaram iguais (juntar.ts). `em`: quando isso foi. `codigo`: a entrada por código a meio caminho.
 */
export type Codigo = { codigo: string; endereco: string; intervalo: number; ate: number };
export type Ligacao = { aceitoEm: string; ligado?: true; base?: Base; em?: string; codigo?: Codigo; mesmaPessoa?: true };
export function lerLigacao(): Ligacao | null {
  try {
    const l = JSON.parse(lerLocal(LOCAL.google)) as Ligacao;
    return l && typeof l.aceitoEm === 'string' ? l : null;
  } catch {
    return null;
  }
}
export const gravarLigacao = (l: Ligacao | null) => (l ? gravarLocal(LOCAL.google, JSON.stringify(l)) : apagarLocal(LOCAL.google));
