import { describe, expect, it } from "vitest";
import {
  inicioDaLeitura,
  paraFaturasSeguintes,
  mesQueConta,
  separarPorMes,
  ultimaData,
} from "../competencia";
import { nomeDoMes } from "../datas";

// Fecha dia 5 e vence dia 12 (vence no mesmo mês em que fecha)
const ROXO = { id: 1, dia_fechamento: 5, dia_vencimento: 12 };
// Fecha dia 28 e vence dia 5 (vence no mês seguinte ao fechamento)
const AZUL = { id: 2, dia_fechamento: 28, dia_vencimento: 5 };
// Sem os dias cadastrados
const SEM_DIAS = { id: 3, dia_fechamento: null, dia_vencimento: null };
const CARTOES = [ROXO, AZUL, SEM_DIAS];
const porId = new Map(CARTOES.map((c) => [c.id, c]));

let n = 1;
const credito = (data, valor, cartao_id = 1) => ({
  id: n++,
  data,
  valor,
  tipo: "saida",
  forma_pagamento: "credito",
  cartao_id,
});
const debito = (data, valor, tipo = "saida") => ({
  id: n++,
  data,
  valor,
  tipo,
  forma_pagamento: "debito",
  cartao_id: null,
});

describe("mesQueConta", () => {
  it("débito, entrada e o resto contam pela data", () => {
    expect(mesQueConta(debito("2026-12-20", 10), porId)).toBe("2026-12");
    expect(mesQueConta(debito("2026-12-31", 10, "entrada"), porId)).toBe("2026-12");
  });

  it("crédito conta no mês do vencimento da fatura", () => {
    // Antes do fechamento: fatura de dezembro
    expect(mesQueConta(credito("2026-12-04", 10), porId)).toBe("2026-12");
    // No dia do fechamento ou depois: fatura de janeiro
    expect(mesQueConta(credito("2026-12-05", 10), porId)).toBe("2027-01");
    expect(mesQueConta(credito("2026-12-20", 10), porId)).toBe("2027-01");
  });

  it("cartão que fecha no fim do mês: a compra pode contar 2 meses depois", () => {
    expect(mesQueConta(credito("2026-11-27", 10, 2), porId)).toBe("2026-12");
    expect(mesQueConta(credito("2026-11-29", 10, 2), porId)).toBe("2027-01");
  });

  it("cartão sem os dias, ou que não está na lista, conta pela data", () => {
    expect(mesQueConta(credito("2026-12-20", 10, 3), porId)).toBe("2026-12");
    expect(mesQueConta(credito("2026-12-20", 10, 99), porId)).toBe("2026-12");
  });
});

describe("inicioDaLeitura", () => {
  it("começa 2 meses antes, virando o ano", () => {
    expect(inicioDaLeitura("2027-01-01")).toBe("2026-11-01");
    expect(inicioDaLeitura("2026-12-01")).toBe("2026-10-01");
    expect(inicioDaLeitura("2026-03-01")).toBe("2026-01-01");
  });
});

describe("separarPorMes", () => {
  // O exemplo da conversa: a fatura que vence em 12/01 tem R$ 800, e as
  // compras com data em janeiro somam R$ 400
  const linhas = [
    credito("2026-12-15", 300), // dezembro, fatura de janeiro
    credito("2026-12-20", 100), // dezembro, fatura de janeiro
    credito("2027-01-02", 400), // janeiro, fatura de janeiro
    credito("2027-01-10", 50), // janeiro, fatura de fevereiro
    debito("2027-01-08", 70), // janeiro
    debito("2026-12-28", 30), // dezembro
  ];
  const { lista, porData } = separarPorMes(
    linhas,
    CARTOES,
    "2027-01-01",
    "2027-02-01",
  );
  const soma = (xs) => xs.reduce((s, x) => s + x.valor, 0);

  it("lista: o que conta em janeiro, com as compras no crédito da fatura de janeiro", () => {
    expect(soma(lista.filter((x) => x.forma_pagamento === "credito"))).toBe(800);
    expect(lista.map((x) => x.data)).toEqual([
      "2026-12-15",
      "2026-12-20",
      "2027-01-02",
      "2027-01-08",
    ]);
  });

  it("porData: o que tem data em janeiro, inclusive o que vai para a fatura de fevereiro", () => {
    // Na ordem em que foram lidos
    expect(porData.map((x) => [x.data, x.mes])).toEqual([
      ["2027-01-02", "2027-01"],
      ["2027-01-10", "2027-02"],
      ["2027-01-08", "2027-01"],
    ]);
  });

  it("cada lançamento ganha o dia e o mês em que conta, sem mudar o original", () => {
    expect(lista[0]).toMatchObject({ dataQueConta: "2027-01-12", mes: "2027-01" });
    expect(lista[3]).toMatchObject({ dataQueConta: "2027-01-08", mes: "2027-01" });
    expect(linhas[0].mes).toBeUndefined();
  });

  it("período de vários meses (histórico do Orçamento)", () => {
    const r = separarPorMes(linhas, CARTOES, "2026-12-01", "2027-02-01");
    expect(r.lista).toHaveLength(5); // só a de 10/01 fica para fevereiro
  });
});

describe("ultimaData", () => {
  it("sem compra no crédito, é a data mais nova", () => {
    expect(ultimaData("2026-12-20", [], CARTOES)).toBe("2026-12-20");
  });

  it("compra no crédito que vence depois leva o limite para o vencimento", () => {
    expect(
      ultimaData("2026-12-20", [credito("2026-12-20", 10)], CARTOES),
    ).toBe("2027-01-12");
  });

  it("sem nenhum lançamento, fica undefined", () => {
    expect(ultimaData(undefined, [], CARTOES)).toBeUndefined();
  });
});

describe("paraFaturasSeguintes", () => {
  it("soma as compras do mês que contam depois e aponta o primeiro mês", () => {
    const { porData } = separarPorMes(
      [
        credito("2027-01-10", 50), // fatura de fevereiro
        credito("2027-01-30", 25, 2), // fecha 28/02, vence 05/03
        debito("2027-01-08", 70),
      ],
      CARTOES,
      "2027-01-01",
      "2027-02-01",
    );
    expect(paraFaturasSeguintes(porData, "2027-02-01")).toEqual({
      quantidade: 2,
      total: 75,
      mes: "2027-02",
      variosMeses: true,
    });
  });

  it("nada para depois: null", () => {
    expect(paraFaturasSeguintes([], "2027-02-01")).toBeNull();
  });
});

describe("nomeDoMes", () => {
  it("nome por extenso ou curto", () => {
    expect(nomeDoMes("2027-01")).toBe("janeiro");
    expect(nomeDoMes("2027-01", true)).toMatch(/^jan/);
  });
});
