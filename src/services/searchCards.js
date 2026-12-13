import { supabase } from "./connectionLogin";
import { espacoAtivo } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";

export async function buscarCartoes() {
  const { data, error } = await supabase
    .from("cartoes")
    .select(
      "id, nome, dia_fechamento, dia_vencimento, limite, ativo, carteira_pagamento_id",
    )
    .eq("espaco_id", await espacoAtivo())
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return data;
}

// Compras no crédito (cada parcela é um lançamento) a partir de "desde".
// Lida em páginas (utils/paginacao.js); o id dá a ordem estável que a
// leitura em páginas precisa.
export async function buscarComprasNoCredito(desde) {
  const espaco = await espacoAtivo();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select(
        "id, data, valor, cartao_id, descricao, parcela, categorias(nome), compras_parceladas(total_parcelas)",
        opcoes,
      )
      .eq("espaco_id", espaco)
      .eq("forma_pagamento", "credito")
      .eq("tipo", "saida")
      .not("cartao_id", "is", null)
      .gte("data", desde)
      .order("id"),
  );
}

// Edita um cartão. Para desativar: atualizarCartao(id, { ativo: false })
export async function atualizarCartao(id, campos) {
  const { data, error } = await supabase
    .from("cartoes")
    .update(campos)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Carteiras ativas (para escolher qual paga a fatura)
export async function buscarCarteiras() {
  const { data, error } = await supabase
    .from("carteiras")
    .select("id, nome, tipo, saldo_inicial")
    .eq("espaco_id", await espacoAtivo())
    .eq("ativa", true)
    .order("nome");
  if (error) throw error;
  return data;
}

export async function criarCartao(cartao) {
  // O cartão pertence ao espaço em uso
  const espaco_id = await espacoAtivo();

  const { data, error } = await supabase
    .from("cartoes")
    .insert({ ...cartao, espaco_id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Faturas já pagas (vencimento a partir de "desde")
export async function buscarFaturasPagas(desde) {
  const { data, error } = await supabase
    .from("faturas_pagas")
    .select("id, cartao_id, vencimento, valor, pago_em, carteira_id")
    .eq("espaco_id", await espacoAtivo())
    .gte("vencimento", desde);
  if (error) throw error;
  return data;
}

// Marca a fatura como paga. carteiraId null = só marca, sem gerar saída
export async function pagarFatura({
  cartaoId,
  vencimento,
  valor,
  carteiraId,
  data,
}) {
  const { data: id, error } = await supabase.rpc("pagar_fatura", {
    p_cartao: cartaoId,
    p_vencimento: vencimento,
    p_valor: valor,
    p_carteira: carteiraId ?? null,
    p_data: data,
  });
  if (error) throw error;
  return id;
}

// Lançamentos que mexem nas carteiras (tudo menos crédito) até "ate".
// Busca o histórico inteiro, porque o saldo começa no saldo inicial.
// Lido em páginas (utils/paginacao.js), ordenado pelo id.
export async function buscarMovimentosDasCarteiras(ate) {
  const espaco = await espacoAtivo();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select("data, tipo, valor, carteira_id, carteira_destino_id", opcoes)
      .eq("espaco_id", espaco)
      .neq("forma_pagamento", "credito")
      .lte("data", ate)
      .order("id"),
  );
}

// ---------- Carteiras: criar, editar, desativar ----------
export async function criarCarteira(carteira) {
  // A carteira pertence ao espaço em uso
  const espaco_id = await espacoAtivo();

  const { data, error } = await supabase
    .from("carteiras")
    .insert({ ...carteira, espaco_id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Edita uma carteira. Para desativar: atualizarCarteira(id, { ativa: false })
export async function atualizarCarteira(id, campos) {
  const { data, error } = await supabase
    .from("carteiras")
    .update(campos)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Cartões ativos cuja fatura é paga por esta carteira
export async function cartoesPagosPelaCarteira(id) {
  const { data, error } = await supabase
    .from("cartoes")
    .select("id, nome")
    .eq("carteira_pagamento_id", id)
    .eq("ativo", true);
  if (error) throw error;
  return data;
}

// Desfaz o "paga": apaga o registro e o lançamento de pagamento (se houver).
// O saldo da carteira e o limite do cartão voltam como estavam.
export async function desfazerPagamentoFatura(id) {
  const { error } = await supabase.rpc("desfazer_pagamento_fatura", {
    p_id: id,
  });
  if (error) throw error;
}
