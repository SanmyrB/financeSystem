import { describe, expect, it } from "vitest";
import {
  fraseDaPrevisao,
  fraseDaSobra,
  fraseDosGastos,
  mesDaFrase,
  previsaoNoVermelho,
  restaOuPassou,
  rotuloDoMes,
  tempoDoMes,
  textoDoResumo,
} from "../resumoDoMes";

const mostrar = (v) => `R$ ${v}`;
const hoje = new Date(2026, 11, 22); // 22/12/2026
const base = { tempo: "atual", mes: "dezembro", vazio: false, mostrar };

describe("o mês escolhido", () => {
  it("passado, atual ou futuro em relação a hoje", () => {
    expect(tempoDoMes({ ano: 2026, mes: 11 }, hoje)).toBe("passado");
    expect(tempoDoMes({ ano: 2026, mes: 12 }, hoje)).toBe("atual");
    expect(tempoDoMes({ ano: 2027, mes: 1 }, hoje)).toBe("futuro");
  });

  it("o ano só aparece quando não é o de hoje", () => {
    expect(mesDaFrase({ ano: 2026, mes: 3 }, hoje)).toBe("março");
    expect(mesDaFrase({ ano: 2025, mes: 3 }, hoje)).toBe("março de 2025");
    expect(rotuloDoMes({ ano: 2026, mes: 12 })).toBe("Dezembro de 2026");
  });
});

describe("frases", () => {
  it("sobra: o verbo acompanha o tempo do mês", () => {
    const r = { sobra: 100, entradas: 500, saidas: 400 };
    expect(fraseDaSobra({ ...base, r })).toBe("Sobram R$ 100 em dezembro.");
    expect(fraseDaSobra({ ...base, r, tempo: "passado" })).toBe("Sobraram R$ 100 em dezembro.");
    expect(fraseDaSobra({ ...base, r: { ...r, sobra: -30 } })).toBe(
      "Em dezembro, saiu R$ 30 a mais do que entrou.",
    );
    expect(fraseDaSobra({ ...base, r: { ...r, sobra: 0 } })).toBe("Em dezembro, entrou o mesmo que saiu.");
    expect(fraseDaSobra({ ...base, r, tempo: "futuro" })).toBe("Dezembro já tem R$ 400 em saídas.");
    expect(fraseDaSobra({ ...base, r, vazio: true })).toBe("Nenhum lançamento em dezembro ainda.");
  });

  it("na Família, os gastos da casa no lugar da sobra", () => {
    const r = { saidas: 250 };
    expect(fraseDosGastos({ ...base, r })).toBe("Os gastos da casa somam R$ 250 em dezembro até agora.");
    expect(fraseDosGastos({ ...base, r, tempo: "passado" })).toBe("Os gastos da casa somaram R$ 250 em dezembro.");
    expect(fraseDosGastos({ ...base, r: { saidas: 0 } })).toBe("Nenhum gasto da casa em dezembro ainda.");
  });

  it("previsão: com o orçado só quando existe", () => {
    expect(fraseDaPrevisao({ sobra: 50, comOrcado: null }, mostrar)).toBe(
      "Pagando só os fixos que faltam, o mês fecha com R$ 50.",
    );
    expect(fraseDaPrevisao({ sobra: 50, comOrcado: -20 }, mostrar)).toBe(
      "Pagando só os fixos que faltam, o mês fecha com R$ 50. Com os gastos variáveis até o orçado, fecha R$ 20 no vermelho.",
    );
    expect(previsaoNoVermelho({ sobra: 50, comOrcado: -20 })).toBe(true);
    expect(previsaoNoVermelho({ sobra: 50, comOrcado: null })).toBe(false);
    expect(previsaoNoVermelho(null)).toBe(false);
  });

  it("resta ou passou do orçado", () => {
    expect(restaOuPassou(50, mostrar)).toBe("resta R$ 50");
    expect(restaOuPassou(0, mostrar)).toBe("resta R$ 0");
    expect(restaOuPassou(-20, mostrar)).toBe("passou R$ 20");
  });
});

describe("textoDoResumo", () => {
  const r = { sobra: 100, sobraDepois: 60, investiu: 40, entradas: 500, saidas: 400 };
  const previsao = { sobra: -10, comOrcado: null };

  it("no espaço pessoal: aportes, previsão e o convite ao Orçamento", () => {
    const t = textoDoResumo({ ...base, r, previsao });
    expect(t.frase).toBe("Sobram R$ 100 em dezembro.");
    expect(t.linhaDeBaixo).toBe(
      "Depois do que você guardou, ficam R$ 60. Pagando só os fixos que faltam, o mês fecha R$ 10 no vermelho.",
    );
    expect(t.ajustarNoOrcamento).toBe(true);
  });

  it("na Família: só os gastos e de onde eles vêm", () => {
    const t = textoDoResumo({ ...base, r, previsao: null, naFamilia: true });
    expect(t.frase).toBe("Os gastos da casa somam R$ 400 em dezembro até agora.");
    expect(t.linhaDeBaixo).toBe("São os gastos que cada pessoa divide com a casa, sem a descrição.");
    expect(t.ajustarNoOrcamento).toBe(false);
  });
});
