import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase de mentira: anota cada consulta (filtros, ordem, faixa) e, como
// o de verdade, devolve no máximo 1000 linhas por vez
const banco = vi.hoisted(() => ({ linhas: [], consultas: [] }));

vi.mock("./connectionLogin", () => ({
  supabase: {
    from(tabela) {
      const q = { tabela, filtros: [], ordem: [] };
      banco.consultas.push(q);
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
          return {
            data: banco.linhas.slice(de, Math.min(ate + 1, de + 1000)),
            error: null,
            count: q.contar ? banco.linhas.length : null,
          };
        },
      };
      for (const f of ["eq", "neq", "gte", "lt", "lte", "not"]) {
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

const { buscarLancamentos, buscarTransacoes } = await import("./searchData");
const { buscarComprasNoCredito } = await import("./searchCards");

beforeEach(() => {
  banco.linhas = Array.from({ length: 2345 }, (_, i) => ({ id: 3000 - i }));
  banco.consultas = [];
});

describe("listas com mais de 1000 linhas vêm inteiras", () => {
  it.each([
    ["buscarLancamentos (Dashboard)", () => buscarLancamentos("2026-12-01", "2027-01-01")],
    ["buscarTransacoes (Transações)", () => buscarTransacoes("2026-12-01", "2027-01-01")],
    ["buscarComprasNoCredito (Carteira)", () => buscarComprasNoCredito("2026-09-01")],
  ])("%s", async (_, buscar) => {
    expect(await buscar()).toEqual(banco.linhas);
    expect(banco.consultas.map((q) => q.faixa)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    // Todas as páginas com os mesmos filtros e no espaço ativo
    for (const q of banco.consultas) {
      expect(q.tabela).toBe("lancamentos");
      expect(q.filtros).toEqual(banco.consultas[0].filtros);
      expect(q.filtros).toContainEqual(["eq", "espaco_id", "espaco-1"]);
    }
  });
});

describe("ordem estável entre as páginas", () => {
  it("Dashboard: data mais nova primeiro, o id desempata", async () => {
    await buscarLancamentos("2026-12-01", "2027-01-01");
    expect(banco.consultas[0].ordem).toEqual([
      ["data", false],
      ["id", false],
    ]);
  });

  it("Transações: mesma ordem de antes (data e id, decrescentes)", async () => {
    await buscarTransacoes("2026-12-01", "2027-01-01");
    expect(banco.consultas[0].ordem).toEqual([
      ["data", false],
      ["id", false],
    ]);
  });

  it("Carteira: compras no crédito pelo id", async () => {
    await buscarComprasNoCredito("2026-09-01");
    expect(banco.consultas[0].ordem).toEqual([["id", true]]);
  });
});

it("mês pequeno continua sendo uma consulta só", async () => {
  banco.linhas = [{ id: 1 }, { id: 2 }];
  expect(await buscarTransacoes("2026-12-01", "2027-01-01")).toHaveLength(2);
  expect(banco.consultas).toHaveLength(1);
});
