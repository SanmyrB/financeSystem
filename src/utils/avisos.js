// ---------------------------------------------------------------------
// Confirmação curta depois de uma ação ("Transação salva"), com o mesmo
// verbo do botão. avisar(texto) pode ser chamado de qualquer lugar; quem
// mostra é components/Avisos.jsx, montado uma vez no layout logado.
// Só texto na memória, nada de dado financeiro guardado.
// ---------------------------------------------------------------------

const DURACAO_MS = 3500;
let atual = null; // { id, texto }
let proximoId = 1;
let timer = null;
const ouvintes = new Set();

function emitir() {
  for (const ouvir of ouvintes) ouvir();
}

export function avisar(texto) {
  atual = { id: proximoId++, texto };
  clearTimeout(timer);
  timer = setTimeout(() => {
    atual = null;
    emitir();
  }, DURACAO_MS);
  emitir();
}

export function inscreverAvisos(ouvir) {
  ouvintes.add(ouvir);
  return () => ouvintes.delete(ouvir);
}

export const avisoAtual = () => atual;
