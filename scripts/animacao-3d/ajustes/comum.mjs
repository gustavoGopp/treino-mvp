import { AJUSTES, ANTES, LADO, VISTA } from '../vestir.mjs';
import { V } from '../contas.mjs';
import { AJUDA } from './bloco-4.mjs';
// Consertos que valem para varios blocos. Carrega por ultimo e soma ao que cada bloco ja faz.
const LADOS = ['L', 'R'];
const depois = (id, f) => {
  const a = ANTES[id];
  ANTES[id] = (e, u, er) => f(a ? a(e, u, er) : e, u, er);
};
const maos = (e) => {
  for (const k of LADOS) {
    const L = e.lado[k];
    if (L.formaMao != 'aberta') continue;
    const h = 2.3 * Math.min(1, Math.max(0, (12 - L.punho[1]) / 5));
    L.punho = V.a(L.punho, [0, h, 0]);
  }
  return e;
};
for (const i of ['afundo-kettlebell', 'afundo-tras-peso-corpo', 'panturrilha-chao', 'crucifixo-inverso', 'remada-apoiada', 'abertura-t-deitado'])
  depois(i, AJUDA.pontaDoPe);
for (const i of [
  'flexao-bola',
  'flexao-joelho-deslizante',
  'flexao-joelho-suspensao',
  'ponte-gluteo',
  'ponte-gluteo-halter',
  'ponte-kettlebell',
  'ponte-pes-bola',
])
  depois(i, (e, u) => maos(AJUDA.deita(e, u, { sobe: [2.5, 1.5], tronco: [4, 1.5], pescoco: [10, 8], cabeca: [12, 10] })));
for (const i of ['aducao-caneleira', 'aducao-deitado', 'flexao-joelho-elastico', 'nordico']) depois(i, maos);
// fita de suspensao: a barra ficava solta no ar; agora e a travessa de um portico
const rz = (v) => [v[1], -v[0], v[2]],
  ry = (v) => [-v[2], v[1], v[0]],
  M = 82;
for (const i of [
  'remada-suspensao',
  'rosca-suspensao',
  'yt-suspensao',
  'triceps-suspensao',
  'flexao-joelho-suspensao',
  'bulgaro-suspensao',
  'face-pull-suspensao',
]) {
  const a = AJUSTES[i];
  AJUSTES[i] = (l, e, u, er) => {
    l = a ? a(l, e, u, er) : l;
    const b = l.find((g) => g.p && g.m == '#474D56' && Math.abs(g.ext[0]) >= 45 && g.o[1] > 150);
    if (!b) return l;
    const s = Math.sign(b.ext[0]),
      c = b.o[0] + b.ext[0] / 2,
      y = b.o[1],
      z = b.o[2],
      mk = (f, o, t) => ({ ...b, o, e1: f(b.e1), e2: f(b.e2), ext: V.e(f([s, 0, 0]), t) }),
      x = [{ ...b, o: [c - s * M, y, z], ext: [s * 2 * M, 0, 0] }];
    for (const q of [-1, 1]) x.push(mk(rz, s > 0 ? [c + q * M, y, z] : [c + q * M, 2, z], y - 2), mk(ry, [c + q * M, 2.5, z - s * 45], 90));
    return [...l.filter((g) => g != b), ...x];
  };
}
for (const i of ['ponte-gluteo', 'ponte-gluteo-halter', 'ponte-kettlebell', 'ponte-pes-bola', 'flexao-bola', 'flexao-joelho-deslizante']) VISTA[i] = 0.3;
VISTA['flexao-joelho-suspensao'] = 0.28;
VISTA['abdominal-polia'] = 2.2;
VISTA['roda-abdominal'] = 0.5;
// de lado, a torre ficava na frente da pessoa: olha pelo outro lado
for (const i of ['panturrilha', 'panturrilha-b', 'cadeira-extensora', 'cadeira-flexora', 'bulgaro', 'mesa-flexora', 'elevacao-lateral']) LADO[i] = Math.PI;
