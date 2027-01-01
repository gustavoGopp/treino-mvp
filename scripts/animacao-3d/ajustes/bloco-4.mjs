import { AJUSTES, ANTES, VISTA } from '../vestir.mjs';
import { V } from '../contas.mjs';
// acertos do bloco 4

const LADOS = ['L', 'R'],
  roda = (v, a) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
  },
  GR = Math.PI / 180;
const rodaRef = (r, a) => {
    for (const k of ['x', 'y', 'z']) r[k] = roda(r[k], a);
  },
  mix = (a, u) => (Array.isArray(a) ? a[0] + (a[1] - a[0]) * u : a);
// Deitado de costas: as costas e a cabeca da pessoa nova sao mais fundas que as do app e entravam no chao, no colchonete ou no banco.
// sobe: quanto o quadril sai do apoio (cm); tronco, pescoco e cabeca: graus a mais na direcao de levantar; maos: as maos acompanham o tronco; incl: inclinacao do banco
function deita(e, u, o) {
  const { sobe, tronco, pescoco, cabeca, maos, incl = 0 } = o,
    n = [0, Math.cos(incl * GR), -Math.sin(incl * GR)],
    d = V.e(n, mix(sobe, u)),
    a = mix(tronco, u) * GR,
    c = e.pelve.o;
  const T = (p) => V.a(V.a(c, roda(V.s(p, c), a)), d),
    lom = e.nos[Math.round(e.iT12 / 2)].ref,
    pes = e.nos[Math.round((e.iC7 + e.iCranio) / 2)].ref;
  for (const k of LADOS) {
    const L = e.lado[k];
    L.ombro = T(L.ombro);
    if (maos) {
      for (const j of ['cotovelo', 'punho', 'pegada']) L[j] = T(L[j]);
      for (const r of ['braco', 'antebraco', 'mao']) rodaRef(L[r], a);
    }
  }
  e.torax.o = T(e.torax.o);
  e.cabeca.o = T(e.cabeca.o);
  rodaRef(lom, a);
  rodaRef(e.torax, a);
  rodaRef(pes, mix(pescoco, u) * GR);
  rodaRef(e.cabeca, mix(cabeca, u) * GR);
  e.pelve.o = V.a(c, d);
  return e;
}
// Na ponta do pe: o tenis nao dobra nos dedos, entao o bico entrava uns 7 cm no chao. Sobe metade pelo tornozelo e o resto vira o pe.
function pontaDoPe(e) {
  for (const k of LADOS) {
    const L = e.lado[k],
      { y, z } = L.pe,
      f = V.p(z, [0, 1, 0]) * 8.6 + L.bola[1];
    if (f >= -0.2) continue;
    const an = V.a(L.bola, V.a(V.e(y, 9.5), V.e(z, -12.9)));
    an[1] -= f * 0.5;
    const gira = (t) => ({ z: V.a(V.e(z, Math.cos(t)), V.e(y, -Math.sin(t))), y: V.a(V.e(y, Math.cos(t)), V.e(z, Math.sin(t))) }),
      alt = (t) => {
        const r = gira(t);
        return an[1] + r.z[1] * 21.5 - r.y[1] * 9.5;
      };
    const s = -1;
    let a = 0,
      b = 0.9;
    for (let i = 0; i < 20; i++) {
      const m = (a + b) / 2;
      alt(s * m) < 0 ? (a = m) : (b = m);
    }
    const r = gira(s * b);
    L.pe = { ...L.pe, ...r };
    L.bola = V.a(an, V.a(V.e(r.y, -9.5), V.e(r.z, 12.9)));
  }
  return e;
}
const sobeMaos = (e, h) => {
  for (const k of LADOS) e.lado[k].punho = V.a(e.lado[k].punho, [0, h, 0]);
  return e;
};
ANTES['triceps-testa-halteres'] = (e, u) => deita(e, u, { sobe: 1.6, tronco: 3.5, pescoco: 9, cabeca: 12 });
ANTES['abdominal-chao'] = (e, u) => deita(e, u, { sobe: [2.5, 3.6], tronco: [4, 1], pescoco: [10, 2], cabeca: [12, 2], maos: 1 });
ANTES['abdominal-invertido'] = (e, u) => sobeMaos(deita(e, u, { sobe: 2.5, tronco: 4, pescoco: 10, cabeca: 12 }), 2.3);
ANTES['abdominal-declinado'] = (e, u) => deita(e, u, { sobe: [2.5, 3.6], tronco: [4, 1], pescoco: [10, 2], cabeca: [12, 2], maos: 1, incl: 20 });
for (const i of ['afundo', 'afundo-tras', 'afundo-peso-corpo', 'triceps-suspensao', 'triceps-frances-polia-unilateral']) ANTES[i] = pontaDoPe;
ANTES['flexao-fechada'] = (e) => sobeMaos(pontaDoPe(e), 2.2);
ANTES['extensao-triceps-peso-corpo'] = (e) => sobeMaos(pontaDoPe(e), 2.2);
// as anilhas ficavam atras do tenis: vao para baixo dos calcanhares
AJUSTES.goblet = (l) => l.map((g) => (g.peca ? { ...g, o: V.a(g.o, [g.o[0] > 0 ? 2 : -2, 0, 6]) } : g));
// a torre da polia tapava a pessoa; do outro lado aparece a perna que trabalha
VISTA.bulgaro = 2.2;
VISTA['triceps-elastico-alto'] = -0.6;
export const AJUDA = { deita, pontaDoPe };
