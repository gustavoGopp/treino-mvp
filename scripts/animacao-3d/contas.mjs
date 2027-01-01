// Contas de vetor e de rotação da pessoa em 3D. Medidas em mm (x: lado, -y: frente, z: cima); rotação em quatérnio [w, x, y, z].
export const Q = {
  m(a, b) {
    const [w, x, y, z] = a,
      [W, X, Y, Z] = b;
    return [w * W - x * X - y * Y - z * Z, w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W];
  },
  x(d) {
    const t = (d * Math.PI) / 360;
    return [Math.cos(t), Math.sin(t), 0, 0];
  },
  z(d) {
    const t = (d * Math.PI) / 360;
    return [Math.cos(t), 0, 0, Math.sin(t)];
  },
  r(q, v) {
    const u = [q[1], q[2], q[3]],
      c = V.c(u, v),
      d = V.c(u, [c[0] + q[0] * v[0], c[1] + q[0] * v[1], c[2] + q[0] * v[2]]);
    return [v[0] + 2 * d[0], v[1] + 2 * d[1], v[2] + 2 * d[2]];
  },
};
export const V = {
  s: (a, b) => a.map((v, i) => v - b[i]),
  a: (a, b) => a.map((v, i) => v + b[i]),
  e: (a, k) => a.map((v) => v * k),
  p: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  c: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  n: (a) => Math.hypot(...a),
  u: (a) => V.e(a, 1 / V.n(a)),
};
/** O joelho ou o cotovelo: onde a dobra cai, entre a e b, com os dois ossos no tamanho deles. */
export function ik(a, b, l1, l2, polo) {
  const d = V.s(b, a),
    D = Math.min(V.n(d), l1 + l2 - 0.5),
    u = V.u(d),
    x = (l1 * l1 - l2 * l2 + D * D) / (2 * D),
    h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)),
    p = V.u(V.s(polo, V.e(u, V.p(polo, u))));
  return V.a(V.a(a, V.e(u, x)), V.e(p, h));
}
/** A rotação que leva o osso (z0, com a frente f0) até a posição nova (z1, f1). */
export function gira(z0, f0, z1, f1) {
  z0 = V.u(z0);
  z1 = V.u(z1);
  f0 = V.u(V.s(f0, V.e(z0, V.p(f0, z0))));
  f1 = V.u(V.s(f1, V.e(z1, V.p(f1, z1))));
  const A = [z0, f0, V.c(z0, f0)],
    B = [z1, f1, V.c(z1, f1)],
    R = (i, j) => A[0][j] * B[0][i] + A[1][j] * B[1][i] + A[2][j] * B[2][i];
  // matriz -> quaternio pelo maior termo: a conta antiga quebrava quando o osso girava perto de 180 graus
  const a = R(0, 0),
    b = R(1, 1),
    c = R(2, 2),
    t = a + b + c;
  let k;
  if (t > 0) {
    k = Math.sqrt(t + 1) * 2;
    return [k / 4, (R(2, 1) - R(1, 2)) / k, (R(0, 2) - R(2, 0)) / k, (R(1, 0) - R(0, 1)) / k];
  }
  if (a > b && a > c) {
    k = Math.sqrt(Math.max(1 + a - b - c, 1e-12)) * 2;
    return [(R(2, 1) - R(1, 2)) / k, k / 4, (R(0, 1) + R(1, 0)) / k, (R(0, 2) + R(2, 0)) / k];
  }
  if (b > c) {
    k = Math.sqrt(Math.max(1 + b - a - c, 1e-12)) * 2;
    return [(R(0, 2) - R(2, 0)) / k, (R(0, 1) + R(1, 0)) / k, k / 4, (R(1, 2) + R(2, 1)) / k];
  }
  k = Math.sqrt(Math.max(1 + c - a - b, 1e-12)) * 2;
  return [(R(1, 0) - R(0, 1)) / k, (R(0, 2) + R(2, 0)) / k, (R(1, 2) + R(2, 1)) / k, k / 4];
}
export const lisa = (x) => {
  x = Math.min(Math.max(x, 0), 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};
export const somaOff = (P, o, p, off) => V.a(V.a(P[o][2], Q.r(P[o][0], V.s(p, P[o][1]))), off);
