import { afterEach, describe, expect, it, vi } from "vitest";
import { EVENTOS, avisarEvento, ouvirEvento } from "../eventos";

afterEach(() => vi.unstubAllGlobals());

describe("eventos", () => {
  it("quem escuta recebe o aviso com o detalhe, até parar de escutar", () => {
    vi.stubGlobal("window", new EventTarget());
    const recebidos = [];
    const parar = ouvirEvento(EVENTOS.espacoAtivo, (e) => recebidos.push(e.detail));

    avisarEvento(EVENTOS.espacoAtivo, "espaco-1");
    avisarEvento(EVENTOS.familiaMudou); // outro evento: não chega
    parar();
    avisarEvento(EVENTOS.espacoAtivo, "espaco-2");

    expect(recebidos).toEqual(["espaco-1"]);
  });

  it("cada evento tem um nome próprio", () => {
    const nomes = Object.values(EVENTOS);
    expect(new Set(nomes).size).toBe(nomes.length);
  });
});
