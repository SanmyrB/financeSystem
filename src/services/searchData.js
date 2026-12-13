import { supabase } from "../services/connectionLogin";
import { saldosDasCarteiras } from "../utils/carteira";
import { hojeISO } from "../utils/cartao";
import { espacoAtivo } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";
import { comCache, gravacao } from "./cache";

// Leituras: comCache(nome, tabelas de que dependem, consulta). Gravações:
// gravacao(tabelas em que mexem, função). Veja services/cache.js.

const realeases = "lancamentos";

// Lançamentos do mês, lidos em páginas (utils/paginacao.js). O id desempata
// os do mesmo dia, para a ordem ser estável entre as páginas.
export const buscarLancamentos = comCache(
  "lancamentos",
  ["lancamentos", "categorias"],
  (espaco, inicio, fim) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from(realeases)
        .select(
          "id, data, descricao, tipo, valor, forma_pagamento, categoria_id, carteira_id, cartao_id, parcela, categorias(nome, grupo)",
          opcoes,
        )
        .eq("espaco_id", espaco)
        .gte("data", inicio)
        .lt("data", fim)
        .order("data", { ascending: false })
        .order("id", { ascending: false }),
    ),
);

export const criarLancamento = gravacao(
  ["lancamentos"],
  async (lancamento) => {
    const espaco_id = await espacoAtivo();
    const { data, error } = await supabase
      .from(realeases)
      .insert({ ...lancamento, espaco_id })
      .select()
      .single();
    if (error) throw error;
    return data;
  },
);

// "AAAA-MM-DD" + n meses, mantendo o dia (31 em fevereiro vira 28/29)
function somarMeses(data, n) {
  const [ano, mes, dia] = data.split("-").map(Number);
  const t = ano * 12 + (mes - 1) + n;
  const a = Math.floor(t / 12);
  const m = (t % 12) + 1;
  const ultimo = new Date(a, m, 0).getDate();
  const p = (x) => String(x).padStart(2, "0");
  return `${a}-${p(m)}-${p(Math.min(dia, ultimo))}`;
}

// Compra parcelada no crédito: cria a compra e uma linha por parcela,
// uma por mês a partir da data da compra. Os centavos que sobram da
// divisão vão na 1ª parcela (ex.: 100 em 3x = 33,34 + 33,33 + 33,33).
export const criarCompraParcelada = gravacao(
  ["lancamentos", "compras_parceladas"],
  async ({ valorTotal, parcelas, ...base }) => {
    const espaco_id = await espacoAtivo();
    const { data: compra, error } = await supabase
      .from("compras_parceladas")
      .insert({
        espaco_id,
        descricao: base.descricao,
        valor_total: valorTotal,
        total_parcelas: parcelas,
      })
      .select("id")
      .single();
    if (error) throw error;

    const centavos = Math.round(valorTotal * 100);
    const parcela = Math.floor(centavos / parcelas);
    const linhas = Array.from({ length: parcelas }, (_, i) => ({
      ...base,
      espaco_id,
      data: somarMeses(base.data, i),
      valor: (i === 0 ? centavos - parcela * (parcelas - 1) : parcela) / 100,
      compra_parcelada_id: compra.id,
      parcela: i + 1,
    }));

    const { error: erroParcelas } = await supabase
      .from(realeases)
      .insert(linhas);
    if (erroParcelas) {
      // Não deixa a compra sem parcelas
      await supabase.from("compras_parceladas").delete().eq("id", compra.id);
      throw erroParcelas;
    }
    return compra.id;
  },
);

// Categorias ativas para escolher no lançamento: [{ id, nome, tipo }]
export const buscarCategoriasAtivas = comCache(
  "categoriasAtivas",
  ["categorias"],
  async (espaco) => {
    const { data, error } = await supabase
      .from("categorias")
      .select("id, nome, tipo")
      .eq("espaco_id", espaco)
      .eq("ativa", true)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

export const atualizarLancamento = gravacao(
  ["lancamentos"],
  async (id, campos) => {
    const { data, error } = await supabase
      .from(realeases)
      .update(campos)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
);

// Apagar um lançamento pode levar junto o registro de uma fatura paga
// (quando é o pagamento dela) e muda o que resta de uma compra parcelada
export const excluirLancamento = gravacao(
  ["lancamentos", "compras_parceladas", "faturas_pagas"],
  async (id) => {
    const { error } = await supabase.from(realeases).delete().eq("id", id);
    if (error) throw error;
  },
);

export const buscarLimitesDeData = comCache(
  "limitesDeData",
  ["lancamentos"],
  async (espaco) => {
    const [primeiro, ultimo] = await Promise.all([
      supabase
        .from(realeases)
        .select("data")
        .eq("espaco_id", espaco)
        .order("data", { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from(realeases)
        .select("data")
        .eq("espaco_id", espaco)
        .order("data", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (primeiro.error) throw primeiro.error;
    if (ultimo.error) throw ultimo.error;
    return { min: primeiro.data?.data, max: ultimo.data?.data };
  },
);

// Saldo das carteiras no fim do mês escolhido (ou hoje, se for o mês atual).
// Mesmo cálculo da página Carteira: saldo inicial + entradas − saídas −
// pagamentos de fatura; compras no crédito não mexem na carteira.
export const buscarSaldoAte = comCache(
  "saldoAte",
  ["carteiras", "lancamentos"],
  async (espaco, fim) => {
    const hoje = hojeISO();
    const [carteiras, movimentos] = await Promise.all([
      supabase
        .from("carteiras")
        .select("id, nome, tipo, saldo_inicial")
        .eq("espaco_id", espaco)
        .eq("ativa", true)
        .order("nome"),
      // Histórico inteiro, lido em páginas (utils/paginacao.js)
      lerEmPaginas((opcoes) =>
        supabase
          .from(realeases)
          .select("data, tipo, valor, carteira_id, carteira_destino_id", opcoes)
          .eq("espaco_id", espaco)
          .neq("forma_pagamento", "credito")
          .lt("data", fim)
          .lte("data", hoje)
          .order("id"),
      ),
    ]);
    if (carteiras.error) throw carteiras.error;

    const { carteiras: lista, total } = saldosDasCarteiras(
      carteiras.data,
      movimentos,
      hoje.slice(0, 7),
    );
    const porCarteira = Object.fromEntries(
      lista.map((c) => [c.nome, c.saldo]),
    );
    return { total, porCarteira };
  },
);

// Gastos (só tipo "saida") entre inicio e fim (fim exclusivo), para
// comparar o ritmo do mês com os meses anteriores. Lido em páginas.
export const buscarGastosEntre = comCache(
  "gastosEntre",
  ["lancamentos", "categorias"],
  (espaco, inicio, fim) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from(realeases)
        .select("data, tipo, valor, categorias(grupo)", opcoes)
        .eq("espaco_id", espaco)
        .eq("tipo", "saida")
        .gte("data", inicio)
        .lt("data", fim)
        .order("id"),
    ),
);

// ---------- Página Transações ----------

// Lançamentos do mês para a tabela (todos os tipos), com o nome e o grupo
// da categoria (o grupo separa investimento de gasto na sobra) e o total de parcelas quando for compra parcelada.
// Lida em páginas (utils/paginacao.js)
export const buscarTransacoes = comCache(
  "transacoes",
  ["lancamentos", "categorias", "compras_parceladas"],
  (espaco, inicio, fim) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from(realeases)
        .select(
          "id, data, descricao, tipo, valor, forma_pagamento, categoria_id, carteira_id, carteira_destino_id, cartao_id, compra_parcelada_id, parcela, categorias(nome, grupo), compras_parceladas(total_parcelas)",
          opcoes,
        )
        .eq("espaco_id", espaco)
        .gte("data", inicio)
        .lt("data", fim)
        .order("data", { ascending: false })
        .order("id", { ascending: false }),
    ),
);

// Todas as carteiras e cartões, inclusive os desativados: a tabela precisa
// do nome de contas antigas; na edição só as ativas aparecem para escolher
export const buscarContas = comCache(
  "contas",
  ["carteiras", "cartoes"],
  async (espaco) => {
    const [carteiras, cartoes] = await Promise.all([
      supabase
        .from("carteiras")
        .select("id, nome, ativa")
        .eq("espaco_id", espaco)
        .order("nome"),
      supabase
        .from("cartoes")
        .select("id, nome, ativo")
        .eq("espaco_id", espaco)
        .order("nome"),
    ]);
    if (carteiras.error) throw carteiras.error;
    if (cartoes.error) throw cartoes.error;
    return { carteiras: carteiras.data, cartoes: cartoes.data };
  },
);

// Apaga a compra parcelada inteira (as parcelas vão junto, pelo cascade)
export const excluirCompraParcelada = gravacao(
  ["lancamentos", "compras_parceladas"],
  async (compraId) => {
    const { error } = await supabase
      .from("compras_parceladas")
      .delete()
      .eq("id", compraId);
    if (error) throw error;
  },
);

// ---------- Ações em lote (página Transações) ----------

// Mesmos campos em vários lançamentos (ex.: { categoria_id: 5 })
export const atualizarVariosLancamentos = gravacao(
  ["lancamentos"],
  async (ids, campos) => {
    const { error } = await supabase
      .from(realeases)
      .update(campos)
      .in("id", ids);
    if (error) throw error;
  },
);

export const excluirVariosLancamentos = gravacao(
  ["lancamentos", "compras_parceladas", "faturas_pagas"],
  async (ids) => {
    const { error } = await supabase.from(realeases).delete().in("id", ids);
    if (error) throw error;
  },
);
