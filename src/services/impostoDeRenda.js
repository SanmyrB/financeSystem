import { supabase } from "./connectionLogin";
import { comCache } from "./cache";
import { buscarDadosInvestimentos } from "./investimentos";
import { buscarMovimentosDasCarteiras } from "./searchCards";
import { dataDoResumo, montarResumo } from "../utils/impostoDeRenda";
import { lerEmPaginas } from "../utils/paginacao";

// ---------------------------------------------------------------------
// Leituras do "Resumo para o Imposto de Renda" (Exportar, em Transações).
// As contas ficam em utils/impostoDeRenda.js; as regras, em
// MODELO-DO-IMPOSTO-DE-RENDA.md. Tudo do espaço em uso, que a tela só
// deixa ser o pessoal ("Eu"): a declaração é de cada pessoa.
// Leituras: comCache(nome, tabelas de que dependem, consulta).
// ---------------------------------------------------------------------

// Todas as carteiras, inclusive as desativadas: uma conta fechada depois
// de 31/12 ainda tinha saldo naquele dia
export const buscarTodasAsCarteiras = comCache(
  "todasAsCarteiras",
  ["carteiras"],
  async (espaco) => {
    const { data, error } = await supabase
      .from("carteiras")
      .select("id, nome, tipo, saldo_inicial, ativa")
      .eq("espaco_id", espaco)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Saídas com data no ano (pela data da compra, também no crédito), com a
// categoria e, na compra parcelada, o valor total e o número de parcelas.
// Lidas em páginas (utils/paginacao.js); o id desempata a ordem.
export const buscarSaidasDoAno = comCache(
  "saidasDoAno",
  ["lancamentos", "categorias", "compras_parceladas"],
  (espaco, ano) =>
    lerEmPaginas((opcoes) =>
      supabase
        .from("lancamentos")
        .select(
          "id, data, descricao, tipo, valor, categoria_id, compra_parcelada_id, parcela, categorias(nome, grupo), compras_parceladas(valor_total, total_parcelas)",
          opcoes,
        )
        .eq("espaco_id", espaco)
        .eq("tipo", "saida")
        .gte("data", `${ano}-01-01`)
        .lte("data", `${ano}-12-31`)
        .order("data")
        .order("id"),
    ),
);

// As quatro leituras do resumo. As da Carteira e de Metas e investimentos
// são as mesmas das páginas (e do cache delas). hoje: "AAAA-MM-DD".
const leituras = (ano, hoje) => [
  [buscarTodasAsCarteiras],
  [buscarMovimentosDasCarteiras, dataDoResumo(ano, hoje)],
  [buscarDadosInvestimentos, hoje],
  [buscarSaidasDoAno, ano],
];

const juntar = (ano, hoje, [carteiras, movimentosDasCarteiras, inv, saidas]) =>
  montarResumo(
    {
      carteiras,
      movimentosDasCarteiras,
      aplicacoes: inv.aplicacoes,
      movimentos: inv.movimentos,
      atualizacoes: inv.atualizacoes,
      saidas,
    },
    ano,
    hoje,
  );

// O resumo do ano (montarResumo), pronto para a tela e para o CSV
export async function buscarResumoDoImpostoDeRenda(ano, hoje) {
  const lidas = await Promise.all(
    leituras(ano, hoje).map(([ler, ...args]) => ler(...args)),
  );
  return juntar(ano, hoje, lidas);
}
buscarResumoDoImpostoDeRenda.agora = (ano, hoje) => {
  const lidas = leituras(ano, hoje).map(([ler, ...args]) => ler.agora(...args));
  return lidas.includes(undefined) ? undefined : juntar(ano, hoje, lidas);
};
buscarResumoDoImpostoDeRenda.tabelas = [
  ...new Set(leituras(2000, "2000-01-01").flatMap(([ler]) => ler.tabelas)),
];
