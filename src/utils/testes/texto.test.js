import { describe, expect, it } from "vitest";
import {
  juntarNomes,
  maiuscula,
  nomeDaSessao,
  nomeDoPerfil,
  normalizar,
  plural,
  primeiroNome,
  semAcento,
} from "../texto";

describe("juntarNomes", () => {
  it("vírgulas e um 'e' antes do último", () => {
    expect(juntarNomes([])).toBe("");
    expect(juntarNomes(["Ana"])).toBe("Ana");
    expect(juntarNomes(["Ana", "Bia"])).toBe("Ana e Bia");
    expect(juntarNomes(["Ana", "Bia", "Caio"])).toBe("Ana, Bia e Caio");
  });
});

describe("plural e maiúscula", () => {
  it("singular só com 1 (zero vai no plural)", () => {
    expect(plural(1, "compra", "compras")).toBe("1 compra");
    expect(plural(0, "compra", "compras")).toBe("0 compras");
    expect(plural(3, "compra", "compras")).toBe("3 compras");
  });

  it("maiuscula só mexe na primeira letra", () => {
    expect(maiuscula("dezembro de 2026")).toBe("Dezembro de 2026");
    expect(maiuscula("")).toBe("");
  });
});

describe("nomes", () => {
  it("o da sessão vem do cadastro do login, sem espaços nas pontas", () => {
    const session = { user: { user_metadata: { Complete_Name: "  Ana Souza " } } };
    expect(nomeDaSessao(session)).toBe("Ana Souza");
    expect(nomeDaSessao(null)).toBe("");
  });

  it("primeiroNome ignora espaços repetidos", () => {
    expect(primeiroNome("Ana  Maria Souza")).toBe("Ana");
  });

  it("o do perfil vale mais que o do cadastro", () => {
    const usuario = { user_metadata: { Complete_Name: "Ana do cadastro" } };
    expect(nomeDoPerfil({ nome: "Ana do perfil" }, usuario)).toBe("Ana do perfil");
    expect(nomeDoPerfil(null, usuario)).toBe("Ana do cadastro");
    expect(nomeDoPerfil(null, null)).toBe("");
  });
});

describe("comparar sem acento", () => {
  it("semAcento tira acento e maiúscula", () => {
    expect(semAcento("Água Fria")).toBe("agua fria");
    expect(semAcento(null)).toBe("");
  });

  it("normalizar também junta os espaços", () => {
    expect(normalizar("  Luz e  Água ")).toBe(normalizar("luz e agua"));
  });
});
