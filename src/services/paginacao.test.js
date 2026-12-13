import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase de mentira: anota cada consulta (tabela, filtros, ordem, faixa)
// e, como o de verdade, devolve no máximo 1000 linhas por vez
const banco = vi.hoisted(() => ({ tabelas: {}, consultas: [] }));

vi.mock("./connectionLogin", () => ({
  supabase: {
    from(tabela) {
      const q = { tabela, filtros: [], ordem: [] };
      banco.consultas.push(q);
      const linhas = () => banco.tabelas[tabela] ?? [];
      const responder = (de, ate) => ({
        data: linhas().slice(de, Math.min(ate + 1, de + 1000)),
        error: null,
        count: q.contar ? linhas().length : null,
      });
      const b = {
        select(campos, opcoes) {
          q.campos = campos;
          q.contar = opcoes?.count === "exact";
          return b;
        },
        order(coluna, opcoes) {
          q.ordem.push([coluna, opcoes?.ascending ?? true]);
          return b;
        },
        async range(de, ate) {
          q.faixa = [de, ate];
          return responder(de, ate);
        },
        // Consulta sem .range(): o servidor corta em 1000 do mesmo jeito
        then(ok, falha) {
          return Promise.resolve(responder(0, 999)).then(ok, falha);
        },
      };
      for (const f of ["eq", "neq", "gte", "lt", "lte", "not", "in"]) {
        b[f] = (...args) => {
          q.filtros.push([f, ...args]);
          return b;
        };
      }
      return b;
    },
  },
}));

vi.mock("./espacoAtivo", () => ({ espacoAtivo: async () => "espaco-1" }));

const searchData = await import("./searchData");
const searchCards = await import("./searchCards");
const searchCategory = await import("./searchCategory");
const investimentos = await import("./investimentos");

const TOTAL = 2345;
const muitas = (tabela) =>
  Array.from({ length: TOTAL }, (_, i) => ({ id: 3000 - i, tabela }));

beforeEach(() => {
  banco.tabelas = {
    lancamentos: muitas("lancamentos"),
    aplicacao_atualizacoes: muitas("aplicacao_atualizacoes"),
  };
  banco.consultas = [];
});

// [nome, como chamar, tabela lida, ordem esperada]
const LEITURAS = [
  ["buscarLancamentos (Dashboard)", () => searchData.buscarLancamentos("2026-12-01", "2027-01-01"), "lancamentos", [["data", false], ["id", false]]],
  ["buscarTransacoes (Transações)", () => searchData.buscarTransacoes("2026-12-01", "2027-01-01"), "lancamentos", [["data", false], ["id", false]]],
  ["buscarGastosEntre (Dashboard, ritmo)", () => searchData.buscarGastosEntre("2026-06-01", "2026-12-01"), "lancamentos", [["id", true]]],
  ["buscarComprasNoCredito (Carteira)", () => searchCards.buscarComprasNoCredito("2026-09-01"), "lancamentos", [["id", true]]],
  ["buscarMovimentosDasCarteiras (Carteira, saldo)", () => searchCards.buscarMovimentosDasCarteiras("2026-12-13"), "lancamentos", [["id", true]]],
  ["buscarRealizado (Orçamento)", () => searchCategory.buscarRealizado("2026-12-01", "2027-01-01"), "lancamentos", [["id", true]]],
  ["buscarHistorico (Orçamento)", () => searchCategory.buscarHistorico("2026-06-01", "2026-12-01"), "lancamentos", [["id", true]]],
  ["buscarMovimentosInvestimento (Investimentos)", () => investimentos.buscarMovimentosInvestimento(), "lancamentos", [["data", true], ["id", true]]],
  ["buscarAtualizacoes (Investimentos)", () => investimentos.buscarAtualizacoes(), "aplicacao_atualizacoes", [["data", true], ["id", true]]],
  ["buscarGastosReserva (Investimentos)", () => investimentos.buscarGastosReserva("2026-05-01", "2026-12-01"), "lancamentos", [["id", true]]],
];

describe("listas com mais de 1000 linhas vêm inteiras", () => {
  it.each(LEITURAS)("%s", async (_, buscar, tabela) => {
    expect(await buscar()).toEqual(banco.tabelas[tabela]);
    expect(banco.consultas.map((q) => q.faixa)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    // Todas as páginas na mesma tabela, com os mesmos filtros, no espaço ativo
    for (const q of banco.consultas) {
      expect(q.tabela).toBe(tabela);
      expect(q.filtros).toEqual(banco.consultas[0].filtros);
      expect(q.filtros).toContainEqual(["eq", "espaco_id", "espaco-1"]);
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
    expect(movimentos.map((q) => q.faixa)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    expect(movimentos[0].ordem).toEqual([["id", true]]);
  });
});

describe("ordem estável entre as páginas (termina numa coluna única)", () => {
  it.each(LEITURAS)("%s", async (_, buscar, _tabela, ordem) => {
    await buscar();
    expect(banco.consultas[0].ordem).toEqual(ordem);
  });
});

it("mês pequeno continua sendo uma consulta só", async () => {
  banco.tabelas.lancamentos = [{ id: 1 }, { id: 2 }];
  expect(
    await searchData.buscarTransacoes("2026-12-01", "2027-01-01"),
  ).toHaveLength(2);
  expect(banco.consultas).toHaveLength(1);
});
