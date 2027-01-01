import { AJUSTES, ANTES, POSE, VISTA } from '../vestir.mjs';
import { Q, V } from '../contas.mjs';
// acertos do bloco 2

const move = (g, d) => ({
  ...g,
  ...(g.o && { o: V.a(g.o, d) }),
  ...(g.fio && { fio: g.fio.map((p) => V.a(p, d)) }),
  ...(g.placa && { placa: g.placa.map((p) => V.a(p, d)) }),
  ...(g.esfera && { esfera: V.a(g.esfera, d) }),
});
// caixa (min e max em cada eixo) de uma forma com perfil
const caixa = (g) => {
  const P = [g.o, V.a(g.o, g.ext)].flatMap((o) => g.p.map((t) => V.a(o, V.a(V.e(g.e1, t[0]), V.e(g.e2, t[1])))));
  return [0, 1, 2].map((i) => [Math.min(...P.map((v) => v[i])), Math.max(...P.map((v) => v[i]))]);
};
// os ajustes que nao mudam com o tempo saem da mesma forma guardada, para o cache das malhas valer
const guarda = (f) => {
  const w = new WeakMap();
  return (g) => {
    let r = w.get(g);
    if (!r) w.set(g, (r = f(g)));
    return r;
  };
};

// parede ou coluna na frente da pessoa na abertura
VISTA['elevacao-lateral-unilateral'] = 1.95;
VISTA['remada-invertida'] = -1.95;

// a travessa de cima ficava atras da cabeca e a cabeca entrava nela na subida: vai para o chao, ligando os pes do aparelho
const travessa = guarda((g) => {
  const c = g.p && caixa(g);
  return c && c[0][1] - c[0][0] > 90 && c[1][0] > 200 && c[2][1] < -20 ? move(g, [0, 2 - (c[1][0] + c[1][1]) / 2, -44]) : g;
});
for (const id of ['barra-fixa', 'barra-fixa-supinada']) AJUSTES[id] = (l) => l.map(travessa);

// o apoio do peito (com a haste) nao encostava no peito
const apoio = guarda((g) => {
  const c = g.p && caixa(g);
  return c && c[1][0] > 85 && c[1][1] < 125 && c[2][0] > 12 && c[2][0] < 30 && c[2][1] < 47 && Math.abs(c[0][0] + c[0][1]) < 1 ? move(g, [0, 0, -4]) : g;
});
AJUSTES['voador-invertido'] = (l) => l.map(apoio);

// a testa ficava 6 cm acima da toalha: toalha dobrada, so debaixo da testa, e o pescoco um pouco mais baixo
const dobras = [0, 1, 2, 3].map((i) => guarda((g) => move(g, [0, 2.1 * i, 10.5])));
AJUSTES['abertura-t-deitado'] = (l) => dobras.flatMap((d) => l.map(d));
POSE['abertura-t-deitado'] = (o) => {
  const abaixa = (i, t, c) => {
    const q = [Math.cos(t / 2), Math.sin(t / 2), 0, 0];
    for (const k of i) o[k] = [Q.m(q, o[k][0]), o[k][1], V.a(c, Q.r(q, V.s(o[k][2], c)))];
  };
  abaixa([16, 2], 0.24, o[16][2]);
  abaixa([2], 0.08, o[2][2]);
};

// o ombro de baixo subia demais para a orelha e abria a camiseta e o musculo no pescoco
ANTES['elevacao-lateral-deitado'] = (e) => {
  const L = e.lado.L;
  L.ombro = V.s(L.ombro, V.e(e.torax.y, 10));
  return e;
};
