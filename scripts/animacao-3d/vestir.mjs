import { MOTOR } from './motor.mjs';
import { Q, V, gira, ik } from './contas.mjs';
// Ponte: pega o quadro 3D que o app ja calcula para cada exercicio (esqueleto e pecas, em cm) e veste nele a pessoa nova.
export const W = (p) => [p[0] * 10, -p[2] * 10, p[1] * 10],
  D3 = (p) => [p[0], -p[2], p[1]];
const qM = (x, y, z) => {
  // colunas: imagem de x, y(mm) e z(mm) do repouso
  const m = [
      [x[0], y[0], z[0]],
      [x[1], y[1], z[1]],
      [x[2], y[2], z[2]],
    ],
    t = m[0][0] + m[1][1] + m[2][2];
  let q;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q = [s / 4, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s];
  } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2;
    q = [(m[2][1] - m[1][2]) / s, s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s];
  } else if (m[1][1] > m[2][2]) {
    const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2;
    q = [(m[0][2] - m[2][0]) / s, (m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s];
  } else {
    const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
    q = [(m[1][0] - m[0][1]) / s, (m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4];
  }
  return q;
};
const qRef = (r) => qM(D3(r.x), V.e(D3(r.z), -1), D3(r.y)),
  conj = (q) => [q[0], -q[1], -q[2], -q[3]];
export const CP = MOTOR.CORPOS.homem;
export const EMPE = MOTOR.resolver(CP, MOTOR.poseEmPe(CP));
export const medio = (e, a, b) => e.nos[Math.round((a + b) / 2)].ref;
const TRONCO = (e) => ({ 0: e.pelve, 15: medio(e, 0, e.iT12), 1: e.torax, 16: medio(e, e.iC7, e.iCranio), 2: e.cabeca }),
  T0 = TRONCO(EMPE),
  Q0 = {};
for (const k in T0) Q0[k] = conj(qRef(T0[k]));
const noLocal = (r, p) => {
  const d = [p[0] - r.o[0], p[1] - r.o[1], p[2] - r.o[2]];
  return ['x', 'y', 'z'].map((k) => d[0] * r[k][0] + d[1] * r[k][1] + d[2] * r[k][2]);
};
const OMB0 = { L: noLocal(EMPE.torax, EMPE.lado.L.ombro), R: noLocal(EMPE.torax, EMPE.lado.R.ombro) };
export function vestir(c, e) {
  const J = c.J,
    o = {},
    T = TRONCO(e),
    pg = c.pega;
  const filho = (i, p, q) => {
      const [Qp, a, b] = o[p];
      o[i] = [q, J[i], V.a(b, Q.r(Qp, V.s(J[i], a)))];
    },
    qt = (k) => Q.m(qRef(T[k]), Q0[k]);
  o[0] = [qt(0), J[0], W(e.pelve.o)];
  filho(15, 0, qt(15));
  filho(1, 15, qt(1));
  filho(16, 1, qt(16));
  filho(2, 16, qt(2));
  const f = [0, -1, 0],
    seg = (i, r, a, b) => gira(V.s(J[i + 1], J[i]), f, V.s(b, a), D3(r.z));
  for (const k of ['L', 'R']) {
    const L = e.lado[k],
      s = L.s,
      i = s > 0 ? 3 : 9,
      j = i + 3;
    {
      const [q, a, b] = o[0],
        h = V.a(b, Q.r(q, V.s(J[i], a))),
        qp = qRef(L.pe),
        bola = [s * 71, J[i + 2][1] - 129, -100],
        an = V.a(W(L.bola), Q.r(qp, V.s(J[i + 2], bola))),
        p = V.s(W(L.joelho), V.e(V.a(h, an), 0.5)),
        kn = ik(h, an, V.n(V.s(J[i + 1], J[i])), V.n(V.s(J[i + 2], J[i + 1])), p);
      o[i] = [seg(i, L.coxa, h, kn), J[i], h];
      o[i + 1] = [seg(i + 1, L.canela, kn, an), J[i + 1], kn];
      o[i + 2] = [qp, J[i + 2], V.a(kn, V.e(V.u(V.s(an, kn)), V.n(V.s(J[i + 2], J[i + 1]))))];
    }
    {
      const [q, a, b] = o[1],
        ol = noLocal(e.torax, L.ombro),
        d = V.s(ol, OMB0[k]),
        sh = V.a(
          V.a(b, Q.r(q, V.s(J[j], a))),
          [0, 1, 2].map((n) => 10 * (D3(e.torax.x)[n] * d[0] + D3(e.torax.y)[n] * d[1] + D3(e.torax.z)[n] * d[2])),
        );
      let shL = sh;
      const r0 = V.s(J[j + 2], J[j + 1]),
        qm = gira(r0, f, V.e(D3(L.mao.y), -1), D3(L.mao.z)),
        preso = L.formaMao == 'pegada',
        l1 = V.n(V.s(J[j + 1], J[j])),
        l2 = V.n(r0);
      const wr = preso ? V.s(W(L.pegada), Q.r(qm, V.s(pg[s], J[j + 2]))) : W(L.punho),
        p = V.s(W(L.cotovelo), V.e(V.a(W(L.ombro), W(L.punho)), 0.5)),
        co = (() => {
          // o cotovelo dobra o mesmo que no app; a diferenca de tamanho do braco fica no ombro, que escorrega ate 3 cm
          const A = V.s(L.ombro, L.cotovelo),
            B = V.s(L.punho, L.cotovelo),
            cs = V.p(A, B) / (V.n(A) * V.n(B)),
            Da = Math.min(Math.sqrt(Math.max(l1 * l1 + l2 * l2 - 2 * l1 * l2 * cs, 1)), l1 + l2 - 0.5),
            v = V.s(sh, wr),
            D = V.n(v),
            f = D - Da,
            lim = 30,
            an = lim * Math.tanh(f / lim);
          shL = V.a(sh, V.e(v, -an / D));
          return ik(shL, wr, l1, l2, V.n(p) > 1 ? p : V.e(D3(L.braco.z), -1));
        })(),
        pu = V.a(co, V.e(V.u(V.s(wr, co)), l2));
      // o antebraco divide com o cotovelo a torcao da mao
      const za = V.u(V.a(D3(L.antebraco.z), V.e(D3(L.mao.z), 0.9)));
      o[j] = [seg(j, L.braco, shL, co), J[j], shL];
      o[j + 1] = [gira(r0, f, V.s(pu, co), za), J[j + 1], co];
      o[j + 2] = [qm, J[j + 2], pu];
    }
  }
  return o;
}
// o corpo em capsulas (cm), para o elastico e o cabo contornarem o corpo em vez de atravessar
export function capsulas(e) {
  const o = [];
  for (const k of ['L', 'R']) {
    const L = e.lado[k];
    o.push([L.ombro, L.cotovelo, 5.4, 4.5], [L.cotovelo, L.punho, 4.6, 3.3], [L.quadril, L.joelho, 9, 6.6], [L.joelho, L.tornozelo, 6.3, 4.8]);
    const x = V.e(e.torax.x, 7 * L.s),
      px = V.e(e.pelve.x, 6 * L.s);
    o.push(
      [V.a(e.pelve.o, px), V.a(e.torax.o, x), 11, 12.5],
      [V.a(e.torax.o, x), V.s(L.ombro, V.a(V.e(V.s(L.ombro, e.torax.o), 0.45), V.e(e.torax.y, 5))), 12.5, 9],
    );
  }
  o.push([e.cabeca.o, V.a(e.cabeca.o, V.e(e.cabeca.y, 10)), 9.5, 10]);
  return o;
}
export const foraDe = (p, cs, folga) => {
  for (let v = 0; v < 3; v++)
    for (const [a, b, ra, rb] of cs) {
      const u = V.s(b, a),
        t = Math.max(0, Math.min(1, V.p(V.s(p, a), u) / (V.p(u, u) || 1))),
        c = V.a(a, V.e(u, t)),
        d = V.s(p, c),
        n = V.n(d),
        R = ra + (rb - ra) * t + folga;
      if (n < R && n > 0.01) p = V.a(c, V.e(d, R / n));
    }
  return p;
};
function contorna(g, e, cs) {
  if (g.placa) return { ...g, placa: g.placa.map((p) => foraDe(p, cs, 0.35)) };
  const q = g.fio;
  if (!q || g.w < 0.4) return g;
  const el = g.m == '#3F3AA8';
  if (!el && g.m != '#202327') return g;
  const pts = [];
  for (let i = 0; i < q.length - 1; i++) {
    const n = Math.max(1, Math.min(24, Math.ceil(V.n(V.s(q[i + 1], q[i])) / 5)));
    for (let k = 0; k < n; k++) pts.push(V.a(q[i], V.e(V.s(q[i + 1], q[i]), k / n)));
  }
  pts.push(q[q.length - 1]);
  // perto das pontas presas (mao, pe, tornozelo) nao mexe
  const mexe = (p) =>
    !['L', 'R'].some((k) => {
      const L = e.lado[k];
      return V.n(V.s(p, L.pegada)) < 9 || V.n(V.s(p, L.bola)) < 13 || V.n(V.s(p, L.tornozelo)) < 9;
    });
  let mudou = false;
  let r = pts.map((p, i) => {
    if (!i || i == pts.length - 1 || !mexe(p)) return p;
    const f = foraDe(p, cs, g.w / 2 + 0.4);
    if (f !== p) mudou = true;
    return f;
  });
  if (!mudou) return g;
  for (let v = 0; v < 6; v++)
    r = r.map((p, i) => (!i || i == r.length - 1 || !mexe(p) ? p : foraDe(V.a(V.e(p, 0.5), V.e(V.a(r[i - 1], r[i + 1]), 0.25)), cs, g.w / 2 + 0.4)));
  return { ...g, fio: r };
}
// AJUSTES[id](l, e, u, erro): acerto de um exercicio so, sobre a lista de formas do aparelho; POSE[id](o, e, c, u): sobre os ossos
export const AJUSTES = {},
  POSE = {},
  VISTA = {},
  LADO = {},
  ANTES = {},
  MAO = {};
export const clona = (v) =>
  Array.isArray(v) ? v.map(clona) : v && typeof v == 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clona(x)])) : v;
export function aparelho(id, q, u, er) {
  const e = q.esq;
  let l = MOTOR.aparelho(q, id) || [];
  const cs = capsulas(e);
  l = l.map((g) => contorna(g, e, cs));
  return AJUSTES[id] ? AJUSTES[id](l, e, u, er) || l : l;
}
// musculos do app -> grupos do corpo novo, com a cor de cada um
export const GRUPO = {
  quadriceps: [[2], '#ff7439', 'Quadríceps'],
  gluteo: [[3, 4], '#b2cf2c', 'Glúteos'],
  adutores: [[5], '#ffa94d', 'Parte interna da coxa'],
  posteriores: [[6], '#a78bfa', 'Posterior da coxa'],
  panturrilha: [[7], '#38c6d9', 'Panturrilha'],
  peitoral: [[8], '#1fae63', 'Peito'],
  deltAnt: [[9], '#f2b21b', 'Frente do ombro'],
  triceps: [[10], '#ee5fa0', 'Tríceps'],
  deltLat: [[11], '#f2b21b', 'Lado do ombro'],
  deltPost: [[12], '#f2b21b', 'Parte de trás do ombro'],
  biceps: [[13], '#ee5fa0', 'Bíceps'],
  antebraco: [[14], '#f59ac4', 'Antebraço'],
  dorsal: [[15], '#3f8cff', 'Costas'],
  trapMedInf: [[16], '#6aa8ff', 'Meio das costas'],
  trapSup: [[17], '#6aa8ff', 'Trapézio'],
  abdomen: [[18], '#dfb56c', 'Abdômen'],
  obliquos: [[19], '#cfa055', 'Lateral do abdômen'],
};
export const ATRAS = new Set(['gluteo', 'posteriores', 'panturrilha', 'deltPost', 'triceps', 'dorsal', 'trapMedInf', 'trapSup']);
export const ANGS = [
  ['cotovelo', (L) => L.ang.cotovelo],
  ['joelho', (L) => L.ang.joelho],
  ['ombro', (L) => L.ang.elevacaoDoBraco],
  ['quadril', null],
];
