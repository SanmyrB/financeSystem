// ---------------------------------------------------------------------
// Em que dia e mês cada lançamento conta nos totais do mês (Transações,
// Início, Orçamento e o ritmo de gastos). A compra no crédito conta no dia
// em que a fatura dela vence, que é quando o dinheiro sai da conta: assim
// as saídas do mês batem com a fatura da Carteira. O resto conta pela data.
// A revisão da semana continua pela data da compra.
//
// O banco faz a mesma conta para a Família (data_que_conta da função
// familia_gastos, supabase/familia-janela.sql): mudou aqui, mude lá.
// ---------------------------------------------------------------------
import { faturaDaCompra, MESES_ATE_A_FATURA } from "./cartao";
import { somarMeses } from "./datas";
import { valor } from "./numero";

// Compra no crédito: saída paga no cartão. As consultas ao banco filtram
// com .match(COMPRA_NO_CREDITO); as contas daqui, com ehCompraNoCredito.
export const COMPRA_NO_CREDITO = { tipo: "saida", forma_pagamento: "credito" };
export const ehCompraNoCredito = (l) =>
  l.tipo === COMPRA_NO_CREDITO.tipo &&
  l.forma_pagamento === COMPRA_NO_CREDITO.forma_pagamento;

// "AAAA-MM-DD" do primeiro dia, MESES_ATE_A_FATURA meses antes de inicio:
// a compra de até lá pode cair numa fatura que vence no período
export const inicioDaLeitura = (inicio) =>
  `${somarMeses(inicio.slice(0, 7), -MESES_ATE_A_FATURA)}-01`;

// A mesma regra da fatura (buscarComprasNoCredito): compra no crédito, com
// cartão. Cartão sem os dias de fechamento e vencimento conta pela data.
function cartaoDaCompra(l, cartoesPorId) {
  if (!ehCompraNoCredito(l)) return null;
  const cartao = cartoesPorId.get(l.cartao_id);
  return cartao?.dia_fechamento && cartao?.dia_vencimento ? cartao : null;
}

// "AAAA-MM-DD" em que o lançamento conta: a compra no crédito, no vencimento
// da fatura; o resto, na data
export function dataQueConta(l, cartoesPorId) {
  const cartao = cartaoDaCompra(l, cartoesPorId);
  if (!cartao) return String(l.data);
  return faturaDaCompra(l.data, cartao.dia_fechamento, cartao.dia_vencimento)
    .vencimento;
}

// "AAAA-MM" em que o lançamento conta
export const mesQueConta = (l, cartoesPorId) =>
  dataQueConta(l, cartoesPorId).slice(0, 7);

// O mês e o dia em que o lançamento conta, quando já vieram calculados
// (separarPorMes ou a janela da Família); sem eles, a data
export const mesDoLancamento = (l) => l.mes ?? String(l.data).slice(0, 7);
export const diaDoLancamento = (l) => String(l.dataQueConta ?? l.data);

// Lançamentos que já têm "mes" (o mês em que contam) e "data":
//   lista: os que contam em [inicio, fim)
//   porData: os que têm data em [inicio, fim), contem ou não no período
export function separarPeloMes(lancamentos, inicio, fim) {
  const de = inicio.slice(0, 7);
  const ate = fim.slice(0, 7);
  return {
    lista: lancamentos.filter((l) => l.mes >= de && l.mes < ate),
    porData: lancamentos.filter((l) => l.data >= inicio && l.data < fim),
  };
}

// linhas: lidas de inicioDaLeitura(inicio) até fim (exclusivo).
// cartoes: [{ id, dia_fechamento, dia_vencimento }], inclusive os desativados.
// Põe em cada lançamento "dataQueConta" e "mes" (o dia e o mês em que conta,
// veja dataQueConta) e separa como separarPeloMes.
export function separarPorMes(linhas, cartoes, inicio, fim) {
  const porId = new Map(cartoes.map((c) => [c.id, c]));
  const comMes = linhas.map((l) => {
    const conta = dataQueConta(l, porId);
    return { ...l, dataQueConta: conta, mes: conta.slice(0, 7) };
  });
  return separarPeloMes(comMes, inicio, fim);
}

// Último mês com algo para mostrar: a data mais nova ou o vencimento mais
// distante das compras no crédito (recentes) lidas. "AAAA-MM-DD" ou undefined.
export function ultimaData(ultima, comprasRecentes, cartoes) {
  const porId = new Map(cartoes.map((c) => [c.id, c]));
  let max = ultima;
  for (const l of comprasRecentes) {
    const conta = dataQueConta(l, porId);
    if (!max || conta > max) max = conta;
  }
  return max;
}

// Compras com data no período que contam num mês seguinte (fatura que vence
// depois). { quantidade, total, mes } com o primeiro desses meses, ou null.
export function paraFaturasSeguintes(porData, fim) {
  const ate = fim.slice(0, 7);
  const seguintes = porData.filter((l) => l.mes >= ate);
  if (!seguintes.length) return null;
  return {
    quantidade: seguintes.length,
    total: seguintes.reduce((s, l) => s + valor(l.valor), 0),
    mes: seguintes.reduce((m, l) => (l.mes < m ? l.mes : m), seguintes[0].mes),
    variosMeses: seguintes.some((l) => l.mes !== seguintes[0].mes),
  };
}
