import * as THREE from 'three';
import { baixar } from './arquivo';
import { Corpo, aplica } from './corpo';
import type { CabecalhoDoCorpo } from './corpo';
import { GRUPOS } from './cores';
import { Movimento, OSSOS, pose } from './movimento';
import type { Instante3d } from './movimento';
import { Aparelho } from './pecas';
import type { Cabecalho3d, Modo3d, NomeDaCamera } from './tipos';
import URL_GENTE from './corpo/gente.bin?url';
import URL_MUSCULOS from './corpo/musculos.bin?url';

// O palco 3D do app: um só, com uma tela (canvas) só, que muda de lugar conforme a parte do app que está mostrando o
// movimento. Não sabe de React: quem o usa é src/features/guia/Palco3d.tsx.

const DADOS = import.meta.glob<string>('./dados/*.bin', { query: '?url', import: 'default', eager: true });
const movimentos = new Map<string, Promise<Movimento>>();
/** Um pedido guardado que falha sai da memória, para a próxima vez tentar de novo. */
function guardado<T>(m: Map<string, Promise<T>>, k: string, faz: () => Promise<T>): Promise<T> {
  let p = m.get(k);
  if (!p) {
    m.set(k, (p = faz()));
    p.catch(() => m.delete(k));
  }
  return p;
}
export function movimentoDe(id: string): Promise<Movimento> {
  const url = DADOS[`./dados/${id}.bin`];
  if (!url) return Promise.reject(new Error(`sem movimento 3D para ${id}`));
  return guardado(movimentos, id, () => baixar<Cabecalho3d>(url).then((a) => new Movimento(a)));
}

export interface Etiqueta {
  id: string;
  texto: string;
  cor: string;
  /** Onde ela fica, em px da tela; `aEsquerda`: o texto termina ali, em vez de começar. */
  aEsquerda: boolean;
  x: number;
  y: number;
}
export interface Quadro3d {
  instante: Instante3d;
  etiquetas: Etiqueta[];
  /** O ângulo da junta que mais mexe, só no cartaz: o valor e o desenho, em px da tela. */
  angulo?: { graus: number; raios: string; arco: string; junta: [number, number]; numero: [number, number]; tamanho: number };
}
/** O que mostrar agora. `t`: o instante (s). */
export interface Estado3d {
  t: number;
  modo: Modo3d;
  /** O erro mostrado no modo Erros, pelo título do texto do guia (os ids do texto e os do motor não são os mesmos); um erro que o motor não desenha mostra o movimento certo. */
  erro: string;
  /** Sem câmera pedida, vale a do modo; 'mao': fica onde a pessoa deixou com o dedo. */
  camera: NomeDaCamera | 'mao' | null;
  tocando: boolean;
  etiquetas: boolean;
}
export interface Cena {
  mov: Movimento;
  /** Anda o tempo e diz o que mostrar; chamado uma vez por quadro. */
  passo: (dt: number) => Estado3d;
  aoDesenhar: (q: Quadro3d) => void;
  arrastar: boolean;
  aoArrastar?: () => void;
  /** Quadros por segundo, com o palco parado na mesma câmera. */
  ritmo: number;
}

const COR_DO_ERRO = '#ff6b62';
const ABERTURA = 26;

export class Palco {
  readonly tela = document.createElement('canvas');
  private readonly re: THREE.WebGLRenderer;
  private readonly cena3 = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(ABERTURA, 1, 0.1, 30);
  private readonly luz = new THREE.DirectionalLight('#fff4e6', 0.95);
  private readonly piso: THREE.Mesh;
  private readonly ossos = new Float32Array(OSSOS * 7);
  private readonly linhas = new THREE.Group();
  private aparelho?: Aparelho;
  private cena?: Cena;
  private raf = 0;
  private antes = 0;
  private sobra = 0;
  private sujo = true;
  private visivel = true;
  private ultimo = '';
  /** O instante do último quadro: voltar ao começo com a animação parada também redesenha. */
  private tDesenhado = NaN;
  /** O exercício montado no palco: fica entre uma tela e outra, para não montar tudo de novo ao ampliar e ao fechar. */
  private montado?: Movimento;
  /** A câmera: onde está e para onde vai. `mao`: a pessoa girou com o dedo. */
  private giro = { az: 0, el: 0, az1: 0, el1: 0, alvo: [0, 0, 0] as [number, number, number], mao: false, salta: true };
  private nivel = 0;
  private lentos = 0;
  private medidos = 0;
  private readonly reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  private ro: ResizeObserver;
  private io: IntersectionObserver;

  constructor(private readonly corpo: Corpo) {
    this.re = new THREE.WebGLRenderer({ canvas: this.tela, antialias: true, alpha: true });
    this.re.outputEncoding = THREE.sRGBEncoding;
    this.re.shadowMap.enabled = true;
    this.re.shadowMap.type = THREE.PCFSoftShadowMap;
    this.re.setClearAlpha(0);
    this.re.setPixelRatio(this.pontos());
    this.cena3.add(this.corpo.grupo, this.linhas);
    this.piso = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.2 }));
    this.piso.rotation.x = -Math.PI / 2;
    this.piso.receiveShadow = true;
    this.cena3.add(this.piso, new THREE.HemisphereLight('#ffffff', '#b9b3a6', 0.72));
    const l = this.luz;
    l.position.set(2.6, 4.2, 2.4);
    l.target.position.set(0, 0.7, 0.2);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    const c = l.shadow.camera as THREE.OrthographicCamera;
    c.left = c.bottom = -1.7;
    c.right = c.top = 1.7;
    c.near = 1;
    c.far = 9;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.012;
    l.shadow.radius = 4;
    const contra = new THREE.DirectionalLight('#cfeee4', 0.38);
    contra.position.set(-3, 2, -2.5);
    this.cena3.add(l, l.target, contra);
    this.tela.setAttribute('aria-hidden', 'true');
    this.tela.addEventListener('pointerdown', this.apertou);
    this.tela.addEventListener('pointermove', this.moveu);
    for (const n of ['pointerup', 'pointercancel']) this.tela.addEventListener(n, () => (this.dedo = null));
    this.ro = new ResizeObserver(() => (this.sujo = true));
    this.ro.observe(this.tela);
    // quando o celular engasga, "saiu" e "voltou" chegam juntos ao mudar de tela: vale o último, senão a pessoa fica parada
    this.io = new IntersectionObserver((es) => (this.visivel = !!es.at(-1)?.isIntersecting));
    this.io.observe(this.tela);
  }

  /** O sistema tirou a placa de vídeo do app (memória, tela de bloqueio): quem usa volta ao desenho. */
  aoPerder(f: () => void): () => void {
    this.tela.addEventListener('webglcontextlost', f);
    return () => this.tela.removeEventListener('webglcontextlost', f);
  }

  /** Passa a mostrar esta cena dentro de `onde`; devolve como sair. Só a última cena pedida é desenhada. */
  mostrar(onde: HTMLElement, cena: Cena): () => void {
    if (this.montado !== cena.mov) {
      this.montado = cena.mov;
      this.aparelho?.soltar();
      this.aparelho = new Aparelho(cena.mov);
      this.cena3.add(this.aparelho.grupo);
      this.corpo.acenderGrupos(cena.mov.c.musculos.map(([g]) => g));
      this.tracar(cena.mov);
    }
    this.cena = cena;
    this.lentos = this.medidos = 0;
    this.giro.mao = false;
    this.giro.salta = true;
    this.ultimo = '';
    this.sujo = true;
    this.tela.style.touchAction = cena.arrastar ? 'pan-y' : 'auto';
    this.tela.style.pointerEvents = cena.arrastar ? 'auto' : 'none';
    onde.prepend(this.tela);
    cancelAnimationFrame(this.raf);
    this.antes = performance.now();
    this.raf = requestAnimationFrame(this.laco);
    return () => {
      if (this.cena !== cena) return;
      cancelAnimationFrame(this.raf);
      this.cena = undefined;
      this.tela.remove();
    };
  }

  // ---------- o dedo ----------
  private dedo: [number, number, number, number] | null = null;
  private apertou = (e: PointerEvent) => {
    if (!this.cena?.arrastar) return;
    this.dedo = [e.clientX, e.clientY, this.giro.az1, this.giro.el1];
    this.tela.setPointerCapture(e.pointerId);
  };
  private moveu = (e: PointerEvent) => {
    if (!this.dedo) return;
    const [x, y, az, el] = this.dedo;
    if (!this.giro.mao && Math.hypot(e.clientX - x, e.clientY - y) < 6) return;
    this.girar(az + (e.clientX - x) * 0.009, el + (e.clientY - y) * 0.006);
  };
  private girar(az: number, el: number) {
    this.giro.az1 = az;
    this.giro.el1 = Math.min(Math.max(el, -0.08), 1.35);
    if (!this.giro.mao) this.cena?.aoArrastar?.();
    this.giro.mao = true;
    this.sujo = true;
  }

  // ---------- cada quadro ----------
  private laco = (agora: number) => {
    this.raf = requestAnimationFrame(this.laco);
    const dt = Math.min((agora - this.antes) / 1000, 0.1);
    this.antes = agora;
    if (!this.cena || document.hidden || !this.visivel) return;
    this.sobra += dt;
    const andando = Math.abs(this.giro.az1 - this.giro.az) + Math.abs(this.giro.el1 - this.giro.el) > 0.002;
    // a folga de 4 ms evita pular um quadro sim, outro não, quando o celular atrasa um pouco
    if (!andando && !this.sujo && this.sobra < 1 / this.cena.ritmo - 0.004) return;
    const passo = this.sobra;
    this.sobra = 0;
    this.desenhar(passo);
    this.medir(dt);
  };
  /** Quantos pontos por ponto de tela: os do celular (em geral 3) e, se ele não dá conta, menos, um degrau de cada vez. */
  private pontos() {
    return Math.min(devicePixelRatio, [3, 2, 1.5][this.nivel]!);
  }
  /**
   * Se o celular não dá conta, a imagem fica mais leve aos poucos: primeiro menos pontos e sombra menor; por fim, sem sombra.
   * Só conta a lentidão que dura (30 de 45 quadros): o engasgo de abrir a tela baixava a nitidez pelo resto do uso (01/01/2027).
   */
  private medir(dt: number) {
    if (this.nivel >= 2) return;
    this.medidos++;
    if (dt > 0.045) this.lentos++;
    if (this.medidos < 45) return;
    const pesado = this.lentos >= 30;
    this.lentos = 0;
    this.medidos = 0;
    if (!pesado) return;
    this.nivel++;
    this.re.setPixelRatio(this.pontos());
    if (this.nivel === 1) {
      this.luz.shadow.mapSize.set(1024, 1024);
      // o mapa da sombra é refeito no tamanho novo
      const sombra = this.luz.shadow as unknown as { map: THREE.WebGLRenderTarget | null };
      sombra.map?.dispose();
      sombra.map = null;
    } else this.luz.castShadow = false;
    // mudar o tamanho apaga a tela: redesenha já
    this.redesenhar();
  }
  private redesenhar() {
    this.sujo = true;
    this.desenhar(0);
  }

  desenhar(dt: number) {
    const cena = this.cena!;
    const { mov } = cena;
    const s = cena.passo(dt);
    const w = this.tela.clientWidth;
    const h = this.tela.clientHeight;
    if (!w || !h) return;
    const I = mov.instante(s.t);
    const doErro = s.modo === 'err' ? mov.c.erros.find((e) => e.titulo === s.erro || e.id === s.erro) : undefined;
    const erro = doErro?.id ?? '';
    const pedida = s.camera === 'mao' ? null : s.camera;
    const nomeDaCamera = pedida ?? (s.modo === 'err' ? (doErro?.camera ?? 'canto') : s.modo === 'traj' ? 'lado' : 'canto');
    const combina = `${s.modo}|${erro}|${s.camera}|${w}|${h}`;
    if (combina !== this.ultimo) {
      const [modoAntes, erroAntes, cameraAntes] = this.ultimo.split('|');
      const trocouDeCamera = modoAntes !== s.modo || erroAntes !== erro || (s.camera !== 'mao' && cameraAntes !== String(s.camera));
      this.ultimo = combina;
      this.corpo.mostrar(s.modo);
      this.piso.visible = s.modo !== 'traj';
      this.linhas.visible = s.modo === 'traj';
      this.re.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (trocouDeCamera) this.irPara(...mov.c.cameras[nomeDaCamera]);
      this.sujo = true;
    }
    const g = this.giro;
    const parada = Math.abs(g.az1 - g.az) + Math.abs(g.el1 - g.el) < 0.0005;
    if (!s.tocando && !this.sujo && parada && !g.salta && s.t === this.tDesenhado) return;
    this.sujo = false;
    this.tDesenhado = s.t;

    const t = mov.trechos(erro)[I.trecho]!;
    pose(t, I.x, this.ossos);
    this.corpo.posar(this.ossos, typeof t.maos === 'string' ? t.maos : t.maos[Math.round(I.x)]!, I.brilho);
    this.aparelho!.poe(t, I.x, s.modo === 'traj');
    this.enquadrar(mov, dt, w / h);
    const v = new THREE.Vector3().copy(this.luz.position).sub(this.luz.target.position).normalize().transformDirection(this.camera.matrixWorldInverse);
    this.corpo.luzNaTela(v);
    this.re.render(this.cena3, this.camera);
    cena.aoDesenhar({
      instante: I,
      etiquetas: s.etiquetas ? this.etiquetas(mov, s.modo, doErro) : [],
      ...(s.modo === 'traj' ? { angulo: this.angulo(mov, t.angulo.entre(I.x, 0) / 10, w, h) } : {}),
    });
  }

  private irPara(az: number, el: number) {
    const g = this.giro;
    g.mao = false;
    g.az1 = az;
    g.el1 = el;
    // gira pelo caminho curto
    g.az = ((((g.az - az + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI + az;
  }
  /** Põe a câmera na distância em que o corpo e o aparelho cabem, de qualquer lado. */
  private enquadrar(mov: Movimento, dt: number, aspecto: number) {
    const g = this.giro;
    // com movimento reduzido no celular, a câmera troca de ângulo sem girar
    const f = g.salta || this.reduzido.matches ? 1 : 1 - Math.exp(-dt * 7);
    g.salta = false;
    g.az += (g.az1 - g.az) * f;
    g.el += (g.el1 - g.el) * f;
    const [tx, ty, tz] = mov.c.tamanho;
    const c = mov.c.centro;
    const alvo: [number, number, number] = [c[0], c[1] + ty * 0.05, c[2]];
    const tg = Math.tan((ABERTURA / 2) * (Math.PI / 180));
    const [ca, sa, ce, se] = [Math.cos(g.az), Math.sin(g.az), Math.cos(g.el), Math.sin(g.el)];
    let R = 0;
    for (const a of [-0.5, 0.5])
      for (const b of [-0.5, 0.5])
        for (const d of [-0.5, 0.5]) {
          const [x, y, z] = [a * tx, b * ty, d * tz];
          const perto = x * ce * ca + y * se + z * ce * sa;
          const lado = Math.abs(z * ca - x * sa);
          const alto = Math.abs(y * ce - se * (x * ca + z * sa));
          R = Math.max(R, perto + ((lado + 0.05) / (tg * aspecto)) * 1.05, perto + ((alto + 0.04) / tg) * 1.12);
        }
    this.camera.position.set(alvo[0] + R * ce * ca, alvo[1] + R * se, alvo[2] + R * ce * sa);
    this.camera.lookAt(...alvo);
    this.camera.updateMatrixWorld();
  }

  // ---------- o que se escreve por cima ----------
  /** Um ponto do corpo (mm) na tela (px). */
  private naTela([x, y, z]: readonly [number, number, number]): [number, number] {
    const v = new THREE.Vector3(x / 1000, z / 1000, -y / 1000).project(this.camera);
    return [((v.x + 1) / 2) * this.tela.clientWidth, ((1 - v.y) / 2) * this.tela.clientHeight];
  }
  private junta(o: number): [number, number, number] {
    return [this.ossos[o * 7 + 4]!, this.ossos[o * 7 + 5]!, this.ossos[o * 7 + 6]!];
  }
  private etiquetas(mov: Movimento, modo: Modo3d, doErro?: { osso: number }): Etiqueta[] {
    if (modo === 'err') {
      if (!doErro) return [];
      const [x, y] = this.naTela(this.junta(doErro.osso));
      return [{ id: 'erro', texto: 'aqui', cor: COR_DO_ERRO, aEsquerda: false, x: x + 24, y: y - 34 }];
    }
    if (modo === 'traj') return [];
    // na tela estreita, a etiqueta fica mais perto do corpo
    const k = Math.min(1, this.tela.clientWidth / 600);
    return mov.c.musculos
      .filter(([, papel]) => papel === 'p')
      .map(([id]) => {
        const G = GRUPOS[id]!;
        const q = this.ossos.subarray(G.osso * 7, G.osso * 7 + 4);
        const r = this.corpo.repouso[G.osso]!;
        const d = aplica(q[0]!, q[1]!, q[2]!, q[3]!, [G.ponto[0] - r[0], G.ponto[1] - r[1], G.ponto[2] - r[2]]);
        const j = this.junta(G.osso);
        const [x, y] = this.naTela([j[0] + d[0], j[1] + d[1], j[2] + d[2]]);
        return { id, texto: G.nome, cor: G.cor, aEsquerda: G.tela[0] < 0, x: x + G.tela[0] * k, y: y + G.tela[1] * k };
      });
  }
  /** O ângulo do cartaz, no plano da junta, para valer de qualquer lado. */
  private angulo(mov: Movimento, graus: number, w: number, h: number): Quadro3d['angulo'] {
    const { nome, ossos } = mov.c.junta;
    const [v, a, b] = ossos.map((o) => this.junta(o)) as [[number, number, number], [number, number, number], [number, number, number]];
    const para = (p: number[]) => {
      const d = p.map((x, i) => x - v[i]!);
      const n = Math.hypot(...d) || 1;
      return d.map((x) => x / n);
    };
    const [ua, ub] = [para(a), para(b)];
    const em = (d: number[], l: number) => this.naTela([v[0] + d[0]! * l, v[1] + d[1]! * l, v[2] + d[2]! * l]).map((x) => Math.round(x * 10) / 10) as [number, number];
    const R = nome === 'joelho' || nome === 'quadril' ? 330 : 210;
    const j = em([0, 0, 0], 0);
    const arco = Array.from({ length: 13 }, (_, i) => {
      const d = ua.map((x, k) => x * (1 - i / 12) + ub[k]! * (i / 12));
      const m = Math.hypot(...d) || 1;
      return em(d.map((x) => x / m), 110); // prettier-ignore
    });
    const tamanho = w < 500 ? 54 : 76;
    const k = w / 690;
    const numero: [number, number] = [
      Math.round(Math.min(Math.max(j[0] - 90 * k - tamanho * 0.35, tamanho), w - tamanho)),
      Math.round(Math.min(Math.max(j[1] - 50 * k - tamanho * 0.55, tamanho + 12), h - 24)),
    ];
    return { graus: Math.round(graus), raios: `M${em(ua, R).join()}L${j.join()}L${em(ub, R).join()}`, arco: `M${arco.map((p) => p.join()).join('L')}`, junta: j, numero, tamanho };
  }
  /** A linha do caminho da carga ou da mão, com a seta para onde a carga sobe (a fase concêntrica). */
  private tracar(mov: Movimento) {
    for (const m of [...this.linhas.children] as THREE.Mesh[]) {
      m.geometry.dispose();
      this.linhas.remove(m);
    }
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff8f2').convertSRGBToLinear(), depthTest: false, transparent: true });
    const voltando = mov.c.fases.find((f) => f.tipo !== 'pausa')?.tipo === 'exc';
    for (const ref of mov.c.linhas) {
      const t = mov.tabela(ref);
      const p = Array.from({ length: t.pontos }, (_, i) => new THREE.Vector3(t.le(i, 0) / 8000, t.le(i, 1) / 8000, t.le(i, 2) / 8000));
      if (voltando) p.reverse();
      const anda = p.reduce((s, v, i) => (i ? s + v.distanceTo(p[i - 1]!) : 0), 0);
      if (anda < 0.02) continue;
      const fim = p[p.length - 1]!;
      const de = [...p].reverse().find((v) => v.distanceTo(fim) > 0.03) ?? p[0]!;
      const linha = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.008, 8), mat);
      const seta = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 16), mat);
      seta.position.copy(fim);
      seta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fim.clone().sub(de).normalize());
      for (const m of [linha, seta]) {
        m.renderOrder = 20;
        m.frustumCulled = false;
        this.linhas.add(m);
      }
    }
  }
}

let unico: Promise<Palco> | undefined;
/** O palco do app, criado no primeiro pedido, com a pessoa e os músculos. */
export function oPalco(): Promise<Palco> {
  if (!unico) {
    unico = Promise.all([baixar<CabecalhoDoCorpo>(URL_GENTE), baixar<CabecalhoDoCorpo>(URL_MUSCULOS)]).then(([gente, musculos]) => {
      const corpo = new Corpo(gente, musculos);
      const palco = new Palco(corpo);
      // também com o palco fora da tela: o próximo pedido monta outro, em vez de mostrar um palco morto
      palco.aoPerder(esquecerPalco);
      return palco;
    });
    unico.catch(() => (unico = undefined));
  }
  return unico;
}
/** Depois de perder a placa de vídeo, o próximo pedido monta outro. */
export const esquecerPalco = () => (unico = undefined);

/**
 * Guarda no aparelho o corpo e o movimento dos exercícios do dia: o guia segue em 3D sem rede. Quem guarda é o service
 * worker; o que foi baixado antes de ele assumir a página (a abertura, na 1ª visita) não passou por ele, e é pedido de novo.
 */
export async function adiantar(ids: string[]) {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  // na 1ª visita, quem começa o treino depressa chega aqui antes de ele assumir a página
  if (!sw.controller) await new Promise((ok) => sw.addEventListener('controllerchange', ok, { once: true }));
  for (const url of [URL_GENTE, URL_MUSCULOS, ...ids.map((id) => DADOS[`./dados/${id}.bin`])])
    if (url && !(await caches.match(url))) await fetch(url).then((r) => r.arrayBuffer());
}
