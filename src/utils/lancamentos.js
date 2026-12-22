// ---------------------------------------------------------------------
// O que cada lançamento é, para mostrar: o tipo, a forma de pagamento, o
// sinal (entra ou sai da carteira), a conta e a parcela. Usado pela lista
// de Transações, pela Lixeira e pela planilha do Exportar.
// ---------------------------------------------------------------------

export const FORMAS = {
  debito: "Débito",
  credito: "Crédito",
  pix: "Pix",
  dinheiro: "Dinheiro",
  boleto: "Boleto",
};

// Os tipos do banco (lancamentos.tipo), com o nome da tela
export const TIPOS = {
  entrada: "Entrada",
  saida: "Saída",
  aporte: "Aporte",
  resgate: "Resgate",
  provento: "Provento",
  transferencia: "Transferência",
  pagamento_fatura: "Pagamento de fatura",
};

// Dinheiro que volta para a carteira, como em utils/carteira.js
const ENTRAM = ["entrada", "resgate", "provento"];

// Entrada, resgate e provento somam; saída, aporte e pagamento de fatura
// diminuem; transferência é neutra
export function sinal(l) {
  if (ENTRAM.includes(l.tipo)) return 1;
  if (l.tipo === "transferencia") return 0;
  return -1;
}

// Texto da parcela: "2/10"
export const textoParcela = (l) =>
  l.parcela
    ? `${l.parcela}/${l.compras_parceladas?.total_parcelas ?? "?"}`
    : "";

// De onde saiu / para onde foi: cartão no crédito, carteira no resto.
// nomes: { carteiras: [{ id, nome }], cartoes: [{ id, nome }] }
export function nomeDaConta(l, nomes) {
  const achar = (lista, id) => lista.find((x) => x.id === id)?.nome ?? "—";
  if (l.forma_pagamento === "credito") return achar(nomes.cartoes, l.cartao_id);
  const origem = achar(nomes.carteiras, l.carteira_id);
  if (l.tipo === "transferencia")
    return `${origem} → ${achar(nomes.carteiras, l.carteira_destino_id)}`;
  return origem;
}
