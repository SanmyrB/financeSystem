import { describe, expect, it } from "vitest";
import {
  detalheDaDivisao,
  frase,
  naoLidos,
  quando,
  textoDoNumero,
} from "../sino";

describe("frase", () => {
  it("mensagem, categoria dividida e proposta; o resto mostra o título", () => {
    expect(frase({ tipo: "mensagem", titulo: "Novidade" })).toBe("Novidade");
    expect(frase({ tipo: "excluiu", quem: "Ana", titulo: "Feira", detalhes: {} })).toBe("Feira");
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
