// ---------------------------------------------------------------------
// Cálculos do cartão de crédito (sem acesso ao banco)
// Datas sempre no formato "AAAA-MM-DD".
// ---------------------------------------------------------------------

const p = (n) => String(n).padStart(2, "0");
const diasNoMes = (ano, mes) => new Date(ano, mes, 0).getDate(); // mes 1–12
const dataISO = (ano, mes, dia) =>
  `${ano}-${p(mes)}-${p(Math.min(dia, diasNoMes(ano, mes)))}`;
const somarMes = (ano, mes, n) => {
  const t = ano * 12 + (mes - 1) + n;
  return { ano: Math.floor(t / 12), mes: (t % 12) + 1 };
};

// Identifica uma fatura: cartão + data de vencimento
export const chaveFatura = (cartaoId, vencimento) =>
  `${cartaoId}-${vencimento}`;

// pagas: lista de { cartao_id, vencimento } vinda de faturas_pagas
const conjuntoPagas = (pagas = []) =>
  new Set(pagas.map((f) => chaveFatura(f.cartao_id, f.vencimento)));

export const hojeISO = () => {
  const d = new Date();
  return dataISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
};

// Em qual fatura cai uma compra feita em "data"?
// Compra NO dia do fechamento ou depois vai para a fatura do mês seguinte.
// Devolve { fechamento, vencimento } da fatura.
export function faturaDaCompra(data, diaFechamento, diaVencimento) {
  const [ano, mes, dia] = data.split("-").map(Number);
  const fechaEsteMes = Math.min(diaFechamento, diasNoMes(ano, mes)); // ex.: dia 31 em fevereiro = 28
  const fecha = dia >= fechaEsteMes ? somarMes(ano, mes, 1) : { ano, mes };
  // Se vence num dia menor/igual ao do fechamento, vence no mês seguinte
  const vence =
    diaVencimento > diaFechamento ? fecha : somarMes(fecha.ano, fecha.mes, 1);
  return {
    fechamento: dataISO(fecha.ano, fecha.mes, diaFechamento),
    vencimento: dataISO(vence.ano, vence.mes, diaVencimento),
  };
}

// Quanto do limite está comprometido?
// Regra: toda compra no crédito cuja fatura NÃO foi paga ocupa o limite
// (fatura aberta + fechada + atrasada + parcelas futuras).
// pagas: lista de faturas_pagas ({ cartao_id, vencimento })
export function limiteDoCartao(
  cartao,
  lancamentos,
  pagas = [],
  hoje = hojeISO(),
) {
  const jaPagas = conjuntoPagas(pagas);
  const doCartao = lancamentos.filter((l) => l.cartao_id === cartao.id);
  const temDatas = cartao.dia_fechamento && cartao.dia_vencimento;

  // Agrupa por fatura (data de vencimento) só o que ainda não venceu
  const porFatura = {};
  for (const l of doCartao) {
    // Sem dias cadastrados: considera do mês atual em diante
    const vencimento = temDatas
      ? faturaDaCompra(l.data, cartao.dia_fechamento, cartao.dia_vencimento)
          .vencimento
      : l.data.slice(0, 7) + "-01";
    const aberta = temDatas
      ? !jaPagas.has(chaveFatura(cartao.id, vencimento))
      : vencimento >= hoje.slice(0, 7) + "-01";
    if (!aberta) continue;
    porFatura[vencimento] = (porFatura[vencimento] || 0) + Number(l.valor);
  }

  const faturas = Object.entries(porFatura)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([vencimento, valor]) => ({ vencimento, valor }));

  const usado = faturas.reduce((s, f) => s + f.valor, 0);
  const limite = cartao.limite == null ? null : Number(cartao.limite);
  const proxima = faturas[0] ?? null;

  return {
    limite,
    usado,
    disponivel: limite == null ? null : limite - usado,
    percentual: limite ? Math.min(100, (usado / limite) * 100) : 0,
    proximaFatura: proxima, // { vencimento, valor } ou null
    futuras: usado - (proxima?.valor ?? 0), // parcelas das faturas seguintes
    faturas,
  };
}

// Data mais antiga que ainda pode estar numa fatura não vencida
// (usada para não buscar o histórico inteiro do banco)
export function inicioDaBusca(hoje = hojeISO()) {
  const [ano, mes] = hoje.split("-").map(Number);
  const m = somarMes(ano, mes, -3);
  return dataISO(m.ano, m.mes, 1);
}

// Faturas ainda não pagas de vários cartões, ordenadas por vencimento.
// Cada item: { chave, cartaoId, cartao, mesReferencia, fechamento, vencimento,
//              valor, compras, status, diasParaVencer }
// status: "atrasada" (venceu e não foi paga) | "fechada" | "aberta"
// Cartões sem dia de fechamento/vencimento ficam de fora.
export function proximasFaturas(
  cartoes,
  lancamentos,
  pagas = [],
  hoje = hojeISO(),
) {
  const jaPagas = conjuntoPagas(pagas);
  const faturas = {};

  for (const cartao of cartoes) {
    if (!cartao.dia_fechamento || !cartao.dia_vencimento) continue;

    for (const l of lancamentos) {
      if (l.cartao_id !== cartao.id) continue;
      const { fechamento, vencimento } = faturaDaCompra(
        l.data,
        cartao.dia_fechamento,
        cartao.dia_vencimento,
      );
      const chave = chaveFatura(cartao.id, vencimento);
      if (jaPagas.has(chave)) continue; // paga: sai da lista
      faturas[chave] ??= {
        chave,
        cartaoId: cartao.id,
        cartao: cartao.nome,
        // "AAAA-MM" do vencimento: o mês em que as compras dela contam nos
        // totais do mês (utils/competencia.js)
        mesReferencia: vencimento.slice(0, 7),
        fechamento,
        vencimento,
        valor: 0,
        compras: 0,
        itens: [],
      };
      faturas[chave].valor += Number(l.valor);
      faturas[chave].compras += 1;
      faturas[chave].itens.push({
        id: l.id,
        data: l.data,
        descricao: l.descricao ?? "",
        categoria: l.categorias?.nome ?? null,
        parcela: l.parcela ?? null,
        totalParcelas: l.compras_parceladas?.total_parcelas ?? null,
        valor: Number(l.valor),
      });
    }
  }

  const diaMs = 24 * 60 * 60 * 1000;
  return Object.values(faturas)
    .map((f) => ({
      ...f,
      itens: [...f.itens].sort((a, b) => a.data.localeCompare(b.data)),
      status:
        f.vencimento < hoje
          ? "atrasada"
          : hoje >= f.fechamento
            ? "fechada"
            : "aberta",
      diasParaVencer: Math.round(
        (new Date(f.vencimento + "T12:00") - new Date(hoje + "T12:00")) / diaMs,
      ),
    }))
    .sort(
      (a, b) =>
        a.vencimento.localeCompare(b.vencimento) ||
        a.cartao.localeCompare(b.cartao),
    );
}
