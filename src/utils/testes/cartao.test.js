import { describe, expect, it } from "vitest";
import {
  faturaDaCompra,
  faturasPorMes,
  inicioDaBusca,
  limiteDoCartao,
  proximasFaturas,
} from "../cartao";

describe("faturaDaCompra", () => {
  it("compra antes do fechamento cai na fatura do mês", () => {
    expect(faturaDaCompra("2026-03-05", 10, 17)).toEqual({
      fechamento: "2026-03-10",
      vencimento: "2026-03-17",
    });
  });

  it("compra no dia do fechamento vai para a fatura seguinte", () => {
    expect(faturaDaCompra("2026-03-10", 10, 17)).toEqual({
      fechamento: "2026-04-10",
      vencimento: "2026-04-17",
    });
  });

  it("vencimento antes do dia do fechamento fica no mês seguinte", () => {
    expect(faturaDaCompra("2026-01-10", 25, 5)).toEqual({
      fechamento: "2026-01-25",
      vencimento: "2026-02-05",
    });
  });

  it("vencimento no mesmo dia do fechamento fica no mês seguinte", () => {
    expect(faturaDaCompra("2026-03-05", 10, 10).vencimento).toBe("2026-04-10");
  });

  it("passa a virada do ano", () => {
    expect(faturaDaCompra("2026-12-28", 28, 5)).toEqual({
      fechamento: "2027-01-28",
      vencimento: "2027-02-05",
    });
  });

  it("fechamento no dia 31 vira o último dia de fevereiro", () => {
    expect(faturaDaCompra("2026-02-20", 31, 10)).toEqual({
      fechamento: "2026-02-28",
      vencimento: "2026-03-10",
    });
    // No último dia de fevereiro a fatura já fechou
    expect(faturaDaCompra("2026-02-28", 31, 10)).toEqual({
      fechamento: "2026-03-31",
      vencimento: "2026-04-10",
    });
  });
});

describe("limiteDoCartao", () => {
  const cartao = { id: 1, limite: "5000", dia_fechamento: 10, dia_vencimento: 17 };
  const lancamentos = [
    { cartao_id: 1, data: "2026-11-05", valor: "100" }, // fatura de 17/11, paga
    { cartao_id: 1, data: "2026-11-20", valor: "200" }, // fatura de 17/12
    { cartao_id: 1, data: "2026-12-03", valor: "300" }, // fatura de 17/12
    { cartao_id: 1, data: "2027-01-03", valor: "150" }, // parcela futura
    { cartao_id: 2, data: "2026-12-03", valor: "999" }, // outro cartão
  ];
  const pagas = [{ cartao_id: 1, vencimento: "2026-11-17" }];

  it("toda fatura não paga ocupa o limite", () => {
    const r = limiteDoCartao(cartao, lancamentos, pagas, "2026-12-11");
    expect(r.faturas).toEqual([
      { vencimento: "2026-12-17", valor: 500 },
      { vencimento: "2027-01-17", valor: 150 },
    ]);
    expect(r.usado).toBe(650);
    expect(r.disponivel).toBe(4350);
    expect(r.percentual).toBeCloseTo(13, 5);
    expect(r.proximaFatura).toEqual({ vencimento: "2026-12-17", valor: 500 });
    expect(r.futuras).toBe(150);
  });

  it("sem limite cadastrado não calcula disponível", () => {
    const r = limiteDoCartao({ ...cartao, limite: null }, lancamentos, pagas, "2026-12-11");
    expect(r.limite).toBeNull();
    expect(r.disponivel).toBeNull();
    expect(r.percentual).toBe(0);
  });

  it("percentual não passa de 100", () => {
    const r = limiteDoCartao({ ...cartao, limite: "100" }, lancamentos, pagas, "2026-12-11");
    expect(r.percentual).toBe(100);
    expect(r.disponivel).toBe(-550);
  });

  it("cartão sem dias cadastrados conta do mês atual em diante", () => {
    const semDias = { id: 1, limite: "1000" };
    const r = limiteDoCartao(semDias, lancamentos, [], "2026-12-11");
    expect(r.usado).toBe(450); // 300 (dez) + 150 (jan); novembro fica fora
  });
});

describe("proximasFaturas", () => {
  const cartoes = [
    { id: 1, nome: "Nubank", dia_fechamento: 10, dia_vencimento: 17 },
    { id: 2, nome: "Inter", dia_fechamento: null, dia_vencimento: null },
  ];
  const lancamentos = [
    { id: 1, cartao_id: 1, data: "2026-11-05", valor: "100", descricao: "A" },
    { id: 3, cartao_id: 1, data: "2026-11-25", valor: "50", descricao: "C" },
    { id: 2, cartao_id: 1, data: "2026-11-20", valor: "200", descricao: "B" },
    { id: 4, cartao_id: 1, data: "2026-12-11", valor: "80" },
    { id: 5, cartao_id: 2, data: "2026-12-01", valor: "999" },
  ];

  it("classifica atrasada, fechada e aberta e ordena por vencimento", () => {
    const r = proximasFaturas(cartoes, lancamentos, [], "2026-12-11");
    expect(r.map((f) => [f.vencimento, f.status, f.valor])).toEqual([
      ["2026-11-17", "atrasada", 100],
      ["2026-12-17", "fechada", 250],
      ["2027-01-17", "aberta", 80],
    ]);
    expect(r[0].diasParaVencer).toBe(-24);
    expect(r[1].diasParaVencer).toBe(6);
    expect(r[1].mesReferencia).toBe("2026-12");
  });

  it("a referência é o mês do vencimento, mesmo quando fecha no mês anterior", () => {
    const fimDoMes = [{ id: 9, nome: "Azul", dia_fechamento: 28, dia_vencimento: 5 }];
    const [f] = proximasFaturas(
      fimDoMes,
      [{ id: 1, cartao_id: 9, data: "2026-12-29", valor: "10" }],
      [],
      "2026-12-29",
    );
    expect([f.fechamento, f.vencimento, f.mesReferencia]).toEqual([
      "2027-01-28",
      "2027-02-05",
      "2027-02",
    ]);
  });

  it("lista as compras da fatura em ordem de data", () => {
    const fechada = proximasFaturas(cartoes, lancamentos, [], "2026-12-11")[1];
    expect(fechada.compras).toBe(2);
    expect(fechada.itens.map((i) => i.id)).toEqual([2, 3]);
  });

  it("fatura paga sai da lista e cartão sem dias fica de fora", () => {
    const r = proximasFaturas(
      cartoes,
      lancamentos,
      [{ cartao_id: 1, vencimento: "2026-11-17" }],
      "2026-12-11",
    );
    expect(r.map((f) => f.vencimento)).toEqual(["2026-12-17", "2027-01-17"]);
    expect(r.every((f) => f.cartaoId === 1)).toBe(true);
  });
});

describe("faturasPorMes", () => {
  const cartoes = [
    { id: 1, nome: "Nubank", dia_fechamento: 28, dia_vencimento: 5 },
    { id: 2, nome: "Inter", dia_fechamento: 3, dia_vencimento: 10 },
  ];
  const compras = [
    { id: 1, cartao_id: 1, data: "2026-12-10", valor: "100.10" }, // vence 05/01
    { id: 2, cartao_id: 2, data: "2026-12-10", valor: "200.20" }, // vence 10/01
    { id: 3, cartao_id: 2, data: "2026-12-20", valor: "0.10" }, // vence 10/01
    { id: 4, cartao_id: 1, data: "2027-01-10", valor: "50" }, // vence 05/02
  ];

  it("junta as faturas dos cartões que vencem no mesmo mês", () => {
    const r = faturasPorMes(proximasFaturas(cartoes, compras, [], "2026-12-18"));
    expect(r.map((m) => [m.mes, m.valor, m.compras])).toEqual([
      ["2027-01", 300.4, 3],
      ["2027-02", 50, 1],
    ]);
    const [janeiro] = r;
    expect(janeiro.faturas.map((f) => [f.cartao, f.vencimento, f.valor])).toEqual([
      ["Nubank", "2027-01-05", 100.1],
      ["Inter", "2027-01-10", expect.closeTo(200.3, 5)],
    ]);
    expect(janeiro.proxima.cartao).toBe("Nubank");
  });

  it("a fatura paga de um cartão sai do mês, e o mês continua com a outra", () => {
    const pagas = [{ cartao_id: 1, vencimento: "2027-01-05" }];
    const [janeiro] = faturasPorMes(
      proximasFaturas(cartoes, compras, pagas, "2026-12-18"),
    );
    expect(janeiro.faturas.map((f) => f.cartao)).toEqual(["Inter"]);
    expect(janeiro.valor).toBe(200.3);
  });

  it("sem faturas, sem meses", () => {
    expect(faturasPorMes([])).toEqual([]);
  });
});

describe("inicioDaBusca", () => {
  it("volta 3 meses e passa a virada do ano", () => {
    expect(inicioDaBusca("2026-02-15")).toBe("2025-11-01");
    expect(inicioDaBusca("2026-12-11")).toBe("2026-09-01");
  });
});
