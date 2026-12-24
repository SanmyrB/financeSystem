import { describe, expect, it } from "vitest";
import { saldosDasCarteiras } from "../carteira";

const carteiras = [
  { id: 1, nome: "Conta", tipo: "conta_corrente", saldo_inicial: "1000.00" },
  { id: 2, nome: "VA", tipo: "beneficio", saldo_inicial: 0 },
  { id: 3, nome: "Reserva", tipo: "fundo_reserva", saldo_inicial: null },
];

const mov = (data, tipo, valor, carteira_id, carteira_destino_id = null) => ({
  data,
  tipo,
  valor,
  carteira_id,
  carteira_destino_id,
});

describe("saldosDasCarteiras", () => {
  const movimentos = [
    mov("2026-12-05", "entrada", "5000", 1),
    mov("2026-12-06", "saida", "200.50", 1),
    mov("2026-12-10", "pagamento_fatura", "1000", 1),
    mov("2026-12-11", "transferencia", "300", 1, 3),
    mov("2026-12-11", "aporte", "500", 1),
    mov("2026-12-11", "resgate", "100", 1),
    mov("2026-12-12", "provento", "10", 1),
    mov("2026-12-01", "entrada", "800", 2),
    mov("2026-11-28", "saida", "150", 2), // mês anterior
    mov("2026-12-01", "entrada", "1000", 99), // carteira que não está na lista
  ];
  const r = saldosDasCarteiras(carteiras, movimentos, "2026-12");
  const conta = r.carteiras.find((c) => c.id === 1);
  const va = r.carteiras.find((c) => c.id === 2);
  const reserva = r.carteiras.find((c) => c.id === 3);

  it("soma entradas e proventos, tira saídas, faturas e aportes, devolve resgates", () => {
    // 1000 + 5000 − 200,50 − 1000 − 300 − 500 + 100 + 10
    expect(conta.saldo).toBeCloseTo(4109.5, 2);
  });

  it("transferência tira da origem e põe no destino", () => {
    expect(reserva.saldo).toBeCloseTo(300, 2);
  });

  it("entradas e saídas do mês não contam transferência, aporte nem resgate", () => {
    expect(conta.entradasMes).toBeCloseTo(5010, 2); // entrada + provento
    expect(conta.saidasMes).toBeCloseTo(1200.5, 2); // saída + fatura
  });

  it("lançamento de outro mês muda o saldo, mas não o resumo do mês", () => {
    expect(va.saldo).toBeCloseTo(650, 2);
    expect(va.entradasMes).toBeCloseTo(800, 2);
    expect(va.saidasMes).toBe(0);
  });

  it("ignora lançamento de carteira desconhecida e soma o total", () => {
    expect(r.total).toBeCloseTo(4109.5 + 650 + 300, 2);
  });

  it("agrupa por tipo de carteira", () => {
    const grupos = Object.fromEntries(r.grupos.map((g) => [g.chave, g.valor]));
    expect(grupos.conta).toBeCloseTo(4109.5, 2);
    expect(grupos.beneficio).toBeCloseTo(650, 2);
    expect(grupos.investimento).toBeCloseTo(300, 2);
  });

  it("grupo sem nenhuma carteira não aparece", () => {
    const s = saldosDasCarteiras([carteiras[0]], [], "2026-12");
    expect(s.grupos.map((g) => g.chave)).toEqual(["conta"]);
    expect(s.total).toBe(1000);
  });
});
