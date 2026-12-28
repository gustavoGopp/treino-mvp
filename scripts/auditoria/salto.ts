// O próximo peso cabe na faixa? (28/12/2026, entrega "carga com motivo"). Uso: npx vite-node scripts/auditoria/salto.ts
// Compara a regra de hoje com a proposta para saltos de carga acima de ~10% e mede a meta por série. Treina 32 sessões
// (16 semanas) por caso, com 8 forças de partida, 6 sorteios e 4 modelos de corpo. O corpo é um MODELO, sem pretensão de
// evidência: quantas repetições saem com cada peso segue Epley, Brzycki, Mayhew ou a média de Epley e Mayhew; a força
// sobe 0,5% por sessão; cada dia e cada série variam 1 repetição para mais ou para menos. A proposta usa Epley: por isso os outros três
// modelos existem, para ela não ser testada só contra si mesma.
import { POR_ID } from '../../src/domain/biblioteca';
import { proximaCarga, sugerirProgressao, type Alvo, type OpcoesCarga, type SessaoExercicio, type Sugestao } from '../../src/domain/progressao';
import { noInventario, opcoesCarga } from '../../src/domain/sessao';
import type { Inventario } from '../../src/domain/taxonomia/equipamentos';

const mayhew = (r: number) => (52.2 + 41.9 * Math.exp(-0.055 * r)) / 100;
const CORPOS: Record<string, (r: number) => number> = {
  Epley: (r) => 1 / (1 + r / 30),
  Brzycki: (r) => Math.max(0.03, (37 - r) / 36),
  Mayhew: mayhew,
  'média Epley–Mayhew': (r) => (1 / (1 + r / 30) + mayhew(r)) / 2,
};
type Caso = { nome: string; exId: string; inv: Inventario; forcas: number[] };
const CASOS: Caso[] = [
  { nome: 'Supino, halteres de 1 em 1 kg', exId: 'supino-reto', inv: { halteres_fixos: { minKg: 1, maxKg: 12, passoKg: 1 }, banco_reto: {} }, forcas: [4, 5, 6, 7, 8, 9, 10, 12] },
  { nome: 'Supino, halteres de 2 em 2 kg', exId: 'supino-reto', inv: { halteres_fixos: { minKg: 2, maxKg: 40, passoKg: 2 }, banco_reto: {} }, forcas: [6, 8, 10, 12, 15, 18, 22, 26] },
  { nome: 'Supino, só 5 e 10 kg', exId: 'supino-reto', inv: { halteres_fixos: { minKg: 5, maxKg: 10, passoKg: 5 }, banco_reto: {} }, forcas: [7, 8, 9, 10, 11, 12, 13, 14] },
  { nome: 'Elevação lateral, de 1 em 1 kg', exId: 'elevacao-lateral-unilateral', inv: { halteres_fixos: { minKg: 1, maxKg: 12, passoKg: 1 } }, forcas: [3, 4, 5, 6, 7, 8, 9, 10] },
  { nome: 'Goblet, kettlebells de 8, 12 e 16 kg', exId: 'goblet-kettlebell', inv: { kettlebell: { pesosKg: [8, 12, 16] } }, forcas: [11, 12, 13, 14, 15, 17, 19, 21] },
];
const RIR: [number, number] = [1, 2];
const kgDe = (s?: SessaoExercicio) => (s?.series[0]?.carga.tipo === 'kg' ? s.series[0].carga.kg : NaN);

const TETO = 30; // acima disso, a conta não vale e a série rende menos (equipamento.escada-carga-leve)
/** Regra A: quantas repetições (mais a reserva) a 1ª série precisa ter para o peso novo caber no mínimo da faixa (Epley). */
const pede = (de: number, para: number, alvo: Alvo) => (para / de) * (30 + alvo.reps[0] + alvo.rir[0]) - 30;

type Regra = 'hoje' | 'proposta';
function sugestao(regra: Regra, h: SessaoExercicio[], alvo: Alvo, op: OpcoesCarga): Sugestao {
  if (regra === 'hoje') return sugerirProgressao(h, alvo, op);
  // Regra B: a reserva acima da meta não impede de subir (vale como a maior reserva pedida).
  const semSobra = h.map((s) => ({ series: s.series.map((x) => ({ ...x, rir: Math.min(x.rir, alvo.rir[1]) })) }));
  const s = sugerirProgressao(semSobra, alvo, op);
  const primeira = h.at(-1)!.series[0]!;
  const um = proximaCarga(primeira.carga, 1, op);
  if (primeira.carga.tipo !== 'kg' || um?.tipo !== 'kg' || um.kg / primeira.carga.kg <= 1.1 + 1e-9) return s;
  const de = primeira.carga.kg;
  // Saída no teto: com 30 repetições, tenta o peso seguinte se o salto for de até metade ou de até 2 kg.
  const noTeto = primeira.reps >= TETO && (um.kg / de <= 1.5 + 1e-9 || um.kg - de <= 2 + 1e-9);
  const cabe = noTeto || primeira.reps + primeira.rir >= pede(de, um.kg, alvo) - 1e-9;
  if (s.acao === 'subir' && !cabe) return { acao: 'manter', motivo: '', regraId: s.regraId };
  if (s.regraId === 'progressao.salto-grande' && s.acao === 'manter' && cabe) return { acao: 'subir', proxima: um, motivo: '', regraId: s.regraId };
  return s;
}

const zero = () => ({ pessoas: 0, presas: 0, presasPodendo: 0, subiu: 0, falhou: 0, segurou: 0, sessoes: 0, comMeta: 0, meta: 0, toquesHoje: 0, toquesNovo: 0, series: 0 });
/** `sobra`: com quantas repetições sobrando a pessoa para. Quem sobra 4 para no topo da faixa, mesmo podendo mais. */
function treinar(regra: Regra, c: Caso, forca: number, corpo: (r: number) => number, semente: number, sobra: number, t: ReturnType<typeof zero>) {
  let z = semente;
  const sorteio = () => (z = (z * 1103515245 + 12345) % 2147483648) / 2147483648;
  const alvo = { reps: POR_ID[c.exId]!.faixaReps, rir: RIR };
  const op = opcoesCarga(c.exId, c.inv);
  const lista = [...op.lista!].sort((a, b) => a - b);
  const cabem = (kg: number) => {
    let r = 0;
    while (r < 60 && corpo(r + 1) * forca >= kg - 1e-9) r++;
    return r;
  };
  let kg = [...lista].reverse().find((k) => cabem(k) - 1 >= alvo.reps[0]) ?? lista[0]!;
  const h: SessaoExercicio[] = [];
  let veioDeSubir = false;
  let subidas = 0;
  let podia = false;
  for (let n = 0; n < 32; n++) {
    // o dia inteiro varia 1 repetição, e cada série também
    const dia = cabem(kg) + Math.floor(sorteio() * 3) - 1;
    const series = [0, 1, 2].map((k) => {
      const ate = Math.max(0, dia - k + (k ? Math.floor(sorteio() * 3) - 1 : 0));
      const reps = Math.max(0, Math.min(sobra >= 4 ? alvo.reps[1] : TETO, ate - sobra));
      return { carga: { tipo: 'kg' as const, kg }, reps, rir: Math.min(4, ate - reps) };
    });
    const reps = series.map((x) => x.reps);
    const antes = h.at(-1)?.series.map((x) => x.reps);
    t.sessoes++;
    if (antes) {
      const mesma = kgDe(h.at(-1)) === kg;
      reps.forEach((r, i) => {
        t.series++;
        t.toquesHoje += Math.abs(r - (i ? reps[i - 1]! : antes.at(-1)!));
        t.toquesNovo += Math.abs(r - (mesma ? antes[i]! : i ? reps[i - 1]! : alvo.reps[0]));
      });
      const falta = antes.findIndex((r) => r < alvo.reps[1]);
      if (mesma && falta >= 0) {
        t.comMeta++;
        if (reps.every((r, i) => r >= Math.min(alvo.reps[1], antes[i]! + (i === falta ? 1 : 0)))) t.meta++;
      }
    }
    if (veioDeSubir && reps[0]! < alvo.reps[0]) t.falhou++;
    h.push({ series });
    const s = sugestao(regra, h, alvo, op);
    const p = s.proxima && noInventario(s.proxima, op).carga;
    const prox = lista.find((k) => k > kg);
    veioDeSubir = p?.tipo === 'kg' && p.kg > kg;
    if (prox && cabem(prox) - 1 >= alvo.reps[0]) {
      podia = true;
      if (!veioDeSubir) t.segurou++;
    }
    if (veioDeSubir) {
      t.subiu++;
      subidas++;
    }
    if (p?.tipo === 'kg') kg = p.kg;
    forca *= 1.005;
  }
  t.pessoas++;
  if (!subidas) t.presas++;
  if (!subidas && podia) t.presasPodendo++;
}
const pc = (a: number, b: number) => `${Math.round((100 * a) / (b || 1))}%`;
const medir = (casos: Caso[], corpos: string[], sobra: number) =>
  (['hoje', 'proposta'] as const).map((regra) => {
    const t = zero();
    for (const c of casos) for (const m of corpos) for (const f of c.forcas) for (let k = 0; k < 6; k++) treinar(regra, c, f, CORPOS[m]!, k * 7919 + 1, sobra, t);
    return t;
  });
const TODOS = Object.keys(CORPOS);
const linha = (nome: string, [a, b]: ReturnType<typeof zero>[]) =>
  console.log(
    `| ${nome} | ${a!.subiu} → ${b!.subiu} | ${a!.falhou} (${pc(a!.falhou, a!.subiu)}) → ${b!.falhou} (${pc(b!.falhou, b!.subiu)}) | ${pc(a!.segurou, a!.sessoes)} → ${pc(b!.segurou, b!.sessoes)} | ${a!.presas} → ${b!.presas} (podiam: ${a!.presasPodendo} → ${b!.presasPodendo}) de ${a!.pessoas} |`,
  );
for (const [titulo, sobra] of [['Quem para com 1 sobrando', 1], ['Quem para no topo da faixa, com 4 ou mais sobrando', 4]] as const) {
  console.log(`\n${titulo}\n\n| caso | subidas, hoje → proposta | pesadas demais | treinos segurando à toa | sem nenhuma subida |\n| --- | --- | --- | --- | --- |`);
  for (const c of CASOS) linha(c.nome, medir([c], TODOS, sobra));
  for (const m of TODOS) linha(`corpo: ${m}`, medir(CASOS, [m], sobra));
  const [a, b] = medir(CASOS, TODOS, sobra);
  linha('**tudo**', [a!, b!]);
  if (sobra === 1) {
    console.log(`\nMeta de +1 repetição cumprida em ${pc(b!.meta, b!.comMeta)} dos ${b!.comMeta} treinos com meta.`);
    console.log(`Toques para acertar as repetições, por série: ${(a!.toquesHoje / a!.series).toFixed(2)} hoje; ${(b!.toquesNovo / b!.series).toFixed(2)} na proposta.`);
  }
}
