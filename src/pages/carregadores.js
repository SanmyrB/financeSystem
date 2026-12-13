// ---------------------------------------------------------------------
// Como baixar o código de cada página. O mesmo import() serve ao lazy de
// pages/index.js (quando a página é aberta) e à barra lateral, que adianta
// o download ao passar o mouse ou focar o link: na hora do clique, a página
// já chegou ou está a caminho. Baixar duas vezes não acontece, porque o
// navegador guarda o que já foi baixado.
//
// Depois de uma publicação nova, os arquivos antigos somem e o download
// falha; o main.jsx então recarrega a página. Um download só adiantado não
// deve recarregar (a pessoa só passou o mouse): por isso as duas contagens.
// ---------------------------------------------------------------------

const PAGINAS = {
  resetPassword: () => import("./resetPassword"),
  newPassword: () => import("./newPassword"),
  dashboard: () => import("./dashboard"),
  wallet: () => import("./wallet"),
  transactions: () => import("./transactions"),
  budget: () => import("./budget"),
  investments: () => import("./investments"),
  settings: () => import("./Settings"),
  primeiroAcesso: () => import("./primeiroAcesso"),
  convite: () => import("./convite"),
  privacidade: () => import("./privacidade"),
  termos: () => import("./termos"),
};

let abrindo = 0; // páginas que o React está abrindo
let adiantando = 0; // downloads adiantados (mouse ou foco no link)

// Para o lazy(): baixa a página na hora em que ela é aberta
export function abrirPagina(nome) {
  return () => {
    abrindo++;
    return PAGINAS[nome]().finally(() => abrindo--);
  };
}

// Começa a baixar a página antes do clique. Se falhar, fica quieto: o
// clique tenta de novo (e recarrega, se for o caso)
export function adiantarPagina(nome) {
  const baixar = PAGINAS[nome];
  if (!baixar) return;
  adiantando++;
  baixar()
    .catch(() => {})
    .finally(() => adiantando--);
}

// true quando o único download em andamento é um adiantado
export function soAdiantando() {
  return adiantando > 0 && abrindo === 0;
}
