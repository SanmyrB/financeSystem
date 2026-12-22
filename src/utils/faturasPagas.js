// Faturas já pagas na Carteira, da mais nova para a mais velha, com o nome
// do cartão e o da carteira de onde saiu o dinheiro (null: só marcada como
// paga). filtroCartao: id do cartão como texto (o valor do <select>), ou ""
// para todos.
// pagas: faturas_pagas (services/searchCards.js, buscarFaturasPagas)
export function faturasPagasDaLista(pagas, cartoes, carteiras, filtroCartao) {
  return pagas
    .filter((p) => !filtroCartao || String(p.cartao_id) === filtroCartao)
    .map((p) => ({
      ...p,
      cartao: cartoes.find((c) => c.id === p.cartao_id)?.nome ?? "Cartão",
      carteira: p.carteira_id
        ? (carteiras.find((w) => w.id === p.carteira_id)?.nome ??
          "Carteira desativada")
        : null,
    }))
    .sort((a, b) => b.vencimento.localeCompare(a.vencimento));
}
