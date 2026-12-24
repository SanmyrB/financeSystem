import { describe, expect, it } from "vitest";
import {
  BARRO_POR_NINHO,
  etapaDoNinho,
  lerNinho,
  registrarOlhada,
} from "../ninho";
import { momento } from "../datas";

// Horários de Brasília (UTC-3). 13/12/2026 é um domingo.
const em = (dataHora) => new Date(`${dataHora}-03:00`);

// Aplica as olhadas em ordem, como se a pessoa abrisse o Início em cada uma
function olhar(...momentos) {
  return momentos.reduce(
    (salvo, quando) => registrarOlhada(salvo, em(quando)).ninho,
    undefined,
  );
}

describe("a semana vai de domingo às 15h ao domingo seguinte às 15h", () => {
  it("domingo 14h59 ainda é a semana anterior", () => {
    expect(momento(em("2026-12-13T14:59"))).toEqual({
      dia: "2026-12-13",
      semana: "2026-12-06",
    });
  });

  it("domingo 15h começa a semana nova", () => {
    expect(momento(em("2026-12-13T15:00")).semana).toBe("2026-12-13");
  });

  it("o dia é o de Brasília, não o do UTC", () => {
    // 23h de domingo em Brasília já é segunda no UTC
    expect(momento(em("2026-12-13T23:30"))).toEqual({
      dia: "2026-12-13",
      semana: "2026-12-13",
    });
  });

  it("sábado à noite ainda é a semana do domingo anterior", () => {
    expect(momento(em("2026-12-19T23:00")).semana).toBe("2026-12-13");
  });
});

describe("olhadas", () => {
  it("a primeira olhada já é uma bolinha de barro", () => {
    const { ninho, mudou } = registrarOlhada(undefined, em("2026-12-14T09:00"));
    expect(mudou).toBe(true);
    expect(ninho).toMatchObject({
      semana: "2026-12-13",
      dias: ["2026-12-14"],
      barro: 1,
      seguidas: 0,
      semanas: 0,
    });
  });

  it("abrir de novo no mesmo dia não muda nada (nem grava)", () => {
    const salvo = olhar("2026-12-14T09:00");
    const { ninho, mudou } = registrarOlhada(salvo, em("2026-12-14T22:00"));
    expect(mudou).toBe(false);
    expect(ninho.barro).toBe(1);
  });

  it("3 vezes no mesmo dia não contam a semana", () => {
    const ninho = olhar(
      "2026-12-14T09:00",
      "2026-12-14T12:00",
      "2026-12-14T20:00",
    );
    expect(ninho.dias).toEqual(["2026-12-14"]);
    expect(ninho.semanas).toBe(0);
  });

  it("3 dias diferentes contam a semana e começam a sequência", () => {
    const ninho = olhar(
      "2026-12-14T09:00",
      "2026-12-16T09:00",
      "2026-12-19T09:00",
    );
    expect(ninho).toMatchObject({ barro: 3, semanas: 1, seguidas: 1 });
  });

  it("o 4º dia da semana dá barro, mas não conta a semana duas vezes", () => {
    const ninho = olhar(
      "2026-12-14T09:00",
      "2026-12-15T09:00",
      "2026-12-16T09:00",
      "2026-12-17T09:00",
    );
    expect(ninho).toMatchObject({ barro: 4, semanas: 1, seguidas: 1 });
  });

  it("duas semanas contadas, uma atrás da outra: 2 seguidas", () => {
    const ninho = olhar(
      "2026-12-14T09:00",
      "2026-12-15T09:00",
      "2026-12-16T09:00",
      "2026-12-21T09:00",
      "2026-12-22T09:00",
      "2026-12-23T09:00",
    );
    expect(ninho).toMatchObject({ barro: 6, semanas: 2, seguidas: 2 });
  });

  it("semana com menos de 3 dias zera a sequência, mas o barro fica", () => {
    const ninho = olhar(
      "2026-12-14T09:00",
      "2026-12-15T09:00",
      "2026-12-16T09:00",
      "2026-12-21T09:00", // só 1 dia nesta semana
      "2026-12-28T09:00",
    );
    expect(ninho).toMatchObject({ barro: 5, semanas: 1, seguidas: 0 });
    expect(ninho.dias).toEqual(["2026-12-28"]);
  });

  it("pular uma semana inteira zera a sequência", () => {
    const ninho = olhar(
      "2026-12-14T09:00",
      "2026-12-15T09:00",
      "2026-12-16T09:00",
      "2026-12-28T09:00",
    );
    expect(ninho).toMatchObject({ barro: 4, semanas: 1, seguidas: 0 });
  });

  it("a sequência vale até domingo às 15h", () => {
    // Semana contada; a seguinte começa no domingo 20, 15h
    const salvo = olhar(
      "2026-12-14T09:00",
      "2026-12-15T09:00",
      "2026-12-16T09:00",
    );
    const antes = registrarOlhada(salvo, em("2026-12-20T14:00")).ninho;
    expect(antes).toMatchObject({ semana: "2026-12-13", seguidas: 1 });
    const depois = registrarOlhada(salvo, em("2026-12-20T16:00")).ninho;
    expect(depois).toMatchObject({ semana: "2026-12-20", seguidas: 1 });
  });

  it("domingo antes e depois das 15h: conta nas duas semanas, mas é uma bolinha só", () => {
    const salvo = olhar("2026-12-20T10:00");
    const { ninho, mudou } = registrarOlhada(salvo, em("2026-12-20T16:00"));
    expect(mudou).toBe(true);
    expect(ninho).toMatchObject({
      semana: "2026-12-20",
      dias: ["2026-12-20"],
      barro: 1,
    });
  });
});

describe("o que vem do cadastro é conferido", () => {
  it("nada salvo, ou algo sem forma de ninho: começa do zero", () => {
    expect(lerNinho(undefined)).toBeNull();
    expect(lerNinho("muito barro")).toBeNull();
    expect(lerNinho({ barro: 999 })).toBeNull();
    expect(registrarOlhada("lixo", em("2026-12-14T09:00")).ninho.barro).toBe(1);
  });

  it("campos estranhos viram zero, e dias repetidos ou inválidos saem", () => {
    expect(
      lerNinho({
        semana: "2026-12-13",
        dias: ["2026-12-14", "2026-12-14", "ontem", null],
        barro: -5,
        seguidas: "10",
        semanas: 2.5,
      }),
    ).toEqual({
      v: 1,
      semana: "2026-12-13",
      dias: ["2026-12-14"],
      ultimo: null,
      barro: 0,
      seguidas: 0,
      semanas: 0,
    });
  });
});

describe("etapa do desenho", () => {
  it.each([
    [0, "galho", 0, 0],
    [2, "galho", 0, 2],
    [3, "base", 0, 3],
    [12, "base", 0, 12],
    [13, "paredes", 0, 13],
    [BARRO_POR_NINHO - 1, "paredes", 0, BARRO_POR_NINHO - 1],
    [BARRO_POR_NINHO, "pronto", 1, BARRO_POR_NINHO],
    [BARRO_POR_NINHO + 1, "galho", 1, 1],
    [BARRO_POR_NINHO * 2 + 5, "base", 2, 5],
  ])("%i bolinhas: %s", (barro, etapa, prontos, bolinhas) => {
    expect(etapaDoNinho(barro)).toEqual({ etapa, prontos, bolinhas });
  });
});
