import { describe, expect, it } from "vitest";
import { nomeDoMembro, nomesDosMembros } from "../membros";

const membros = [
  { id: "a", nome: "Ana Souza", eu: true },
  { id: "b", nome: "Bia Lima" },
  { id: "c", nome: "Bia Costa" },
  { id: "d", nome: "  " },
];

describe("nomesDosMembros", () => {
  it("primeiro nome, ou o inteiro quando dois começam igual", () => {
    const nomes = nomesDosMembros(membros);
    expect(nomes.get("a")).toEqual({ nome: "Ana", eu: true });
    expect(nomes.get("b").nome).toBe("Bia Lima");
    expect(nomes.get("c").nome).toBe("Bia Costa");
    expect(nomes.get("d").nome).toBe("Sem nome");
  });
});

describe("nomeDoMembro", () => {
  const nomes = nomesDosMembros(membros);

  it("'Você' para quem está vendo", () => {
    expect(nomeDoMembro(nomes, "a")).toBe("Você");
    expect(nomeDoMembro(nomes, "b")).toBe("Bia Lima");
  });

  it("quem saiu da Família ganha o texto pedido", () => {
    expect(nomeDoMembro(nomes, "zz")).toBe("Quem saiu");
    expect(nomeDoMembro(nomes, "zz", "Alguém que saiu")).toBe("Alguém que saiu");
  });
});
