import { describe, expect, it } from "vitest";
import {
  CLASSES_DE_NOVA_SAIDA,
  CLASSES_DE_SAIDA,
  CLASSIFICACOES,
  camposDaClassificacao,
  classificacaoDe,
  tituloDe,
} from "../categorias";

describe("classificação das categorias", () => {
  it("ida e volta entre a tela e o banco", () => {
    for (const c of CLASSIFICACOES) {
      expect(classificacaoDe(camposDaClassificacao(c.valor))).toBe(c.valor);
    }
  });

  it("supérfluo é o grupo discricionario; sem grupo é 'a classificar'", () => {
    expect(camposDaClassificacao("discricionario")).toEqual({ tipo: "saida", grupo: "discricionario" });
    expect(classificacaoDe({ tipo: "saida", grupo: null })).toBe("a_classificar");
    expect(classificacaoDe({ tipo: "entrada", grupo: "fixo" })).toBe("entrada");
  });

  it("títulos no plural, como no Orçamento", () => {
    expect(tituloDe("fixo")).toBe("Fixos");
    expect(tituloDe("essencial")).toBe("Essenciais");
    expect(tituloDe("discricionario")).toBe("Supérfluos");
    expect(tituloDe("a_classificar")).toBe("A classificar");
  });

  it("ao criar no meio de uma transação não há 'a classificar'", () => {
    expect(CLASSES_DE_SAIDA.every((c) => c.tipo === "saida")).toBe(true);
    expect(CLASSES_DE_NOVA_SAIDA.map((c) => c.valor)).not.toContain("a_classificar");
    expect(CLASSES_DE_NOVA_SAIDA).toHaveLength(CLASSES_DE_SAIDA.length - 1);
  });
});
