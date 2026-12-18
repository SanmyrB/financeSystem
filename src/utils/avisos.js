// ---------------------------------------------------------------------
// Confirmação curta depois de uma ação ("Transação salva"), com o mesmo
// verbo do botão. avisar(texto) pode ser chamado de qualquer lugar; quem
// mostra é components/Avisos.jsx, montado uma vez no layout logado.
// Só texto na memória, nada de dado financeiro guardado.
//
// Com uma ação, o aviso ganha um botão e fica mais tempo na tela:
//   avisar("Transação excluída", { acao: { rotulo: "Desfazer", executar } })
// executar() pode devolver uma promessa; o aviso some ao clicar.
// ---------------------------------------------------------------------

export const DURACAO_MS = 3500;
export const DURACAO_COM_ACAO_MS = 8000;
let atual = null; // { id, texto, acao }
let proximoId = 1;
let timer = null;
const ouvintes = new Set();

function emitir() {
  for (const ouvir of ouvintes) ouvir();
}

export function avisar(texto, { acao = null } = {}) {
  atual = { id: proximoId++, texto, acao };
  clearTimeout(timer);
  timer = setTimeout(
    fecharAviso,
    acao ? DURACAO_COM_ACAO_MS : DURACAO_MS,
  );
  emitir();
}

export function fecharAviso() {
  clearTimeout(timer);
  if (atual === null) return;
  atual = null;
  emitir();
}

// Clique no botão do aviso: fecha e roda a ação. Se a ação falhar, avisa
// com o texto de falha (sem botão).
export async function executarAcao(aviso, textoDaFalha) {
  if (!aviso?.acao) return;
  if (atual?.id === aviso.id) fecharAviso();
  try {
    await aviso.acao.executar();
  } catch (err) {
    console.error(err);
    avisar(textoDaFalha);
  }
}

export function inscreverAvisos(ouvir) {
  ouvintes.add(ouvir);
  return () => ouvintes.delete(ouvir);
}

export const avisoAtual = () => atual;
