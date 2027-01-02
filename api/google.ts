import { navegar, pedir, type Chaves, type Mundo } from './_lib/google.js';

// "Entrar com Google". As regras estão em _lib/google.ts. Variáveis de ambiente (Vercel), do cadastro do app no Google Cloud:
// GOOGLE_WEB_ID e GOOGLE_WEB_SEGREDO (cliente "Aplicativo da Web"), GOOGLE_TV_ID e GOOGLE_TV_SEGREDO (cliente "TVs e
// dispositivos de entrada limitada"). Sem elas, a função responde "desligado" e o app nem mostra o botão (vite.config.ts).
function mundo(req: Request): Mundo {
  const { GOOGLE_WEB_ID = '', GOOGLE_WEB_SEGREDO = '', GOOGLE_TV_ID = '', GOOGLE_TV_SEGREDO = '' } = process.env;
  const chaves: Chaves | null =
    GOOGLE_WEB_ID && GOOGLE_WEB_SEGREDO && GOOGLE_TV_ID && GOOGLE_TV_SEGREDO
      ? { web: { id: GOOGLE_WEB_ID, segredo: GOOGLE_WEB_SEGREDO }, tv: { id: GOOGLE_TV_ID, segredo: GOOGLE_TV_SEGREDO } }
      : null;
  return { chaves, origem: `https://${req.headers.get('host') ?? ''}`, buscar: fetch, agora: Date.now };
}

export const GET = (req: Request): Promise<Response> => navegar(req, mundo(req));
export const POST = (req: Request): Promise<Response> => pedir(req, mundo(req));
