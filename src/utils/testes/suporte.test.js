import { describe, expect, it } from "vitest";
import { CONTROLADOR } from "../legal";
import { SUPORTE, detalhesDoRelato, linkDoEmail, nomeDaPagina } from "../suporte";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
// 16/12/2026, 15:42 em Brasília
const AGORA = new Date("2026-12-16T18:42:00Z");

describe("nomeDaPagina", () => {
  it("dá o nome da aba como está no menu", () => {
    expect(nomeDaPagina("/home/inicio")).toBe("Início");
    expect(nomeDaPagina("/home/transa%C3%A7%C3%B5es")).toBe("Transações");
    expect(nomeDaPagina("/home/or%C3%A7amento")).toBe("Orçamento");
    expect(nomeDaPagina("/home/investimentos")).toBe("Metas e investimentos");
    expect(nomeDaPagina("/home/configuracoes")).toBe("Configurações");
    expect(nomeDaPagina("/convite/k9Xq2LmZp8RtVw4Yb7Nc")).toBe("Convite da Família");
    expect(nomeDaPagina("/primeiro-acesso")).toBe("Configuração inicial");
    expect(nomeDaPagina("/outra")).toBe("/outra");
  });
});

describe("detalhesDoRelato", () => {
  it("página, data de Brasília, versão e navegador", () => {
    expect(
      detalhesDoRelato({
        pathname: "/home/carteira",
        agora: AGORA,
        userAgent: CHROME,
        versao: "abc1234",
      }),
    ).toBe(
      [
        "Página: Carteira (/home/carteira)",
        "Data: 16/12/2026, 15:42",
        "Versão do app: abc1234",
        "Navegador: Chrome 131 no Windows",
      ].join("\n"),
    );
  });

  it("com o número do último erro registrado", () => {
    const texto = detalhesDoRelato({
      pathname: "/home/inicio",
      agora: AGORA,
      userAgent: CHROME,
      versao: "abc1234",
      ultimoErro: { codigo: 123, em: new Date("2026-12-16T18:40:00Z") },
    });
    expect(texto.split("\n").at(-1)).toBe("Último erro registrado: #123 (às 15:40)");
  });

  it("o código do convite não vai", () => {
    const texto = detalhesDoRelato({
      pathname: "/convite/k9Xq2LmZp8RtVw4Yb7Nc",
      agora: AGORA,
      userAgent: CHROME,
    });
    expect(texto).not.toMatch(/k9Xq2/);
  });
});

describe("linkDoEmail", () => {
  it("vai para o e-mail de contato, com assunto e corpo prontos", () => {
    const link = linkDoEmail({
      pathname: "/home/carteira",
      detalhes: "Página: Carteira (/home/carteira)\nVersão do app: abc1234",
    });
    // o Gmail do A Par, e não o contato da Política (CONTROLADOR)
    expect(SUPORTE.email).toBe("a.par.financas@gmail.com");
    expect(SUPORTE.email).not.toBe(CONTROLADOR.email);
    expect(link.startsWith(`mailto:${SUPORTE.email}?subject=`)).toBe(true);

    const params = new URLSearchParams(link.split("?")[1]);
    expect(params.get("subject")).toBe("A Par: problema em Carteira");
    const corpo = params.get("body");
    expect(corpo.startsWith("O que aconteceu:\r\n")).toBe(true);
    expect(corpo).toMatch(/O que você esperava que acontecesse:/);
    expect(corpo.endsWith("---\r\nPágina: Carteira (/home/carteira)\r\nVersão do app: abc1234")).toBe(true);
    expect(corpo).not.toMatch(/[^\r]\n/);
  });
});
