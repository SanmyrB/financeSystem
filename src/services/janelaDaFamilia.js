import { supabase } from "./connectionLogin";
import { comCache } from "./cache";
import { lerEmPaginas } from "../utils/paginacao";
import { inicioDaLeitura, separarPeloMes } from "../utils/competencia";
import { categoriasPorNome, gastoDaJanela } from "../utils/compartilhamentos";

// ---------------------------------------------------------------------
// A janela da Família (modelo 2)
// O Início e as Transações da Família mostram os gastos que cada pessoa
// divide, lidos pela função familia_gastos (supabase/familia-janela.sql): o
// banco só devolve os gastos em que quem chama participa, sem a descrição.
// Use só com a Família como espaço em uso (o primeiro argumento das
// leituras, services/cache.js). Os gastos das outras pessoas mudam sem
// gravação deste navegador: o cache atualiza quando fica velho.
// ---------------------------------------------------------------------

const JANELA = [
  "lancamentos",
  "categorias",
  "cartoes",
  "compras_parceladas",
  "compartilhamentos",
];

// Gastos com data da compra em [inicio, fim), ou de todos os meses sem as
// datas, no formato de lançamento (utils/compartilhamentos.js,
// gastoDaJanela), lidos em páginas
async function lerJanela(familia, inicio = null, fim = null) {
  const [linhas, categorias] = await Promise.all([
    lerEmPaginas((opcoes) => {
      let q = supabase.rpc("familia_gastos", { p_familia: familia }, opcoes);
      if (inicio) q = q.gte("data", inicio);
      if (fim) q = q.lt("data", fim);
      return q.order("data", { ascending: false }).order("id", { ascending: false });
    }),
    supabase.from("categorias").select("nome, tipo, grupo").eq("espaco_id", familia),
  ]);
  if (categorias.error) throw categorias.error;
  const porNome = categoriasPorNome(categorias.data);
  return linhas.map((l) => gastoDaJanela(l, porNome));
}

// O que conta no mês [inicio, fim) e o que tem data nele: { lista, porData },
// como buscarTransacoes (a compra no crédito conta no vencimento da fatura)
export const buscarJanelaDoMes = comCache("janelaDoMes", JANELA, async (familia, inicio, fim) =>
  separarPeloMes(await lerJanela(familia, inicioDaLeitura(inicio), fim), inicio, fim),
);

// Só o que conta em [inicio, fim), para o ritmo de gastos (como buscarGastosEntre)
export const buscarJanelaEntre = comCache("janelaEntre", JANELA, async (familia, inicio, fim) =>
  separarPeloMes(await lerJanela(familia, inicioDaLeitura(inicio), fim), inicio, fim).lista,
);

// Pela data da compra, para a revisão da semana (como buscarLancamentos)
export const buscarJanelaPorData = comCache("janelaPorData", JANELA, (familia, inicio, fim) =>
  lerJanela(familia, inicio, fim),
);

// As compras no crédito da janela que contam de "desde" ("AAAA-MM-01") em
// diante, inclusive as parcelas futuras, para a Carteira da Família
export const buscarComprasDaCasaNoCredito = comCache(
  "comprasDaCasaNoCredito",
  JANELA,
  async (familia, desde) =>
    (await lerJanela(familia, inicioDaLeitura(desde))).filter(
      (g) => g.cartao_id && g.dataQueConta >= desde,
    ),
);

// Todos os gastos divididos, para o saldo da casa. familiaId à parte:
// Configurações (a saída da Família) abre também no espaço pessoal.
export const buscarGastosDivididos = comCache(
  "gastosDivididos",
  JANELA,
  (_espaco, familiaId) => lerJanela(familiaId),
);

// Primeira data de compra e último dia que conta, para navegar entre os
// meses: { min, max } (como buscarLimitesDeData)
export const buscarLimitesDaJanela = comCache("limitesDaJanela", JANELA, async (familia) => {
  const [primeiro, ultimo] = await Promise.all([
    supabase
      .rpc("familia_gastos", { p_familia: familia })
      .select("data")
      .order("data", { ascending: true })
      .limit(1),
    supabase
      .rpc("familia_gastos", { p_familia: familia })
      .select("data_que_conta")
      .order("data_que_conta", { ascending: false })
      .limit(1),
  ]);
  if (primeiro.error) throw primeiro.error;
  if (ultimo.error) throw ultimo.error;
  return { min: primeiro.data?.[0]?.data, max: ultimo.data?.[0]?.data_que_conta };
});

