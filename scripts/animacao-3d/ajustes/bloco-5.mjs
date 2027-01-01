import { AJUSTES, ANTES, MAO, VISTA } from '../vestir.mjs';
import { V } from '../contas.mjs';
// acertos do bloco 5

// aberturas em que a coluna, a anilha ou a torre nao tapam a pessoa
VISTA['cadeira-extensora'] = 2.3;
VISTA['agachamento-smith'] = 1.25;
VISTA['panturrilha-sentada'] = 2.3;
VISTA['aducao-maquina'] = 1.1;
// mao livre fica solta, nao fechada no ar
for (const id of ['aducao-caneleira', 'aducao-deitado']) MAO[id] = () => 'aberta';
MAO['panturrilha-degrau'] = (k) => (k == 'R' ? 'aberta' : 'fechada');
// perna de baixo esticada: a pessoa tem a perna um pouco mais comprida que o esqueleto do app
for (const id of ['aducao-caneleira', 'aducao-deitado'])
  ANTES[id] = (e) => {
    const L = e.lado.R,
      d = V.e(V.u(V.s(L.tornozelo, L.quadril)), 1.8);
    for (const n of ['tornozelo', 'bola', 'calcanhar']) L[n] = V.a(L[n], d);
    return e;
  };
// hack: cotovelo por fora do trilho e das travas, em vez de dentro delas
ANTES.hack = (e) => {
  const t = e.torax;
  for (const k of ['L', 'R']) {
    const L = e.lado[k],
      m = V.e(V.a(L.ombro, L.punho), 0.5),
      c = V.a(m, V.a(V.e(t.x, 18 * L.s), V.a(V.e(t.y, -15), V.e(t.z, 2))));
    L.cotovelo = V.a(V.e(L.cotovelo, 0.55), V.e(c, 0.45));
  }
  return e;
};
// hiperextensao: maos encostadas no peito
ANTES.hiperextensao = (e) => {
  const d = V.e(e.torax.z, -4);
  for (const k of ['L', 'R']) for (const n of ['punho', 'pegada']) e.lado[k][n] = V.a(e.lado[k][n], d);
  return e;
};
// hack: almofadas apoiadas no ombro, em vez de ao lado do rosto
AJUSTES.hack = (l, e) =>
  l.map((g) => {
    if ((g.peca != 3 && g.peca != 1) || !g.p || V.n(g.ext) > 20) return g;
    const c = V.a(g.o, V.e(g.ext, 0.5)),
      x = Math.abs(c[0]),
      h = V.p(V.s(c, e.torax.o), e.torax.y);
    return x > 9 && x < 22 && h > 0 ? { ...g, o: V.a(g.o, V.a(V.e(e.torax.y, -3), [Math.sign(c[0]) * 2, 0, 0])) } : g;
  });
// mini-band: a faixa da a volta nos dois tornozelos
AJUSTES['extensao-joelho-mini-band'] = (l, e) => {
  const base = l.filter((g) => !g.placa),
    m = l.find((g) => g.placa);
  if (!m) return l;
  const c = ['L', 'R'].map((k) => {
      const L = e.lado[k],
        a = V.u(V.s(L.joelho, L.tornozelo));
      return { a, o: V.a(L.tornozelo, V.e(a, 5)) };
    }),
    A = [];
  c.forEach((q, i) => {
    let d = V.s(c[1 - i].o, q.o);
    d = V.u(V.s(d, V.e(q.a, V.p(d, q.a))));
    const s = V.c(q.a, d);
    for (let n = 0; n <= 10; n++) {
      const t = Math.PI * (0.5 + n / 10);
      A.push([V.a(q.o, V.a(V.e(d, 5.4 * Math.cos(t)), V.e(s, 5.4 * Math.sin(t)))), q.a]);
    }
  });
  const F = A.map(([p, a]) => [V.a(p, V.e(a, 1.7)), V.a(p, V.e(a, -1.7))]);
  return [
    ...base,
    ...F.map((f, i) => {
      const g = F[(i + 1) % F.length];
      return { ...m, placa: [f[0], g[0], g[1], f[1]] };
    }),
  ];
};
// fita de suspensao: com corpo tambem quando vista de quina
AJUSTES['bulgaro-suspensao'] = (l) =>
  l.map((g) => (g.p && g.ext[1] < -100 ? { ...g, p: g.p.map((q) => [q[0], Math.sign(q[1]) * Math.max(Math.abs(q[1]), 0.8)]) } : g));
