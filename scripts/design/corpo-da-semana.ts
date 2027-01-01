import { writeFileSync } from 'node:fs';
import type { Musculo } from '../../src/domain/biblioteca';
import * as ponte from '../../src/engine/novo/ponte';
import { animacao } from '../../src/features/programa/trabalhoBoneco';

// O corpo da tela "Semana" (visual novo, parte B): um quadro parado do Boneco, de frente e de costas, com os músculos
// separados. Sai do motor de sempre, sem animação nova. Gera src/features/acompanhamento/corpo.json:
//   npx vite-node scripts/design/corpo-da-semana.ts
// Os músculos do desenho e os da contagem de séries não são os mesmos: aqui fica quem é quem. O deltoide aparece de frente
// como ombro lateral e de costas como ombro de trás; os adutores e o ombro da frente não têm meta e ficam neutros.
const DO_DESENHO: Record<'frontal' | 'posterior', Partial<Record<Musculo, string[]>>> = {
  frontal: { peito: ['peitoral'], costas: ['trapezio', 'dorsal'], ombro_lateral: ['deltoide'], biceps: ['biceps'], triceps: ['triceps'], quadriceps: ['quadriceps'], posteriores: ['posteriores'], gluteos: ['gluteo'], panturrilha: ['panturrilha'], abdomen: ['abdomen', 'obliquos'] },
  posterior: { peito: ['peitoral'], costas: ['trapezio', 'dorsal'], ombro_posterior: ['deltoide'], biceps: ['biceps'], triceps: ['triceps'], quadriceps: ['quadriceps'], posteriores: ['posteriores'], gluteos: ['gluteo'], panturrilha: ['panturrilha'], abdomen: ['abdomen', 'obliquos'] },
};
/** O instante da elevação lateral em que os braços estão afastados o bastante para nenhum músculo ficar escondido. */
const INSTANTE = Number(process.env.K ?? 0.22);

/* eslint-disable @typescript-eslint/no-explicit-any */
const ex: any = await animacao('elevacao-halteres');
const quadro = (vista: string, musculos: string[]): string =>
  (ponte as any).quadroDoMotorNovo({ ...ex, papeis: Object.fromEntries(musculos.map((m) => [m, 'p'])) }, vista, 'mus', (ponte as any).fichaDoMotorNovo(ex).T * INSTANTE, 0, '').html;
const caminhos = (html: string) => [...html.replace(/<defs>[\s\S]*?<\/defs>/g, '').matchAll(/<path[^>]*?\/>/g)].map((m) => ({ classe: / class="([^"]*)"/.exec(m[0])?.[1] ?? '', d: / d="([^"]*)"/.exec(m[0])?.[1] ?? '' }));

/** Cada parte do corpo: o traçado, a classe (contorno, pele ou linha) e, se for um músculo contado, qual. */
type Parte = { c: string; d: string; m?: Musculo };
const corpo = Object.fromEntries(
  (['frontal', 'posterior'] as const).map((vista) => {
    const partes: Parte[] = caminhos(quadro(vista, [])).filter((p) => p.classe.startsWith('b-')).map((p) => ({ c: p.classe.split(' ')[0]!.slice(2), d: p.d }));
    for (const [m, nomes] of Object.entries(DO_DESENHO[vista]) as [Musculo, string[]][])
      for (const p of caminhos(quadro(vista, nomes)).filter((x) => x.classe === 'b-mp')) {
        const linha = partes.find((x) => x.c === 'l' && x.d === p.d);
        if (linha) Object.assign(linha, { c: 'm', m });
        else partes.push({ c: 'm', d: p.d, m });
      }
    return [vista, partes];
  }),
);
writeFileSync(process.env.SAIDA ?? 'src/features/acompanhamento/corpo.json', `${JSON.stringify(corpo)}\n`);
for (const [v, p] of Object.entries(corpo)) console.log(v, p.length, 'partes:', [...new Set(p.flatMap((x) => x.m ?? []))].join(', '));
