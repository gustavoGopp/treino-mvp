export * from '../../src/engine/novo/realista/base.mjs';
import { V, MAT, circulo, retArred } from '../../src/engine/novo/realista/base.mjs';
const { add, sub, mul, cross, norm } = V;
// a mesma interface do gerador de cartoes, mas guarda a forma 3D e a cor de cada peca em vez de desenhar
export function cena(id, cam) {
  const itens = [],
    defs = [];
  let n = 0;
  const P = (p) => cam.P(p),
    rot = cam.rot;
  const poe = (z, g3, o = {}) => {
    itens.push({ z: z + (o.dz ?? 0), svg: '', g3 });
  };
  const eixos = (d, up = [0, 1, 0]) => {
    let e1 = cross(d, up);
    if (V.len(e1) < 1e-6) e1 = cross(d, [1, 0, 0]);
    e1 = norm(e1);
    return [e1, norm(cross(e1, d))];
  };
  function prisma(perfil, o3, e1, e2, ext, mat, o = {}) {
    poe(P(add(o3, mul(ext, 0.5)))[2], { p: perfil, o: o3, e1, e2, ext, m: mat[1], s: o.__s ?? 0 }, o);
    return { cen: add(o3, mul(ext, 0.5)), vis: [0, 1, 2, 3, 4, 5] };
  }
  const tubo = (a, b, w, h, mat, o = {}) => {
    const [e1, e2] = eixos(norm(sub(b, a)), o.up);
    return prisma(retArred(w, h, o.r ?? Math.min(w, h) * 0.16, 2), a, e1, e2, sub(b, a), mat, { ...o, __s: 2 });
  };
  const cilindro = (a, b, r, mat, o = {}) => {
    const [e1, e2] = eixos(norm(sub(b, a)), o.up),
      l = o.lados ?? 16;
    return prisma(circulo(r, l > 6 ? Math.max(l, 20) : l), a, e1, e2, sub(b, a), mat, { ...o, __s: l > 6 ? 1 : 0 });
  };
  const estofado = (base, ao, normal, lado, c, e, l, mat = MAT.estofado, o = {}) => {
    const a = norm(ao),
      nn = norm(normal),
      ld = norm(lado);
    return prisma(retArred(c, e, Math.min(e * 0.45, 4), 4), add(add(base, mul(nn, e / 2)), mul(ld, -l / 2)), a, nn, mul(ld, l), mat, { ...o, __s: 2, __q: 1 });
  };
  const anilha = (a, b, r, mat = MAT.anilha, o = {}) => {
    const d = norm(sub(b, a)),
      [e1, e2] = eixos(d, o.up),
      ex = sub(b, a);
    prisma(circulo(r, 32), a, e1, e2, ex, mat, { ...o, __s: 1 });
    prisma(circulo(r * 0.3, 20), sub(a, mul(d, 0.25)), e1, e2, add(ex, mul(d, 0.5)), [mat[0], mat[2], mat[2], mat[3]], { ...o, __s: 1 });
  };
  const pilha = (base, larg, tras, w, h, prof, nP, o = {}) => {
    const hp = h / nP,
      L = norm(larg),
      T = norm(tras);
    for (let i = 0; i < nP; i++)
      prisma(
        [
          [0, 0.15],
          [w, 0.15],
          [w, hp - 0.15],
          [0, hp - 0.15],
        ],
        add(base, [0, i * hp, 0]),
        L,
        [0, 1, 0],
        mul(T, prof),
        MAT.placa,
        o,
      );
    return hp;
  };
  const furos = () => {};
  const polilinha = (pts, cor, w, o = {}) => {
    if (cor === MAT.estofado[3]) return;
    poe(P(pts[pts.length >> 1])[2], { fio: pts, w, m: cor }, o);
  };
  const linha = (a, b, cor = '#202327', w = 0.45, o = {}) => polilinha([a, b], cor, w, o);
  const bruto = (z) => {
    itens.push({ z, svg: '' });
  };
  const geo = (g3) => {
    const it = itens[itens.length - 1];
    if (it && !it.g3?.p) it.g3 = { m: g3.fio || g3.placa ? MAT.estofado[1] : g3.r > 18 ? '#bola' : MAT.ferro[1], ...it.g3, ...g3 };
  };
  return {
    itens,
    defs,
    P,
    rot,
    uid: (p) => `${id}-${p}${n++}`,
    prisma,
    tubo,
    cilindro,
    estofado,
    anilha,
    pilha,
    furos,
    linha,
    polilinha,
    sombra() {},
    bruto,
    geo,
    solido() {},
    caixa(min, max, mat, o) {
      return prisma(
        [
          [min[0], min[1]],
          [max[0], min[1]],
          [max[0], max[1]],
          [min[0], max[1]],
        ],
        [0, 0, min[2]],
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, max[2] - min[2]],
        mat,
        o,
      );
    },
  };
}
