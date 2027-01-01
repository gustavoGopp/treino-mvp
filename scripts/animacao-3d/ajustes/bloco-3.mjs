import { AJUSTES, ANTES, POSE, VISTA, D3 } from '../vestir.mjs';
import { Q, V } from '../contas.mjs';
// acertos do bloco 3

// Abertura pelo lado do braço que trabalha (direito), sem o corpo nem a coluna na frente
for (const [id, v] of Object.entries({
  'remada-unilateral': -2.4,
  'remada-unilateral-sem-banco': -2.3,
  'remada-unilateral-polia': -2.3,
  'remada-unilateral-kettlebell': -2.3,
  'remada-unilateral-elastico': -2.3,
  'rosca-alternada': 2.2,
  'rosca-martelo': 2.2,
  'rosca-kettlebell': 2.2,
  'rosca-polia-costas': 2.2,
  'rosca-scott-banco-inclinado': 2.2,
  'rosca-concentrada': 1.8,
  'triceps-corda': -0.5,
  'triceps-barra-reta': -0.5,
  'barra-fixa-negativa': -1.9,
}))
  VISTA[id] = v;
// Pé de trás na ponta: o bico do tênis entrava no chão
const sobe = (k, cm) => (e) => {
  const L = e.lado[k];
  L.bola[1] += cm;
  L.tornozelo[1] += cm;
  L.calcanhar[1] += cm;
  return e;
};
for (const id of ['remada-unilateral-sem-banco', 'remada-unilateral-polia', 'remada-unilateral-kettlebell', 'remada-unilateral-elastico'])
  ANTES[id] = sobe('R', 2);
ANTES['triceps-frances'] = sobe('L', 3.9);
// Canela e peito do pé apoiados no banco, e não dentro do estofado
ANTES['remada-unilateral'] = (e) => {
  const L = e.lado.L,
    o = L.tornozelo,
    a = 0.8,
    g = (v) => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)],
    P = L.pe;
  L.pe = { ...P, x: g(P.x), y: g(P.y), z: g(P.z) };
  for (const k of ['bola', 'calcanhar']) L[k] = V.a(V.a(o, g(V.s(L[k], o))), [0, 1.5, 0]);
  L.pe.o = L.bola;
  L.tornozelo = V.a(o, [0, 1.5, 0]);
  return e;
};
// Barra: a travessa de trás passava por dentro da cabeça; desce para a base do suporte
AJUSTES['barra-fixa-negativa'] = (l) => l.map((g) => (g.p && g.peca == 0 && g.ext[0] > 90 ? { ...g, o: [g.o[0], 4, g.o[2]] } : g));
// Banco inclinado: as costas e a cabeça atravessavam o encosto
AJUSTES['rosca-inclinada'] = (l) =>
  l.map((g) => (g.p && g.m == '#3F3AA8' && g.e1[1] > 0.5 ? { ...g, p: g.p.map(([x, y]) => [x, -4.5 + (y + 3.5) * 0.5]) } : g));
POSE['rosca-inclinada'] = (o, e) => {
  const a = 0.4,
    eixo = V.u(V.c(V.s(o[2][2], o[16][2]), D3(e.torax.z))),
    q = [Math.cos(a / 2), ...V.e(eixo, Math.sin(a / 2))];
  o[2] = [o[2][0], o[2][1], V.a(o[16][2], Q.r(q, V.s(o[2][2], o[16][2])))];
  o[16] = [Q.m(q, o[16][0]), o[16][1], o[16][2]];
};
// Máquina de rosca: a travessa da frente passava por dentro dos tênis; recua para baixo do assento, onde faltava apoio
AJUSTES['rosca-maquina'] = (l) =>
  l.map((g) => {
    if (!g.p || g.peca != 0 || g.m != '#474D56' || g.o[1] > 6) return g;
    if (g.ext[0] > 80 && g.o[2] > 10) return { ...g, o: [g.o[0], g.o[1], -19] };
    if (g.ext[2] > 80 && g.o[0] < 0) return { ...g, ext: V.e(g.ext, (-19 - g.o[2]) / g.ext[2]) };
    return g;
  });
