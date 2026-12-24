import { describe, expect, it } from "vitest";
import {
  PESSOAS_PARA_SO_O_DIVIDIDO,
  aportesComoLancamentos,
  gruposDaCasa,
  soODivididoComVoce,
} from "../orcamentoDaCasa";

describe("Orçamento na Família", () => {
  it("a partir de 3 pessoas, cada um vê só o que divide com ele", () => {
    const familia = (n) => ({ membros: Array.from({ length: n }, (_, i) => ({ id: i })) });
    expect(soODivididoComVoce(familia(2))).toBe(false);
    expect(soODivididoComVoce(familia(PESSOAS_PARA_SO_O_DIVIDIDO))).toBe(true);
    expect(soODivididoComVoce(null)).toBe(false);
  });

  it("sem o grupo Entradas", () => {
    const secoes = [{ chave: "entrada" }, { chave: "fixo" }, { chave: "investimento" }];
    expect(gruposDaCasa(secoes).map((s) => s.chave)).toEqual(["fixo", "investimento"]);
  });

  it("os aportes do mês viram lançamentos de Investimentos", () => {
    const aportes = [
      { id: 1, tipo: "aporte", valor: "30", meta_id: 5, data: "2026-12-03" },
      { id: 2, tipo: "resgate", valor: "10", meta_id: 5, data: "2026-12-31" },
      { id: 3, tipo: "aporte", valor: "99", meta_id: 5, data: "2027-01-01" },
    ];
    expect(aportesComoLancamentos(aportes, "2026-12-01", "2027-01-01")).toEqual([
      { id: "aporte-1", tipo: "aporte", valor: 30, meta_id: 5, data: "2026-12-03" },
      { id: "aporte-2", tipo: "resgate", valor: 10, meta_id: 5, data: "2026-12-31" },
    ]);
  });
});
