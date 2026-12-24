import { describe, expect, it } from "vitest";
import { conferir, itensDaPagina, lerExtrato, paraCentavos } from "../extrato";

// Página no formato do extrato do Santander, com dados inventados.
// Cada item é { texto, x, y } (y cresce para baixo), como itensDaPagina devolve.
const it_ = (texto, x, y) => ({ texto, x, y });

function paginaSantander({ saldoNaLinha2 = "R$ 1.300,00" } = {}) {
  return [
    it_("Nome: Maria Silva", 40, 40),
    it_("Período: 01/12/2026 a 05/12/2026", 40, 60),
    // Resumo: rótulo e, logo abaixo, o valor
    it_("Saldo inicial", 40, 100),
    it_("R$ 1.000,00", 40, 115),
    it_("Entradas", 160, 100),
    it_("R$ 500,00", 160, 115),
    it_("Saídas", 280, 100),
    it_("R$ 200,00", 280, 115),
    it_("Saldo final", 400, 100),
    it_("R$ 1.300,00", 400, 115),
    it_("DETALHE DOS MOVIMENTOS", 40, 170),
    // Cabeçalho da tabela
    it_("Data", 40, 200),
    it_("Descrição", 120, 200),
    it_("Valor", 400, 200),
    it_("Saldo", 500, 200),
    // Movimentos, do mais novo para o mais antigo (como no PDF)
    it_("05/12/2026", 40, 220),
    it_("PIX RECEBIDO", 120, 218),
    it_("Fulano de Tal", 120, 226),
    it_("R$ 500,00", 395, 220),
    it_(saldoNaLinha2, 495, 220),
    it_("01/12/2026", 40, 250),
    it_("COMPRA CARTAO DEB", 120, 248),
    it_("Supermercado X", 120, 256),
    it_("-R$ 200,00", 395, 250),
    it_("R$ 800,00", 495, 250),
  ];
}

describe("paraCentavos", () => {
  it("lê valores em reais como centavos inteiros", () => {
    expect(paraCentavos("-R$ 1.057,46")).toBe(-105746);
    expect(paraCentavos("R$ -10,00")).toBe(-1000);
    expect(paraCentavos("R$ 0,01")).toBe(1);
    expect(paraCentavos("1.234.567,89")).toBe(123456789);
  });

  it("sem valor devolve null", () => {
    expect(paraCentavos("abc")).toBeNull();
    expect(paraCentavos("")).toBeNull();
  });
});

describe("itensDaPagina", () => {
  it("vira a altura do PDF (de baixo para cima) e descarta texto vazio", () => {
    const conteudo = {
      items: [
        { str: " abc ", transform: [1, 0, 0, 1, 50, 700], height: 10 },
        { str: "   ", transform: [1, 0, 0, 1, 0, 0], height: 10 },
      ],
    };
    expect(itensDaPagina(conteudo, 800)).toEqual([{ texto: "abc", x: 50, y: 95 }]);
  });
});

describe("lerExtrato", () => {
  it("lê titular, período, resumo e movimentos do mais antigo para o mais novo", () => {
    const r = lerExtrato([paginaSantander()]);
    expect(r.modelo).toBe("santander");
    expect(r.titular).toBe("Maria Silva");
    expect(r.periodo).toEqual({ inicio: "2026-12-01", fim: "2026-12-05" });
    expect(r.resumo).toEqual({
      saldoInicial: 100000,
      entradas: 50000,
      saidas: 20000,
      saldoFinal: 130000,
    });
    expect(r.movimentos).toEqual([
      { data: "2026-12-01", tipo: "COMPRA CARTAO DEB", contraparte: "Supermercado X", valor: -20000, saldo: 80000, ordem: 0 },
      { data: "2026-12-05", tipo: "PIX RECEBIDO", contraparte: "Fulano de Tal", valor: 50000, saldo: 130000, ordem: 1 },
    ]);
  });

  it("recusa um extrato de outro formato", () => {
    expect(() => lerExtrato([[it_("Extrato qualquer", 0, 0)]])).toThrow(/Não reconhecemos/);
  });

  it("não importa nada se o saldo de uma linha não fecha", () => {
    expect(() => lerExtrato([paginaSantander({ saldoNaLinha2: "R$ 1.299,99" })])).toThrow(
      /Nada foi importado/,
    );
  });
});

describe("conferir", () => {
  const resumo = { saldoInicial: 1000, entradas: 500, saidas: 200, saldoFinal: 1300 };
  const movimentos = [
    { data: "2026-12-01", valor: -200, saldo: 800 },
    { data: "2026-12-05", valor: 500, saldo: 1300 },
  ];
  const motivo = (r, m) => {
    try {
      conferir(r, m);
      return null;
    } catch (e) {
      return e.detalhe;
    }
  };

  it("aceita quando entradas, saídas e saldos fecham", () => {
    expect(motivo(resumo, movimentos)).toBeNull();
  });

  it("diz o que não fechou", () => {
    expect(motivo({ ...resumo, saldoInicial: null }, movimentos)).toMatch(/resumo do topo/);
    expect(motivo(resumo, [])).toMatch(/nenhum movimento/);
    expect(motivo({ ...resumo, entradas: 501 }, movimentos)).toMatch(/^entradas somam/);
    expect(motivo({ ...resumo, saidas: 199 }, movimentos)).toMatch(/^saídas somam/);
    expect(motivo(resumo, [movimentos[0], { ...movimentos[1], valor: null }])).toMatch(
      /sem valor ou saldo/,
    );
    expect(motivo({ ...resumo, saldoFinal: 1301 }, movimentos)).toBe("o saldo final não fecha");
  });
});
