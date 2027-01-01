import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { POR_ID } from '../../domain/biblioteca';
import { ehAvisoDeMeta, type DiaPrograma, type ExercicioPrescrito } from '../../domain/gerador';
import { mensagemDeVolta, recepcaoCurta } from '../../domain/acompanhamento/volta';
import { tempoPorExtenso } from '../../domain/acompanhamento/tempo';
import { opcoesDeAjuste, type Opcao } from '../../domain/gerador/opcoes';
import { diaEMes as dataCurta, numeroBr, seriesPorExtenso } from '../../domain/numero';
import { avaliarTriagem, CUIDADOS_PRESSAO, efeitoDaDor } from '../../domain/triagem';
import { EFEITO_DA_DOR, NOME_ARTICULACAO } from '../onboarding/articulacoes';
import type { ExercicioNoLocal } from '../../domain/locais';
import { paradaAnterior, proximoDia, sugestaoDoExercicio, treinoFeito, ultimaSerie } from '../../domain/sessao';
import { comAjustes, parNaLista, SEM_AJUSTES, vagaDe, type AjustesDeHoje } from '../../domain/sessao/ajustes';
import { corDo, useCorDaTela, useCorDoTopo, type Cor } from '../app/cor';
import { esquecerAjustes, gravarAjustes, lerAjustes } from './ajustesDeHoje';
import { inventarioPrincipal, localDoPrograma, localDoTreino, perfilDe, primeiroPassoPendente, programaDe, type Estado } from '../../storage/esquema';
import { kitTipicoDe } from '../../domain/taxonomia/atalhos';
import { alternarPreferencia, confirmarAvaliacaoDoAlerta, maquinasAPerguntar, opcoesDaCarga, responderMaquinas, trocaEmVigor, trocarSempre, voltarAoDoPrograma, diaDoTreino, hojeDoEstado, iniciarSessao } from '../treino/acoes';
import { alertaPendente } from '../../domain/sessao';
import { agoraIso, comProgramaNovo, fusoDoAparelho, mesmoConteudo, resultadoDoEstado, useApp } from '../app/estado';
import { Icone } from '../app/icones';
import { AvisoInstalar, AvisoSalvar, LembreteCopia } from '../app/avisos';
import { Marcar, NavInferior, Titulo, Topo } from '../app/ui';
import { Folha } from '../app/Folha';
import { Miniatura } from './Miniatura';
import { FaixaSemana } from '../acompanhamento/FaixaSemana';
import { SemanaLeve } from '../acompanhamento/SemanaLeve';
import { aceitarMargemTempo, recusarMargemTempo, ritmoDoEstado, semanaDoEstado, semanaLeveDoEstado } from '../acompanhamento/acoes';

// A folha do exercício (a troca, o como fazer, a montagem segura) só baixa quando a pessoa a abre: fora do pacote da tela do programa (limite de peso).
const QuadroSemAnimacao = lazy(() => import('./SemAnimacao').then((m) => ({ default: m.QuadroSemAnimacao })));
const Volta = lazy(() => import('./PartesDoPrograma').then((m) => ({ default: m.Volta })));
const Ajustes = lazy(() => import('./PartesDoPrograma').then((m) => ({ default: m.Ajustes })));
const FolhaDoExercicio = lazy(() => import('./FolhaDoExercicio').then((m) => ({ default: m.FolhaDoExercicio })));
// A pergunta aparece uma vez na vida, e só a quem já anotou placa: fica fora do pacote inicial.
const MaquinasEmQuilo = lazy(() => import('./MaquinasEmQuilo').then((m) => ({ default: m.MaquinasEmQuilo })));

// Tela do treino: vai direto ao que importa (o treino de cada dia, com a imagem de cada exercício e
// séries × repetições em destaque). Ajustes, avisos e o porquê ficam um toque abaixo. Nada muda sem a escolha da pessoa.

/** O lugar de cada kit típico, para a linha "Montado para um kit típico de…" (o texto é decisão do Gustavo). */
const NOME_DO_KIT: Record<string, string> = { casa: 'casa', condominio: 'condomínio', academia: 'academia' };


export function Programa() {
  const { estado, atualizar, substituir } = useApp();
  const [aviso, setAviso] = useState('');
  // o cadastro de antes de gerar o programa de novo, para o "Desfazer" (ver `desfazerGeracao`)
  const [antesDeGerar, setAntesDeGerar] = useState<Estado | null>(null);
  const navigate = useNavigate();
  /** O exercício com a folha aberta, pela vaga do programa. */
  const [aberto, setAberto] = useState<string | null>(null);
  const [diaSel, setDiaSel] = useState(() => {
    const p = estado.programa?.programa;
    return p ? Math.max(0, p.dias.findIndex((d) => d.id === proximoDia(p, estado.historico).id)) : 0;
  });
  // a folha dos avisos ("Ver" na linha do aviso, ou "Ver ajustes possíveis" em "Sobre o programa")
  const [verAvisos, setVerAvisos] = useState(false);
  // a caixa "Confirmo que fui avaliado" do bloqueio depois de um sinal de alerta do coração
  // a pergunta dos números das máquinas (versão 11), uma vez; "Depois" a deixa para a próxima visita
  const [depois, setDepois] = useState(false);
  const maquinas = useMemo(() => maquinasAPerguntar(estado), [estado]);
  const [avaliado, setAvaliado] = useState(false);
  // "Onde vou treinar hoje?" (R1b): o último local usado vem lembrado; o nome dele fica à vista.
  const [localHoje, setLocalHoje] = useState(() => localDoTreino(estado)?.id);
  const [ondeAberto, setOndeAberto] = useState(false);
  const perfil = useMemo(() => perfilDe(estado), [estado]);
  const inventario = inventarioPrincipal(estado);
  const opcoes = useMemo(() => (perfil && inventario ? opcoesDeAjuste(perfil, inventario) : []), [perfil, inventario]);
  const gerado = useMemo(() => resultadoDoEstado(estado), [estado]);
  const atualizado = gerado?.status === 'ok' ? gerado.programa : null;

  const pendente = primeiroPassoPendente(estado);
  if (pendente) return <Navigate to={pendente.rota} replace />;

  const triagem = avaliarTriagem(perfil!.triagem);
  const salvo = estado.programa?.programa;

  // Sem exercício possível com o cadastro de hoje (a dor tirou todas as regiões): o programa salvo não é mostrado,
  // como na triagem que bloqueia, porque ele ainda traz os exercícios que a dor de hoje exclui.
  const semExercicio = gerado?.status === 'sem-exercicio' ? gerado.aviso : null;
  if (triagem.bloqueado || !salvo || semExercicio) {
    return (
      <div className="wrap app">
        <Topo direita={<Link to="/dados">Ajustes</Link>} />
        <main className="conteudo">
        <AvisoSalvar />
          <Titulo>Programa pausado</Titulo>
          <div className="warnbox seguranca">
            {semExercicio && !triagem.bloqueado ? (
              <p>
                {semExercicio.texto}
              </p>
            ) : (
              <p>
                {triagem.mensagem}
              </p>
            )}
          </div>
          <Link className="btn" to="/comecar/triagem">
            Rever a triagem
          </Link>
        </main>
      </div>
    );
  }

  const versaoNova = !!atualizado && !mesmoConteudo(atualizado, salvo);
  const regerar = (e: Estado): Estado => {
    return comProgramaNovo(e, agoraIso());
  };
  // "Desfazer" depois de gerar o programa de novo (pacote D2; decisão do Gustavo de 22/11/2026, a saída B): o programa
  // muda na hora, sem pergunta, e a mensagem oferece a volta. O que volta é o cadastro inteiro de antes do toque (o
  // programa, a rotina e o painel de ajustes). Vale enquanto a pessoa está nesta tela: fica na memória da tela, não nos
  // dados guardados (guardar o programa anterior pediria uma versão nova do estado).
  const desfazerGeracao = () => {
    if (!antesDeGerar || estado.sessaoAtual) return;
    substituir(antesDeGerar);
    setAntesDeGerar(null);
    setDiaSel(0);
    setAviso('Programa de antes de volta.');
  };

  const escolher = (o: Opcao) => {
    setVerAvisos(false);
    if (estado.sessaoAtual) return;
    if (o.id === 'manter') {
      atualizar((s) => ({ ...s, ajustes: { recolhido: true } }));
      setAviso('Programa mantido.');
      return;
    }
    setAntesDeGerar(estado);
    atualizar((s) =>
      regerar({
        ...s,
        rotina: {
          diasSemana: o.perfil.diasSemana,
          // A divisão escolhida só vale para o mesmo número de dias (divisao.recomendacao).
          ...(o.perfil.divisao ? { divisao: o.perfil.divisao } : {}),
          minutosSessao: o.perfil.minutosSessao,
          prioridades: o.perfil.prioridades,
          // O objetivo não muda com o ajuste (antes, sumia daqui e o programa voltava a "ganhar músculo" sem avisar).
          ...(s.rotina?.objetivo ? { objetivo: s.rotina.objetivo } : {}),
        },
        ajustes: undefined,
      }),
    );
    setDiaSel(0);
    setAviso(`Programa gerado de novo: ${o.titulo.charAt(0).toLowerCase() + o.titulo.slice(1)}.`);
  };

  // Mostra a prescrição desta semana (fases de readaptação e aprendizado mudam séries e RIR).
  const agora = agoraIso();
  const fuso = fusoDoAparelho();
  const hoje = hojeDoEstado(estado, agora, fuso)!;
  const diasDaSemana = hoje.dias;
  const diaDoPrograma = diasDaSemana[Math.min(diaSel, diasDaSemana.length - 1)]!;
  const locais = estado.locais ?? [];
  // O dia no local escolhido (local.treino-do-dia): as trocas e o motivo, antes de começar.
  const noLocal = locais.length > 1 ? diaDoTreino(estado, { id: agora, inicio: agora, diaId: diaDoPrograma.id, ...(localHoje ? { localId: localHoje } : {}), ...(hoje.semanaLeve ? { semanaLeve: true } : {}) }, fuso) : null;
  const semAjustes = noLocal && !noLocal.noLocalDoPrograma ? noLocal.dia : diaDoPrograma;
  // O que a pessoa mudou só para hoje, antes de começar: a lista já aparece assim, e o treino começa assim.
  const ajustes = lerAjustes(agora, fuso, semAjustes.id, localHoje);
  const ajustado = ajustes.primeiro.length + ajustes.fora.length + Object.keys(ajustes.trocas).length > 0;
  const dia = ajustado ? { ...semAjustes, exercicios: comAjustes(semAjustes.exercicios, ajustes) } : semAjustes;
  const ajustar = (a: AjustesDeHoje, mensagem: string) => {
    gravarAjustes(agora, fuso, dia.id, localHoje, a);
    setAviso(mensagem);
  };
  const seriesDe = (d: DiaPrograma) => d.exercicios.reduce((t, x) => t + x.series, 0);
  const minutos = Math.round((semAjustes.minutosEstimados * seriesDe(dia)) / Math.max(1, seriesDe(semAjustes)));
  const cor = corDo(dia.exercicios[0]?.exId);
  const opcoesDoPeso = opcoesDaCarga(estado, { id: agora, inicio: agora, diaId: dia.id, ...(localHoje ? { localId: localHoje } : {}), ...(hoje.semanaLeve ? { semanaLeve: true } : {}) }, fuso);
  const inventarioDeHoje = locais.find((l) => l.id === localHoje)?.inventario ?? inventario;
  /** O peso à direita do nome: o mesmo com que a 1ª série abre (a parada por segurança só desce a carga). */
  const pesoDe = (x: ExercicioPrescrito) => {
    if (!inventarioDeHoje || paradaAnterior(estado.historico, x.exId)) return undefined;
    const g = sugestaoDoExercicio(estado.historico, x, inventarioDeHoje, opcoesDoPeso);
    const c = g.proxima ?? g.maisLeve ?? ultimaSerie(estado.historico, x.exId, opcoesDoPeso.local)?.carga;
    const kg = c?.tipo === 'anilha' ? 2 * c.kgPorLado : c && 'kg' in c ? c.kg : undefined;
    return kg === undefined ? undefined : `${numeroBr(Math.round(kg * 100) / 100)} kg`;
  };
  const nomeLocal = locais.find((l) => l.id === localHoje)?.nome;
  const preferir = (funcao: string, id: string) => {
    atualizar((s) => alternarPreferencia(s, funcao, id));
    setAviso('Preferência salva. Ela entra quando você atualizar o programa e nas trocas de local.');
  };
  const abaixo = salvo.avisos.filter(ehAvisoDeMeta).length;
  const volta = mensagemDeVolta(hoje);
  // Uma coisa de cada vez: na volta de uma pausa, a proposta do tempo espera o próximo treino.
  const ritmo = ritmoDoEstado(estado, fuso);
  const tempoProposto = volta ? null : ritmo.proposta;
  const tempoDoDia = (min: number) => tempoPorExtenso(min, ritmo.conhecido);
  const resumoSemana = estado.historico.some(treinoFeito) ? semanaDoEstado(estado, agora, fuso) : null;
  const prefixoAbas = prefixoComum(diasDaSemana.map((d) => d.nome));

  // Uma mensagem por vez (lote 4; agente 1, 4.5A): a dor fica sempre à vista; o resto entra numa fila, na ordem
  // abaixo. Na tela aparece só a 1ª, em 1 linha; "Ver" abre a folha com o bloco inteiro (os textos e os selos de
  // sempre) e, embaixo, os outros. No dia da volta de uma pausa, a volta é a mensagem do dia (só a versão nova fica).
  const leve = estado.sessaoAtual ? null : semanaLeveDoEstado(estado, agora, fuso);
  const fila: AvisoDaFila[] = [];
  // O resumo da dor da triagem (seguranca.dor.programa; lote 3 do redesign: saiu com o "Tudo certo?"): o 1º aviso do
  // programa novo, até o 1º treino. Depois ele segue nos avisos do programa, em "Sobre o programa".
  const doresTriagem = estado.triagem?.dores ?? [];
  if (doresTriagem.length && !estado.historico.some(treinoFeito))
    fila.push({
      id: 'dor-triagem',
      linha: `Pela triagem: ${doresTriagem.map((d) => `${NOME_ARTICULACAO[d.articulacao].toLowerCase()}${d.nota === undefined ? '' : ` (dor ${d.nota} hoje)`}`).join(', ')}.`,
      bloco: (
        <section className="box" aria-labelledby="dor-triagem">
          <h2 id="dor-triagem">
            Pela triagem
          </h2>
          <ul className="lista">
            {doresTriagem.map((d) => (
              <li key={d.articulacao}>
                {NOME_ARTICULACAO[d.articulacao]}, {d.nota === undefined ? 'sem a nota de hoje' : `dor ${d.nota} hoje`}: {EFEITO_DA_DOR[efeitoDaDor(d.nota)]}.
              </li>
            ))}
          </ul>
          {doresTriagem.some((d) => d.nota === undefined) && (
            <p className="ajuda">
              Para dar a nota de hoje, volte à <Link to="/comecar/triagem">triagem</Link>.
            </p>
          )}
        </section>
      ),
    });
  // Os cuidados de quem tem pressão alta controlada (seguranca.triagem.pressao; lote M6): como a dor, o 1º aviso do
  // programa novo, até o 1º treino. Depois ficam em "Entenda o treino".
  if (triagem.cuidadosPressao && !estado.historico.some(treinoFeito))
    fila.push({
      id: 'pressao',
      linha: 'Pressão alta: treine com estes cuidados.',
      bloco: (
        <section className="box" aria-labelledby="cuidados-pressao">
          <h2 id="cuidados-pressao">Pressão alta: os cuidados</h2>
          <ul className="lista">
            {CUIDADOS_PRESSAO.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      ),
    });
  if (versaoNova && !estado.sessaoAtual)
    fila.push({
      id: 'versao',
      linha: 'Versão nova do programa.',
      acao: {
        rotulo: 'Atualizar',
        fazer: () => {
          setAntesDeGerar(estado);
          atualizar(regerar);
          const base = estado.locais?.find((l) => l.inventario === inventario);
          setAviso(base && base.id !== localDoPrograma(estado)?.id ? `Programa atualizado. Local: ${base.nome}.` : 'Programa atualizado com as regras novas.');
        },
      },
      bloco: null,
    });
  // "Montado para um kit típico" (lote M1 da análise crítica, 19/11/2026): o programa saiu na hora, de um atalho de
  // lugar, com pesos que o app supôs. A linha diz isso e leva ao ajuste, enquanto o equipamento for exatamente o do kit
  // e nenhum treino tiver sido feito; depois do 1º treino, a pessoa já esteve diante dos pesos e corrige por lá
  // ("Meus pesos são outros"). Nada é guardado: sai da comparação com o kit (kitTipicoDe).
  const localDoKit = localDoPrograma(estado);
  const kit = estado.historico.some(treinoFeito) ? undefined : kitTipicoDe(localDoKit?.inventario);
  if (kit && localDoKit && !estado.sessaoAtual)
    fila.push({
      id: 'kit',
      linha: `Montado para um kit típico de ${NOME_DO_KIT[kit]}.`,
      acao: { rotulo: 'Ajustar', fazer: () => navigate(`/locais/${localDoKit.id}`) },
      bloco: null,
    });
  if (!volta && !estado.sessaoAtual) {
    if (leve?.ativa) fila.push({ id: 'leve-ativa', linha: <b>Semana leve{leve.ate ? ` até ${dataCurta(leve.ate)}` : ''}</b>, bloco: <SemanaLeve partes={['ativa']} /> });
    if (leve?.mostrar) fila.push({ id: 'leve', linha: <b>Semana leve?</b>, bloco: <SemanaLeve partes={['oferta']} /> });
    if (tempoProposto)
      fila.push({
        id: 'tempo',
        linha: <b>O tempo dos seus treinos</b>,
        bloco: (
          <section className="box volta" aria-labelledby="tempo-real">
            <h2 id="tempo-real">O tempo dos seus treinos</h2>
            <p>
              {tempoProposto.texto}
            </p>
            <p className="ajuda">
              {tempoProposto.soOTempo
                ? 'Só o tempo mostrado muda; os exercícios ficam. Para treinar mais, aumente os minutos na rotina.'
                : 'Com o ajuste, o que cabe nos seus minutos pode mudar; o programa só muda quando você atualizar.'}
            </p>
            <div className="opcoes linha">
              <button
                type="button"
                className="btn sec pequeno"
                onClick={() => {
                  atualizar((s) => aceitarMargemTempo(s, tempoProposto.margem, agoraIso()));
                  setAviso('Estimativa ajustada ao seu tempo real.');
                }}
              >
                Ajustar
              </button>
              <button type="button" className="btn sec pequeno" onClick={() => atualizar((s) => recusarMargemTempo(s, agoraIso()))}>
                Não
              </button>
            </div>
          </section>
        ),
      });
    if (opcoes.length > 0 && !estado.ajustes?.recolhido)
      fila.push({
        id: 'ajustes',
        linha: abaixo ? 'Músculos abaixo da meta.' : 'Treino passa do tempo.',
        rotuloVer: 'Ajustar',
        bloco: (
          <Suspense fallback={null}>
            <Ajustes opcoes={opcoes} escolher={escolher} />
          </Suspense>
        ),
      });
  }
  const [primeiro, ...outros] = fila;
  const naFolha = primeiro?.acao ? outros : fila;
  // seguranca.alerta.cardiovascular: depois de um sinal de alerta do coração, o treino só volta com a confirmação da avaliação
  const bloqueadoPorAlerta = !estado.sessaoAtual && alertaPendente(estado.historico, estado.respostas?.alertaAvaliadoEm);
  const iniciar = () => {
    atualizar((s) => iniciarSessao(s, agoraIso(), dia.id, localHoje, fusoDoAparelho(), ajustes));
    esquecerAjustes();
    navigate('/treino');
  };
  const doAberto = aberto === null ? undefined : dia.exercicios.find((x) => vagaDe(x) === aberto);
  /** "Trocar sempre" em vigor nesta vaga. Num programa novo que já traz a alternativa, não há troca nenhuma a desfazer. */
  const trocado = (exId: string) => {
    const t = trocaEmVigor(estado, dia.id, exId);
    return t && !salvo.dias.find((d) => d.id === dia.id)?.exercicios.some((y) => y.exId === exId) ? { de: t.sai, desfazer: () => atualizar((s) => voltarAoDoPrograma(s, dia.id, exId, agoraIso())) } : undefined;
  };
  const mostrarVolta = volta && !estado.sessaoAtual;
  // Lote M5: quem volta depois de alguns dias (menos de 14) é recebido, no tom da volta de pausa; nada muda no treino.
  const recepcao = estado.sessaoAtual ? null : recepcaoCurta(hoje, estado.rotina?.diasSemana ?? salvo.dias.length);
  // Lote M3 da análise crítica (22/11/2026): a semana leve do começo se anuncia. O programa mostrava menos séries e
  // menos minutos que o pedido sem dizer por quê; a explicação inteira continua em "Entenda o treino".
  // (iniciante.fase-aprendizado, readaptacao.semana1 e readaptacao.semana2; a semana leve pedida tem a sua própria linha.)
  const faseDeHoje = hoje.fase && hoje.fase.fatorSeries < 1 && !hoje.semanaLeve ? hoje.fase : undefined;
  const normalDoDia = programaDe(estado)!.dias.find((d) => d.id === diaDoPrograma.id) ?? diaDoPrograma;
  const comecoLeve = !faseDeHoje
    ? null
    : faseDeHoje.regraId === 'iniciante.fase-aprendizado'
      ? 'Começo leve: menos séries nas 2 primeiras semanas.'
      : seriesDe(diaDoPrograma) < seriesDe(normalDoDia)
        ? 'Volta leve: menos séries, para o corpo se readaptar. O treino é mais curto de propósito e volta ao tamanho normal na 3ª semana.'
        : 'Volta leve: pare com mais repetições sobrando, para o corpo se readaptar.';

  return (
    <div className="wrap app com-nav">
      <Topo />
      <main className="conteudo treino">
        <Titulo soLeitor>Seu treino</Titulo>
        <PintarTela cor={cor} />
        {/* o alto: o treino do dia, na cor do primeiro músculo dele, e os dias do programa */}
        <div className="cabeca-do-dia" data-cor={cor}>
          <section className="cartao-hoje" aria-labelledby="hoje-t">
            {mostrarVolta ? (
              <Suspense fallback={<h2 id="hoje-t">{volta.titulo}</h2>}>
                <Volta
                  m={volta}
                  porQueLeve={comecoLeve}
                  dia={diaDoPrograma}
                  tempo={tempoDoDia(diaDoPrograma.minutosEstimados)}
                  normal={normalDoDia}
                  respondida={respondeuDepoisDoUltimoTreino(estado.respostas?.voltaLongaEm, estado.historico)}
                  refazer={() => {
                    atualizar((s) => ({ ...s, respostas: { ...s.respostas, voltaLongaEm: agoraIso() } }));
                    navigate('/comecar/nivel?de=programa');
                  }}
                  agoraNao={() => {
                    atualizar((s) => ({ ...s, respostas: { ...s.respostas, voltaLongaEm: agoraIso() } }));
                    setAviso('Tudo bem: o programa segue, com a mesma volta leve.');
                  }}
                />
              </Suspense>
            ) : (
              <>
                <h2 id="hoje-t">{dia.nome}</h2>
                <p className="num">
                  {dia.exercicios.length} exercícios, {tempoDoDia(minutos)}
                </p>
                {comecoLeve && <p className="ajuda comeco-leve">{comecoLeve}</p>}
                {recepcao && <p className="ajuda recepcao">{recepcao}</p>}
              </>
            )}
            {/* 01/01/2027: com um lugar só, nada dizia que dá para alternar */}
            {!estado.sessaoAtual && locais.length === 1 && (
              <Link className="link-sec" to="/locais/novo?de=treino">
                Treinar em outro lugar
              </Link>
            )}
            {/* 01/01/2027, pedido do Gustavo: uma linha discreta; os lugares e as trocas abrem num toque */}
            {!estado.sessaoAtual && locais.length > 1 && (
              <details className="onde-hoje" open={ondeAberto} onToggle={(e) => setOndeAberto(e.currentTarget.open)}>
                <summary>
                  <Icone nome="map-pin" />
                  <span className="sr">Onde vou treinar hoje: </span>
                  <span>
                    {nomeLocal}
                    {noLocal && !noLocal.noLocalDoPrograma && noLocal.trocas.length > 0 && (noLocal.trocas.length === 1 ? ', 1 troca' : `, ${noLocal.trocas.length} trocas`)}
                  </span>
                  <Icone nome="chevron-down" />
                </summary>
                <fieldset className="campo">
                  <legend className="sr">Onde vou treinar hoje?</legend>
                  <div className="opcoes">
                    {locais.map((l) => (
                      <button key={l.id} type="button" className="btn sec pequeno" aria-pressed={l.id === localHoje} onClick={() => setLocalHoje(l.id)}>
                        {l.nome}
                      </button>
                    ))}
                  </div>
                  {noLocal && !noLocal.noLocalDoPrograma && noLocal.trocas.length > 0 && (
                    <>
                      <ul className="trocas-local" aria-label={`Trocas em ${nomeLocal}`}>
                        {noLocal.trocas.map((t) => (
                          <li key={t.vaga}>{t.motivo.charAt(0).toUpperCase() + t.motivo.slice(1)}.</li>
                        ))}
                      </ul>
                      <p className="ajuda">Séries, reserva e descanso continuam os mesmos. Num aparelho novo, a 1ª série acerta a carga.</p>
                    </>
                  )}
                  <Link className="link-sec" to="/locais">
                    Meus locais
                  </Link>
                </fieldset>
              </details>
            )}
          </section>
          <div className="abas" role="tablist" aria-label="Dias de treino">
            {diasDaSemana.map((d, i) => (
              <button
                key={d.id}
                type="button"
                role="tab"
                id={`aba-${d.id}`}
                aria-selected={d === diaDoPrograma}
                aria-controls={d === diaDoPrograma ? `painel-${d.id}` : undefined}
                tabIndex={d === diaDoPrograma ? 0 : -1}
                onClick={() => setDiaSel(i)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    const n = (i + (e.key === 'ArrowRight' ? 1 : diasDaSemana.length - 1)) % diasDaSemana.length;
                    setDiaSel(n);
                    document.getElementById(`aba-${diasDaSemana[n]!.id}`)?.focus();
                  }
                }}
              >
                <b>
                  {prefixoAbas && <span className="sr">{prefixoAbas}</span>}
                  {d.nome.slice(prefixoAbas.length)}
                </b>
              </button>
            ))}
          </div>
        </div>
        <AvisoSalvar />
        {bloqueadoPorAlerta && (
          <section className="caixa-erro pilha" aria-labelledby="bloqueio-alerta">
            <h2 id="bloqueio-alerta">Treino pausado por segurança</h2>
            <p>O último treino foi encerrado por um sinal de alerta do coração. Só volte a treinar depois de uma avaliação.</p>
            <Marcar marcado={avaliado} aoMudar={setAvaliado}>
              Confirmo que fui avaliado e liberado por um médico
            </Marcar>
            <button type="button" className="btn" disabled={!avaliado} onClick={() => atualizar((s) => confirmarAvaliacaoDoAlerta(s, agoraIso()))}>
              Voltar a treinar
            </button>
          </section>
        )}

        {resumoSemana && <FaixaSemana r={resumoSemana} />}
        {!estado.sessaoAtual && <SemanaLeve partes={['dor']} />}

        {primeiro && (
          <div className="aviso-linha">
            <p id="aviso-linha-t">{primeiro.linha}</p>
            {primeiro.acao ? (
              <button type="button" className="btn sec pequeno" onClick={primeiro.acao.fazer}>
                {primeiro.acao.rotulo}
              </button>
            ) : (
              <button type="button" className="btn sec pequeno" aria-haspopup="dialog" aria-describedby="aviso-linha-t" onClick={() => setVerAvisos(true)}>
                {primeiro.rotuloVer ?? 'Ver'}
              </button>
            )}
            {primeiro.acao && outros.length > 0 && (
              <button type="button" className="btn ter pequeno" aria-haspopup="dialog" onClick={() => setVerAvisos(true)}>
                {outros.length === 1 ? 'Mais 1 aviso' : `Mais ${outros.length} avisos`}
              </button>
            )}
          </div>
        )}
        {verAvisos && naFolha.length > 0 && (
          <Folha titulo={naFolha.length === 1 && naFolha[0]!.id === 'ajustes' ? 'Ajustes possíveis' : 'Avisos'} aoFechar={() => setVerAvisos(false)}>
            {naFolha.map((a, i) => (
              <div key={a.id} className={naFolha.length === 1 ? 'pilha so-um' : 'pilha'}>
                {i === 1 && naFolha === fila && <h3 className="rotulo">{outros.length === 1 ? 'Mais 1 aviso' : `Mais ${outros.length} avisos`}</h3>}
                {a.bloco}
              </div>
            ))}
          </Folha>
        )}

        {maquinas.length > 0 && !depois && !verAvisos && (
          <Suspense fallback={null}>
            <MaquinasEmQuilo
              maquinas={maquinas}
              nomeDoLocal={(id) => ((estado.locais?.length ?? 0) > 1 ? estado.locais?.find((l) => l.id === id)?.nome : undefined)}
              aoFechar={() => setDepois(true)}
              aoSalvar={(eram) => {
                atualizar((s) => responderMaquinas(s, eram, agoraIso()));
                setAviso('Pronto. Nas máquinas, o app agora usa quilos.');
              }}
            />
          </Suspense>
        )}

        <p role="status" className="status">
          {aviso}
        </p>
        {antesDeGerar && !estado.sessaoAtual && (
          <button type="button" className="link-botao desfazer-geracao" onClick={desfazerGeracao}>
            Desfazer
          </button>
        )}
        {versaoNova && estado.sessaoAtual && <p className="ajuda">O programa será atualizado depois do treino em andamento.</p>}

        <section className="painel-dia" role="tabpanel" id={`painel-${dia.id}`} aria-labelledby={`aba-${dia.id}`}>
          <ol className="cartoes-ex">
            {dia.exercicios.map((x) => (
              <LinhaExercicio key={x.exId} x={x} dia={dia.exercicios} peso={pesoDe(x)} aoAbrir={() => setAberto(vagaDe(x))} />
            ))}
          </ol>
          {ajustado && !estado.sessaoAtual && (
            <div className="aviso-linha">
              <p>{ajustes.fora.length ? `Hoje, sem ${ajustes.fora.map((id) => POR_ID[id]?.nome.toLowerCase()).join(' nem ')}.` : 'Treino mudado só para hoje.'}</p>
              <button type="button" className="btn sec pequeno" onClick={() => ajustar(SEM_AJUSTES, 'O treino voltou ao do programa.')}>
                Voltar ao do programa
              </button>
            </div>
          )}
          {doAberto && (
            <Suspense fallback={null}>
              <FolhaDoExercicio
                key={aberto}
                x={doAberto}
                dia={dia.exercicios}
                diaId={dia.id}
                estado={estado}
                aoPreferir={preferir}
                aoFechar={() => setAberto(null)}
                trocado={trocado(doAberto.exId)}
                {...(estado.sessaoAtual
                  ? {}
                  : {
                      hoje: {
                        ajustes,
                        aoMudar: (a: AjustesDeHoje, mensagem: string) => {
                          ajustar(a, mensagem);
                          setAberto(null);
                        },
                        aoTrocarSempre: (alt: string) => {
                          const vaga = vagaDe(doAberto);
                          atualizar((e) => trocarSempre(e, dia.id, vaga, alt, agoraIso()));
                          const { [vaga]: _, ...trocas } = ajustes.trocas;
                          void _;
                          ajustar({ ...ajustes, trocas, primeiro: ajustes.primeiro.map((v) => (v === vaga ? alt : v)) }, `${POR_ID[alt]?.nome} entrou em todos os treinos.`);
                          setAberto(null);
                        },
                      },
                    })}
              />
            </Suspense>
          )}
        </section>

        {/* o convite para instalar (iPhone) vem depois dos exercícios: na 1ª tela, o treino de hoje */}
        <AvisoInstalar />

        {/* o lembrete de cópia (dados.copia). Sessão de textos (16/11/2026): "Como ler o seu treino" e "Sobre o programa"
            saíram daqui e moram em "Entenda o treino" (Ajustes) */}
        {!estado.sessaoAtual && <LembreteCopia estado={estado} />}


        {/* A ação principal fica presa embaixo, acima da barra, em qualquer estado (lote 4; agente 1, 4.2). */}
        {!bloqueadoPorAlerta && (
        <div className="acao-fixa">
          {estado.sessaoAtual ? (
            <Link className="btn" to="/treino">
              Continuar o treino em andamento
            </Link>
          ) : (
            <button type="button" className="btn" onClick={iniciar}>
              {/* um bloco só de texto: o botão é uma linha flexível, e pedaços soltos virariam colunas */}
              <span>
                Começar o treino<span className="sr"> {dia.nome}</span>
                {locais.length > 1 && nomeLocal ? ` em ${nomeLocal}` : ''}
              </span>
            </button>
          )}
        </div>
        )}
      </main>
      <NavInferior atual="treino" />
    </div>
  );
}

function PintarTela({ cor }: { cor: Cor }) {
  useCorDaTela(cor);
  useCorDoTopo('.cabeca-do-dia', cor);
  return null;
}

type AvisoDaFila = { id: string; linha: ReactNode; bloco: ReactNode; acao?: { rotulo: string; fazer: () => void }; /** o que o botão da linha diz quando abre a folha ("Ver", se nada for dito) */ rotuloVer?: string };

/** O começo comum dos nomes dos dias ("Corpo todo "), que sai das abas para elas caberem a 320 px; o leitor de tela lê o nome inteiro. */
function prefixoComum(nomes: string[]): string {
  if (nomes.length < 2) return '';
  const partes = nomes.map((n) => n.split(' '));
  let k = 0;
  while (partes.every((p) => p.length > k + 1 && p[k] === partes[0]![k])) k++;
  return k ? `${partes[0]!.slice(0, k).join(' ')} ` : '';
}

/** A pessoa já respondeu à proposta depois do último treino (a proposta não volta a cada abertura). */
const respondeuDepoisDoUltimoTreino = (em: string | undefined, historico: Estado['historico']) => {
  const fim = historico.filter(treinoFeito).at(-1)?.fim;
  return !!em && (!fim || Date.parse(em) > Date.parse(fim));
};

/**
 * Uma linha da lista do dia: a imagem, na cor do músculo, o nome, "4 séries de 8 a 12" e o peso de hoje. Um toque abre a
 * folha do exercício (FolhaDoExercicio.tsx), que só baixa nessa hora.
 */
function LinhaExercicio({ x, dia, peso, aoAbrir }: { x: ExercicioNoLocal; dia: ExercicioNoLocal[]; /** A carga de hoje, quando o app já sabe. */ peso: string | undefined; aoAbrir: () => void }) {
  const n = dia.indexOf(x);
  // tempo.superserie: só é dupla quando os dois estão um depois do outro (num programa antigo podiam estar longe)
  const par = parNaLista(dia, n);
  const abreDupla = par > n;
  return (
    <li className={par >= 0 ? `cartao-ex em-dupla${abreDupla ? ' abre' : ''}` : 'cartao-ex'} data-cor={corDo(x.exId)}>
      {abreDupla && <p className="rotulo-dupla">Dupla: faça os dois e descanse</p>}
      <button type="button" className="cartao-ex-corpo" aria-haspopup="dialog" onClick={aoAbrir}>
        {x.animacaoId ? (
          <Miniatura animacaoId={x.animacaoId} />
        ) : (
          <Suspense fallback={<div className="miniatura" aria-hidden="true" />}>
            <QuadroSemAnimacao exId={x.exId} />
          </Suspense>
        )}
        <span className="ex-texto">
          <b className="ex-nome">{x.nome}</b>
          <span className="series">
            {seriesPorExtenso(x.series, x.reps)}
            {x.unilateral && <small> cada lado</small>}
          </span>
        </span>
        {peso && <span className="kg">{peso}</span>}
      </button>
    </li>
  );
}
