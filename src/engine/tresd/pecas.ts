import * as THREE from 'three';
import { COR_DA_PECA } from './cores';
import type { Movimento, TrechoPronto } from './movimento';
import type { Tabela } from './arquivo';
import type { Forma3d } from './tipos';

// O aparelho em 3D: sólidos (um contorno puxado por um comprimento), esferas, cabos e faixas. A forma de cada sólido é
// montada uma vez; o que muda de um quadro para o outro é só o lugar dela. Cabos e faixas são refeitos a cada quadro.
// Medidas em metros, nos eixos do motor do app (x: esquerda da pessoa, y: cima, z: frente).

type P3 = [number, number, number];
const soma = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cruz = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

class Triangulos {
  readonly p: number[] = [];
  readonly n: number[] = [];
  poe(a: P3, b: P3, c: P3, na: P3, nb: P3, nc: P3) {
    this.p.push(...a, ...b, ...c);
    this.n.push(...na, ...nb, ...nc);
  }
  quatro(a: P3, b: P3, c: P3, d: P3, na: P3, nb: P3, nc: P3, nd: P3) {
    this.poe(a, b, c, na, nb, nc);
    this.poe(a, c, d, na, nc, nd);
  }
  geometria(g = new THREE.BufferGeometry()): THREE.BufferGeometry {
    const a = g.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (a && a.array.length === this.p.length) {
      a.copyArray(this.p).needsUpdate = true;
      (g.getAttribute('normal') as THREE.BufferAttribute).copyArray(this.n).needsUpdate = true;
      return g;
    }
    // com outro tanto de pontos, a geometria antiga sai da placa de vídeo
    g.dispose();
    const h = new THREE.BufferGeometry();
    h.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    h.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    return h;
  }
}

/** O contorno puxado de z = 0 até o comprimento, com a quina redonda ou macia. Contorno e comprimento em cm. */
function solido(contorno: [number, number][], quina: 0 | 1 | 2, L: number): THREE.BufferGeometry {
  const T = new Triangulos();
  const n = contorno.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = [contorno[i]!, contorno[(i + 1) % n]!];
    area += a[0] * b[1] - a[1] * b[0];
  }
  const s = area > 0 ? 1 : -1;
  const normalDoLado = contorno.map((a, i): [number, number] => {
    const b = contorno[(i + 1) % n]!;
    const [x, y] = [(b[1] - a[1]) * s, -(b[0] - a[0]) * s];
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
  const normalDoCanto = normalDoLado.map((e, i): [number, number] => {
    const f = normalDoLado[(i - 1 + n) % n]!;
    const [x, y] = [e[0] + f[0], e[1] + f[1]];
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
  const raio = Math.max(...contorno.map((q) => Math.hypot(...q)));
  const corte = quina ? Math.min(quina === 2 ? 1 : 0.35, L * 0.2, raio * 0.25) : 0;
  const aneis = (corte ? [[0, corte], [corte, 0], [L - corte, 0], [L, corte]] : [[0, 0], [L, 0]]) // prettier-ignore
    .map(([z, recuo]) => contorno.map((q, i): P3 => [(q[0] - normalDoCanto[i]![0] * recuo!) / 100, (q[1] - normalDoCanto[i]![1] * recuo!) / 100, z! / 100]));
  for (let j = 0; j < aneis.length - 1; j++) {
    const inclina = corte && j === 0 ? -0.7 : corte && j === aneis.length - 2 ? 0.7 : 0;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const normal = (q: [number, number]): P3 => unit([q[0], q[1], inclina]);
      const [na, nb] = [normal(quina ? normalDoCanto[i]! : normalDoLado[i]!), normal(quina ? normalDoCanto[k]! : normalDoLado[i]!)];
      const [a, b, c, d] = [aneis[j]![i]!, aneis[j]![k]!, aneis[j + 1]![k]!, aneis[j + 1]![i]!];
      if (s > 0) T.quatro(a, b, c, d, na, nb, nb, na);
      else T.quatro(a, d, c, b, na, na, nb, nb);
    }
  }
  const tampa = THREE.ShapeUtils.triangulateShape(contorno.map((v) => new THREE.Vector2(v[0], v[1])), []) as unknown as [number, number, number][];
  for (const [anel, z] of [[aneis[0]!, -1], [aneis[aneis.length - 1]!, 1]] as [P3[], number][]) // prettier-ignore
    for (const [a, b, c] of tampa) {
      const normal: P3 = [0, 0, z];
      // a triangulação sai no sentido anti-horário, que é o da tampa de cima
      if (z > 0) T.poe(anel[a]!, anel[b]!, anel[c]!, normal, normal, normal);
      else T.poe(anel[a]!, anel[c]!, anel[b]!, normal, normal, normal);
    }
  return T.geometria();
}
function cabo(T: Triangulos, pts: P3[], raio: number) {
  const LADOS = 8;
  const q = pts.filter((v, i) => !i || Math.hypot(...soma(v, pts[i - 1]!, -1)) > 1e-4);
  if (q.length < 2) return;
  let x: P3 | null = null;
  const aneis = q.map((p, i) => {
    const u = unit(soma(q[Math.min(i + 1, q.length - 1)]!, q[Math.max(i - 1, 0)]!, -1));
    const d = x ?? (Math.abs(u[1]) < 0.9 ? ([0, 1, 0] as P3) : ([1, 0, 0] as P3));
    const e = unit(soma(d, u, -(d[0] * u[0] + d[1] * u[1] + d[2] * u[2])));
    x = e;
    const f = cruz(u, e);
    return Array.from({ length: LADOS + 1 }, (_, k): [P3, P3] => {
      const t = (k / LADOS) * 2 * Math.PI;
      const n = soma([e[0] * Math.cos(t), e[1] * Math.cos(t), e[2] * Math.cos(t)], f, Math.sin(t));
      return [soma(p, n, raio), n];
    });
  });
  for (let j = 0; j < aneis.length - 1; j++)
    for (let i = 0; i < LADOS; i++) {
      const [a, b, c, d] = [aneis[j]![i]!, aneis[j]![i + 1]!, aneis[j + 1]![i + 1]!, aneis[j + 1]![i]!];
      T.quatro(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1]);
    }
}

const MATERIAIS = new Map<string, THREE.Material>();
function material(cor: string, cartaz: boolean): THREE.Material {
  const k = cor + cartaz;
  let m = MATERIAIS.get(k);
  if (!m) {
    const c = new THREE.Color(COR_DA_PECA[cor]?.[cartaz ? 1 : 0] ?? (cartaz ? '#ffd2b8' : cor)).convertSRGBToLinear();
    m = cartaz ? new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.08, side: THREE.DoubleSide });
    MATERIAIS.set(k, m);
  }
  return m;
}

interface Montado {
  grupo: THREE.Group;
  /** Põe cada peça no lugar do ponto x do trecho. */
  mover: (x: number) => void;
}

/** O aparelho de um exercício: um conjunto de peças por trecho e por erro, montado quando é pedido. */
export class Aparelho {
  readonly grupo = new THREE.Group();
  private readonly formas = new Map<number, THREE.BufferGeometry>();
  private readonly montados = new Map<TrechoPronto, Montado>();
  private atual?: Montado;
  private cartaz = false;
  constructor(private readonly mov: Movimento) {}

  poe(t: TrechoPronto, x: number, cartaz: boolean) {
    let m = this.montados.get(t);
    if (!m) this.montados.set(t, (m = this.montar(t)));
    if (m !== this.atual || cartaz !== this.cartaz) {
      this.atual = m;
      this.cartaz = cartaz;
      for (const o of this.montados.values()) o.grupo.visible = o === m;
      m.grupo.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.material = material(o.userData.cor as string, cartaz);
        o.castShadow = o.receiveShadow = !cartaz;
      });
    }
    m.mover(x);
  }
  soltar() {
    this.grupo.traverse((o) => o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).dispose());
    for (const g of this.formas.values()) g.dispose();
    this.grupo.parent?.remove(this.grupo);
  }

  private forma(i: number): THREE.BufferGeometry {
    let g = this.formas.get(i);
    if (!g) {
      const [contorno, quina, , L] = this.mov.c.formas[i]!;
      this.formas.set(i, (g = solido(contorno, quina, L)));
    }
    return g;
  }
  private montar(t: TrechoPronto): Montado {
    const grupo = new THREE.Group();
    this.grupo.add(grupo);
    const mover: ((x: number) => void)[] = [];
    const malha = (geo: THREE.BufferGeometry, cor: string) => {
      const m = new THREE.Mesh(geo, material(cor, false));
      m.frustumCulled = false;
      m.userData.cor = cor;
      grupo.add(m);
      return m;
    };
    const [solidos, esferas, cabos, faixas] = t.pecas;
    for (const [i, ref] of solidos) {
      const f = this.mov.c.formas[i]!;
      const tab = this.mov.tabela(ref);
      const m = malha(this.forma(i), f[2]);
      const poe = (x: number) => {
        lugar(m, tab, x, f);
        // um contorno que muda com o movimento (a almofada que gira com a perna) é refeito
        if (tab.porPonto > 8) {
          const contorno = f[0].map((_, k): [number, number] => [tab.entre(x, 8 + k * 2) / 80, tab.entre(x, 9 + k * 2) / 80]);
          if (m.geometry !== this.formas.get(i)) m.geometry.dispose();
          m.geometry = solido(contorno, f[1], f[3]);
        }
      };
      if (tab.pontos === 1) poe(0);
      else mover.push(poe);
    }
    for (const [cor, raio, ref] of esferas) {
      const tab = this.mov.tabela(ref);
      const m = malha(new THREE.SphereGeometry(raio / 100, 32, 18), cor);
      mover.push((x) => m.position.set(tab.entre(x, 0) / 8000, tab.entre(x, 1) / 8000, tab.entre(x, 2) / 8000));
    }
    for (const [cor, largura, ref, quantos] of cabos) {
      const tab = this.mov.tabela(ref);
      const m = malha(new THREE.BufferGeometry(), cor);
      const poe = (x: number) => {
        const T = new Triangulos();
        cabo(T, pontos(tab, semMisturar(quantos, x)), Math.max(largura / 2, 0.32) / 100);
        m.geometry = T.geometria(m.geometry);
      };
      if (tab.pontos === 1) poe(0);
      else mover.push(poe);
    }
    if (faixas) {
      const [quantas, ref] = faixas;
      const tab = this.mov.tabela(ref);
      const m = malha(new THREE.BufferGeometry(), 'elastico');
      mover.push((x) => {
        const T = new Triangulos();
        const p = pontos(tab, semMisturar(quantas, x));
        for (let i = 0; i < p.length; i += 4) {
          const [a, b, c, d] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
          const n = unit(cruz(soma(b, a, -1), soma(c, a, -1)));
          T.quatro(a, b, c, d, n, n, n, n);
        }
        m.geometry = T.geometria(m.geometry);
      });
    }
    return { grupo, mover: (x) => mover.forEach((f) => f(x)) };
  }
}
/** Onde a quantidade de pedaços muda entre dois pontos vizinhos, vale o mais perto: misturar os dois daria um risco solto. */
function semMisturar(quantos: number[] | undefined, x: number): number {
  const i = Math.floor(x);
  return quantos && quantos[i] !== (quantos[i + 1] ?? quantos[i]) ? Math.round(x) : x;
}
const pontos = (t: Tabela, x: number): P3[] => Array.from({ length: t.porPonto / 3 }, (_, i) => [t.entre(x, i * 3) / 8000, t.entre(x, i * 3 + 1) / 8000, t.entre(x, i * 3 + 2) / 8000]);
function lugar(m: THREE.Mesh, t: Tabela, x: number, f: Forma3d) {
  m.position.set(t.entre(x, 0) / 8000, t.entre(x, 1) / 8000, t.entre(x, 2) / 8000);
  m.quaternion.set(t.entre(x, 4), t.entre(x, 5), t.entre(x, 6), t.entre(x, 3)).normalize();
  m.scale.z = t.entre(x, 7) / 80 / (f[3] || 1) || 1e-4;
}
