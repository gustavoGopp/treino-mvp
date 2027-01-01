import { AJUSTES, ANTES, MAO, VISTA } from '../vestir.mjs';
import { V } from '../contas.mjs';
// acertos do bloco 6

// o app so desenha a parte da mini-band virada para a camera dele: aqui a volta inteira, em torno das duas pernas
// seg: osso de cima e de baixo; t: altura na perna; ra: raio; lg: largura da faixa
const volta = (a, b, t, ra, lg) => (l, e) => {
  const c = {},
    eixo = {};
  for (const k of ['L', 'R']) {
    const L = e.lado[k];
    c[k] = V.a(L[a], V.e(V.s(L[b], L[a]), t));
    eixo[k] = V.u(V.s(L[a], L[b]));
  }
  const x = V.u(V.s(c.L, c.R)),
    z = V.u(V.c(x, V.a(eixo.L, eixo.R))),
    an = [],
    n = 10;
  for (const [k, g0] of [
    ['L', -90],
    ['R', 90],
  ])
    for (let i = 0; i <= n; i++) {
      const g = ((g0 + (180 * i) / n) * Math.PI) / 180,
        d = V.a(V.e(x, Math.cos(g)), V.e(z, Math.sin(g))),
        ax = V.u(V.s(eixo[k], V.e(d, V.p(eixo[k], d)))),
        p = V.a(c[k], V.e(d, ra));
      an.push([V.a(p, V.e(ax, lg / 2)), V.a(p, V.e(ax, -lg / 2))]);
    }
  const m = l.find((g) => g.placa),
    f = an.map((p, i) => {
      const q = an[(i + 1) % an.length];
      return { placa: [p[0], q[0], q[1], p[1]], m: '#3F3AA8', peca: m ? m.peca : 0 };
    });
  return [...l.filter((g) => !g.placa), ...f];
};
AJUSTES['abducao-mini-band'] = volta('quadril', 'joelho', 0.76, 8.6, 5);
AJUSTES['caminhada-lateral-mini-band'] = volta('quadril', 'joelho', 0.8, 9.2, 5);
AJUSTES['abducao-deitado-mini-band'] = volta('joelho', 'tornozelo', 0.79, 5.9, 4);
// peso da ponte encostado no quadril: desce o peso e as maos juntos
const desce = (id, h0, h1) => {
  const d = (e, u) => V.e(e.pelve.z, -(h0 + (h1 - h0) * u));
  ANTES[id] = (e, u) => {
    const v = d(e, u);
    for (const k of ['L', 'R']) {
      const L = e.lado[k];
      L.pegada = V.a(L.pegada, v);
      L.punho = V.a(L.punho, v);
    }
    return e;
  };
  AJUSTES[id] = (l, e, u) => {
    const v = d(e, u);
    return l.map((g) => (g.esfera ? { ...g, esfera: V.a(g.esfera, v) } : g.p ? { ...g, o: V.a(g.o, v) } : g));
  };
};
desce('ponte-kettlebell', 2, 5);
desce('ponte-gluteo-halter', 1.5, 3);
// colchonete debaixo do corpo todo
const tapete = (z, lar, comp) => (l) =>
  l.map((g) => (g.m == '#7F868F' && g.p ? { ...g, p: g.p.map((q) => [q[0] * lar, q[1] * comp]), o: [g.o[0], g.o[1] - 0.8, z] } : g));
AJUSTES['flexao-joelho-suspensao'] = tapete(-20, 1.2, 1.5);
AJUSTES['flexao-joelho-elastico'] = tapete(20, 1.25, 1.6);
// mao livre solta, mao na cintura espalmada
MAO['stiff-unilateral'] = (k) => (k == 'L' ? 'aberta' : 'fechada');
MAO['stiff-unilateral-kettlebell'] = (k) => (k == 'R' ? 'aberta' : 'fechada');
MAO['abducao-polia'] = (k) => (k == 'R' ? 'aberta' : 'fechada');
MAO['abducao-elastico'] = MAO['caminhada-lateral-mini-band'] = () => 'aberta';
// abertura
VISTA['stiff-unilateral'] = -2.5;
VISTA['mesa-flexora'] = -2.4;
for (const i of ['stiff', 'stiff-elastico', 'stiff-kettlebell', 'terra-romeno-barra']) VISTA[i] = -0.7;
