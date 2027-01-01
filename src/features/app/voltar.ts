// O "voltar" do celular fecha a folha aberta, em vez de sair da tela (31/12/2026). Enquanto há folha aberta, o
// histórico tem um passo a mais, no mesmo endereço; o "voltar" gasta esse passo e fecha a folha de cima. Fechada de
// outro jeito, o passo sai sozinho. É um passo só, com quantas folhas houver: uma folha que abre no lugar de outra
// ("Mais opções" → "Trocar exercício") não deixa rastro.

const abertas: (() => void)[] = [];
let agendado = false;
/** O próximo "popstate" é nosso (o passo que sobrou foi tirado), e não da pessoa. */
let nosso = false;

const estado = () => (window.history.state ?? {}) as Record<string, unknown>;
const noPasso = () => estado().folha === true;

function acertar() {
  agendado = false;
  if (abertas.length && !noPasso()) {
    // sem isto, tirar o passo devolveria a rolagem de quando a folha abriu
    window.history.scrollRestoration = 'manual';
    window.history.pushState({ ...estado(), folha: true }, '');
  } else if (!abertas.length && noPasso()) {
    nosso = true;
    window.history.back();
  }
}
// Espera a tela assentar: trocar uma folha por outra, ou navegar logo depois de fechar, vira uma conta só.
const agendar = () => {
  if (agendado) return;
  agendado = true;
  setTimeout(acertar, 0);
};

function aoMudarDePasso() {
  if (nosso) {
    nosso = false;
    window.history.scrollRestoration = 'auto';
    if (abertas.length) agendar();
    return;
  }
  if (abertas.length) {
    if (!noPasso()) {
      abertas.at(-1)!();
      agendar();
    }
    return;
  }
  // chegou, voltando de outra tela, num passo que era de uma folha já fechada: segue para a tela de verdade
  if (noPasso()) agendar();
}

let ouvindo = false;
function ouvir() {
  if (ouvindo) return;
  ouvindo = true;
  window.addEventListener('popstate', aoMudarDePasso);
}
/** Ao abrir o app: recarregar com uma folha aberta deixa o passo dela no histórico, e o 1º "voltar" não faria nada. */
export function tirarPassoQueSobrou() {
  if (!noPasso()) return;
  ouvir();
  agendar();
}
/** Chamada quando a folha abre; devolve como avisar que ela fechou. */
export function folhaAberta(fechar: () => void): () => void {
  ouvir();
  abertas.push(fechar);
  agendar();
  return () => {
    abertas.splice(abertas.indexOf(fechar), 1);
    agendar();
  };
}
