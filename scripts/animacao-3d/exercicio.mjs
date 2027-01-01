// O que o palco 3D guarda de um exercício: as fases, as câmeras, os músculos, e a pose e as peças em cada ponto.
import { readFileSync } from 'node:fs';
import { MOTOR } from './motor.mjs';
import { Q, V } from './contas.mjs';
import { ANGS, ANTES, ATRAS, CP, GRUPO, LADO, MAO, POSE, VISTA, aparelho, clona, vestir } from './vestir.mjs';
import { Numeros } from './arquivo.mjs';
for (const b of ['bloco-1', 'bloco-2', 'bloco-3', 'bloco-4', 'bloco-5', 'bloco-6', 'comum']) await import(`./ajustes/${b}.mjs`);

const ler = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const VISTAS = ler('./vistas.json');
/** As juntas do corpo no repouso e onde a mão segura (mm): saem junto com a malha (./empacotar-corpo.mjs). */
export const CORPO = ler('./corpo/juntas.json');
/** Quantos passos cada trecho do movimento guarda. */
export const PASSOS = 32;
const OSSOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const LADOS = ['L', 'R'];

// Cada osso gira pelo lado certo em relação ao osso de cima: o braço acima da cabeça passa por fora, não por trás do corpo.
const PAI = [[15, 0], [1, 15], [16, 1], [2, 16], [3, 0], [4, 3], [5, 4], [9, 0], [10, 9], [11, 10], [6, 1], [7, 6], [8, 7], [12, 1], [13, 12], [14, 13]]; // prettier-ignore
function sinais(P) {
  for (const [o, p] of PAI) {
    const q = P[o][0];
    const r = P[p][0];
    let d = q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3];
    if ((o === 6 || o === 12) && Math.abs(d) < 0.6) {
      const x = o === 6 ? 1 : -1;
      const rel = Q.m([r[0], -r[1], -r[2], -r[3]], q);
      const fora = (k) => {
        const h = [1 + k * rel[0], k * rel[1], k * rel[2], k * rel[3]];
        const l = Math.hypot(...h) || 1;
        const v = Q.r(h.map((u) => u / l), [x * 0.25, 0, -1]); // prettier-ignore
        return v[0] * x * 0.8 - v[1];
      };
      d = fora(1) - fora(-1);
    }
    if (d < 0) P[o][0] = q.map((u) => -u);
  }
}

/** Um instante: os ossos, as peças, as mãos e o ângulo da junta que mais mexe. */
export function instanteDe(id, u, erro) {
  const q = MOTOR.EXERCICIOS[id].quadro(CP, u, erro);
  const e = ANTES[id] ? ANTES[id](clona(q.esq), u, erro) : q.esq;
  const ossos = vestir(CORPO, e);
  POSE[id]?.(ossos, e, CORPO, u);
  sinais(ossos);
  const mao = (k) => (MAO[id] ? MAO[id](k, u) : e.lado[k].formaMao) === 'aberta';
  return { q, e, ossos, pecas: aparelho(id, q, u, erro), aberta: LADOS.map(mao) };
}

const anguloDe = (junta, lado, i) => {
  if (!i.entre) return angulo(junta, lado, i.e);
  const [A, B, w] = i.entre;
  return angulo(junta, lado, A.e) * (1 - w) + angulo(junta, lado, B.e) * w;
};
const angulo = (junta, lado, e) => {
  if (junta !== 'quadril') return ANGS.find((a) => a[0] === junta)[1](e.lado[lado]);
  const coxa = V.u(V.s(e.lado.L.joelho, e.lado.L.quadril));
  return 180 - (Math.acos(Math.min(1, Math.max(-1, V.p(coxa, V.u(e.torax.y))))) * 180) / Math.PI;
};

/** A caixa que a câmera enquadra (cm): o corpo no ciclo todo e as peças perto dele. */
function caixa(id) {
  const x = MOTOR.EXERCICIOS[id];
  const cx = [0, 1, 2].map(() => [Infinity, -Infinity]);
  const junta = (p) =>
    p.forEach((v, i) => {
      cx[i][0] = Math.min(cx[i][0], v);
      cx[i][1] = Math.max(cx[i][1], v);
    });
  for (const u of [0, 0.5, 1]) {
    const e = x.quadro(CP, u).esq;
    junta(V.a(e.cabeca.o, V.e(e.cabeca.y, 18)));
    junta(e.cabeca.o);
    junta(e.pelve.o);
    for (const k of LADOS) for (const n of ['joelho', 'tornozelo', 'bola', 'calcanhar', 'ombro', 'cotovelo', 'punho', 'pegada']) junta(e.lado[k][n]);
  }
  const so = cx.map((c) => [...c]);
  for (const u of [0, 1])
    for (const g of aparelho(id, x.quadro(CP, u), u)) {
      const pontos = g.p
        ? [g.o, V.a(g.o, g.ext)].flatMap((o) => g.p.filter((_, i) => i % 3 === 0).map((t) => V.a(o, V.a(V.e(g.e1, t[0]), V.e(g.e2, t[1])))))
        : g.fio || g.placa || [V.a(g.esfera, [g.r, g.r, g.r]), V.a(g.esfera, [-g.r, -g.r, -g.r])];
      for (const v of pontos) junta(v.map((t, i) => Math.min(Math.max(t, so[i][0] - 38), so[i][1] + 38)));
    }
  return { centro: cx.map((c) => (c[0] + c[1]) / 200), tamanho: cx.map((c) => (c[1] - c[0]) / 100) };
}

/**
 * Os pontos do trecho [a, b] em que a junta mais rápida andou partes iguais do caminho. O tempo de cada fase é o da
 * ficha; dentro dela, o app acelera e freia uma vez só sobre estes pontos (antes, a suavidade do tempo se somava à da
 * pose e o meio do movimento saía num tranco).
 */
function pontosIguais(id, a, b) {
  const x = MOTOR.EXERCICIOS[id];
  const s = [0];
  let antes = null;
  for (let i = 0; i <= PASSOS; i++) {
    const e = x.quadro(CP, a + ((b - a) * i) / PASSOS).esq;
    const p = LADOS.flatMap((l) => ['ombro', 'cotovelo', 'punho', 'quadril', 'joelho', 'bola'].map((j) => e.lado[l][j]));
    p.push(e.cabeca.o);
    if (antes) s.push(s[i - 1] + Math.max(...p.map((v, j) => V.n(V.s(v, antes[j])))));
    antes = p;
  }
  const total = s[PASSOS];
  return Array.from({ length: PASSOS + 1 }, (_, i) => {
    if (total < 1) return a + ((b - a) * i) / PASSOS;
    const z = (i / PASSOS) * total;
    let j = 1;
    while (j < PASSOS && s[j] < z) j++;
    const w = Math.min(Math.max((z - s[j - 1]) / (s[j] - s[j - 1] || 1), 0), 1);
    return a + ((b - a) * (j - 1 + w)) / PASSOS;
  });
}

// ---------- as demonstrações de erro que saltam ----------
const SALTO = 11; // cm de um ponto para o seguinte, e mais de 20% do caminho inteiro num passo só
const mistura = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
/** O vetor unitário entre dois; se eles se anulam, fica o mais perto. */
const rumo = (a, b, w) => {
  const m = mistura(a, b, w);
  return V.n(m) > 1e-6 ? V.u(m) : V.n(w < 0.5 ? a : b) ? V.u(w < 0.5 ? a : b) : a;
};
const giro = (a, b, w) => V.u(mistura(a, a.reduce((s, v, i) => s + v * b[i], 0) < 0 ? b.map((v) => -v) : b, w));
const inverso = (q) => [q[0], -q[1], -q[2], -q[3]];
/** Um instante entre dois. Cada osso sai preso ao de cima, para o braço e a perna não encolherem no caminho. */
function entre(A, B, w) {
  if (w < 1e-6 || w > 1 - 1e-6) return w < 0.5 ? A : B;
  const perto = w < 0.5 ? A : B;
  const ossos = { ...perto.ossos };
  const poe = (k, pos) => (ossos[k] = [giro(A.ossos[k][0], B.ossos[k][0], w), perto.ossos[k][1], pos]);
  poe(0, mistura(A.ossos[0][2], B.ossos[0][2], w));
  for (const [o, p] of PAI) {
    const preso = ({ ossos: O }) => Q.r(inverso(O[p][0]), V.s(O[o][2], O[p][2]));
    poe(o, V.a(ossos[p][2], Q.r(ossos[p][0], mistura(preso(A), preso(B), w))));
  }
  sinais(ossos);
  const pecas = perto.pecas.map((g, i) => {
    const [x, y] = [A.pecas[i], B.pecas[i]];
    if (!x || !y || x.m !== y.m) return g;
    if (x.p && y.p && x.p.length === y.p.length) {
      let e1 = rumo(x.e1, y.e1, w);
      let e2 = rumo(x.e2, y.e2, w);
      e2 = V.s(e2, V.e(e1, V.p(e1, e2)));
      if (V.n(e2) > 0.1) e2 = V.u(e2);
      else ({ e1, e2 } = g); // a peça virou de ponta-cabeça: fica a posição mais perto
      const r = { ...g, o: mistura(x.o, y.o, w), e1, e2, p: x.p.map((v, k) => mistura(v, y.p[k], w)) };
      r.ext = V.e(rumo(x.ext, y.ext, w), V.n(x.ext));
      return r;
    }
    if (x.fio && y.fio && x.fio.length === y.fio.length) return { ...g, fio: x.fio.map((v, k) => mistura(v, y.fio[k], w)) };
    if (x.esfera && y.esfera) return { ...g, esfera: mistura(x.esfera, y.esfera, w) };
    return g;
  });
  return { ...perto, ossos, pecas, entre: [A, B, w] };
}
/**
 * Cinco demonstrações de erro do motor trocam de posição de um ponto para o outro (o corpo "desaba" ou "sai do lugar").
 * Nelas, os pontos são redistribuídos pelo caminho andado, e o salto vira um trecho percorrido.
 */
function semSalto(I) {
  const s = [0];
  let maior = 0;
  for (let i = 1; i < I.length; i++) {
    const d = Math.max(...OSSOS.map((k) => V.n(V.s(I[i].ossos[k][2], I[i - 1].ossos[k][2])))) / 10;
    maior = Math.max(maior, d);
    s.push(s[i - 1] + d);
  }
  if (maior < SALTO || maior < 0.2 * s[s.length - 1]) return I;
  const n = I.length - 1;
  return I.map((_, i) => {
    const z = (i / n) * s[n];
    let j = 1;
    while (j < n && s[j] < z) j++;
    return entre(I[j - 1], I[j], Math.min(1, Math.max(0, (z - s[j - 1]) / (s[j] - s[j - 1] || 1))));
  });
}

// ---------- as peças ----------
const r2 = (v) => Math.round(v * 100) / 100;
const emMm = (p) => p.map((v) => Math.round(v * 80)); // oitavos de milímetro, a partir de cm
const emQ = (q) => q.map((v) => Math.round(v * 32000));
/** O giro de uma peça: x = e1, y = e2, z = o eixo dela. Com os eixos em mão esquerda, o eixo anda para trás (L negativo). */
function giroDaPeca(g) {
  const L = V.n(g.ext);
  const z = V.c(g.e1, g.e2);
  const m = [g.e1, g.e2, z];
  const R = (i, j) => m[j][i];
  const t = R(0, 0) + R(1, 1) + R(2, 2);
  let q;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q = [s / 4, (R(2, 1) - R(1, 2)) / s, (R(0, 2) - R(2, 0)) / s, (R(1, 0) - R(0, 1)) / s];
  } else {
    const i = R(0, 0) > R(1, 1) && R(0, 0) > R(2, 2) ? 0 : R(1, 1) > R(2, 2) ? 1 : 2;
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    const s = Math.sqrt(Math.max(1 + R(i, i) - R(j, j) - R(k, k), 1e-12)) * 2;
    q = [(R(k, j) - R(j, k)) / s, 0, 0, 0];
    q[1 + i] = s / 4;
    q[1 + j] = (R(j, i) + R(i, j)) / s;
    q[1 + k] = (R(k, i) + R(i, k)) / s;
  }
  return { q, L: V.p(z, g.ext) > 0 ? L : -L };
}
/** O fio com n pontos, espalhados pelo comprimento. */
function fioCom(pts, n) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + V.n(V.s(pts[i], pts[i - 1])));
  const T = s[s.length - 1];
  return Array.from({ length: n }, (_, k) => {
    const z = (k / (n - 1)) * T;
    let j = 1;
    while (j < pts.length - 1 && s[j] < z) j++;
    const w = s[j] - s[j - 1] > 1e-9 ? (z - s[j - 1]) / (s[j] - s[j - 1]) : 0;
    return V.a(pts[j - 1], V.e(V.s(pts[j], pts[j - 1]), Math.min(1, Math.max(0, w))));
  });
}
const cor = (g) => ((g.fio && g.m === '#3F3AA8') || g.placa ? 'elastico' : g.m);

/** As peças de um trecho: cada uma com a forma (guardada uma vez só) e a posição em cada ponto. */
function pecasDoTrecho(listas, formas, N) {
  const solidos = listas.map((l) => l.filter((g) => g.p));
  const n = solidos[0].length;
  if (solidos.some((s) => s.length !== n)) throw new Error('o número de peças muda no meio do movimento');
  const out = [];
  for (let i = 0; i < n; i++) {
    const g = solidos.map((s) => s[i]);
    const vivo = g.some((x) => x.p.length !== g[0].p.length || x.p.some((v, k) => Math.hypot(v[0] - g[0].p[k][0], v[1] - g[0].p[k][1]) > 0.04));
    if (g.some((x) => x.p.length !== g[0].p.length || x.m !== g[0].m)) throw new Error('a forma de uma peça muda no meio do movimento');
    const giros = g.map(giroDaPeca);
    const forma = JSON.stringify([g[0].p.map((v) => v.map(r2)), g[0].s ?? 0, cor(g[0]), r2(Math.abs(giros[0].L))]);
    if (!formas.has(forma)) formas.set(forma, formas.size);
    let antes = null;
    const linhas = giros.map(({ q, L }, k) => {
      if (antes && q.reduce((s, v, j) => s + v * antes[j], 0) < 0) q = q.map((v) => -v);
      antes = q;
      return [...emMm(g[k].o), ...emQ(q), Math.round(L * 80), ...(vivo ? g[k].p.flatMap(emMm) : [])];
    });
    const parado = linhas.every((l) => l.every((v, k) => Math.abs(v - linhas[0][k]) < (k > 2 && k < 7 ? 12 : 3)));
    out.push([formas.get(forma), N.poe(parado ? [linhas[0]] : linhas)]);
  }
  // esferas, cabos e elásticos
  const resto = { esferas: [], fios: [], placas: null };
  const de = (k) => listas.map((l) => l.filter((g) => g[k]));
  const esf = de('esfera');
  esf[0].forEach((g, i) => resto.esferas.push([cor(g), r2(g.r), N.poe(esf.map((l) => emMm(l[i].esfera)))]));
  // Quando a quantidade de cabos muda de um ponto para o outro (a faixa que encosta ou solta do corpo), o que falta fica
  // com tamanho zero, e a tela não mistura esses dois pontos (o "quantos").
  const fios = de('fio').map((l) => l.filter((g) => g.fio.length > 1));
  const chave = (g) => `${cor(g)}|${r2(g.w)}`;
  for (const k of new Set(fios.flat().map(chave))) {
    const dos = fios.map((l) => l.filter((g) => chave(g) === k));
    const quantos = dos.map((l) => l.length);
    for (let i = 0; i < Math.max(...quantos); i++) {
      const pts = Math.min(40, Math.max(...dos.map((l) => l[i]?.fio.length ?? 2)));
      const fim = dos.find((l) => l[i])[i].fio[0];
      const linhas = dos.map((l) => (l[i] ? (pts === 2 ? l[i].fio : fioCom(l[i].fio, pts)) : Array(pts).fill(fim)).flatMap(emMm));
      const [c, w] = k.split('|');
      resto.fios.push([c, Number(w), N.poe(linhas), ...(quantos.every((n) => n === quantos[0]) ? [] : [quantos])]);
    }
  }
  const placas = de('placa');
  const maximo = Math.max(...placas.map((l) => l.length));
  if (maximo) {
    // Quantos pedaços de faixa aparecem muda de um ponto para o outro: os que faltam ficam com tamanho zero, e "iguais" diz
    // se dá para misturar dois pontos vizinhos.
    const quantas = placas.map((l) => l.length);
    const linhas = placas.map((l) => Array.from({ length: maximo }, (_, i) => quad(l[i]?.placa ?? l[l.length - 1]?.placa, !l[i])).flat());
    resto.placas = [quantas, N.poe(linhas)];
  }
  return [out, resto.esferas, resto.fios, resto.placas];
}
const quad = (p, some) => {
  if (!p) return Array(12).fill(0);
  const q = some ? [p[0], p[0], p[0], p[0]] : p.length === 3 ? [p[0], p[1], p[2], p[2]] : p;
  if (q.length !== 4) throw new Error(`pedaço de faixa com ${q.length} pontos`);
  return q.flatMap(emMm);
};

export function exercicio(id) {
  const x = MOTOR.EXERCICIOS[id];
  const F = x.ficha;
  const N = new Numeros();
  const formas = new Map();
  const { centro, tamanho } = caixa(id);

  const papeis = {};
  for (const [k, v] of Object.entries(x.papeis)) {
    const g = k.split(':')[0];
    if (v !== 'a' && GRUPO[g]) papeis[g] = papeis[g] === 'p' ? 'p' : v;
  }
  // a junta que mais abre e fecha: o ângulo do cartaz
  const [e0, e1] = [0, 1].map((u) => x.quadro(CP, u).esq);
  const [junta, lado] = ANGS.flatMap(([n]) => LADOS.map((k) => [n, k, Math.abs(angulo(n, k, e0) - angulo(n, k, e1))])).sort((a, b) => b[2] - a[2])[0];

  const trechos = [];
  for (const f of F.fases) {
    const [a, b] = [Math.min(f.de, f.ate), Math.max(f.de, f.ate)];
    if (a !== b && !trechos.some((t) => t[0] === a && t[1] === b)) trechos.push([a, b]);
  }
  for (const f of F.fases) if (f.de === f.ate && !trechos.some((t) => t.includes(f.de))) trechos.push([f.de, f.de]);
  const fases = F.fases.map((f) => {
    const [a, b] = [Math.min(f.de, f.ate), Math.max(f.de, f.ate)];
    const i = a !== b ? trechos.findIndex((t) => t[0] === a && t[1] === b) : trechos.findIndex((t) => t.includes(f.de));
    const t = trechos[i];
    return { nome: f.nome, tipo: f.tipo, dur: f.dur, tempo: f.tempo, respira: f.respira, trecho: i, de: f.de === t[0] ? 0 : 1, ate: f.ate === t[0] ? 0 : 1 };
  });
  const pontos = trechos.map(([a, b]) => (a === b ? [a] : pontosIguais(id, a, b)));
  const modos = {};
  for (const erro of ['', ...F.erros.map((e) => e.id)]) {
    modos[erro] = pontos.map((us) => {
      const exatos = us.map((u) => instanteDe(id, u, erro || undefined));
      const I = erro ? semSalto(exatos) : exatos;
      let antes = null;
      const ossos = I.map(({ ossos: o }) => {
        // o giro de um ponto para o outro vai sempre pelo caminho curto
        const l = OSSOS.map((k) => o[k][0]);
        const r = l.map((q, k) => (antes && q.reduce((s, v, j) => s + v * antes[k][j], 0) < 0 ? q.map((v) => -v) : q));
        antes = r;
        // o sinal de verdade fica guardado à parte: é ele que diz por que lado a pele dobra
        return { linha: [...r.flatMap(emQ), ...OSSOS.flatMap((k) => o[k][2].map((v) => Math.round(v * 8)))], sinal: l.map((q, k) => (q === r[k] ? 0 : 1)) };
      });
      const sinal = ossos.some((o) => o.sinal.some(Boolean)) ? ossos.map((o) => o.sinal.join('')) : undefined;
      const maos = I.map((i) => (i.aberta[0] ? 'a' : 'f') + (i.aberta[1] ? 'a' : 'f'));
      return {
        ossos: N.poe(ossos.map((o) => o.linha)),
        sinal,
        maos: maos.every((m) => m === maos[0]) ? maos[0] : maos,
        angulo: N.poe(I.map((i) => [Math.round(anguloDe(junta, lado, i) * 10)])),
        pecas: pecasDoTrecho(I.map((i) => i.pecas), formas, N), // prettier-ignore
      };
    });
  }
  const s = lado === 'L' ? 0 : 6;
  const FOCO = { cotovelo: 7, joelho: 4, ombro: 6, quadril: 3, pe: 5, punho: 8, mao: 8 };
  const DO_MEIO = { lombar: 15, cabeca: 2, pescoco: 16 };
  const DA_VISTA = { lateral: 'lado', cima: 'cima', frontal: 'frente', frente: 'frente' };
  // a linha do movimento da carga ou da mão, da posição inicial à final
  const linhas = Object.values(x.trajetorias).map((le) => N.poe(Array.from({ length: 25 }, (_, i) => emMm(le(x.quadro(CP, i / 24))))));
  const principais = Object.keys(papeis).filter((g) => papeis[g] === 'p');
  const cabecalho = {
    id,
    fases,
    passos: PASSOS,
    centro: centro.map(r2),
    tamanho: tamanho.map(r2),
    cameras: {
      canto: [VISTA[id] ?? VISTAS[id] ?? 0.75, 0.26],
      lado: [LADO[id] ?? 0, 0.06],
      frente: [1.57, 0.1],
      tras: [-1.57, 0.16],
      cima: [0, 1.35],
    },
    musculos: Object.entries(papeis).map(([g, v]) => [g, v]),
    deTras: principais.filter((g) => ATRAS.has(g)).length > principais.length / 2,
    junta: {
      nome: junta,
      ossos: { cotovelo: [7 + s, 6 + s, 8 + s], joelho: [4 + s, 3 + s, 5 + s], ombro: [6 + s, 0, 7 + s], quadril: [3 + s, 1, 4 + s] }[junta],
    },
    erros: F.erros.map((e) => ({ id: e.id, titulo: e.titulo, camera: DA_VISTA[e.vista] ?? 'canto', osso: DO_MEIO[e.foco] ?? (FOCO[e.foco] ? FOCO[e.foco] + s : 15) })),
    linhas,
    modos,
    formas: [...formas.keys()].map((f) => JSON.parse(f)),
  };
  return { cabecalho, numeros: N };
}
