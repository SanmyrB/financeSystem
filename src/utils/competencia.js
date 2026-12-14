// ---------------------------------------------------------------------
// Em que dia e mês cada lançamento conta nos totais do mês (Transações,
// Início, Orçamento e o ritmo de gastos). A compra no crédito conta no dia
// em que a fatura dela vence, que é quando o dinheiro sai da conta: assim
// as saídas do mês batem com a fatura da Carteira. O resto conta pela data.
// A revisão da semana continua pela data da compra.
// ---------------------------------------------------------------------
import { faturaDaCompra } from "./cartao";

// Uma compra cai numa fatura que vence até 2 meses depois (fecha dia 28 e
// vence dia 5: a compra de 29/11 fecha em 28/12 e vence em 5/1). Por isso a
// leitura de um período começa 2 meses antes dele.
export const MESES_ATE_A_FATURA = 2;

const p = (n) => String(n).padStart(2, "0");

// "AAAA-MM-DD" do primeiro dia, MESES_ATE_A_FATURA meses antes de inicio
export function inicioDaLeitura(inicio) {
  const [ano, mes] = inicio.split("-").map(Number);
  const t = ano * 12 + (mes - 1) - MESES_ATE_A_FATURA;
  return `${Math.floor(t / 12)}-${p((t % 12) + 1)}-01`;
}

// A mesma regra da fatura (buscarComprasNoCredito): saída no crédito, com
// cartão. Cartão sem os dias de fechamento e vencimento conta pela data.
function cartaoDaCompra(l, cartoesPorId) {
  if (l.tipo !== "saida" || l.forma_pagamento !== "credito") return null;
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

// linhas: lidas de inicioDaLeitura(inicio) até fim (exclusivo).
// cartoes: [{ id, dia_fechamento, dia_vencimento }], inclusive os desativados.
// Devolve, cada lançamento com "dataQueConta" e "mes" (o dia e o mês em que
// conta, veja dataQueConta):
//   lista: os que contam em [inicio, fim)
//   porData: os que têm data em [inicio, fim), contem ou não no período
export function separarPorMes(linhas, cartoes, inicio, fim) {
  const porId = new Map(cartoes.map((c) => [c.id, c]));
  const de = inicio.slice(0, 7);
  const ate = fim.slice(0, 7);
  const lista = [];
  const porData = [];
  for (const l of linhas) {
    const conta = dataQueConta(l, porId);
    const x = { ...l, dataQueConta: conta, mes: conta.slice(0, 7) };
    if (x.mes >= de && x.mes < ate) lista.push(x);
    if (l.data >= inicio && l.data < fim) porData.push(x);
  }
  return { lista, porData };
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

// "2027-01" -> "janeiro" (ou "jan." com curto)
export function nomeDoMes(aaaaMm, curto = false) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", {
    month: curto ? "short" : "long",
  });
}

// Compras com data no período que contam num mês seguinte (fatura que vence
// depois). { quantidade, total, mes } com o primeiro desses meses, ou null.
export function paraFaturasSeguintes(porData, fim) {
  const ate = fim.slice(0, 7);
  const seguintes = porData.filter((l) => l.mes >= ate);
  if (!seguintes.length) return null;
  return {
    quantidade: seguintes.length,
    total: seguintes.reduce((s, l) => s + (Number(l.valor) || 0), 0),
    mes: seguintes.reduce((m, l) => (l.mes < m ? l.mes : m), seguintes[0].mes),
    variosMeses: seguintes.some((l) => l.mes !== seguintes[0].mes),
  };
}
