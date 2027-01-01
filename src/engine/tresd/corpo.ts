import * as THREE from 'three';
import { Tabela } from './arquivo';
import type { Arquivo } from './arquivo';
import { COR_DO_MUSCULO, COR_DO_OSSO, GRUPOS, PARTES, SOB_A_CAMISETA } from './cores';
import { OSSOS } from './movimento';
import type { Modo3d } from './tipos';

// A pessoa em 3D: a malha, a pele que acompanha os ossos (em dois quatérnios por osso, para a junta não afinar ao
// dobrar) e os materiais. A malha vem de scripts/animacao-3d/empacotar-corpo.mjs. Origem e licença: docs/animacao-3d.md.

interface Malha {
  n: number;
  t: number;
  liso?: number;
  p: number;
  no: number;
  bi: number;
  bw: number;
  g: number;
  f: number;
  c?: number;
  a?: number;
}
export type CabecalhoDoCorpo = { J: Record<string, [number, number, number]>; malhas: Record<string, Malha> };

const linear = (c: string) => new THREE.Color(c).convertSRGBToLinear();
/** Quantas unidades da malha há num milímetro. */
const POR_MM = 16;

function geometria(numeros: Int16Array, d: Malha): { geo: THREE.BufferGeometry; aberta?: Int16Array } {
  const juntar = <A extends Int16Array | Int8Array | Uint8Array>(saida: A, ini: number, colunas: number, passo: number): A => {
    const t = new Tabela(numeros, [ini, d.n, colunas]);
    for (let k = 0; k < colunas; k++) for (let i = 0; i < d.n; i++) saida[i * passo + k] = t.le(i, k);
    return saida;
  };
  const geo = new THREE.BufferGeometry();
  const p = juntar(new Int16Array(d.n * 3), d.p, 3, 3);
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(juntar(new Int8Array(d.n * 4), d.no, 3, 4), 4, true));
  geo.setAttribute('bi', new THREE.BufferAttribute(juntar(new Uint8Array(d.n * 4), d.bi, 4, 4), 4));
  geo.setAttribute('bw', new THREE.BufferAttribute(juntar(new Uint8Array(d.n * 4), d.bw, 4, 4), 4, true));
  geo.setAttribute('parte', new THREE.BufferAttribute(juntar(new Uint8Array(d.n), d.g, 1, 1), 1));
  if (d.c !== undefined) geo.setAttribute('cor', new THREE.BufferAttribute(juntar(new Uint8Array(d.n * 4), d.c, 3, 4), 4, true));
  const f = new Uint16Array(d.t * 3);
  let topo = 0;
  for (let i = 0; i < f.length; i++) {
    f[i] = topo - (numeros[d.f + i]! & 65535);
    if (f[i] === topo) topo++;
  }
  geo.setIndex(new THREE.BufferAttribute(f, 1));
  if (d.a === undefined) return { geo };
  const aberta = new Int16Array(d.n * 3);
  for (let k = 0; k < 3; k++) for (let i = 0; i < d.n; i++) aberta[i * 3 + k] = p[i * 3 + k]! + numeros[d.a + k * d.n + i]!;
  return { geo, aberta };
}
/** Só os triângulos das partes pedidas. */
function soAsPartes(g: THREE.BufferGeometry, quer: (parte: number) => boolean): THREE.BufferGeometry {
  const f = g.index!.array;
  const parte = g.getAttribute('parte').array;
  const o: number[] = [];
  for (let i = 0; i < f.length; i += 3) if (quer(parte[f[i]!]!)) o.push(f[i]!, f[i + 1]!, f[i + 2]!);
  const h = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) h.setAttribute(k, g.getAttribute(k));
  h.setIndex(new THREE.BufferAttribute(new Uint16Array(o), 1));
  return h;
}

// ---------- o que roda na placa de vídeo ----------
const PELE = `attribute vec4 bi;attribute vec4 bw;attribute float parte;attribute vec4 cor;varying vec4 vCor;
uniform vec4 giroDoOsso[${OSSOS}];uniform vec4 lugarDoOsso[${OSSOS}];varying vec3 vRepouso;varying float vParte;
void osso(out vec4 r,out vec4 d){r=vec4(0.);d=vec4(0.);
  for(int i=0;i<4;i++){int k=int((i==0?bi.x:i==1?bi.y:i==2?bi.z:bi.w)+.5);float w=i==0?bw.x:i==1?bw.y:i==2?bw.z:bw.w;r+=giroDoOsso[k]*w;d+=lugarDoOsso[k]*w;}
  float n=length(r);r/=n;d/=n;}
vec3 gira(vec4 r,vec3 v){return v+2.*cross(r.yzw,cross(r.yzw,v)+r.x*v);}
vec3 anda(vec4 r,vec4 d){return 2.*(r.x*d.yzw-d.x*r.yzw+cross(r.yzw,d.yzw));}
`;
const TECIDO = `varying vec3 vRepouso;varying float vParte;varying vec4 vCor;
uniform vec3 cores[${PARTES}];uniform float aceso[${PARTES}];uniform float brilho;uniform vec3 luzNaTela;uniform vec3 camiseta;uniform float camisetaClara;
float sorte(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);}
float grao(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);
  return mix(mix(mix(sorte(i),sorte(i+e.yxx),f.x),mix(sorte(i+e.xyx),sorte(i+e.yyx),f.x),f.y),mix(mix(sorte(i+e.xxy),sorte(i+e.yxy),f.x),mix(sorte(i+e.xyy),sorte(i+e.yyy),f.x),f.y),f.z);}
`;
/** O quanto o músculo aceso vem para perto da câmera (m), para aparecer por cima da pele e da roupa. */
const PERTO = '(vParte>19.5?.07:.055)';

type Uniformes = Record<string, THREE.IUniform>;
type Tipo = 'pele' | 'camiseta' | 'short' | 'meia' | 'tenis' | 'cabelo' | 'olhos' | 'musculos' | 'ossos';
export const DA_PESSOA: Tipo[] = ['pele', 'camiseta', 'short', 'meia', 'tenis', 'cabelo', 'olhos'];
/** As cores chapadas do cartaz. */
const DO_CARTAZ: Partial<Record<Tipo, string>> = { pele: '#0b2f2a', camiseta: '#174c43', short: '#06201c', meia: '#fff8f2', tenis: '#fff8f2', cabelo: '#04120f' };
export const FUNDO_DO_CARTAZ = '#ffa06f';

export class Corpo {
  readonly grupo = new THREE.Group();
  /** As juntas no repouso (mm). */
  readonly repouso: [number, number, number][];
  private readonly u: Uniformes;
  private readonly pecas = new Map<string, THREE.Mesh>();
  private readonly posicoes = new Map<string, THREE.BufferAttribute>();
  private readonly musculos: THREE.BufferGeometry;

  constructor({ cabecalho, numeros }: Arquivo<CabecalhoDoCorpo>, musculos: Arquivo<CabecalhoDoCorpo>) {
    this.repouso = Array.from({ length: OSSOS }, (_, i) => cabecalho.J[i]!);
    const ossos = (w: number) => Array.from({ length: OSSOS }, () => new THREE.Vector4(w, 0, 0, 0));
    this.u = {
      giroDoOsso: { value: ossos(1) },
      lugarDoOsso: { value: ossos(0) },
      brilho: { value: 0 },
      luzNaTela: { value: new THREE.Vector3(0, 1, 0) },
      cores: { value: Array.from({ length: PARTES }, (_, i) => linear(i ? COR_DO_MUSCULO : COR_DO_OSSO)) },
      aceso: { value: new Array<number>(PARTES).fill(0) },
      camiseta: { value: linear('#b3c0bc') },
      camisetaClara: { value: 0 },
    };
    this.grupo.rotation.x = -Math.PI / 2;
    for (const nome of DA_PESSOA) {
      const d = cabecalho.malhas[nome]!;
      const { geo, aberta } = geometria(numeros, d);
      if (aberta) this.maos(geo, aberta);
      this.poe(nome, geo, this.material(nome, d.liso), nome === 'pele' ? 4 : nome === 'short' ? 6 : 0, true);
      const chapada = DO_CARTAZ[nome];
      if (!chapada) continue;
      this.poe(`cartaz-${nome}`, geo, this.chapado('gl_FragColor=vec4(cor_,1.);', chapada), 2);
      // o contorno do cartaz: a mesma malha um pouco maior, vista por dentro
      if (nome !== 'cabelo' && nome !== 'meia') this.poe(`contorno-${nome}`, geo, this.chapado('gl_FragColor=vec4(cor_,1.);', FUNDO_DO_CARTAZ, { incha: 0.0065, lado: THREE.BackSide }), 1);
    }
    const pele = this.pecas.get('pele')!.geometry;
    this.poe('fantasma', pele, this.chapado('float a=pow(1.-abs(dot(normalize(vNormal_),normalize(vPonto))),2.6);gl_FragColor=vec4(cor_,a*.55);', '#6f938a', { vidro: true }), 9);
    this.musculos = this.porMusculos(musculos);
  }

  /** As quatro combinações de mão aberta (a) e fechada (f): a esquerda e a direita. */
  private maos(geo: THREE.BufferGeometry, aberta: Int16Array) {
    const fechada = geo.getAttribute('position').array as Int16Array;
    for (const combina of ['ff', 'af', 'fa', 'aa']) {
      const p = new Int16Array(fechada);
      for (let i = 0; i < p.length; i += 3) if (combina[fechada[i]! > 0 ? 0 : 1] === 'a') for (let k = 0; k < 3; k++) p[i + k] = aberta[i + k]!;
      this.posicoes.set(combina, new THREE.BufferAttribute(p, 3));
    }
  }
  private porMusculos({ cabecalho, numeros }: Arquivo<CabecalhoDoCorpo>): THREE.BufferGeometry {
    const musculos = geometria(numeros, cabecalho.malhas.musculos!).geo;
    this.poe('musculos', musculos, this.material('musculos'), 0, true);
    this.poe('ossos', geometria(numeros, cabecalho.malhas.ossos!).geo, this.material('ossos'), 0, true);
    const vazia = new THREE.BufferGeometry();
    const antes = new THREE.MeshBasicMaterial({ colorWrite: false });
    antes.onBeforeCompile = (s) => {
      this.acompanha(s);
      this.aproxima(s);
    };
    antes.customProgramCacheKey = () => 'aceso-antes';
    this.poe('aceso-antes', vazia, antes, 7);
    this.poe('aceso', vazia, this.material('musculos', 0.5, true), 8, true);
    const noCartaz = 'vec3 c=cores[0];int g=int(vParte+.5);for(int i=0;i<21;i++)if(i==g)c=cores[i];gl_FragColor=vec4(pow(mix(c,vec3(1.),.35),vec3(1./2.2)),1.);';
    this.poe('cartaz-aceso', vazia, this.chapado(noCartaz, '#000000', { perto: 0.055 }), 3);
    return musculos;
  }

  /** A malha de cada conjunto de músculos já aceso: exercícios do mesmo grupo usam a mesma, e a memória não cresce a cada troca. */
  private readonly acesos = new Map<string, THREE.BufferGeometry>();
  /** As partes acesas, cada uma com a sua cor, a partir dos grupos musculares do exercício. */
  acenderGrupos(grupos: string[]) {
    const partes: Record<number, string> = {};
    for (const g of grupos) for (const p of GRUPOS[g]?.partes ?? []) partes[p] = GRUPOS[g]!.cor;
    this.acender(partes);
  }
  private acender(partes: Record<number, string>) {
    for (let i = 1; i < PARTES; i++) {
      this.u.cores!.value[i] = linear(partes[i] ?? COR_DO_MUSCULO);
      this.u.aceso!.value[i] = i in partes ? 1 : 0;
    }
    this.u.camisetaClara!.value = SOB_A_CAMISETA.some((i) => i in partes) ? 1 : 0;
    // por cima da roupa, o glúteo é a parte 20 (o pedaço que aparece), e não a 3 (o músculo inteiro)
    const quais = Object.keys(partes).join();
    const g = this.acesos.get(quais) ?? soAsPartes(this.musculos, (i) => i !== 3 && i in partes);
    this.acesos.set(quais, g);
    for (const n of ['aceso', 'aceso-antes', 'cartaz-aceso']) this.pecas.get(n)!.geometry = g;
  }

  mostrar(modo: Modo3d) {
    const cartaz = modo === 'traj';
    const musculo = modo === 'mus';
    for (const [n, m] of this.pecas) {
      if (n.startsWith('cartaz-') || n.startsWith('contorno-')) m.visible = cartaz;
      else if (['musculos', 'ossos', 'fantasma'].includes(n)) m.visible = musculo;
      else m.visible = !cartaz && !musculo;
    }
  }

  /** Leva o corpo à pose: 7 números por osso (./movimento.ts). */
  posar(p: Float32Array, maos: string, brilho: number) {
    const giro = this.u.giroDoOsso!.value as THREE.Vector4[];
    const lugar = this.u.lugarDoOsso!.value as THREE.Vector4[];
    for (let o = 0; o < OSSOS; o++) {
      const [w, x, y, z] = [p[o * 7]!, p[o * 7 + 1]!, p[o * 7 + 2]!, p[o * 7 + 3]!];
      const [a, b, c] = aplica(w, x, y, z, this.repouso[o]!);
      const [tx, ty, tz] = [(p[o * 7 + 4]! - a) / 2, (p[o * 7 + 5]! - b) / 2, (p[o * 7 + 6]! - c) / 2];
      giro[o]!.set(w, x, y, z);
      lugar[o]!.set(-tx * x - ty * y - tz * z, tx * w + ty * z - tz * y, ty * w + tz * x - tx * z, tz * w + tx * y - ty * x);
    }
    this.u.brilho!.value = brilho;
    const geo = this.pecas.get('pele')!.geometry;
    const pos = this.posicoes.get(maos) ?? this.posicoes.get('ff')!;
    if (geo.getAttribute('position') !== pos) geo.setAttribute('position', pos);
  }
  /** A direção da luz vista pela câmera (para a borda macia da pele). */
  luzNaTela(v: THREE.Vector3) {
    (this.u.luzNaTela!.value as THREE.Vector3).copy(v);
  }

  private poe(nome: string, geo: THREE.BufferGeometry, mat: THREE.Material, ordem: number, sombra = false) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = ordem;
    if (sombra) {
      m.castShadow = m.receiveShadow = true;
      const s = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      s.onBeforeCompile = (x) => this.acompanha(x);
      m.customDepthMaterial = s;
    }
    this.pecas.set(nome, m);
    this.grupo.add(m);
  }
  /** Faz a malha acompanhar os ossos. */
  private acompanha(s: THREE.Shader) {
    Object.assign(s.uniforms, this.u);
    s.vertexShader =
      PELE +
      s.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec4 r1_,d1_;osso(r1_,d1_);vec3 objectNormal=gira(r1_,normalize(normal));')
        .replace(
          '#include <begin_vertex>',
          `vec4 r2_,d2_;osso(r2_,d2_);vRepouso=position/${POR_MM * 1000}.;vParte=parte;vCor=cor;vec3 transformed=(gira(r2_,position/${POR_MM}.)+anda(r2_,d2_))/1000.;`,
        );
  }
  private aproxima(s: THREE.Shader) {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>\nmvPosition.xyz*=1.-${PERTO}/length(mvPosition.xyz);gl_Position=projectionMatrix*mvPosition;`,
    );
  }
  private material(tipo: Tipo, liso = tipo === 'musculos' ? 0.5 : 0.6, porCima = false): THREE.Material {
    const musculo = tipo === 'musculos' || tipo === 'ossos';
    const pele = tipo === 'pele';
    const m = new THREE.MeshStandardMaterial({ roughness: liso, transparent: porCima, side: tipo === 'camiseta' ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (s) => {
      this.acompanha(s);
      if (porCima) this.aproxima(s);
      let f = TECIDO + s.fragmentShader;
      if (musculo) {
        f = f.replace(
          '#include <color_fragment>',
          `int g_=int(vParte+.5);${tipo === 'musculos' && !porCima ? 'if(g_==20)discard;' : ''}vec3 c_=cores[1];float l_=0.;for(int i=0;i<${PARTES};i++)if(i==g_){c_=cores[i];l_=aceso[i];}
          float fibra_=grao(vRepouso*vec3(420.,420.,26.));diffuseColor.rgb=c_*(${tipo === 'ossos' ? '1.' : '.88+.2*fibra_'});`,
        );
        if (tipo === 'musculos') f = f.replace('#include <emissivemap_fragment>', 'if(l_>.5)totalEmissiveRadiance+=c_*brilho*(.26+.3*fibra_);');
      } else {
        const fio = pele ? '900.' : tipo === 'cabelo' ? 'vec3(700.,160.,700.)' : '1400.';
        const tom = pele ? '.95+.1*t_' : tipo === 'cabelo' ? '.55+.9*t_' : tipo === 'olhos' ? '1.' : '.86+.28*t_';
        f = f.replace(
          '#include <color_fragment>',
          `vec3 b_=pow(vCor.rgb,vec3(2.2));float t_=grao(vRepouso*${fio});${tipo === 'camiseta' ? 'if(camisetaClara>.5)b_=camiseta;' : ''}diffuseColor.rgb=b_*(${tom});`,
        );
        // a pele deixa passar um pouco de luz na borda da sombra
        if (pele)
          f = f.replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
            float nl_=dot(normal,luzNaTela);float te_=smoothstep(-.45,.1,nl_)*(1.-smoothstep(.1,.6,nl_));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.3,.08,.04)*te_;
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.25,.16,.12)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);`,
          );
      }
      if (porCima)
        f = f.replace('#include <dithering_fragment>', 'float fa_=abs(dot(normalize(vNormal),normalize(vViewPosition)));gl_FragColor.a=smoothstep(.05,.45,fa_)*(.5+.45*brilho);');
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `${tipo}${porCima ? '-por-cima' : ''}`;
    return m;
  }
  /** Um material de cor lisa, sem luz: o cartaz, o contorno dele e a pele de vidro do modo Músculos. */
  private chapado(pinta: string, cor: string, o: { incha?: number; perto?: number; lado?: THREE.Side; vidro?: boolean } = {}): THREE.Material {
    const m = new THREE.ShaderMaterial({
      vertexShader: `${PELE}uniform float incha;uniform float perto;varying vec3 vNormal_;varying vec3 vPonto;
        void main(){vec4 r,d;osso(r,d);vec3 n=gira(r,normalize(normal));vec3 p=(gira(r,position/${POR_MM}.)+anda(r,d))/1000.+n*incha;vec4 m=modelViewMatrix*vec4(p,1.);
        vPonto=m.xyz;vNormal_=normalMatrix*n;vRepouso=position/${POR_MM * 1000}.;vParte=parte;vCor=cor;m.xyz*=1.-perto/length(m.xyz);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 cor_;uniform vec3 cores[${PARTES}];varying vec3 vNormal_;varying vec3 vPonto;varying vec3 vRepouso;varying float vParte;varying vec4 vCor;void main(){${pinta}}`,
      side: o.lado ?? THREE.FrontSide,
      transparent: !!o.vidro,
      depthWrite: !o.vidro,
    });
    m.uniforms = { ...this.u, cor_: { value: new THREE.Color(cor) }, incha: { value: o.incha ?? 0 }, perto: { value: o.perto ?? 0 } };
    return m;
  }
}

/** Gira um ponto por um quatérnio. */
export function aplica(w: number, x: number, y: number, z: number, [a, b, c]: readonly [number, number, number]): [number, number, number] {
  const [u, v, t] = [y * c - z * b + w * a, z * a - x * c + w * b, x * b - y * a + w * c];
  return [a + 2 * (y * t - z * v), b + 2 * (z * u - x * t), c + 2 * (x * v - y * u)];
}
