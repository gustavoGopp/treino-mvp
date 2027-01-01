import { useId, useState, type ReactNode } from 'react';
import { numeroBr } from '../../domain/numero';
import { useNavigate } from 'react-router-dom';
import { ITENS, type Inventario as InventarioDados, type ItemId } from '../../domain/taxonomia/equipamentos';
import { comInventarioEditado } from '../locais/editar';
import { inventarioReal, localPrincipal } from '../../storage/esquema';
import { agoraIso, comProgramaNovo, useApp } from '../app/estado';
import { Erros, Escolha, focoInteiro, Marcar, Numero } from '../app/ui';
import { Icone } from '../app/icones';
import { FOTO_LIGADA } from '../app/contato';
import { FotoEquipamento } from './FotoEquipamento';
import { IconeEquipamento } from './icones';
import { Cena } from './Cena';
import { Etapa } from './Etapa';
import { cenaDoLugar, IconeLugar } from './lugares';
import { Folha } from '../app/Folha';
import { ALTURAS_POLIA, ESTACOES_MULTIFUNCIONAL } from '../../domain/taxonomia/equipamentos';
import { ATALHO, ITENS_DE_ANILHA, type Atalho } from '../../domain/taxonomia/atalhos';
import {
  aplicarAtalho,
  CATEGORIAS,
  comSugestoes,
  deForm,
  itensDaCategoria,
  NOME_ALTURA,
  NOME_CURTO,
  NOME_ESTACAO,
  paraForm,
  resumoDoItem,
  VALORES,
  type FormInventario,
} from './inventarioForm';

// Passo 5: equipamento. Cartões com desenho para tocar (quem não sabe o nome reconhece pela forma) e
// detalhes escolhidos por toque, com "outro" para valores fora da lista. A foto (M4) sugere; a pessoa confirma.

const SIM_NAO = [
  { id: 'sim', texto: 'Sim' },
  { id: 'nao', texto: 'Não' },
] as const;
const simNao = (v: boolean | undefined) => (v === undefined ? undefined : v ? 'sim' : 'nao');
const kg = (n: number) => `${numeroBr(n)} kg`;
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Os lugares na ordem do protótipo aprovado, com o subtítulo de cada um (lote 3 do redesign). */
const ORDEM_LUGAR = ['academia', 'condominio', 'casa', 'corpo'] as const;
/** O item de cada grupo de campos do formulário (para os erros de detalhe apontarem o item). */
const ITEM_DO_CAMPO: Record<string, ItemId> = {
  halteres: 'halteres_fixos',
  anilhas: 'anilhas_e_manoplas',
  poliaDupla: 'estacao_polia_dupla',
  poliaSimples: 'polia_simples',
  multifuncional: 'multifuncional',
  kettlebell: 'kettlebell',
  caneleiras: 'caneleiras',
  voador: 'voador',
  tricepsMaquina: 'triceps_maquina',
  bancoRegulavel: 'banco_regulavel',
  elasticos: 'elasticos',
  miniBand: 'mini_band',
};
const ITENS_COM_DETALHES: ItemId[] = [
  'halteres_fixos',
  'anilhas_e_manoplas',
  'polia_simples',
  'banco_regulavel',
  'elasticos',
  'multifuncional',
  'kettlebell',
  'caneleiras',
  'mini_band',
  'voador',
  'triceps_maquina',
];

/** Vários valores marcados por toque (estações do multifuncional, pesos do kettlebell). */
function MarcarVarios<T extends string | number>({
  legenda,
  opcoes,
  marcados,
  aoMudar,
  erro,
  ajuda,
}: {
  legenda: string;
  opcoes: { id: T; texto: string }[];
  marcados: T[];
  aoMudar: (v: T[]) => void;
  erro?: string;
  ajuda?: string;
}) {
  return (
    <fieldset className={`campo${erro ? ' com-erro' : ''}`}>
      <legend>{legenda}</legend>
      {ajuda && <p className="ajuda">{ajuda}</p>}
      {erro && <p className="erro">{erro}</p>}
      <div className="chips-valor">
        {opcoes.map((o) => (
          <label key={String(o.id)} className="chip-valor">
            <input
              type="checkbox"
              checked={marcados.includes(o.id)}
              onChange={(ev) => aoMudar(ev.target.checked ? [...marcados, o.id] : marcados.filter((m) => m !== o.id))}
            />
            <span>{o.texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Valor escolhido por toque entre os comuns, ou digitado em "Outro". */
export function ValorPorToque({
  legenda,
  valores,
  valor,
  aoMudar,
  erro,
  formato = kg,
}: {
  legenda: string;
  valores: readonly number[];
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  formato?: (n: number) => string;
}) {
  const nome = useId();
  const n = valor.trim() === '' ? undefined : Number(valor.replace(',', '.'));
  const naLista = n !== undefined && valores.includes(n);
  const [outro, setOutro] = useState(valor.trim() !== '' && !naLista);
  return (
    <fieldset className={`campo${erro ? ' com-erro' : ''}`}>
      <legend>{legenda}</legend>
      {erro && <p className="erro">{erro}</p>}
      <div className="chips-valor">
        {valores.map((v) => (
          <label key={v} className="chip-valor">
            <input
              type="radio"
              name={nome}
              checked={!outro && n === v}
              onChange={() => {
                setOutro(false);
                aoMudar(String(v));
              }}
            />
            <span>{formato(v)}</span>
          </label>
        ))}
        <label className="chip-valor">
          <input
            type="radio"
            name={nome}
            checked={outro}
            onChange={() => {
              setOutro(true);
              aoMudar('');
            }}
          />
          <span>Outro</span>
        </label>
      </div>
      {outro && <Numero rotulo={`${legenda}: outro valor`} valor={valor} aoMudar={aoMudar} min={0} sufixo="kg" />}
    </fieldset>
  );
}

/** Contador com botões grandes de − e +. */
function Contador({
  rotulo,
  texto,
  valor,
  aoMudar,
  passo = 1,
}: {
  rotulo: string;
  texto: string;
  valor: number;
  aoMudar: (n: number) => void;
  passo?: number;
}) {
  return (
    <div className={`contador${valor > 0 ? ' ativo' : ''}`}>
      <span className="contador-rotulo">{texto}</span>
      <button type="button" aria-label={`Menos ${rotulo}`} disabled={valor <= 0} onClick={() => aoMudar(Math.max(0, valor - passo))}>
        −
      </button>
      <output aria-live="polite" aria-label={`Quantidade de ${rotulo}`}>
        {valor}
      </output>
      <button type="button" aria-label={`Mais ${rotulo}`} onClick={() => aoMudar(valor + passo)}>
        +
      </button>
    </div>
  );
}

function Detalhes({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="detalhes-eq" aria-label={`Detalhes: ${titulo}`}>
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

// Passo 5 do cadastro: o equipamento do 1º local. O mesmo formulário serve aos outros locais (R1b, /locais).
export function Inventario() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  // 01/01/2027: quem treina em mais de um lugar diz aqui, e cadastra o outro na tela seguinte
  const [maisUm, setMaisUm] = useState(false);
  const perguntar = (estado.locais?.length ?? 0) < 2;
  const principal = localPrincipal(estado);
  const salvo = principal && inventarioReal(principal);
  return (
    <Etapa id="inventario" n={6} titulo="Onde você treina?" voltar="/comecar/rotina?passo=foco">
      <FormularioInventario
        inicial={salvo}
        cena={(lugar) => (
          <div className="cena">
            <Cena nome={lugar ?? (salvo && cenaDoLugar(salvo))} />
          </div>
        )}
        textoBotao={maisUm ? 'Continuar' : estado.treinoProprio ? 'Ver como está o meu treino' : 'Gerar meu programa'}
        perguntaNoTitulo
        depoisDosLugares={
          perguntar && (
            <fieldset className="campo">
              <legend>Você treina em mais algum lugar?</legend>
              <div className="opcoes">
                <Marcar marcado={maisUm} aoMudar={setMaisUm}>
                  Sim, em mais um
                </Marcar>
              </div>
            </fieldset>
          )
        }
        // decisão do Gustavo de 22/11/2026: o cadastro não pergunta os pesos das anilhas da academia; a carga se anota
        // livremente no treino. A pergunta continua em "Meus locais", para quem quiser afinar o passo das sugestões.
        semMenorAnilha
        aoSalvar={(inv) => {
          // lote 3 do redesign: o "Tudo certo?" saiu; o equipamento é o último passo e gera o programa
          atualizar((s) => ({ ...comProgramaNovo(comInventarioEditado(s, localPrincipal(s)?.id, inv), agoraIso(), true), ajustes: undefined }));
          navigate(maisUm ? '/locais/novo?de=cadastro' : estado.treinoProprio ? '/trazer?passo=resultado&de=cadastro' : '/pronto');
        }}
      />
    </Etapa>
  );
}

/** Formulário de equipamento de um local: cartões, atalhos, foto e menor anilha (M3, R0c, R1; reaproveitado no R1b). */
export function FormularioInventario({
  inicial,
  aoSalvar,
  textoBotao = 'Continuar',
  perguntaNoTitulo = false,
  semMenorAnilha = false,
  depoisDosLugares,
  aoTocarLugar,
  cena,
}: {
  /** No cadastro, a pessoa treinando no lugar tocado, acima da lista. */
  cena?: (lugar: Atalho['id'] | undefined) => ReactNode;
  /** Uma pergunta a mais, logo abaixo dos lugares, à vista sem rolar (no cadastro, "Você treina em mais algum lugar?"). */
  depoisDosLugares?: ReactNode;
  /** Avisa qual lugar típico foi tocado (em "Novo local", ele sugere o nome). */
  aoTocarLugar?: (id: Atalho['id']) => void;
  /** No cadastro, a pergunta "Qual a menor anilha?" não aparece (equipamento.menor-anilha); vale o padrão de 2 kg. */
  semMenorAnilha?: boolean;
  inicial?: InventarioDados;
  aoSalvar: (inv: InventarioDados) => void;
  textoBotao?: string;
  /** No cadastro o título da tela já é "Onde você treina?": a legenda do grupo fica só para o leitor de tela. */
  perguntaNoTitulo?: boolean;
}) {
  const [f, setF] = useState<FormInventario>(() => paraForm(inicial));
  // Os erros (lote M1 da análise crítica): saem sempre do formulário como ele está agora, então somem na hora em que a
  // pessoa corrige. E só aparecem no campo que ela já mexeu ou cuja folha tentou fechar (`tocados`): antes, o toque em
  // "Gerar meu programa" pintava de vermelho, de uma vez, campos que ela ainda não tinha visto.
  const [tocados, setTocados] = useState<ReadonlySet<string>>(new Set());
  const [tentou, setTentou] = useState(false);
  // Último atalho tocado (só na tela): mostra os "às vezes tem" logo abaixo. Nenhum vem selecionado.
  const [atalho, setAtalho] = useState<Atalho['id'] | undefined>();
  // lote 3 do redesign: a lista item por item abre sob demanda (já aberta quando o local tem itens); a foto e os
  // detalhes de cada item abrem em folhas.
  const [lista, setLista] = useState(() => !!inicial && Object.keys(inicial).length > 0);
  const [foto, setFoto] = useState(false);
  const [aberto, setAberto] = useState<ItemId | undefined>();
  const [procura, setProcura] = useState('');
  const [categoria, setCategoria] = useState<(typeof CATEGORIAS)[number]['id'] | 'marcados'>('marcados');
  // o que foi desmarcado ali mesmo, em "Marcados", fica na grade até trocar de filtro: um toque errado se desfaz no lugar
  const [tirados, setTirados] = useState<ItemId[]>([]);

  const marcar = (id: ItemId, v: boolean) => setF((x) => ({ ...x, marcados: v ? [...x.marcados, id] : x.marcados.filter((m) => m !== id) }));
  const tocar = (chaves: string[]) => chaves.length && setTocados((t) => new Set([...t, ...chaves]));
  const set = <K extends keyof FormInventario>(k: K, v: Partial<FormInventario[K]>) => {
    setF((x) => ({ ...x, [k]: { ...(x[k] as object), ...v } }));
    // mexeu no campo: ele passa a mostrar o erro dele. Campo esvaziado (o toque em "Outro", antes de digitar) ainda não.
    tocar(Object.entries(v).filter(([, valor]) => valor !== '' && valor !== undefined).map(([campo]) => `${k}.${campo}`));
  };
  const { inventario: pronto, erros } = deForm(f);
  // a quantidade e o peso de cada linha de anilha ("anilhas.0.kg") respondem pelo campo das linhas
  const tocado = (k: string) => tocados.has(k) || (/^anilhas\.\d+\./.test(k) && tocados.has('anilhas.linhas'));
  const e = (k: string) => (tocado(k) ? erros[k] : undefined);

  const enviar = (ev: React.FormEvent) => {
    ev.preventDefault();
    setTentou(true);
    if (!pronto) return;
    aoSalvar(pronto);
  };

  // Anilhas: um contador por peso comum (de 2 em 2, porque vêm em pares) + pesos que a pessoa já tinha informado.
  const qtdAnilha = (p: number) => Number(f.anilhas.linhas.find((l) => Number(l.kg.replace(',', '.')) === p)?.qtd || 0);
  const mudarAnilha = (p: number, q: number) =>
    set('anilhas', {
      linhas: [...f.anilhas.linhas.filter((l) => Number(l.kg.replace(',', '.')) !== p), { kg: String(p), qtd: String(q) }]
        .filter((l) => l.qtd !== '0')
        .sort((a, b) => Number(a.kg) - Number(b.kg)),
    });
  const pesosAnilha = [...new Set([...VALORES.anilhaKg, ...f.anilhas.linhas.map((l) => Number(l.kg.replace(',', '.'))).filter((n) => n > 0)])].sort((a, b) => a - b);
  const [novoPeso, setNovoPeso] = useState('');

  const detalhes = (id: ItemId) => {
    switch (id) {
      case 'halteres_fixos':
        return (
          <Detalhes titulo="Halteres fixos">
            <ValorPorToque legenda="O mais leve" valores={VALORES.halterMin} valor={f.halteres.min} aoMudar={(v) => set('halteres', { min: v })} erro={e('halteres.min')} />
            <ValorPorToque legenda="O mais pesado" valores={VALORES.halterMax} valor={f.halteres.max} aoMudar={(v) => set('halteres', { max: v })} erro={e('halteres.max')} />
            <ValorPorToque legenda="De quanto em quanto" valores={VALORES.halterPasso} valor={f.halteres.passo} aoMudar={(v) => set('halteres', { passo: v })} erro={e('halteres.passo')} />
          </Detalhes>
        );
      case 'anilhas_e_manoplas':
        return (
          <Detalhes titulo="Halteres de montar">
            <p className="ajuda">A manopla é a barrinha curta do halter de montar: as anilhas são presas nas pontas dela.</p>
            <Escolha
              nome="manoplas"
              legenda="Quantas manoplas (as barrinhas)?"
              opcoes={[1, 2, 3, 4].map((n) => ({ id: String(n), texto: String(n) }))}
              valor={f.anilhas.manoplas || undefined}
              aoMudar={(v) => set('anilhas', { manoplas: v })}
              erro={e('anilhas.manoplas')}
              linha
            />
            <ValorPorToque legenda="Peso de cada manopla" valores={VALORES.manoplaKg} valor={f.anilhas.manoplaKg} aoMudar={(v) => set('anilhas', { manoplaKg: v })} erro={e('anilhas.manoplaKg')} />
            <fieldset className={`campo${e('anilhas.linhas') ? ' com-erro' : ''}`}>
              <legend>Quantas anilhas de cada peso?</legend>
              <p className="ajuda">Toque em + para cada par de anilhas.</p>
              {e('anilhas.linhas') && <p className="erro">{e('anilhas.linhas')}</p>}
              <div className="contadores">
                {pesosAnilha.map((p) => (
                  <Contador key={p} rotulo={`anilhas de ${kg(p)}`} texto={kg(p)} valor={qtdAnilha(p)} passo={2} aoMudar={(q) => mudarAnilha(p, q)} />
                ))}
              </div>
              <div className="outro-peso">
                <Numero rotulo="Outro peso de anilha" valor={novoPeso} aoMudar={setNovoPeso} min={0} sufixo="kg" />
                <button
                  type="button"
                  className="btn sec pequeno"
                  onClick={() => {
                    const p = Number(novoPeso.replace(',', '.'));
                    if (p > 0) mudarAnilha(p, Math.max(2, qtdAnilha(p)));
                    setNovoPeso('');
                  }}
                >
                  Adicionar
                </button>
              </div>
            </fieldset>
          </Detalhes>
        );
      case 'polia_simples':
        return (
          <Detalhes titulo="Polia simples">
            <Escolha
              nome="polia-altura"
              legenda="Onde fica a polia?"
              opcoes={ALTURAS_POLIA.map((a) => ({ id: a, texto: NOME_ALTURA[a] }))}
              valor={f.poliaSimples.altura}
              aoMudar={(v) => set('poliaSimples', { altura: v })}
              erro={e('poliaSimples.altura')}
              linha
            />
          </Detalhes>
        );
      case 'multifuncional':
        return (
          <Detalhes titulo="Multifuncional">
            <MarcarVarios
              legenda="Quais estações o seu tem?"
              ajuda="Cada estação vale como a máquina dela."
              opcoes={ESTACOES_MULTIFUNCIONAL.map((x) => ({ id: x, texto: NOME_ESTACAO[x] }))}
              marcados={f.multifuncional.estacoes}
              aoMudar={(v) => set('multifuncional', { estacoes: v })}
              erro={e('multifuncional.estacoes')}
            />
          </Detalhes>
        );
      case 'kettlebell':
        return (
          <Detalhes titulo="Kettlebell">
            <MarcarVarios
              legenda="Quais pesos você tem?"
              ajuda="O número costuma estar pintado no kettlebell."
              opcoes={[...new Set([...VALORES.kettlebellKg, ...f.kettlebell.pesos])].sort((a, b) => a - b).map((k) => ({ id: k, texto: kg(k) }))}
              marcados={f.kettlebell.pesos}
              aoMudar={(v) => set('kettlebell', { pesos: v })}
              erro={e('kettlebell.pesos')}
            />
          </Detalhes>
        );
      case 'caneleiras':
        return (
          <Detalhes titulo="Caneleiras de peso">
            <MarcarVarios
              legenda="Quais pesos você tem (de cada caneleira)?"
              ajuda="O peso costuma estar escrito na caneleira."
              opcoes={[...new Set([...VALORES.caneleiraKg, ...f.caneleiras.pesos])].sort((a, b) => a - b).map((k) => ({ id: k, texto: kg(k) }))}
              marcados={f.caneleiras.pesos}
              aoMudar={(v) => set('caneleiras', { pesos: v })}
              erro={e('caneleiras.pesos')}
            />
          </Detalhes>
        );
      case 'voador':
        return (
          <Detalhes titulo="Voador">
            <Escolha
              nome="voador-invertido"
              legenda="O voador também vira para trás (para o ombro posterior)?"
              opcoes={SIM_NAO}
              valor={simNao(f.voador.invertido)}
              aoMudar={(v) => set('voador', { invertido: v === 'sim' })}
              erro={e('voador.invertido')}
              linha
            />
          </Detalhes>
        );
      case 'triceps_maquina':
        return (
          <Detalhes titulo="Máquina de tríceps">
            <Escolha
              nome="triceps-acima"
              legenda="O braço fica acima da cabeça nessa máquina?"
              opcoes={SIM_NAO}
              valor={simNao(f.tricepsMaquina.acimaDaCabeca)}
              aoMudar={(v) => set('tricepsMaquina', { acimaDaCabeca: v === 'sim' })}
              erro={e('tricepsMaquina.acimaDaCabeca')}
              linha
            />
          </Detalhes>
        );
      case 'banco_regulavel':
        return (
          <Detalhes titulo="Banco regulável">
            <Escolha
              nome="banco-declina"
              legenda="O banco também declina (cabeça abaixo dos pés)?"
              opcoes={SIM_NAO}
              valor={simNao(f.bancoRegulavel.declina)}
              aoMudar={(v) => set('bancoRegulavel', { declina: v === 'sim' })}
              erro={e('bancoRegulavel.declina')}
              linha
            />
          </Detalhes>
        );
      case 'elasticos':
        return (
          <Detalhes titulo="Elásticos">
            <Escolha
              nome="elasticos"
              legenda="Quantos elásticos de forças diferentes?"
              opcoes={[1, 2, 3, 4, 5, 6].map((n) => ({ id: String(n), texto: String(n) }))}
              valor={f.elasticos.intensidades || undefined}
              aoMudar={(v) => set('elasticos', { intensidades: v })}
              erro={e('elasticos.intensidades')}
              linha
            />
          </Detalhes>
        );
      case 'mini_band':
        return (
          <Detalhes titulo="Mini-band">
            <Escolha
              nome="mini-band"
              legenda="Quantas mini-bands de forças diferentes?"
              opcoes={[1, 2, 3, 4, 5, 6].map((n) => ({ id: String(n), texto: String(n) }))}
              valor={f.miniBand.intensidades || undefined}
              aoMudar={(v) => set('miniBand', { intensidades: v })}
              erro={e('miniBand.intensidades')}
              linha
            />
          </Detalhes>
        );
      default:
        return null;
    }
  };

  const nErros = Object.keys(erros).length;
  // Qual item cada erro pede para completar (para a linha do item dizer "falta completar" e abrir os detalhes).
  const itemDoErro = (k: string): ItemId | undefined => ITEM_DO_CAMPO[k.split('.')[0]!];
  const comErro = new Set(Object.keys(tentou ? erros : {}).map(itemDoErro).filter((x): x is ItemId => !!x));
  const errosDoItem = (id: ItemId) => Object.keys(erros).filter((k) => itemDoErro(k) === id);
  const verMarcados = () => {
    setLista(true);
    setCategoria('marcados');
    setTirados([]);
    setProcura('');
  };
  const enviarComFolha = (ev: React.FormEvent) => {
    enviar(ev);
    const primeiro = Object.keys(erros).map(itemDoErro).find((x) => x && f.marcados.includes(x));
    if (primeiro) {
      verMarcados();
      setAberto(primeiro);
    }
  };
  // Tentar fechar a folha de um item é o momento de dizer o que falta nele: os campos sem resposta passam a mostrar o
  // erro. "Pronto" com algo faltando fica na folha (a 1ª vez mostra o que falta); "Fechar" e a tecla Esc sempre fecham.
  const fecharFolha = () => {
    if (aberto) tocar(errosDoItem(aberto));
    setAberto(undefined);
  };
  const prontoNaFolha = () => {
    if (aberto && errosDoItem(aberto).some((k) => !tocado(k))) tocar(errosDoItem(aberto));
    else setAberto(undefined);
  };
  const marcarNaLista = (id: ItemId, v: boolean) => {
    setCategoria(vista); // marcar o 1º item não pode trocar a grade debaixo do dedo
    if (!v) setTirados((x) => [...x, id]);
    marcar(id, v);
    // marcar um item que pede detalhes abre os detalhes dele (o mais leve, o mais pesado...)
    if (v && ITENS_COM_DETALHES.includes(id)) setAberto(id);
  };
  const busca = normalizar(procura.trim());
  const marcados = CATEGORIAS.flatMap((c) => itensDaCategoria(c.id)).filter((id) => f.marcados.includes(id));
  // visual novo, parte C: uma grade só; "Marcados" é o primeiro filtro (sem nada marcado, a primeira categoria)
  const vista = categoria === 'marcados' && !marcados.length && !tirados.length ? 'halter' : categoria;
  const naGrade = busca
    ? CATEGORIAS.flatMap((c) => itensDaCategoria(c.id)).filter((id) => normalizar(`${NOME_CURTO[id]} ${ITENS[id].nome}`).includes(busca))
    : vista === 'marcados'
      ? CATEGORIAS.flatMap((c) => itensDaCategoria(c.id)).filter((id) => f.marcados.includes(id) || tirados.includes(id))
      : itensDaCategoria(vista);

  return (
    <form onSubmit={enviarComFolha} noValidate className="form equipamento" data-cor="peito">
      {tentou && nErros > 0 && <Erros erros={[nErros === 1 ? 'Há 1 detalhe para completar.' : `Há ${nErros} detalhes para completar.`]} />}
      <fieldset className="campo atalhos">
        <legend className={perguntaNoTitulo ? 'sr' : undefined}>Onde você treina?</legend>
        {cena?.(atalho)}
        <div className="lugares-lista">
          {ORDEM_LUGAR.map((id) => {
            const a = ATALHO[id];
            return (
              <button
                key={id}
                type="button"
                className="lugar-linha"
                aria-pressed={atalho === id}
                onClick={() => {
                  setTirados([]);
                  setF((x) => aplicarAtalho(x, id));
                  setAtalho(id);
                  aoTocarLugar?.(id);
                }}
              >
                <IconeLugar lugar={id} />
                <b>{a.nome}</b>
              </button>
            );
          })}
        </div>
        {depoisDosLugares}
        {atalho && (
          <div className="supos">
            <p>
              {ATALHO[atalho].ajuda ?? `${marcados.length} itens marcados. Tire o que não tiver.`}
            </p>
            {ATALHO[atalho].asVezes.length > 0 && (
              <fieldset className="campo sub">
                <legend>Às vezes tem</legend>
                <div className="opcoes grade">
                  {ATALHO[atalho].asVezes.map((id) => (
                    <Marcar key={id} marcado={f.marcados.includes(id)} aoMudar={(v) => marcar(id, v)}>
                      {NOME_CURTO[id]}
                    </Marcar>
                  ))}
                </div>
              </fieldset>
            )}
            {marcados.length > 0 && !lista && (
              <button type="button" className="link-botao" onClick={verMarcados}>
                Conferir os {marcados.length} itens ›
              </button>
            )}
          </div>
        )}
      </fieldset>

      <div className={FOTO_LIGADA ? 'dois' : undefined}>
        {/* R5c: a foto fica desligada até haver um convite por pessoa (contato.ts) */}
        {FOTO_LIGADA && (
          <button type="button" className="btn sec" aria-haspopup="dialog" onClick={() => setFoto(true)}>
            Pela foto
          </button>
        )}
        <button type="button" className="btn sec" aria-expanded={lista} onClick={() => setLista((v) => !v)}>
          Item por item
        </button>
      </div>
      {foto && (
        <Folha titulo="Reconhecer pela foto" aoFechar={() => setFoto(false)}>
          <FotoEquipamento
            aoUsar={(sug, conf) => {
              setF((x) => comSugestoes(x, sug, conf));
              setFoto(false);
              verMarcados();
            }}
          />
        </Folha>
      )}

      {lista && (
        <div className="lista-eq">
          <label className="busca">
            <span>Procurar</span>
            <input type="search" value={procura} onChange={(ev) => setProcura(ev.target.value)} />
          </label>
          <div className="chips" role="group" aria-label="Categorias" onFocus={focoInteiro}>
            {[...(marcados.length > 0 || vista === 'marcados' ? [{ id: 'marcados' as const, titulo: `Marcados (${marcados.length})` }] : []), ...CATEGORIAS].map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                aria-pressed={!busca && vista === c.id}
                onClick={() => {
                  setCategoria(c.id);
                  setTirados([]);
                  setProcura('');
                }}
              >
                {c.titulo}
              </button>
            ))}
          </div>
          {busca && !naGrade.length && <p className="ajuda">Nada com “{procura.trim()}”. Confira a escrita ou procure pela categoria.</p>}
          <ul className="grade-2" aria-label={busca ? 'O que a busca achou' : vista === 'marcados' ? 'Marcados' : CATEGORIAS.find((c) => c.id === vista)!.titulo}>
            {naGrade.map((id) => {
              const marcado = f.marcados.includes(id);
              return (
                <li key={id} className={`cartao-eq${marcado ? ' marcado' : ''}${comErro.has(id) ? ' com-falta' : ''}`}>
                  <label className="item-eq" title={ITENS[id].nome}>
                    <input type="checkbox" checked={marcado} onChange={(ev) => marcarNaLista(id, ev.target.checked)} />
                    <IconeEquipamento id={id} />
                    <span>{NOME_CURTO[id]}</span>
                    <span className="estado" aria-hidden="true">
                      <Icone nome="check" />
                    </span>
                  </label>
                  {marcado && comErro.has(id) && <small>falta completar</small>}
                  {marcado && ITENS_COM_DETALHES.includes(id) && (
                    <button type="button" className="marcado-detalhe" aria-label={`Mudar ${NOME_CURTO[id]}`} aria-haspopup="dialog" onClick={() => setAberto(id)}>
                      {resumoDoItem(f, id)}
                      <Icone nome="pencil" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {aberto && f.marcados.includes(aberto) && (
        <Folha titulo={NOME_CURTO[aberto]} aoFechar={fecharFolha}>
          {detalhes(aberto)}
          <button type="button" className="btn" onClick={prontoNaFolha}>
            Pronto
          </button>
        </Folha>
      )}

      {!semMenorAnilha && f.marcados.some((id) => ITENS_DE_ANILHA.includes(id)) && (
        <Detalhes titulo="Anilhas das máquinas e barras">
          <p className="ajuda">
            Não sabe? O app usa 2 kg.
          </p>
          <ValorPorToque
            legenda="Qual a menor anilha?"
            valores={VALORES.menorAnilhaKg}
            valor={f.menorAnilha}
            aoMudar={(v) => {
              setF((x) => ({ ...x, menorAnilha: v }));
              if (v !== '') tocar(['menorAnilha']);
            }}
            erro={e('menorAnilha')}
          />
        </Detalhes>
      )}
      <p className="ajuda">Sem nada marcado, o programa usa o peso do corpo.</p>
      <div className="acao-fixa">
        <button type="submit" className="btn">
          {textoBotao}
        </button>
      </div>
    </form>
  );
}
