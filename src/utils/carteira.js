// ---------------------------------------------------------------------
// Saldo das carteiras (sem acesso ao banco)
// Regras:
//  * saldo = saldo inicial + entradas − saídas − pagamentos de fatura,
//    contando só lançamentos até hoje;
//  * compras no crédito NÃO mexem na carteira (só o pagamento da fatura);
//  * transferência tira da carteira de origem e põe na de destino;
//  * aporte sai da conta e resgate volta para ela (como uma transferência
//    para a aplicação: muda o saldo, mas não é entrada/saída do mês);
//  * provento (rendimento de FII, dividendo) cai na conta como entrada.
// ---------------------------------------------------------------------

// Tipos aceitos pelo banco (carteiras.tipo), com o nome que aparece na tela
export const TIPOS_CARTEIRA = [
  { valor: "conta_corrente", rotulo: "Conta corrente" },
  { valor: "beneficio", rotulo: "Benefício (VA/VR)" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "investimento", rotulo: "Investimento" },
  { valor: "fundo_reserva", rotulo: "Fundo de reserva" },
];

// Grupos que aparecem em letra pequena no "Total disponível"
export const GRUPOS = [
  { chave: "conta", rotulo: "Conta", tipos: ["conta_corrente", "dinheiro"] },
  { chave: "beneficio", rotulo: "Benefícios", tipos: ["beneficio"] },
  {
    chave: "investimento",
    rotulo: "Investimentos",
    tipos: ["investimento", "fundo_reserva"],
  },
];

// carteiras: [{ id, nome, tipo, saldo_inicial }]
// movimentos: lançamentos que não são de crédito, até hoje
//             [{ data, tipo, valor, carteira_id, carteira_destino_id }]
// mesAtual: "AAAA-MM" para as entradas/saídas do mês
export function saldosDasCarteiras(carteiras, movimentos, mesAtual) {
  const porId = Object.fromEntries(
    carteiras.map((c) => [
      c.id,
      {
        ...c,
        saldo: Number(c.saldo_inicial) || 0,
        entradasMes: 0,
        saidasMes: 0,
      },
    ]),
  );

  for (const m of movimentos) {
    const valor = Number(m.valor);
    const doMes = m.data.slice(0, 7) === mesAtual;
    const origem = porId[m.carteira_id];
    const destino = porId[m.carteira_destino_id];

    if ((m.tipo === "entrada" || m.tipo === "provento") && origem) {
      origem.saldo += valor;
      if (doMes) origem.entradasMes += valor;
    } else if (
      (m.tipo === "saida" || m.tipo === "pagamento_fatura") &&
      origem
    ) {
      origem.saldo -= valor;
      if (doMes) origem.saidasMes += valor;
    } else if (m.tipo === "transferencia") {
      // Transferência muda o saldo, mas não conta como entrada/saída do mês
      if (origem) origem.saldo -= valor;
      if (destino) destino.saldo += valor;
    } else if (m.tipo === "aporte" && origem) {
      origem.saldo -= valor;
    } else if (m.tipo === "resgate" && origem) {
      origem.saldo += valor;
    }
  }

  const lista = Object.values(porId);
  const total = lista.reduce((s, c) => s + c.saldo, 0);
  const grupos = GRUPOS.map((g) => ({
    ...g,
    valor: lista
      .filter((c) => g.tipos.includes(c.tipo))
      .reduce((s, c) => s + c.saldo, 0),
    existe: lista.some((c) => g.tipos.includes(c.tipo)),
  })).filter((g) => g.existe);

  return { carteiras: lista, total, grupos };
}
