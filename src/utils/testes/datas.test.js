import { describe, expect, it } from "vitest";
import {
  dataBR,
  diaEmBrasilia,
  diaMes,
  diasEntre,
  diasNoMes,
  hojeISO,
  janelaHistorico,
  mesAno,
  mesDeHoje,
  mesParaData,
  mesPorExtenso,
  mesesEntre,
  momento,
  nomeDoMes,
  nomeMes,
  periodoDoMes,
  somarDias,
  somarMes,
  somarMeses,
} from "../datas";

describe("hoje", () => {
  it("usa o dia do relógio do computador, com zeros à esquerda", () => {
    const d = new Date(2026, 0, 5, 23, 59);
    expect(hojeISO(d)).toBe("2026-01-05");
    expect(mesDeHoje(d)).toBe("2026-01");
  });
});

describe("contas com meses e dias", () => {
  it("diasNoMes conhece fevereiro bissexto", () => {
    expect(diasNoMes(2026, 2)).toBe(28);
    expect(diasNoMes(2028, 2)).toBe(29);
    expect(diasNoMes(2026, 12)).toBe(31);
  });

  it("somarMes atravessa o ano para frente e para trás", () => {
    expect(somarMes(2026, 11, 3)).toEqual({ ano: 2027, mes: 2 });
    expect(somarMes(2026, 1, -1)).toEqual({ ano: 2025, mes: 12 });
    expect(somarMes(2026, 1, -13)).toEqual({ ano: 2024, mes: 12 });
    expect(somarMeses("2026-11", 3)).toBe("2027-02");
  });

  it("somarDias atravessa o mês e o ano", () => {
    expect(somarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(somarDias("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("diasEntre e mesesEntre contam o calendário", () => {
    expect(diasEntre("2026-12-10", "2026-12-15")).toBe(5);
    // horário de verão ou não, um dia é um dia
    expect(diasEntre("2026-02-27", "2026-03-02")).toBe(3);
    expect(mesesEntre("2026-11", "2027-02")).toBe(3);
    expect(mesesEntre("2026-11-30", "2026-12-01")).toBe(1);
  });

  it("o mês vai do dia 1 ao dia 1 do seguinte (fim exclusivo)", () => {
    expect(mesParaData(2026, 7)).toBe("2026-07-01");
    expect(periodoDoMes(2026, 12)).toEqual({ inicio: "2026-12-01", fim: "2027-01-01" });
    expect(janelaHistorico(2027, 2, 6)).toEqual({ inicio: "2026-08-01", fim: "2027-02-01" });
  });
});

describe("textos", () => {
  it("datas no formato brasileiro, com traço quando vazio", () => {
    expect(dataBR("2026-11-05")).toBe("05/11/2026");
    expect(diaMes("2026-11-05")).toBe("05/11");
    for (const vazio of ["", null, undefined]) {
      expect(dataBR(vazio)).toBe("—");
      expect(diaMes(vazio)).toBe("—");
      expect(mesAno(vazio)).toBe("—");
    }
  });

  it("nomes curtos dos meses, sem ponto", () => {
    expect(mesAno("2026-11")).toBe("nov/2026");
    expect(mesAno("2027-01-15")).toBe("jan/2027");
    expect(nomeMes("2026-03")).toBe("mar");
  });

  it("nomes por extenso vêm do navegador, em português", () => {
    expect(nomeDoMes("2027-01")).toBe("janeiro");
    expect(nomeDoMes("2027-03", true)).toMatch(/^mar/);
    expect(mesPorExtenso("2026-12-20")).toBe("dezembro de 2026");
  });
});

describe("em Brasília", () => {
  it("o dia do momento é o de Brasília, não o de Greenwich", () => {
    // 01h de 1º/jan em UTC ainda é 31/dez em Brasília (UTC-3)
    expect(diaEmBrasilia("2027-01-01T01:00:00Z")).toBe("2026-12-31");
    expect(diaEmBrasilia("2027-01-01T04:00:00Z")).toBe("2027-01-01");
  });

  it("a semana começa no domingo e vira às 15h de Brasília", () => {
    // 20/12/2026 é domingo. 14h59 em Brasília = 17h59 UTC
    expect(momento(new Date("2026-12-20T17:59:00Z"))).toEqual({
      dia: "2026-12-20",
      semana: "2026-12-13",
    });
    expect(momento(new Date("2026-12-20T18:00:00Z"))).toEqual({
      dia: "2026-12-20",
      semana: "2026-12-20",
    });
    // Sábado é o último dia da semana
    expect(momento(new Date("2026-12-26T12:00:00Z")).semana).toBe("2026-12-20");
  });
});
