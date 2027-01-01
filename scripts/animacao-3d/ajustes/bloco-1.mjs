import { AJUSTES, ANTES, VISTA, capsulas, medio, foraDe } from '../vestir.mjs';
import { V } from '../contas.mjs';
// acertos do bloco 1

// gira o vetor v em torno do eixo unitario k
const gira1 = (v, k, a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return V.a(V.a(V.e(v, c), V.e(V.c(k, v), s)), V.e(k, V.p(k, v) * (1 - c)));
};
// costas e cabeca apoiadas no estofado, sem afundar: a = graus do tronco para a frente, b = graus a mais da cabeca, [y,z] = cm que a bacia anda
const recosto =
  (a, b, y = 0, z = 0) =>
  (e) => {
    const x = e.pelve.x,
      p = e.pelve.o,
      g = Math.PI / 180,
      d = [0, y, z],
      pt = (v, t) => V.a(V.a(p, gira1(V.s(v, p), x, t * g)), d);
    const ref = (r, t) => {
      for (const n of ['x', 'y', 'z']) r[n] = gira1(r[n], x, t * g);
      r.o = pt(r.o, a);
    };
    ref(medio(e, 0, e.iT12), a / 2);
    ref(medio(e, e.iC7, e.iCranio), a + b / 2);
    ref(e.torax, a);
    ref(e.cabeca, a + b);
    for (const k of ['L', 'R']) {
      const L = e.lado[k];
      L.ombro = pt(L.ombro, a);
      L.quadril = V.a(L.quadril, d);
    }
    e.pelve.o = V.a(p, d);
    return e;
  };
// ponta do pe e palma da mao em cima do chao ou do banco, nao dentro dele (cm para cima)
const pisa =
  (pe, mao = 0) =>
  (e) => {
    ['L', 'R'].forEach((k, i) => {
      const L = e.lado[k],
        h = [0, Array.isArray(pe) ? pe[i] : pe, 0];
      for (const n of ['bola', 'tornozelo', 'calcanhar']) L[n] = V.a(L[n], h);
      L.punho = V.a(L.punho, [0, mao, 0]);
    });
    return e;
  };
const poe = (f, ...ids) => ids.forEach((i) => (ANTES[i] = f));
poe(recosto(4.5, 10, 0.3, 0.3), 'supino-inclinado', 'supino-inclinado-polia', 'crucifixo-inclinado-halteres');
poe(recosto(4.5, 11, 1), 'crucifixo-halteres', 'supino-polia');
poe(recosto(5, 11, 1.7), 'supino-chao-halteres');
poe(recosto(4, 10, 1.2), 'desenvolvimento');
poe(recosto(2, -3, 1.3, 3.2), 'supino-maquina', 'desenvolvimento-maquina');
poe(recosto(3, -3, 1.2, 1), 'voador');
poe(pisa(7.4, 1.4), 'flexao', 'flexao-elastico');
poe(pisa(6.5, 1.4), 'flexao-pes-elevados');
poe(pisa(4.3, 1.4), 'pike');
poe(pisa([3, 3]), 'crucifixo-polia', 'crucifixo-polia-baixo');
// o elastico da flexao: uma faixa so, da palma, por baixo da axila, rente as costas e ate a outra palma
AJUSTES['flexao-elastico'] = (l, e) => {
  const i = l.findIndex((g) => g.fio);
  if (i < 0) return l;
  const T = e.torax,
    br = capsulas(e).filter((_, n) => n % 6 < 2 && n < 12),
    noMundo = (q) => V.a(T.o, V.a(V.e(T.x, q[0]), V.a(V.e(T.y, q[1]), V.e(T.z, q[2])))),
    R = [
      [90, 13],
      [75, 14.2],
      [60, 16.3],
      [45, 18],
      [30, 19.3],
      [15, 20],
      [0, 20.3],
    ];
  const lado = (s) => {
    const p = R.map(([a, r]) => {
        const t = (a * Math.PI) / 180;
        return noMundo([s * (r + 1) * Math.cos(t), -21, 4 - (r + 1) * Math.sin(t)]);
      }),
      m = e.lado[s > 0 ? 'L' : 'R'].pegada,
      f = [m[0], 0.8, m[2] - 1.5],
      a = p[p.length - 1];
    let r = [];
    for (let k = 1; k <= 14; k++) r.push(V.a(a, V.e(V.s(f, a), k / 14)));
    for (let v = 0; v < 4; v++) r = r.map((q, k) => (k > 11 ? q : foraDe(v ? V.a(V.e(q, 0.5), V.e(V.a(k ? r[k - 1] : a, r[k + 1]), 0.25)) : q, br, 0.9)));
    return [...p, ...r];
  };
  return [...l.filter((g) => !g.fio), { ...l[i], w: 1.3, fio: [...lado(1).reverse(), ...lado(-1).slice(1)] }];
};
Object.assign(VISTA, { 'supino-barra': 0.95, 'supino-smith': 1.25, 'supino-polia': 0.95, 'mergulho-graviton': -0.15, 'desenvolvimento-elastico': 0.8 });
