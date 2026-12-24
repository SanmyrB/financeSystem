// Regras pequenas que saíram de dentro das páginas na reorganização
// (dez/2026): cada uma num arquivo próprio, testadas aqui juntas.
import { describe, expect, it } from "vitest";
import { faturasPagasDaLista } from "../faturasPagas";
import { motivoParaNaoReativar } from "../reativarMeta";
import { SEM_DADOS, deOutroMes, porQueContaNesteMes } from "../transacoesDoMes";
import { ROTAS, rotaDoConvite } from "../rotas";
import { arredondarCentavos, paraCampo, paraNumero, paraTexto } from "../numero";

describe("faturasPagasDaLista", () => {
  const cartoes = [{ id: 1, nome: "Nubank" }, { id: 2, nome: "Inter" }];
  const carteiras = [{ id: 7, nome: "Conta" }];
  const pagas = [
    { cartao_id: 1, vencimento: "2026-10-10", carteira_id: 7 },
    { cartao_id: 2, vencimento: "2026-12-10", carteira_id: null },
    { cartao_id: 1, vencimento: "2026-11-10", carteira_id: 99 },
  ];

  it("da mais nova para a mais velha, com os nomes", () => {
    const lista = faturasPagasDaLista(pagas, cartoes, carteiras, "");
    expect(lista.map((f) => f.vencimento)).toEqual(["2026-12-10", "2026-11-10", "2026-10-10"]);
    expect(lista[0]).toMatchObject({ cartao: "Inter", carteira: null });
    expect(lista[1].carteira).toBe("Carteira desativada");
    expect(lista[2].carteira).toBe("Conta");
  });

  it("o filtro vem do <select>, como texto", () => {
    const lista = faturasPagasDaLista(pagas, cartoes, carteiras, "1");
    expect(lista.every((f) => f.cartao === "Nubank")).toBe(true);
  });
});

describe("motivoParaNaoReativar", () => {
  it("só a reserva de emergência tem restrição", () => {
    expect(motivoParaNaoReativar({ tipo: "objetivo" }, { temReserva: true })).toBeNull();
    expect(motivoParaNaoReativar({ tipo: "reserva" })).toBeNull();
    expect(motivoParaNaoReativar({ tipo: "reserva" }, { temReserva: true })).toMatch(/Encerre/);
    expect(motivoParaNaoReativar({ tipo: "reserva" }, { semReserva: true })).toMatch(/Família/);
  });
});

describe("lista do mês em Transações", () => {
  it("compra no crédito que conta em outro mês ganha o selo", () => {
    expect(deOutroMes({ data: "2026-11-20", mes: "2026-12" })).toBe(true);
    expect(deOutroMes({ data: "2026-12-02", mes: "2026-12" })).toBe(false);
    // sem mês: não é compra no crédito
    expect(deOutroMes({ data: "2026-11-20" })).toBe(false);
    expect(porQueContaNesteMes({ data: "2026-11-20", mes: "2026-12" })).toBe(
      "Compra de 20/11 que conta em dezembro, o mês em que a fatura vence",
    );
    expect(SEM_DADOS).toEqual({ lista: [], porData: [] });
  });
});

describe("rotas", () => {
  it("cada tela tem um endereço só", () => {
    const enderecos = Object.values(ROTAS);
    expect(new Set(enderecos).size).toBe(enderecos.length);
    expect(enderecos.every((r) => r.startsWith("/"))).toBe(true);
  });

  it("as páginas internas ficam dentro de /home", () => {
    for (const nome of ["inicio", "transacoes", "orcamento", "carteira", "investimentos", "configuracoes"])
      expect(ROTAS[nome].startsWith(`${ROTAS.home}/`)).toBe(true);
  });

  it("o código do convite vai codificado no endereço", () => {
    expect(rotaDoConvite("ab c/d")).toBe("/convite/ab%20c%2Fd");
  });
});

describe("números nos campos", () => {
  it("paraCampo e paraNumero vão e voltam", () => {
    expect(paraCampo(1234.5)).toBe("1234,50");
    expect(paraNumero(paraCampo(1234.5))).toBe(1234.5);
  });

  it("paraTexto: separador de milhar, e vazio sem valor", () => {
    expect(paraTexto(1234.5)).toBe("1.234,50");
    expect(paraTexto(null)).toBe("");
    expect(paraTexto(0)).toBe("0,00");
  });

  it("arredondarCentavos", () => {
    expect(arredondarCentavos(12.345)).toBe(12.35);
    expect(arredondarCentavos(10.004)).toBe(10);
  });
});
