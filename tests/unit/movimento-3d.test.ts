import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { APROVADOS } from '../../src/engine/novo/aprovados';
import { baixar } from '../../src/engine/tresd/arquivo';
import { GRUPOS } from '../../src/engine/tresd/cores';
import { Movimento, OSSOS, pose } from '../../src/engine/tresd/movimento';
import type { Cabecalho3d } from '../../src/engine/tresd/tipos';

// Os arquivos do movimento em 3D (docs/animacao-3d.md), lidos como o app lê. Que eles são o que o motor calcula é a
// conferência lenta, `npm run conferir:animacao` (cerca de 1 min).

const ids = Object.keys(APROVADOS).sort();
const PASTA = 'src/engine/tresd/dados';
const nomes = (pasta: string, fim: string) => readdirSync(pasta).filter((f) => f.endsWith(fim)).map((f) => f.slice(0, -fim.length)).sort();
const texto = (id: string) => JSON.parse(readFileSync(`src/conteudo/exercicios/${id}.json`, 'utf8')) as { errors: { title: string }[] };
const movimentos = new Map<string, Movimento>();

beforeAll(async () => {
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(existsSync(url) ? new Response(readFileSync(url)) : new Response('', { status: 404 })));
  await Promise.all(ids.map(async (id) => movimentos.set(id, new Movimento(await baixar<Cabecalho3d>(`${PASTA}/${id}.bin`)))));
}, 30_000);
afterAll(() => vi.unstubAllGlobals());
const cada = (f: (m: Movimento, id: string) => void) => ids.forEach((id) => f(movimentos.get(id)!, id));
/** A maior distância (mm) que um osso anda de um ponto para o seguinte, e a soma do caminho. */
function passos(m: Movimento, erro: string, trecho: number) {
  const t = m.trechos(erro)[trecho]!;
  const P = Array.from({ length: t.ossos.pontos }, (_, i) => pose(t, i, new Float32Array(OSSOS * 7)));
  const d = P.slice(1).map((p, i) => Math.max(...Array.from({ length: OSSOS }, (_, o) => Math.hypot(...[4, 5, 6].map((k) => p[o * 7 + k]! - P[i]![o * 7 + k]!)))));
  return { maior: Math.max(0, ...d), total: d.reduce((s, v) => s + v, 0) };
}

describe('o movimento em 3D dos exercícios', () => {
  it('cada exercício animado tem o arquivo do movimento e a miniatura, e não sobra nenhum', () => {
    expect(nomes(PASTA, '.bin')).toEqual(ids);
    expect(nomes('public/miniaturas', '.webp')).toEqual(ids);
  });

  it('os erros de cada exercício são os do texto do guia, na mesma ordem, e cada um tem a sua demonstração', () => {
    // pelo título, como a tela procura: os ids do texto e os do motor são diferentes em 58 exercícios, e nesses a aba Erros
    // mostrava o movimento certo (01/01/2027). Os erros de ritmo que o motor não desenha estão em motor-novo-ponte.test.ts.
    cada((m, id) => {
      const doTexto = texto(id).errors.map((e) => e.title);
      const do3d = m.c.erros.map((e) => e.titulo);
      expect(do3d.length, id).toBeGreaterThan(0);
      expect(doTexto.filter((e) => do3d.includes(e)), id).toEqual(do3d);
      for (const e of m.c.erros) expect(m.c.modos[e.id], `${id}: ${e.titulo}`).toBeDefined();
    });
  });

  it('todo exercício tem músculo principal, e todo músculo tem nome e cor', () => {
    cada((m, id) => {
      expect(m.c.musculos.some(([, p]) => p === 'p'), id).toBe(true);
      for (const [g] of m.c.musculos) expect(GRUPOS[g], `${id}: ${g}`).toBeDefined();
    });
  });

  it('nenhum osso salta: nem entre dois pontos, nem de uma fase para a seguinte, no certo e nos erros', () => {
    const saltos: string[] = [];
    cada((m, id) => {
      for (const erro of Object.keys(m.c.modos)) {
        const nome = `${id} ${erro || 'certo'}`;
        m.trechos(erro).forEach((_, k) => {
          const { maior, total } = passos(m, erro, k);
          if (maior > 110 && maior > 0.2 * total) saltos.push(`${nome}: ${Math.round(maior)} mm num passo só`);
        });
        // o fim de cada fase é o começo da próxima, e a volta fecha
        m.c.fases.forEach((f, i) => {
          const g = m.c.fases[(i + 1) % m.c.fases.length]!;
          const [a, b] = [[f.trecho, f.ate], [g.trecho, g.de]].map(([t, x]) => pose(m.trechos(erro)[t!]!, x! * m.c.passos, new Float32Array(OSSOS * 7)));
          for (let o = 0; o < OSSOS; o++) {
            const d = Math.hypot(...[4, 5, 6].map((c) => a![o * 7 + c]! - b![o * 7 + c]!));
            if (d > 30) saltos.push(`${nome}: ${Math.round(d)} mm entre "${f.nome}" e "${g.nome}"`);
          }
        });
      }
    });
    expect([...new Set(saltos)]).toEqual([]);
  });

  it('o giro de cada osso continua unitário entre dois pontos', () => {
    const P = new Float32Array(OSSOS * 7);
    cada((m, id) => {
      for (const t of m.trechos('')) {
        pose(t, t.ossos.pontos > 1 ? 7.5 : 0, P);
        for (let o = 0; o < OSSOS; o++) expect(Math.hypot(P[o * 7]!, P[o * 7 + 1]!, P[o * 7 + 2]!, P[o * 7 + 3]!), id).toBeCloseTo(1, 4);
      }
    });
  });

  it('o relógio dá a volta, e um erro que não existe mostra o movimento certo', () => {
    const m = movimentos.get('goblet')!;
    expect(m.instante(0)).toEqual(m.instante(m.T));
    expect(m.instante(-0.5).fase).toBe(m.instante(m.T - 0.5).fase);
    for (let t = 0; t < m.T; t += 0.05) {
      const { x } = m.instante(t);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(m.c.passos);
    }
    expect(m.trechos('não existe')).toBe(m.trechos(''));
  });

  it('um arquivo que não baixa dá erro, para a tela voltar ao desenho de antes', async () => {
    await expect(baixar(`${PASTA}/nao-existe.bin`)).rejects.toThrow(/não baixou/);
  });
});
