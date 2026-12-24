import { describe, expect, it } from "vitest";
import { revisaoDaSemana, rotuloDaSemana, semanaDaRevisao } from "../revisao";

// Horários de Brasília (UTC-3). 20/12/2026 é um domingo.
const em = (dataHora) => new Date(`${dataHora}-03:00`);

const SEMANA = { inicio: "2026-12-13", fim: "2026-12-20", antes: "2026-11-15" };
const mercado = { nome: "Mercado", grupo: "essencial" };
const lazer = { nome: "Lazer", grupo: "discricionario" };
const l = (data, tipo, valor, categoria_id = null, categorias = null) => ({
  data,
  tipo,
  valor,
  categoria_id,
  categorias,
});

describe("qual semana a revisão mostra", () => {
  it("domingo 14h59: ainda a revisão da semana de 6 a 12", () => {
    expect(semanaDaRevisao(em("2026-12-20T14:59"))).toEqual({
      inicio: "2026-12-06",
      fim: "2026-12-13",
      antes: "2026-11-08",
    });
  });

  it("domingo 15h: fica pronta a revisão da semana de 13 a 19", () => {
    expect(semanaDaRevisao(em("2026-12-20T15:00"))).toEqual(SEMANA);
  });

  it("no meio da semana, continua a da semana que fechou no domingo", () => {
    expect(semanaDaRevisao(em("2026-12-23T10:00")).inicio).toBe("2026-12-13");
  });

  it("rótulo com um mês ou com dois", () => {
    expect(rotuloDaSemana(SEMANA)).toBe("13 a 19 de dezembro");
    expect(rotuloDaSemana({ inicio: "2026-11-29", fim: "2026-12-06" })).toBe(
      "29 de novembro a 5 de dezembro",
    );
  });
});

describe("o que entrou e saiu na semana", () => {
  it("soma só os dias da semana, com as regras do resto do app", () => {
    const r = revisaoDaSemana(
      [
        l("2026-12-12", "saida", 999, 1, mercado), // sábado anterior: fora
        l("2026-12-13", "entrada", 3000),
        l("2026-12-15", "saida", 200, 1, mercado),
        l("2026-12-16", "aporte", 500), // investir não é gasto
        l("2026-12-17", "transferencia", 700), // só muda o dinheiro de lugar
        l("2026-12-19", "saida", 50, 2, lazer),
        l("2026-12-20", "saida", 999, 1, mercado), // domingo seguinte: fora
      ],
      SEMANA,
      "2026-01-01",
    );
    expect(r).toMatchObject({
      entradas: 3000,
      saidas: 250,
      investiu: 500,
      quantidade: 5,
    });
  });
});

describe("a categoria que mais mudou", () => {
  it("compara com a média das 4 semanas anteriores", () => {
    const r = revisaoDaSemana(
      [
        // antes: Mercado 400 por semana (1600 em 4), Lazer 100 em 4 semanas
        l("2026-11-16", "saida", 400, 1, mercado),
        l("2026-11-23", "saida", 400, 1, mercado),
        l("2026-11-30", "saida", 400, 1, mercado),
        l("2026-12-07", "saida", 400, 1, mercado),
        l("2026-12-01", "saida", 100, 2, lazer),
        // semana: Mercado 380 (−20), Lazer 225 (+200)
        l("2026-12-14", "saida", 380, 1, mercado),
        l("2026-12-18", "saida", 225, 2, lazer),
      ],
      SEMANA,
      "2026-01-01",
    );
    expect(r.semanas).toBe(4);
    expect(r.categoria).toEqual({
      nome: "Lazer",
      gasto: 225,
      media: 25,
      diferenca: 200,
    });
  });

  it("categoria que sumiu na semana também conta (a menos)", () => {
    const r = revisaoDaSemana(
      [
        l("2026-11-20", "saida", 800, 1, mercado),
        l("2026-12-02", "saida", 800, 1, mercado),
      ],
      SEMANA,
      "2026-01-01",
    );
    expect(r.categoria).toMatchObject({ nome: "Mercado", gasto: 0, diferenca: -400 });
  });

  it("quem começou há 2 semanas compara com 2, não com 4", () => {
    const r = revisaoDaSemana(
      [
        l("2026-11-30", "saida", 300, 1, mercado),
        l("2026-12-07", "saida", 300, 1, mercado),
        l("2026-12-14", "saida", 300, 1, mercado),
      ],
      SEMANA,
      "2026-11-30",
    );
    expect(r.semanas).toBe(2);
    expect(r.categoria).toBeNull(); // 300 contra a média de 300: nada mudou
  });

  it("sem semanas anteriores, não compara", () => {
    const r = revisaoDaSemana(
      [l("2026-12-14", "saida", 300, 1, mercado)],
      SEMANA,
      "2026-12-14",
    );
    expect(r.semanas).toBe(0);
    expect(r.categoria).toBeNull();
  });

  it("sem a data do primeiro lançamento, usa o mais antigo lido", () => {
    const r = revisaoDaSemana(
      [
        l("2026-12-08", "saida", 100, 1, mercado),
        l("2026-12-14", "saida", 300, 1, mercado),
      ],
      SEMANA,
      undefined,
    );
    expect(r.semanas).toBe(1);
    expect(r.categoria).toMatchObject({ media: 100, diferenca: 200 });
  });

  it("gasto fixo (pago uma vez por mês) não entra na comparação, mas entra no total", () => {
    const aluguel = { nome: "Aluguel", grupo: "fixo" };
    const r = revisaoDaSemana(
      [
        l("2026-12-02", "saida", 1800, 5, aluguel), // semana anterior
        l("2026-12-14", "saida", 300, 1, mercado),
        l("2026-12-07", "saida", 280, 1, mercado),
      ],
      SEMANA,
      "2026-01-01",
    );
    expect(r.categoria).toMatchObject({ nome: "Mercado", diferenca: 230 });
    expect(r.saidas).toBe(300);
  });

  it("investimento antigo (saída do grupo Investimento) não é gasto de categoria", () => {
    const r = revisaoDaSemana(
      [l("2026-12-14", "saida", 5000, 9, { nome: "Tesouro", grupo: "investimento" })],
      SEMANA,
      "2026-01-01",
    );
    expect(r.categoria).toBeNull();
    expect(r).toMatchObject({ saidas: 0, investiu: 5000 });
  });
});
