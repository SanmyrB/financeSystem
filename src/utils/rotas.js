// Endereço de cada tela. As rotas (App.jsx), os menus e os links usam estes
// nomes, e não o texto do endereço.
export const ROTAS = {
  entrada: "/",
  redefinirSenha: "/reset-password",
  novaSenha: "/new-password",
  termos: "/termos",
  privacidade: "/privacidade",
  convite: "/convite/:codigo",
  primeiroAcesso: "/primeiro-acesso",
  home: "/home",
  inicio: "/home/inicio",
  transacoes: "/home/transações",
  orcamento: "/home/orçamento",
  carteira: "/home/carteira",
  investimentos: "/home/investimentos",
  configuracoes: "/home/configuracoes",
  // Nome antigo do Início (favoritos)
  dashboard: "/home/dashboard",
};

export const rotaDoConvite = (codigo) =>
  `/convite/${encodeURIComponent(codigo)}`;
