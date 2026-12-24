import { describe, expect, it } from "vitest";
import { fraseDoFechamento, mostrarFechamento } from "../fechamento";

const brl = (v) => `R$ ${v.toFixed(2).replace(".", ",")}`;
const r = (campos) => ({ entradas: 0, saidas: 0, investiu: 0, sobra: 0, ...campos });

describe("fechamento do mês", () => {
  it("aparece só do dia 1 ao dia 7", () => {
    expect(mostrarFechamento(new Date(2027, 0, 1))).toBe(true);
    expect(mostrarFechamento(new Date(2027, 0, 7))).toBe(true);
    expect(mostrarFechamento(new Date(2027, 0, 8))).toBe(false);
  });

  it("comemora a sobra e o que foi guardado", () => {
    expect(fraseDoFechamento(r({ entradas: 5000, saidas: 4000, sobra: 1000 }), "novembro", brl)).toBe(
      "Novembro fechou com R$ 1000,00 de sobra.",
    );
    expect(
      fraseDoFechamento(r({ entradas: 5000, saidas: 4000, sobra: 1000, investiu: 500 }), "novembro", brl),
    ).toBe("Novembro fechou com R$ 1000,00 de sobra, e você guardou R$ 500,00.");
  });

  it("no vermelho, diz quanto passou, sem drama", () => {
    expect(fraseDoFechamento(r({ entradas: 3000, saidas: 3200, sobra: -200 }), "novembro", brl)).toBe(
      "Em novembro, saiu R$ 200,00 a mais do que entrou.",
    );
  });

  it("empatado e mês sem lançamento", () => {
    expect(fraseDoFechamento(r({ entradas: 100, saidas: 100 }), "março", brl)).toBe(
      "Março fechou empatado: entrou o mesmo que saiu.",
    );
    expect(fraseDoFechamento(r({}), "novembro", brl)).toBeNull();
    expect(fraseDoFechamento(null, "novembro", brl)).toBeNull();
  });
});
