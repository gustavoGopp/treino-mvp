import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CONFIANCA_TECNICA,
  classificarNivel,
  niveisPermitidos,
  NOME_NIVEL,
  PAUSAS,
  pausaDe,
  RESPOSTAS_DE_QUEM_NUNCA_TREINOU,
  TEMPOS_DE_TREINO,
  type ConfiancaTecnica,
  type PausaId,
  type TempoDeTreino,
} from '../../domain/nivel';
import type { Nivel as TipoNivel } from '../../domain/regras';
import { useApp } from '../app/estado';
import { Titulo } from '../app/ui';
import { Cena } from './Cena';
import { Continuar, Etapa, Linhas, useSubtela } from './Etapa';

// Passo 3: experiência de treino → nível (nivel.classificacao). Na dúvida, para baixo; a pessoa pode baixar, não subir.
// Uma pergunta por tela (01/01/2027; docs/revisoes/abertura/README.md): o toque responde e leva à seguinte.
const TEMPO = 'Há quanto tempo você treina musculação sem parar?';
const PAUSA = 'Você está treinando agora?';
const TECNICA = 'Você tem confiança na técnica dos exercícios básicos?';
/** "Estou treinando (ou parei há menos de 2 semanas)": o que está entre parênteses vai em letra menor. */
const PAUSAS_EM_LINHAS = PAUSAS.map(({ id, texto }) => {
  const [inicio, resto] = texto.split(' (');
  return { id, texto: inicio!, apoio: resto?.slice(0, -1) };
});

export function Nivel() {
  const { estado, atualizar } = useApp();
  const navigate = useNavigate();
  const [tela, abrir] = useSubtela();
  const salvo = estado.nivel;
  // Refazer o nível depois de uma pausa longa (readaptacao.durante-uso): a pausa e o nível ficam sem resposta, para a
  // pessoa responder de novo; ao salvar, volta ao programa.
  const deVolta = useSearchParams()[0].get('de') === 'programa';
  const [tempo, setTempo] = useState<TempoDeTreino | undefined>(salvo?.respostas.tempoContinuo);
  const [pausa, setPausa] = useState<PausaId | undefined>(salvo && !deVolta ? pausaDe(salvo.respostas.semanasParado) : undefined);
  const [tecnica, setTecnica] = useState<ConfiancaTecnica | undefined>(salvo?.respostas.tecnica);
  const [escolhido, setEscolhido] = useState<TipoNivel | undefined>(deVolta ? undefined : salvo?.escolhido);

  // "Nunca treinei" (lote M1 da análise crítica): não há pausa nem técnica a perguntar; as duas perguntas não aparecem.
  const nunca = tempo === 'nunca';
  const semanas = nunca ? RESPOSTAS_DE_QUEM_NUNCA_TREINOU.semanasParado : PAUSAS.find((p) => p.id === pausa)?.semanas;
  const tecnicaFinal = nunca ? RESPOSTAS_DE_QUEM_NUNCA_TREINOU.tecnica : tecnica;
  const respostas = tempo && tecnicaFinal && semanas !== undefined ? { tempoContinuo: tempo, semanasParado: semanas, tecnica: tecnicaFinal } : null;
  const sugestao = respostas && classificarNivel(respostas);
  const permitidos = sugestao ? niveisPermitidos(sugestao.nivel) : [];
  const nivelFinal = escolhido && permitidos.includes(escolhido) ? escolhido : sugestao?.nivel;
  const maisLeve = nivelFinal && permitidos[permitidos.indexOf(nivelFinal) - 1];

  const podeAbrir: Record<string, boolean> = { '': true, parou: !!tempo && !nunca, tecnica: !!tempo && !nunca && !!pausa, nivel: !!sugestao };
  if (!podeAbrir[tela]) return <Navigate to={`/comecar/nivel${deVolta ? '?de=programa' : ''}`} replace />;

  /** Responde e segue. Uma resposta diferente apaga o nível escolhido antes: ele era de outras respostas. */
  const responder = (mudou: boolean, proxima: string) => {
    if (mudou) setEscolhido(undefined);
    abrir(proxima);
  };
  const salvar = () => {
    if (!respostas || !nivelFinal) return;
    atualizar((s) => ({ ...s, nivel: { respostas, escolhido: nivelFinal } }));
    // quem já treina pode trazer o treino que faz (docs/revisoes/trazer-o-meu-treino)
    navigate(deVolta ? '/programa' : nunca && !estado.treinoProprio ? '/comecar/rotina' : '/trazer?de=cadastro');
  };
  const cena = (
    <div className="cena">
      <Cena nome="remada" />
    </div>
  );

  if (tela === 'nivel')
    return (
      <Etapa id="nivel" tela={tela} n={2} voltar={() => abrir(nunca ? '' : 'tecnica')} depois={['elenco', 'ombro']}>
        {cena}
        <div className="nivel-palavra">
          <Titulo>
            {/* as duas linhas grandes são uma frase só para o leitor de tela */}
            <span className="sr">Seu nível: {NOME_NIVEL[nivelFinal!]}</span>
            <span aria-hidden="true">
              Seu nível <b>{NOME_NIVEL[nivelFinal!]}</b>
            </span>
          </Titulo>
        </div>
        {/* num lugar só: baixar o nível troca a palavra de cima, e dá para voltar ao sugerido */}
        {permitidos.length > 1 && (
          <button type="button" className="btn ter" onClick={() => setEscolhido(maisLeve ?? sugestao!.nivel)}>
            {maisLeve ? 'Começar num nível mais leve' : `Voltar ao sugerido: ${NOME_NIVEL[sugestao!.nivel].toLowerCase()}`}
          </button>
        )}
        <Continuar aoTocar={salvar} />
      </Etapa>
    );

  if (tela === 'tecnica')
    return (
      <Etapa id="nivel" tela={tela} n={2} titulo={TECNICA} voltar={() => abrir('parou')}>
        <p className="ajuda">Agachamento, supino, remada.</p>
        {cena}
        <Linhas
          rotulo={TECNICA}
          opcoes={CONFIANCA_TECNICA}
          valor={tecnica}
          aoEscolher={(v) => {
            setTecnica(v);
            responder(v !== tecnica, 'nivel');
          }}
        />
      </Etapa>
    );

  if (tela === 'parou')
    return (
      <Etapa id="nivel" tela={tela} n={2} titulo={PAUSA} voltar={() => abrir('')}>
        {cena}
        <Linhas
          rotulo={PAUSA}
          opcoes={PAUSAS_EM_LINHAS}
          valor={pausa}
          aoEscolher={(v) => {
            setPausa(v);
            responder(v !== pausa, 'tecnica');
          }}
        />
      </Etapa>
    );

  return (
    <Etapa id="nivel" n={2} titulo={TEMPO} voltar={deVolta ? '/programa' : '/comecar/triagem'}>
      {cena}
      <Linhas
        rotulo={TEMPO}
        opcoes={TEMPOS_DE_TREINO}
        valor={tempo}
        aoEscolher={(v) => {
          setTempo(v);
          responder(v !== tempo, v === 'nunca' ? 'nivel' : 'parou');
        }}
      />
    </Etapa>
  );
}
