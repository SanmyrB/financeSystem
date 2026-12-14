import { supabase } from "./connectionLogin";
import { lerEmPaginas } from "../utils/paginacao";
import { inicioDaLeitura, separarPorMes } from "../utils/competencia";

// ---------------------------------------------------------------------
// Ajudante das leituras do mês (Transações, Início e Orçamento): lê o
// período [inicio, fim) pelo mês em que cada lançamento conta
// (utils/competencia.js). A compra no crédito conta no mês em que a fatura
// vence, então a leitura começa 2 meses antes e precisa dos dias dos
// cartões. Quem usa declara "cartoes" entre as tabelas de que depende
// (services/cache.js), porque mudar o dia de fechamento muda os meses.
//
// consulta(opcoes) monta a consulta sem as datas, como em lerEmPaginas, e
// precisa trazer data, tipo, forma_pagamento e cartao_id.
// Devolve { lista, porData } (veja separarPorMes).
// ---------------------------------------------------------------------

// Todos os cartões do espaço, inclusive os desativados: as compras antigas
// deles continuam contando no mês das faturas
export async function diasDosCartoes(espaco) {
  const { data, error } = await supabase
    .from("cartoes")
    .select("id, dia_fechamento, dia_vencimento")
    .eq("espaco_id", espaco);
  if (error) throw error;
  return data ?? [];
}

export async function lerPeloMesQueConta(espaco, inicio, fim, consulta) {
  const [cartoes, linhas] = await Promise.all([
    diasDosCartoes(espaco),
    lerEmPaginas((opcoes) =>
      consulta(opcoes).gte("data", inicioDaLeitura(inicio)).lt("data", fim),
    ),
  ]);
  return separarPorMes(linhas, cartoes, inicio, fim);
}
