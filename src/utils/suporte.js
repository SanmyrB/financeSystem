// ---------------------------------------------------------------------
// "Relatar um problema" (components/RelatarProblema.jsx)
// O e-mail sai já com a página, a data, a versão do app, o navegador e o
// número do último erro registrado (supabase/registro-de-erros.sql), para
// achar o erro na tabela erros_app sem precisar perguntar nada.
// ---------------------------------------------------------------------

import {
  descreverNavegador,
  paginaSemDados,
  VERSAO_DO_APP,
} from "./registroDeErros";
import { FUSO } from "./datas";
import { ROTAS, rotaDoConvite } from "./rotas";

// Para trocar o e-mail ou o prazo, é só aqui. É o Gmail do A Par, o mesmo
// que envia os e-mails do login (SMTP próprio no Supabase). O contato da
// Política de Privacidade continua o do CONTROLADOR (utils/legal.js).
export const SUPORTE = {
  email: "a.par.financas@gmail.com",
  prazo: "2 dias úteis",
};

// As páginas do app (o que vem depois da aba também conta como a aba)
const PAGINAS = {
  [ROTAS.inicio]: "Início",
  [ROTAS.transacoes]: "Transações",
  [ROTAS.carteira]: "Carteira",
  [ROTAS.orcamento]: "Orçamento",
  [ROTAS.investimentos]: "Metas e investimentos",
  [ROTAS.configuracoes]: "Configurações",
};
// As de fora do app, só pelo endereço exato
const OUTRAS = {
  [ROTAS.entrada]: "Entrada",
  [ROTAS.primeiroAcesso]: "Configuração inicial",
  [ROTAS.redefinirSenha]: "Esqueci a senha",
  [ROTAS.novaSenha]: "Nova senha",
  [ROTAS.privacidade]: "Política de Privacidade",
  [ROTAS.termos]: "Termos de Uso",
};

// "/home/transa%C3%A7%C3%B5es" -> "Transações"
export function nomeDaPagina(pathname) {
  const p = paginaSemDados(pathname);
  const aba = p.match(new RegExp(`^${ROTAS.home}/[^/]+`))?.[0];
  if (aba && PAGINAS[aba]) return PAGINAS[aba];
  if (p.startsWith(rotaDoConvite(""))) return "Convite da Família";
  return OUTRAS[p] ?? p;
}

const dataEHora = (d) =>
  d.toLocaleString("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
const hora = (d) =>
  d.toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });

// Linhas que vão no fim do e-mail (e aparecem na janela antes de enviar)
// ultimoErro: { codigo, em } de services/registroDeErros.js, ou null
export function detalhesDoRelato({
  pathname,
  agora = new Date(),
  userAgent,
  versao = VERSAO_DO_APP,
  ultimoErro = null,
}) {
  const linhas = [
    `Página: ${nomeDaPagina(pathname)} (${paginaSemDados(pathname)})`,
    `Data: ${dataEHora(agora)}`,
    `Versão do app: ${versao}`,
    `Navegador: ${descreverNavegador(userAgent)}`,
  ];
  if (ultimoErro?.codigo)
    linhas.push(`Último erro registrado: #${ultimoErro.codigo} (às ${hora(ultimoErro.em)})`);
  return linhas.join("\n");
}

// mailto: com assunto e corpo prontos (quebra de linha \r\n, como pede o
// padrão dos links de e-mail)
export function linkDoEmail({ pathname, detalhes, email = SUPORTE.email }) {
  const assunto = `A Par: problema em ${nomeDaPagina(pathname)}`;
  const corpo = [
    "O que aconteceu:",
    "",
    "",
    "O que você esperava que acontecesse:",
    "",
    "",
    "---",
    detalhes,
  ]
    .join("\n")
    .replace(/\r?\n/g, "\r\n");
  return `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}
