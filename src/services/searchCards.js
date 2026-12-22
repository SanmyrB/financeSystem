import { supabase } from "./connectionLogin";
import { espacoAtivo } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";
import { comCache, gravacao } from "./cache";
import { COMPRA_NO_CREDITO } from "../utils/competencia";

// Leituras: comCache(nome, tabelas de que dependem, consulta). Gravações:
// gravacao(tabelas em que mexem, função). Veja services/cache.js.

export const buscarCartoes = comCache("cartoes", ["cartoes"], async (espaco) => {
  const { data, error } = await supabase
    .from("cartoes")
    .select(
      "id, nome, dia_fechamento, dia_vencimento, limite, ativo, carteira_pagamento_id",
    )
    .eq("espaco_id", espaco)
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return data;
});

// Compras no crédito com cartão (cada parcela é um lançamento) a partir de
// "desde". A mesma regra do mês em que contam (utils/competencia.js).
// Lida em páginas (utils/paginacao.js); o id dá a ordem estável que a
// leitura em páginas precisa.
export const buscarComprasNoCredito = comCache(
  "comprasNoCredito",
  ["lancamentos", "categorias", "compras_parceladas"],
  (espaco, desde) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from("lancamentos")
        .select(
          "id, data, valor, cartao_id, descricao, parcela, categorias(nome), compras_parceladas(total_parcelas)",
          opcoes,
        )
        .eq("espaco_id", espaco)
        .match(COMPRA_NO_CREDITO)
        .not("cartao_id", "is", null)
        .gte("data", desde)
        .order("id"),
    ),
);

// Edita um cartão. Para desativar: atualizarCartao(id, { ativo: false })
export const atualizarCartao = gravacao(["cartoes"], async (id, campos) => {
  const { data, error } = await supabase
    .from("cartoes")
    .update(campos)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
});

// Carteiras ativas (para escolher qual paga a fatura)
export const buscarCarteiras = comCache(
  "carteiras",
  ["carteiras"],
  async (espaco) => {
    const { data, error } = await supabase
      .from("carteiras")
      .select("id, nome, tipo, saldo_inicial")
      .eq("espaco_id", espaco)
      .eq("ativa", true)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

export const criarCartao = gravacao(["cartoes"], async (cartao) => {
  // O cartão pertence ao espaço em uso
  const espaco_id = await espacoAtivo();

  const { data, error } = await supabase
    .from("cartoes")
    .insert({ ...cartao, espaco_id })
    .select()
    .single();
  if (error) throw error;
  return data;
});

// Faturas já pagas (vencimento a partir de "desde")
export const buscarFaturasPagas = comCache(
  "faturasPagas",
  ["faturas_pagas"],
  async (espaco, desde) => {
    const { data, error } = await supabase
      .from("faturas_pagas")
      .select("id, cartao_id, vencimento, valor, pago_em, carteira_id, lancamento_id")
      .eq("espaco_id", espaco)
      .gte("vencimento", desde);
    if (error) throw error;
    return data;
  },
);

// Marca a fatura como paga. carteiraId null = só marca, sem gerar saída
// (o banco grava o registro da fatura e, se houver, o lançamento de pagamento)
export const pagarFatura = gravacao(
  ["faturas_pagas", "lancamentos"],
  async ({ cartaoId, vencimento, valor, carteiraId, data }) => {
    const { data: id, error } = await supabase.rpc("pagar_fatura", {
      p_cartao: cartaoId,
      p_vencimento: vencimento,
      p_valor: valor,
      p_carteira: carteiraId ?? null,
      p_data: data,
    });
    if (error) throw error;
    return id;
  },
);

// Lançamentos que mexem nas carteiras (tudo menos crédito) até "ate".
// Busca o histórico inteiro, porque o saldo começa no saldo inicial.
// Lido em páginas (utils/paginacao.js), ordenado pelo id.
export const buscarMovimentosDasCarteiras = comCache(
  "movimentosDasCarteiras",
  ["lancamentos"],
  (espaco, ate) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from("lancamentos")
        .select("data, tipo, valor, carteira_id, carteira_destino_id", opcoes)
        .eq("espaco_id", espaco)
        .neq("forma_pagamento", "credito")
        .lte("data", ate)
        .order("id"),
    ),
);

// ---------- Carteiras: criar, editar, desativar ----------
export const criarCarteira = gravacao(["carteiras"], async (carteira) => {
  // A carteira pertence ao espaço em uso
  const espaco_id = await espacoAtivo();

  const { data, error } = await supabase
    .from("carteiras")
    .insert({ ...carteira, espaco_id })
    .select()
    .single();
  if (error) throw error;
  return data;
});

// Edita uma carteira. Para desativar: atualizarCarteira(id, { ativa: false })
export const atualizarCarteira = gravacao(["carteiras"], async (id, campos) => {
  const { data, error } = await supabase
    .from("carteiras")
    .update(campos)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
});

// Cartões ativos cuja fatura é paga por esta carteira (sem cache: é lida na
// hora de desativar a carteira e precisa estar em dia)
export async function cartoesPagosPelaCarteira(id) {
  const { data, error } = await supabase
    .from("cartoes")
    .select("id, nome")
    .eq("carteira_pagamento_id", id)
    .eq("ativo", true);
  if (error) throw error;
  return data;
}

// Desfaz o "paga": apaga o registro e manda o lançamento de pagamento (se
// houver) para a lixeira, de onde ele volta com a fatura paga. O saldo da
// carteira e o limite do cartão voltam como estavam.
export const desfazerPagamentoFatura = gravacao(
  ["faturas_pagas", "lancamentos"],
  async (id) => {
    const { error } = await supabase.rpc("desfazer_pagamento_fatura", {
      p_id: id,
    });
    if (error) throw error;
  },
);
