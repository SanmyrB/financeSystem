// ---------------------------------------------------------------------
// O que o app guarda no navegador (localStorage). Dado financeiro não entra:
// fica só na memória (services/cache.js). A exceção são as respostas da
// configuração inicial, que saem junto com a sessão (App.jsx).
//
// Chave ligada a uma pessoa leva o id dela: apagar a conta tira todas as
// que têm o id (services/perfil.js). As do aparelho (tema, olho, aba)
// ficam.
//
// Sem localStorage (bloqueado pelo navegador), ler devolve null e gravar
// não faz nada: o valor vale só enquanto a página está aberta.
// ---------------------------------------------------------------------

export const CHAVES = {
  // Do aparelho. "tema" também é lida por public/tema.js, antes do app.
  tema: "tema",
  olho: "saldoOculto",
  abaInvestimentos: "abaInvestimentos",
  // Código de convite aberto antes de entrar na conta
  convitePendente: "convite_pendente",
  // Id de quem abriu o link de "Esqueceu a senha?" e ainda não trocou
  recuperacao: "recuperacao_senha",
  // Da pessoa
  espacoAtivo: (usuario) => `espaco_ativo:${usuario}`,
  tutorialVisto: (usuario, pagina) => `tutorial-visto:${usuario}:${pagina}`,
  lembreteDoisFatores: (usuario) => `lembrete_2fa:${usuario}`,
  respostasDaConfiguracao: (usuario) => `primeiro-acesso:${usuario}`,
};

export function lerLocal(chave) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

export function gravarLocal(chave, valor) {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // sem localStorage: vale só enquanto a página está aberta
  }
}

export function apagarLocal(chave) {
  try {
    localStorage.removeItem(chave);
  } catch {
    // sem localStorage: nada foi guardado
  }
}

// Apaga as chaves em que escolher(chave) der verdadeiro
export function apagarLocalSe(escolher) {
  try {
    Object.keys(localStorage)
      .filter(escolher)
      .forEach((chave) => localStorage.removeItem(chave));
  } catch {
    // sem localStorage: nada foi guardado
  }
}
