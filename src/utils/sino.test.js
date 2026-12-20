import { describe, expect, it } from "vitest";
import {
  detalheDaDivisao,
  detalheDaExclusao,
  frase,
  mudancas,
  naoLidos,
  quando,
  textoDoNumero,
} from "./sino";

const brl = (v) => `R$ ${v.toFixed(2).replace(".", ",")}`;

describe("frase", () => {
  it("mensagem, exclusão, compra e edição", () => {
    expect(frase({ tipo: "mensagem", titulo: "Novidade" })).toBe("Novidade");
    expect(frase({ tipo: "excluiu", quem: "Ana", titulo: "Feira", detalhes: {} })).toBe("Ana excluiu Feira");
    expect(frase({ tipo: "excluiu", quem: "Ana", titulo: "TV", detalhes: { compra: 9 } })).toBe("Ana excluiu a compra TV");
    expect(frase({ tipo: "editou", quem: "Ana", titulo: "Feira" })).toBe("Ana editou Feira");
    expect(frase({ tipo: "compartilhamento", quem: "Ana", titulo: "Gastos da casa", detalhes: { categoria: "Mercado", acao: "comecou" } })).toBe(
      "Ana começou a dividir Mercado com você",
    );
    expect(frase({ tipo: "compartilhamento", quem: "Ana", titulo: "Gastos da casa", detalhes: { categoria: "Mercado", acao: "parou" } })).toBe(
      "Ana parou de dividir Mercado com você",
    );
    expect(frase({ tipo: "divisao", quem: "Ana", titulo: "Divisão dos gastos da casa" })).toBe(
      "Ana propôs uma divisão nova dos gastos da casa",
    );
  });
});

describe("detalheDaDivisao", () => {
  it("no casal, mostra as duas partes; com mais gente, só a sua", () => {
    const desde = "2027-01-01";
    expect(detalheDaDivisao({ quem: "Ana", detalhes: { sua_parte: 40, pessoas: 2, valido_desde: desde } })).toBe(
      "Sua parte: 40% (60% para Ana), a partir de janeiro de 2027.",
    );
    expect(detalheDaDivisao({ quem: "Ana", detalhes: { sua_parte: 20, pessoas: 3, valido_desde: desde } })).toBe(
      "Sua parte: 20%, a partir de janeiro de 2027.",
    );
    expect(detalheDaDivisao({ quem: "Ana", detalhes: {} })).toBe("Sua parte: 0%.");
  });
});

describe("detalheDaExclusao", () => {
  it("lançamento e compra parcelada", () => {
    expect(detalheDaExclusao({ detalhes: { valor: 90, data: "2026-12-10" } }, brl)).toBe("R$ 90,00, de 10/12/2026");
    expect(detalheDaExclusao({ detalhes: { valor: 3000, compra: 9, parcelas: 3 } }, brl)).toBe("3 parcelas, R$ 3000,00");
    expect(detalheDaExclusao({ detalhes: { valor: 10, compra: 9, parcelas: 1 } }, brl)).toBe("1 parcela, R$ 10,00");
  });
});

describe("mudancas", () => {
  it("lista só o que mudou, com os nomes de cada campo", () => {
    const m = mudancas(
      {
        detalhes: {
          valor: [85, 90],
          descricao: ["Feira", "Feira do sábado"],
          categoria: ["Mercado", null],
          forma: ["debito", "pix"],
          data: ["2026-12-10", "2026-12-12"],
        },
      },
      brl,
    );
    expect(m).toEqual([
      { campo: "Descrição", antes: "Feira", depois: "Feira do sábado" },
      { campo: "Valor", antes: "R$ 85,00", depois: "R$ 90,00" },
      { campo: "Data", antes: "10/12/2026", depois: "12/12/2026" },
      { campo: "Categoria", antes: "Mercado", depois: "sem categoria" },
      { campo: "Forma de pagamento", antes: "Débito", depois: "Pix" },
    ]);
    expect(mudancas({ detalhes: {} }, brl)).toEqual([]);
  });
});

describe("números e datas", () => {
  it("conta os não lidos e limita o número do sino", () => {
    expect(naoLidos([{ lido: false }, { lido: true }, { lido: false }])).toBe(2);
    expect(naoLidos(null)).toBe(0);
    expect(textoDoNumero(3)).toBe("3");
    expect(textoDoNumero(12)).toBe("9+");
  });
  it("quando", () => {
    const agora = new Date(2026, 11, 17, 15, 0).getTime();
    expect(quando(new Date(2026, 11, 17, 14, 30).toISOString(), agora)).toBe("agora há pouco");
    expect(quando(new Date(2026, 11, 17, 8, 0).toISOString(), agora)).toBe("hoje");
    expect(quando(new Date(2026, 11, 16, 23, 0).toISOString(), agora)).toBe("ontem");
    expect(quando(new Date(2026, 11, 12, 9, 0).toISOString(), agora)).toBe("há 5 dias");
  });
});
