import { supabase } from "../services/connectionLogin";
import { espacoAtivo } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";

// Toda categoria e orçamento é de um espaço: o que está em uso
const meuEspaco = espacoAtivo;

// ---------- Categorias ----------
export async function buscarCategorias() {
  const { data, error } = await supabase
    .from("categorias")
    .select("id, nome, tipo, grupo, ativa, privada, valor_orcado")
    .eq("espaco_id", await meuEspaco())
    .order("nome");
  if (error) throw error;
  return data;
}

// campos: { nome, tipo, grupo, privada }
export async function criarCategoria(campos) {
  const { data, error } = await supabase
    .from("categorias")
    .insert({ ...campos, espaco_id: await meuEspaco() })
    .select("id, nome, tipo, grupo, ativa, privada, valor_orcado")
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarCategoria(id, campos) {
  const { error } = await supabase
    .from("categorias")
    .update(campos)
    .eq("id", id);
  if (error) throw error;
}

// ---------- Orçado ----------
// O valor orçado é fixo e fica na própria categoria (vale para todos os
// meses). valor null = sem orçamento.
export async function salvarOrcado(categoriaId, valor) {
  await atualizarCategoria(categoriaId, { valor_orcado: valor });
}

// ---------- Realizado ----------
// Entradas e saídas do mês (fim exclusivo). Crédito conta pela data da
// compra, igual ao Dashboard. Transferência e pagamento de fatura ficam fora.
// Aportes entram (com a meta) para o realizado de Investimentos.
// carteira_id separa o que foi pago com benefício do que saiu da conta.
// Lido em páginas (utils/paginacao.js).
export async function buscarRealizado(inicio, fim) {
  const espaco = await meuEspaco();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select("categoria_id, carteira_id, tipo, valor, meta_id", opcoes)
      .eq("espaco_id", espaco)
      .in("tipo", ["entrada", "saida", "aporte"])
      .gte("data", inicio)
      .lt("data", fim)
      .order("id"),
  );
}

// ---------- Histórico ----------
// Entradas e saídas entre inicio e fim (fim exclusivo), com a data, para a
// mediana dos meses anteriores. Lido em páginas.
export async function buscarHistorico(inicio, fim) {
  const espaco = await meuEspaco();
  return lerEmPaginas((opcoes) =>
    supabase
      .from("lancamentos")
      .select("categoria_id, tipo, valor, data", opcoes)
      .eq("espaco_id", espaco)
      .in("tipo", ["entrada", "saida"])
      .gte("data", inicio)
      .lt("data", fim)
      .order("id"),
  );
}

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

export async function salvarMetasRegra({
  necessidades,
  superfluos,
  investimentos,
}) {
  const { error } = await supabase
    .from("espacos")
    .update({
      meta_necessidades: necessidades,
      meta_superfluos: superfluos,
      meta_investimentos: investimentos,
    })
    .eq("id", await meuEspaco());
  if (error) throw error;
}

// ---------- Benefícios (VA, VR, VT) ----------
// Carteiras do tipo Benefício, com o crédito que recebem por mês
export async function buscarBeneficios() {
  const { data, error } = await supabase
    .from("carteiras")
    .select("id, nome, credito_mensal")
    .eq("espaco_id", await meuEspaco())
    .eq("tipo", "beneficio")
    .eq("ativa", true)
    .order("nome");
  if (error) throw error;
  return data;
}

// Quais categorias cada benefício paga (e em qual entrada o crédito cai)
export async function buscarLigacoesBeneficios() {
  const { data, error } = await supabase
    .from("carteira_categorias")
    .select("carteira_id, categoria_id")
    .eq("espaco_id", await meuEspaco());
  if (error) throw error;
  return data;
}

// O espaço é preenchido pelo banco a partir da carteira
export async function ligarCategoria(carteiraId, categoriaId) {
  const { error } = await supabase
    .from("carteira_categorias")
    .insert({ carteira_id: carteiraId, categoria_id: categoriaId });
  if (error) throw error;
}

export async function desligarCategoria(carteiraId, categoriaId) {
  const { error } = await supabase
    .from("carteira_categorias")
    .delete()
    .eq("carteira_id", carteiraId)
    .eq("categoria_id", categoriaId);
  if (error) throw error;
}

// valor null = sem previsão de crédito
export async function salvarCreditoMensal(carteiraId, valor) {
  const { error } = await supabase
    .from("carteiras")
    .update({ credito_mensal: valor })
    .eq("id", carteiraId);
  if (error) throw error;
}
