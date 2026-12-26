import { supabase } from "../services/connectionLogin";
import { saldosDasCarteiras } from "../utils/carteira";
import { parcelasDaCompra } from "../utils/cartao";
import { hojeISO, somarDias } from "../utils/datas";
import { espacoAtivo, espacoIndividual } from "./espacoAtivo";
import { lerEmPaginas } from "../utils/paginacao";
import { comCache, gravacao } from "./cache";
import { buscarCarteiras, buscarMovimentosDasCarteiras } from "./searchCards";
import { diasDosCartoes, lerPeloMesQueConta } from "./mesQueConta";
import {
  COMPRA_NO_CREDITO,
  inicioDaLeitura,
  ultimaData,
} from "../utils/competencia";

// Leituras: comCache(nome, tabelas de que dependem, consulta). Gravações:
// gravacao(tabelas em que mexem, função). Veja services/cache.js.


// Lançamentos com data entre inicio e fim (fim exclusivo), lidos em páginas
// (utils/paginacao.js). O id desempata os do mesmo dia, para a ordem ser
// estável entre as páginas. Usado pela revisão da semana, que segue a data
// da compra.
export const buscarLancamentos = comCache(
  "lancamentos",
  ["lancamentos", "categorias"],
  (espaco, inicio, fim) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from("lancamentos")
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

// Início: o que conta no mês (lista: a compra no crédito pelo mês em que a
// fatura vence, veja services/mesQueConta.js). Também devolve porData (o
// que tem data no mês), que o Início não usa hoje.
export const buscarLancamentosDoMes = comCache(
  "lancamentosDoMes",
  ["lancamentos", "categorias", "cartoes"],
  (espaco, inicio, fim) =>
    lerPeloMesQueConta(espaco, inicio, fim, (opcoes) =>
      supabase
        .from("lancamentos")
        .select(
          "id, data, descricao, tipo, valor, forma_pagamento, categoria_id, carteira_id, cartao_id, parcela, categorias(nome, grupo)",
          opcoes,
        )
        .eq("espaco_id", espaco)
        .order("data", { ascending: false })
        .order("id", { ascending: false }),
    ),
);

export const criarLancamento = gravacao(
  ["lancamentos"],
  async (lancamento) => {
    const espaco_id = await espacoAtivo();
    const { data, error } = await supabase
      .from("lancamentos")
      .insert({ ...lancamento, espaco_id })
      .select()
      .single();
    if (error) throw error;
    return data;
  },
);

// Lançamentos do extrato importado (utils/importarExtrato.js,
// montarLancamentos), sempre no espaço pessoal: a Família não recebe
// lançamentos. Gravados em blocos; se um bloco falhar, apaga os que já
// entraram, para não deixar a importação pela metade.
const BLOCO_DA_IMPORTACAO = 500;
export const criarLancamentosImportados = gravacao(
  ["lancamentos"],
  async (linhas) => {
    const espaco_id = await espacoIndividual();
    const gravados = [];
    try {
      for (let i = 0; i < linhas.length; i += BLOCO_DA_IMPORTACAO) {
        const { data, error } = await supabase
          .from("lancamentos")
          .insert(
            linhas
              .slice(i, i + BLOCO_DA_IMPORTACAO)
              .map((l) => ({ ...l, espaco_id })),
          )
          .select("id");
        if (error) throw error;
        gravados.push(...(data ?? []).map((l) => l.id));
      }
    } catch (err) {
      if (gravados.length)
        await supabase.from("lancamentos").delete().in("id", gravados);
      throw err;
    }
    return gravados.length;
  },
);

// Compra parcelada no crédito: cria a compra e uma linha por parcela, uma
// por mês, cada uma numa fatura (utils/cartao.js, parcelasDaCompra; os
// centavos que sobram vão na 1ª). diaFechamento: o do cartão, se tiver.
export const criarCompraParcelada = gravacao(
  ["lancamentos", "compras_parceladas"],
  async ({ valorTotal, parcelas, diaFechamento, ...base }) => {
    // Confere antes de gravar qualquer coisa
    const divisao = parcelasDaCompra({
      valorTotal,
      parcelas,
      data: base.data,
      diaFechamento,
    });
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

    const linhas = divisao.map((p) => ({
      ...base,
      espaco_id,
      data: p.data,
      valor: p.valor,
      compra_parcelada_id: compra.id,
      parcela: p.parcela,
    }));

    const { error: erroParcelas } = await supabase
      .from("lancamentos")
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
      .from("lancamentos")
      .update(campos)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
);

// Excluir manda o lançamento para a lixeira, onde fica 30 dias (o banco
// faz isso sozinho, veja supabase/lixeira.sql). Pode levar junto o
// registro de uma fatura paga (quando é o pagamento dela) e muda o que
// resta de uma compra parcelada.
export const excluirLancamento = gravacao(
  ["lancamentos", "compras_parceladas", "faturas_pagas"],
  async (id) => {
    const { error } = await supabase.from("lancamentos").delete().eq("id", id);
    if (error) throw error;
  },
);

// Primeira e última data para navegar entre os meses. A última leva em conta
// a fatura: a compra no crédito de hoje pode contar no mês em que a fatura
// vence (utils/competencia.js), então lê também as compras no crédito dos
// últimos meses e os dias dos cartões.
export const buscarLimitesDeData = comCache(
  "limitesDeData",
  ["lancamentos", "cartoes"],
  async (espaco) => {
    const [primeiro, ultimo] = await Promise.all([
      supabase
        .from("lancamentos")
        .select("data")
        .eq("espaco_id", espaco)
        .order("data", { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("lancamentos")
        .select("data")
        .eq("espaco_id", espaco)
        .order("data", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (primeiro.error) throw primeiro.error;
    if (ultimo.error) throw ultimo.error;
    const maisNova = ultimo.data?.data;
    if (!maisNova) return { min: primeiro.data?.data, max: maisNova };

    const [cartoes, recentes] = await Promise.all([
      diasDosCartoes(espaco),
      supabase
        .from("lancamentos")
        .select("data, tipo, forma_pagamento, cartao_id")
        .eq("espaco_id", espaco)
        .match(COMPRA_NO_CREDITO)
        .gte("data", inicioDaLeitura(`${maisNova.slice(0, 7)}-01`)),
    ]);
    if (recentes.error) throw recentes.error;
    return {
      min: primeiro.data?.data,
      max: ultimaData(maisNova, recentes.data ?? [], cartoes),
    };
  },
);

// Saldo das carteiras no fim do mês escolhido (ou hoje, se for o mês atual).
// Mesmo cálculo da página Carteira, com as mesmas leituras
// (services/searchCards.js): saldo inicial + entradas − saídas − pagamentos
// de fatura; compras no crédito não mexem na carteira.
// fim: o dia 1 do mês seguinte. Devolve { total, porCarteira: { nome: saldo } }.
const ultimoDia = (fim, hoje) => {
  const vespera = somarDias(fim, -1);
  return vespera < hoje ? vespera : hoje;
};

function saldoAte(carteiras, movimentos, hoje) {
  const { carteiras: lista, total } = saldosDasCarteiras(
    carteiras,
    movimentos,
    hoje.slice(0, 7),
  );
  return { total, porCarteira: Object.fromEntries(lista.map((c) => [c.nome, c.saldo])) };
}

export async function buscarSaldoAte(fim) {
  const hoje = hojeISO();
  const [carteiras, movimentos] = await Promise.all([
    buscarCarteiras(),
    buscarMovimentosDasCarteiras(ultimoDia(fim, hoje)),
  ]);
  return saldoAte(carteiras, movimentos, hoje);
}
buscarSaldoAte.agora = (fim) => {
  const hoje = hojeISO();
  const carteiras = buscarCarteiras.agora();
  const movimentos = buscarMovimentosDasCarteiras.agora(ultimoDia(fim, hoje));
  return carteiras && movimentos ? saldoAte(carteiras, movimentos, hoje) : undefined;
};
buscarSaldoAte.tabelas = [
  ...new Set([...buscarCarteiras.tabelas, ...buscarMovimentosDasCarteiras.tabelas]),
];

// Gastos (só tipo "saida") que contam entre inicio e fim (fim exclusivo),
// para comparar o ritmo do mês com os meses anteriores. Mesma regra do mês
// escolhido: a compra no crédito conta no vencimento da fatura (veja
// services/mesQueConta.js). Lido em páginas.
export const buscarGastosEntre = comCache(
  "gastosEntre",
  ["lancamentos", "categorias", "cartoes"],
  async (espaco, inicio, fim) =>
    (
      await lerPeloMesQueConta(espaco, inicio, fim, (opcoes) =>
        supabase
          .from("lancamentos")
          .select(
            "data, tipo, valor, forma_pagamento, cartao_id, categorias(grupo)",
            opcoes,
          )
          .eq("espaco_id", espaco)
          .eq("tipo", "saida")
          .order("id"),
      )
    ).lista,
);

// ---------- Página Transações ----------

// Lançamentos do mês para a tabela (todos os tipos), com o nome e o grupo
// da categoria (o grupo separa investimento de gasto na sobra) e o total de
// parcelas quando for compra parcelada. Devolve { lista, porData }: lista é
// o que conta no mês (a compra no crédito pelo mês em que a fatura vence,
// veja services/mesQueConta.js); porData é o que tem data no mês, para
// avisar das compras que ficaram para a fatura seguinte.
export const buscarTransacoes = comCache(
  "transacoes",
  ["lancamentos", "categorias", "compras_parceladas", "cartoes"],
  (espaco, inicio, fim) =>
    lerPeloMesQueConta(espaco, inicio, fim, (opcoes) =>
      supabase
        .from("lancamentos")
        .select(
          "id, data, descricao, tipo, valor, forma_pagamento, categoria_id, carteira_id, carteira_destino_id, cartao_id, compra_parcelada_id, parcela, criado_por, privado, categorias(nome, grupo), compras_parceladas(total_parcelas)",
          opcoes,
        )
        .eq("espaco_id", espaco)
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

// Exclui a compra parcelada inteira: as parcelas vão para a lixeira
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
      .from("lancamentos")
      .update(campos)
      .in("id", ids);
    if (error) throw error;
  },
);

export const excluirVariosLancamentos = gravacao(
  ["lancamentos", "compras_parceladas", "faturas_pagas"],
  async (ids) => {
    const { error } = await supabase.from("lancamentos").delete().in("id", ids);
    if (error) throw error;
  },
);

// ---------- Lixeira (30 dias) ----------

// O que está na lixeira do espaço em uso, do mais recente para o mais
// antigo, com os nomes de categoria, conta, cartão e aplicação
export const buscarLixeira = comCache(
  "lixeira",
  ["lancamentos", "categorias", "carteiras", "cartoes", "aplicacoes"],
  async (espaco) => {
    const { data, error } = await supabase.rpc("ver_lixeira", {
      p_espaco: espaco,
    });
    if (error) throw error;
    return data;
  },
);

// Restaurar pode trazer de volta o registro de uma fatura paga e as
// parcelas de uma compra. Devolve quantos lançamentos voltaram.
export const restaurarDaLixeira = gravacao(
  ["lancamentos", "compras_parceladas", "faturas_pagas"],
  async (ids) => {
    const { data, error } = await supabase.rpc("restaurar_da_lixeira", {
      p_ids: ids,
    });
    if (error) throw error;
    return data;
  },
);

// "Desfazer" logo depois de excluir a compra inteira
export const restaurarCompra = gravacao(
  ["lancamentos", "compras_parceladas", "faturas_pagas"],
  async (compraId) => {
    const { data, error } = await supabase.rpc("restaurar_compra", {
      p_compra: compraId,
    });
    if (error) throw error;
    return data;
  },
);
