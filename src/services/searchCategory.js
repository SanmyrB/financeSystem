import { supabase } from "../services/connectionLogin";
import { espacoAtivo } from "./espacoAtivo";
import { comCache, gravacao } from "./cache";
import { lerPeloMesQueConta } from "./mesQueConta";

// Toda categoria e orçamento é de um espaço: o que está em uso.
// Leituras: comCache(nome, tabelas de que dependem, consulta). Gravações:
// gravacao(tabelas em que mexem, função). Veja services/cache.js.
const meuEspaco = espacoAtivo;

// ---------- Categorias ----------
export const buscarCategorias = comCache(
  "categorias",
  ["categorias"],
  async (espaco) => {
    const { data, error } = await supabase
      .from("categorias")
      .select("id, nome, tipo, grupo, ativa, privada, valor_orcado")
      .eq("espaco_id", espaco)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// campos: { nome, tipo, grupo, privada }
export const criarCategoria = gravacao(["categorias"], async (campos) => {
  const { data, error } = await supabase
    .from("categorias")
    .insert({ ...campos, espaco_id: await meuEspaco() })
    .select("id, nome, tipo, grupo, ativa, privada, valor_orcado")
    .single();
  if (error) throw error;
  return data;
});

// Tornar a categoria privada também marca os lançamentos dela como privados
// (gatilho categoria_atualiza_lancamentos, supabase/seguranca-categorias.sql)
export const atualizarCategoria = gravacao(
  ["categorias", "lancamentos"],
  async (id, campos) => {
    const { error } = await supabase
      .from("categorias")
      .update(campos)
      .eq("id", id);
    if (error) throw error;
  },
);

// ---------- Orçado ----------
// O valor orçado é fixo e fica na própria categoria (vale para todos os
// meses). valor null = sem orçamento. Não usa atualizarCategoria: o orçado
// não mexe nos lançamentos, então não precisa tirá-los do cache.
export const salvarOrcado = gravacao(
  ["categorias"],
  async (categoriaId, valor) => {
    const { error } = await supabase
      .from("categorias")
      .update({ valor_orcado: valor })
      .eq("id", categoriaId);
    if (error) throw error;
  },
);

// ---------- Realizado ----------
// Entradas e saídas que contam no mês (fim exclusivo). A compra no crédito
// conta no mês em que a fatura vence, igual ao Início e a Transações (veja
// services/mesQueConta.js). Transferência e pagamento de fatura ficam fora.
// Aportes entram (com a meta) para o realizado de Investimentos.
// carteira_id separa o que foi pago com benefício do que saiu da conta.
// Lido em páginas (utils/paginacao.js).
export const buscarRealizado = comCache(
  "realizado",
  ["lancamentos", "cartoes"],
  async (espaco, inicio, fim) =>
    (
      await lerPeloMesQueConta(espaco, inicio, fim, (opcoes) =>
        supabase
          .from("lancamentos")
          .select(
            "categoria_id, carteira_id, tipo, valor, meta_id, meta_familia_id, data, forma_pagamento, cartao_id",
            opcoes,
          )
          .eq("espaco_id", espaco)
          .in("tipo", ["entrada", "saida", "aporte"])
          .order("id"),
      )
    ).lista,
);

// ---------- Histórico ----------
// Entradas e saídas que contam entre inicio e fim (fim exclusivo), cada uma
// com "mes" (o mês em que conta), para a mediana dos meses anteriores.
// Lido em páginas.
export const buscarHistorico = comCache(
  "historico",
  ["lancamentos", "cartoes"],
  async (espaco, inicio, fim) =>
    (
      await lerPeloMesQueConta(espaco, inicio, fim, (opcoes) =>
        supabase
          .from("lancamentos")
          .select("categoria_id, tipo, valor, data, forma_pagamento, cartao_id", opcoes)
          .eq("espaco_id", espaco)
          .in("tipo", ["entrada", "saida"])
          .order("id"),
      )
    ).lista,
);

// ---------- Regra 50/30/20 ----------
// Percentuais do espaço: { necessidades, superfluos, investimentos }
export async function buscarMetasRegra() {
  const { data, error } = await supabase
    .from("espacos")
    .select("meta_necessidades, meta_superfluos, meta_investimentos")
    .eq("id", await meuEspaco())
    .single();
  if (error) throw error;
  return {
    necessidades: data.meta_necessidades,
    superfluos: data.meta_superfluos,
    investimentos: data.meta_investimentos,
  };
}

export const salvarMetasRegra = gravacao(
  ["espacos"],
  async ({ necessidades, superfluos, investimentos }) => {
    const { error } = await supabase
      .from("espacos")
      .update({
        meta_necessidades: necessidades,
        meta_superfluos: superfluos,
        meta_investimentos: investimentos,
      })
      .eq("id", await meuEspaco());
    if (error) throw error;
  },
);

// ---------- Benefícios (VA, VR, VT) ----------
// Carteiras do tipo Benefício, com o crédito que recebem por mês
export const buscarBeneficios = comCache(
  "beneficios",
  ["carteiras"],
  async (espaco) => {
    const { data, error } = await supabase
      .from("carteiras")
      .select("id, nome, credito_mensal")
      .eq("espaco_id", espaco)
      .eq("tipo", "beneficio")
      .eq("ativa", true)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Quais categorias cada benefício paga (e em qual entrada o crédito cai)
export const buscarLigacoesBeneficios = comCache(
  "ligacoesBeneficios",
  ["carteira_categorias"],
  async (espaco) => {
    const { data, error } = await supabase
      .from("carteira_categorias")
      .select("carteira_id, categoria_id")
      .eq("espaco_id", espaco);
    if (error) throw error;
    return data;
  },
);

// O espaço é preenchido pelo banco a partir da carteira
export const ligarCategoria = gravacao(
  ["carteira_categorias"],
  async (carteiraId, categoriaId) => {
    const { error } = await supabase
      .from("carteira_categorias")
      .insert({ carteira_id: carteiraId, categoria_id: categoriaId });
    if (error) throw error;
  },
);

export const desligarCategoria = gravacao(
  ["carteira_categorias"],
  async (carteiraId, categoriaId) => {
    const { error } = await supabase
      .from("carteira_categorias")
      .delete()
      .eq("carteira_id", carteiraId)
      .eq("categoria_id", categoriaId);
    if (error) throw error;
  },
);

// valor null = sem previsão de crédito
export const salvarCreditoMensal = gravacao(
  ["carteiras"],
  async (carteiraId, valor) => {
    const { error } = await supabase
      .from("carteiras")
      .update({ credito_mensal: valor })
      .eq("id", carteiraId);
    if (error) throw error;
  },
);
