import { afterEach, describe, expect, it, vi } from "vitest";
import { mensagemDoErro, quandoErroInesperado } from "../erros";

afterEach(() => {
  vi.unstubAllGlobals();
  quandoErroInesperado(null);
});

describe("mensagemDoErro", () => {
  it("sem internet: diz o que aconteceu e o que fazer", () => {
    expect(mensagemDoErro(new TypeError("Failed to fetch"))).toBe(
      "Não foi possível salvar. Sem conexão com a internet: confira a rede e tente de novo.",
    );
    vi.stubGlobal("navigator", { onLine: false });
    expect(mensagemDoErro({ code: "42501" }, "excluir")).toMatch(
      /^Não foi possível excluir\. Sem conexão/,
    );
  });

  it("sessão vencida e falta de permissão", () => {
    expect(mensagemDoErro({ message: "JWT expired", code: "PGRST301" })).toMatch(
      /sessão terminou/,
    );
    expect(mensagemDoErro({ code: "42501" }, "desativar")).toBe(
      "Não foi possível desativar. Você não tem permissão para mudar isso neste espaço.",
    );
  });

  it("mensagens da tela valem antes das gerais", () => {
    expect(
      mensagemDoErro({ code: "23505" }, "salvar", {
        23505: "Já existe um cartão com esse nome.",
      }),
    ).toBe("Já existe um cartão com esse nome.");
    expect(mensagemDoErro({ code: "23505" })).toBe(
      "Não foi possível salvar. Já existe um item com esse nome.",
    );
  });

  it("mensagem do banco (P0001) passa como veio", () => {
    expect(mensagemDoErro({ code: "P0001", message: "A meta já terminou." })).toBe(
      "A meta já terminou.",
    );
  });

  it("o resto diz o que fazer, sem ficar só no 'tente novamente'", () => {
    expect(mensagemDoErro(new Error("x"), "excluir")).toMatch(
      /^Não foi possível excluir\. O servidor não respondeu como esperado: tente de novo em alguns instantes e, se continuar, recarregue a página\.$/,
    );
  });

  it("só o erro que nenhuma regra reconhece vai para o registro de erros", () => {
    const ouvir = vi.fn();
    quandoErroInesperado(ouvir);
    mensagemDoErro(new TypeError("Failed to fetch"));
    mensagemDoErro({ code: "23505" });
    mensagemDoErro({ code: "P0001", message: "A meta já terminou." });
    expect(ouvir).not.toHaveBeenCalled();

    const estranho = { code: "XX000", message: "algo estranho" };
    mensagemDoErro(estranho, "excluir");
    expect(ouvir).toHaveBeenCalledWith(estranho, "excluir");

    // A tela monta a mensagem a cada desenho: o mesmo erro avisa uma vez só
    mensagemDoErro(estranho, "excluir");
    mensagemDoErro({ ...estranho }, "excluir");
    expect(ouvir).toHaveBeenCalledTimes(2);
  });

  it("se o registro falhar, a mensagem sai igual", () => {
    quandoErroInesperado(() => {
      throw new Error("registro quebrou");
    });
    expect(mensagemDoErro(new Error("x"))).toMatch(/O servidor não respondeu como esperado/);
  });
});
