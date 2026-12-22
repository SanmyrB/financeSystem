// ---------------------------------------------------------------------
// Regras das janelas de formulário (components/Modal*.jsx): o que conferir
// antes de gravar e como o que foi digitado vira o registro do banco.
//
// As funções problemaDa... devolvem o texto do primeiro problema, na ordem
// em que a pessoa vê os campos, ou "" quando está tudo certo. O banco
// confere de novo: o que passa daqui ainda pode voltar como erro dele
// (utils/erros.js).
// ---------------------------------------------------------------------
import { camposDaClassificacao } from "./categorias";
import { qtd } from "./investimentos";
import { MEIO_CENTAVO } from "./numero";

export const MAX_PARCELAS = 48;
// Quantos meses de gasto a reserva de emergência pode guardar (a média
// vem de MESES_DA_RESERVA, em utils/investimentos.js)
export const MESES_GUARDADOS_NA_RESERVA = { min: 1, max: 24 };

// Folga da conta com cotas fracionadas (0,1 + 0,2 não dá 0,3 exato)
const FOLGA_DAS_COTAS = 1e-9;

// ---------- Transação ----------

// valor e parcelas já em número; credito: forma de pagamento crédito
export function problemaDaTransacao({
  valor,
  categoriaId,
  credito,
  cartaoId,
  carteiraId,
  parcelas,
}) {
  if (valor <= 0) return "Informe um valor maior que zero.";
  if (!categoriaId) return "Escolha uma categoria.";
  if (credito && !cartaoId) return "Cadastre um cartão antes.";
  if (!credito && !carteiraId) return "Cadastre uma carteira antes.";
  if (credito && (parcelas < 1 || parcelas > MAX_PARCELAS))
    return `Informe de 1 a ${MAX_PARCELAS} parcelas.`;
  // A compra se divide em centavos: cada parcela fica com pelo menos um
  if (credito && Math.round(valor * 100) < parcelas)
    return "Cada parcela precisa ter pelo menos R$ 0,01.";
  return "";
}

// ---------- Categoria ----------

export const problemaDaCategoria = (nome) =>
  nome.trim() ? "" : "Dê um nome para a categoria.";

// O registro da categoria, igual em "Nova categoria" (ModalCategoria) e na
// categoria criada no meio de uma transação (ModalTransacao)
export const camposDaCategoria = ({ nome, privada, classificacao }) => ({
  nome: nome.trim(),
  privada,
  ...camposDaClassificacao(classificacao),
});

// ---------- Movimento de investimento ("Novo aporte") ----------

// aba: "aporte" | "resgate" | "provento" | "atualizar"
// novoValor: o saldo (ou o preço da cota) da aba "atualizar"
// valor: o do movimento (com cotas, quantidade × preço)
// limiteDaMeta: no resgate ligado a uma meta, quanto ela tem na aplicação
// daCasa: a meta é da Família | brl: o formatador da tela (some com o olho)
export function problemaDoMovimento(m, brl) {
  const { aplicacao, aba, cotas } = m;
  if (!aplicacao) return "Cadastre uma aplicação antes.";
  if (!m.data) return "Informe a data.";

  // Atualizar não mexe em conta. Saldo zerado vale (a aplicação pode ter
  // sido resgatada toda); preço de cota zerado, não.
  if (aba === "atualizar") {
    if (m.novoValor > 0 || (m.novoValor === 0 && !cotas)) return "";
    return cotas ? "Informe o preço da cota." : "Informe quanto vale hoje.";
  }

  if (!m.carteiraId) return "Cadastre uma conta na página Carteira antes.";
  if (cotas && aba !== "provento") {
    if (!(m.quantidade > 0)) return "Informe a quantidade.";
    if (!(m.preco > 0)) return "Informe o preço.";
    if (
      aba === "resgate" &&
      m.quantidade > (aplicacao.cotas ?? 0) + FOLGA_DAS_COTAS
    )
      return `Você tem ${qtd(aplicacao.cotas)} para vender.`;
  } else if (!(m.valor > 0)) return "Informe um valor maior que zero.";

  // Resgate ligado a uma meta: até o que a meta tem nesta aplicação
  const limite = m.limiteDaMeta;
  if (aba === "resgate" && limite != null && m.valor > limite + MEIO_CENTAVO)
    return limite > 0
      ? `Esta meta tem ${brl(limite)} em ${aplicacao.nome}${m.daCasa ? " vindos dos seus aportes" : ""}. Resgate até esse valor.`
      : `Esta meta não tem dinheiro em ${aplicacao.nome}${m.daCasa ? " vindo dos seus aportes" : ""}.`;
  return "";
}

// ---------- Meta ----------

// alvo e meses já em número; prazoMes e prazoAno como vêm dos seletores
export function problemaDaMeta({
  nome,
  reserva,
  alvo,
  meses,
  prazoMes,
  prazoAno,
}) {
  const { min, max } = MESES_GUARDADOS_NA_RESERVA;
  if (!nome.trim()) return "Dê um nome para a meta.";
  if (!reserva && !(alvo > 0)) return "Informe o valor da meta.";
  if (reserva && !(Number.isInteger(meses) && meses >= min && meses <= max))
    return `Use de ${min} a ${max} meses.`;
  if (!prazoMes !== !prazoAno)
    return "Escolha o mês e o ano do prazo, ou deixe sem prazo.";
  return "";
}

// ---------- Cartão e carteira ----------

// Dia de fechamento ou vencimento do cartão: "5" -> 5 | vazio ou fora de
// 1 a 31 -> null
export function paraDia(v) {
  const n = parseInt(v, 10);
  return n >= 1 && n <= 31 ? n : null;
}

// limite já em número (vazio = null, sem limite); fechamento e vencimento
// de paraDia
export function problemaDoCartao({ nome, limite, fechamento, vencimento }) {
  if (!nome.trim()) return "Dê um nome para o cartão.";
  if (Number.isNaN(limite) || limite < 0) return "Limite inválido.";
  if (!fechamento || !vencimento)
    return "Informe os dias de fechamento e vencimento (1 a 31).";
  return "";
}

export function problemaDaCarteira({ nome, saldo }) {
  if (!nome.trim()) return "Dê um nome para a carteira.";
  if (Number.isNaN(saldo)) return "Saldo inicial inválido.";
  return "";
}
