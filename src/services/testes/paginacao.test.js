import { beforeEach, describe, expect, it, vi } from "vitest";
import { banco, zerarBanco } from "../testes/supabaseFalso";

// Supabase de mentira (testes/supabaseFalso.js): anota cada consulta e,
// como o de verdade, devolve no máximo 1000 linhas por vez
vi.mock("../connectionLogin", async () =>
  (await import("../testes/supabaseFalso")).conexaoFalsa,
);
vi.mock("../espacoAtivo", async () =>
  (await import("../testes/supabaseFalso")).espacoAtivoFalso,
);

const { limparCache } = await import("../cache");
const searchData = await import("../searchData");
const searchCards = await import("../searchCards");
const searchCategory = await import("../searchCategory");
const investimentos = await import("../investimentos");

const TOTAL = 2345;
// data: dentro do período da leitura (as leituras do mês filtram pela data,
// veja services/mesQueConta.js)
const muitas = (data = "2026-12-10") =>
  Array.from({ length: TOTAL }, (_, i) => ({ id: 3000 - i, data }));
const TRES_PAGINAS = [
  [0, 999],
  [1000, 1999],
  [2000, 2999],
];

beforeEach(() => {
  zerarBanco();
  limparCache(); // cada teste consulta o "banco" de novo
  banco.tabelas.lancamentos = muitas();
});

// As leituras do mês também leem os dias dos cartões (services/mesQueConta.js)
const doLancamento = () =>
  banco.consultas.filter((q) => q.tabela === "lancamentos");
const ids = (linhas) => linhas.map((l) => l.id);

// [nome, como chamar (devolve a lista), ordem esperada, data das linhas]
const LEITURAS = [
  ["buscarLancamentos (Revisão da semana)", () => searchData.buscarLancamentos("2026-12-01", "2027-01-01"), [["data", false], ["id", false]]],
  ["buscarLancamentosDoMes (Dashboard)", async () => (await searchData.buscarLancamentosDoMes("2026-12-01", "2027-01-01")).lista, [["data", false], ["id", false]]],
  ["buscarTransacoes (Transações)", async () => (await searchData.buscarTransacoes("2026-12-01", "2027-01-01")).lista, [["data", false], ["id", false]]],
  ["buscarGastosEntre (Dashboard, ritmo)", () => searchData.buscarGastosEntre("2026-06-01", "2026-12-01"), [["id", true]], "2026-07-10"],
  ["buscarComprasNoCredito (Carteira)", () => searchCards.buscarComprasNoCredito("2026-09-01"), [["id", true]]],
  ["buscarMovimentosDasCarteiras (Carteira, saldo)", () => searchCards.buscarMovimentosDasCarteiras("2026-12-13"), [["id", true]]],
  ["buscarRealizado (Orçamento)", () => searchCategory.buscarRealizado("2026-12-01", "2027-01-01"), [["id", true]]],
  ["buscarHistorico (Orçamento)", () => searchCategory.buscarHistorico("2026-06-01", "2026-12-01"), [["id", true]], "2026-07-10"],
];

describe("listas com mais de 1000 linhas vêm inteiras", () => {
  it.each(LEITURAS)("%s", async (_, buscar, _ordem, data) => {
    banco.tabelas.lancamentos = muitas(data);
    expect(ids(await buscar())).toEqual(ids(banco.tabelas.lancamentos));
    expect(doLancamento().map((q) => q.faixa)).toEqual(TRES_PAGINAS);
    // Todas as páginas com os mesmos filtros, no espaço ativo
    for (const q of doLancamento()) {
      expect(q.filtros).toEqual(doLancamento()[0].filtros);
      expect(q.filtros).toContainEqual(["eq", "espaco_id", "eu"]);
    }
  });

  it("buscarSaldoAte (Dashboard): o saldo soma o histórico inteiro", async () => {
    banco.tabelas.carteiras = [
      { id: 1, nome: "Conta", tipo: "conta_corrente", saldo_inicial: 0 },
    ];
    banco.tabelas.lancamentos = Array.from({ length: TOTAL }, (_, i) => ({
      id: i + 1,
      data: "2026-01-10",
      tipo: "entrada",
      valor: 1,
      carteira_id: 1,
    }));
    const saldo = await searchData.buscarSaldoAte("2027-01-01");
    expect(saldo.total).toBe(TOTAL);
    expect(saldo.porCarteira).toEqual({ Conta: TOTAL });
    const movimentos = banco.consultas.filter((q) => q.tabela === "lancamentos");
    expect(movimentos.map((q) => q.faixa)).toEqual(TRES_PAGINAS);
    expect(movimentos[0].ordem).toEqual([["id", true]]);
  });

  it("buscarDadosInvestimentos: movimentos, atualizações e gastos inteiros", async () => {
    banco.tabelas.aplicacao_atualizacoes = muitas();
    const dados = await investimentos.buscarDadosInvestimentos("2026-12-13");
    expect(dados.movimentos).toEqual(banco.tabelas.lancamentos);
    expect(dados.gastos).toEqual(banco.tabelas.lancamentos);
    expect(dados.atualizacoes).toEqual(banco.tabelas.aplicacao_atualizacoes);

    const porLeitura = (trecho) =>
      banco.consultas.filter((q) => q.campos?.includes(trecho));
    // [trecho do select, ordem esperada]
    for (const [trecho, ordem] of [
      ["quantidade", [["data", true], ["id", true]]], // movimentos
      ["preco", [["data", true], ["id", true]]], // atualizações
      ["categorias(grupo)", [["id", true]]], // gastos da reserva
    ]) {
      const paginas = porLeitura(trecho);
      expect(paginas.map((q) => q.faixa)).toEqual(TRES_PAGINAS);
      expect(paginas[0].ordem).toEqual(ordem);
    }
  });
});

describe("ordem estável entre as páginas (termina numa coluna única)", () => {
  it.each(LEITURAS)("%s", async (_, buscar, ordem) => {
    await buscar();
    expect(doLancamento()[0].ordem).toEqual(ordem);
  });
});

it("mês pequeno continua sendo uma consulta só", async () => {
  banco.tabelas.lancamentos = [
    { id: 1, data: "2026-12-05" },
    { id: 2, data: "2026-12-06" },
  ];
  const { lista } = await searchData.buscarTransacoes(
    "2026-12-01",
    "2027-01-01",
  );
  expect(lista).toHaveLength(2);
  expect(doLancamento()).toHaveLength(1);
});
