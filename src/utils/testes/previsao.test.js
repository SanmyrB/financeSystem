import { describe, expect, it } from "vitest";
import { medianaComZeros, mesesDaJanela, previsaoDaSobra } from "../previsao";

const cat = (id, nome, tipo, grupo, valor_orcado = null, ativa = true) => ({
  id,
  nome,
  tipo,
  grupo,
  valor_orcado,
  ativa,
});
const SALARIO = cat(1, "Salário", "entrada", null);
const FREELA = cat(2, "Freela", "entrada", null);
const ALUGUEL = cat(3, "Aluguel", "saida", "fixo");
const INTERNET = cat(4, "Internet", "saida", "fixo", 100);
const IPVA = cat(5, "IPVA", "saida", "fixo");
const MERCADO = cat(6, "Mercado", "saida", "essencial", 800);
const LAZER = cat(7, "Lazer", "saida", "discricionario");
const CATEGORIAS = [SALARIO, FREELA, ALUGUEL, INTERNET, IPVA, MERCADO, LAZER];

const lanc = (c, valor, data, extra = {}) => ({
  categoria_id: c.id,
  tipo: c.tipo,
  valor,
  data,
  categorias: { nome: c.nome, grupo: c.grupo },
  ...extra,
});

// Seis meses anteriores: salário e aluguel todo mês, freela e IPVA uma vez
const MESES = mesesDaJanela("2026-06-01", "2026-12-01");
const HISTORICO = [
  ...MESES.flatMap((m) => [
    lanc(SALARIO, 5000, `${m}-05`),
    lanc(ALUGUEL, 1800, `${m}-10`),
  ]),
  lanc(FREELA, 3000, "2026-08-20"),
  lanc(IPVA, 1200, "2026-07-15"),
];

describe("mesesDaJanela", () => {
  it("os meses da janela, a partir do primeiro lançamento", () => {
    expect(MESES).toEqual(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(mesesDaJanela("2026-06-01", "2026-12-01", "2026-10-14")).toEqual([
      "2026-10",
      "2026-11",
    ]);
    expect(mesesDaJanela("2026-11-01", "2027-02-01")).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });
});

describe("medianaComZeros", () => {
  const m = medianaComZeros(HISTORICO, MESES);

  it("o que vem todo mês tem mediana cheia", () => {
    expect(m[SALARIO.id]).toBe(5000);
    expect(m[ALUGUEL.id]).toBe(1800);
  });

  it("o que veio uma vez só fica com mediana zero", () => {
    expect(m[FREELA.id]).toBe(0);
    expect(m[IPVA.id]).toBe(0);
  });

  it("usa o mês em que conta (fatura), quando houver", () => {
    const r = medianaComZeros(
      [lanc(MERCADO, 300, "2026-11-20", { mes: "2026-12" })],
      ["2026-11"],
    );
    expect(r[MERCADO.id]).toBeUndefined();
  });
});

describe("previsaoDaSobra", () => {
  const prever = (lancamentos, categorias = CATEGORIAS) =>
    previsaoDaSobra({ lancamentos, categorias, historico: HISTORICO, meses: MESES });

  it("antes do salário cair: conta o salário esperado e os fixos que faltam", () => {
    const r = prever([lanc(MERCADO, 200, "2026-12-03")]);
    expect(r.entradas).toBe(5000);
    expect(r.faltaEntrar).toEqual([{ nome: "Salário", valor: 5000 }]);
    expect(r.gastos).toBe(200);
    // Aluguel pela mediana, Internet pelo orçado; IPVA não é esperado
    expect(r.fixosQueFaltam).toEqual([
      { nome: "Aluguel", valor: 1800 },
      { nome: "Internet", valor: 100 },
    ]);
    expect(r.sobra).toBe(5000 - 200 - 1900);
    // Mercado orçado em 800, com 200 gastos: faltam 600
    expect(r.variaveis).toBe(600);
    expect(r.comOrcado).toBe(r.sobra - 600);
  });

  it("depois do salário e do aluguel: usa o real, e o real maior vale", () => {
    const r = prever([
      lanc(SALARIO, 5300, "2026-12-05"),
      lanc(ALUGUEL, 1800, "2026-12-10"),
      lanc(INTERNET, 60, "2026-12-11"),
    ]);
    expect(r.entradas).toBe(5300);
    expect(r.faltaEntrar).toEqual([]);
    expect(r.fixosQueFaltam).toEqual([{ nome: "Internet", valor: 40 }]);
    expect(r.sobra).toBe(5300 - 1860 - 40);
  });

  it("gasto acima do esperado não vira valor negativo a faltar", () => {
    const r = prever([lanc(ALUGUEL, 2000, "2026-12-10"), lanc(MERCADO, 900, "2026-12-11")]);
    expect(r.fixosQueFaltam.map((x) => x.nome)).toEqual(["Internet"]);
    expect(r.variaveis).toBe(0);
    expect(r.comOrcado).toBeNull();
  });

  it("categoria desativada não entra no esperado", () => {
    const r = prever([], CATEGORIAS.map((c) => (c === ALUGUEL ? { ...c, ativa: false } : c)));
    expect(r.fixosQueFaltam.map((x) => x.nome)).toEqual(["Internet"]);
  });

  it("investimento não é gasto e entrada sem categoria conta pelo real", () => {
    const r = prever([
      { tipo: "entrada", valor: 100, data: "2026-12-02", categoria_id: null },
      { tipo: "saida", valor: 500, data: "2026-12-02", categoria_id: 99, categorias: { grupo: "investimento" } },
    ]);
    expect(r.entradas).toBe(5100);
    expect(r.gastos).toBe(0);
  });

  it("sem histórico (conta nova): só o orçado vale como esperado", () => {
    const r = previsaoDaSobra({ lancamentos: [], categorias: CATEGORIAS, historico: [], meses: [] });
    expect(r.entradas).toBe(0);
    expect(r.fixosQueFaltam).toEqual([{ nome: "Internet", valor: 100 }]);
  });
});
