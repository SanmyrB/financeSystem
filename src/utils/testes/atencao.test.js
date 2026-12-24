import { describe, expect, it } from "vitest";
import { avisosDoInicio, MAX_AVISOS } from "../atencao";

const brl = (v) => `R$ ${v.toFixed(2).replace(".", ",")}`;

const fatura = (campos) => ({
  chave: "1-2026-12-24",
  cartao: "Nubank",
  vencimento: "2026-12-24",
  valor: 1380.4,
  compras: 12,
  status: "fechada",
  diasParaVencer: 3,
  ...campos,
});
const categoria = (campos) => ({
  id: 7,
  categoria: "Restaurante",
  gasto: 680,
  orcado: 600,
  restante: -80,
  situacao: "estourou",
  ...campos,
});
const meta = (campos) => ({
  id: 3,
  nome: "Viagem",
  falta: 300,
  pct: 0.92,
  concluida: false,
  ...campos,
});

describe("Precisa da sua atenção", () => {
  it("sem nada pendente, não há aviso", () => {
    expect(avisosDoInicio({ mostrar: brl })).toEqual([]);
  });

  it("fatura que vence em até 3 dias, com o dia", () => {
    const [a] = avisosDoInicio({ faturas: [fatura()], mostrar: brl });
    expect(a.titulo).toBe("A fatura do Nubank vence em 3 dias, dia 24.");
    expect(a.detalhe).toBe("R$ 1380,40, 12 compras.");
    expect(a.acao.para).toBe("/home/carteira");
    expect(
      avisosDoInicio({ faturas: [fatura({ diasParaVencer: 1 })], mostrar: brl })[0].titulo,
    ).toBe("A fatura do Nubank vence amanhã, dia 24.");
    expect(
      avisosDoInicio({ faturas: [fatura({ diasParaVencer: 0 })], mostrar: brl })[0].titulo,
    ).toBe("A fatura do Nubank vence hoje.");
  });

  it("fatura longe do vencimento ou zerada fica de fora", () => {
    expect(avisosDoInicio({ faturas: [fatura({ diasParaVencer: 4 })], mostrar: brl })).toEqual([]);
    expect(avisosDoInicio({ faturas: [fatura({ valor: 0 })], mostrar: brl })).toEqual([]);
  });

  it("fatura atrasada pede para marcar como paga", () => {
    const [a] = avisosDoInicio({
      faturas: [fatura({ status: "atrasada", diasParaVencer: -2 })],
      mostrar: brl,
    });
    expect(a.titulo).toBe("A fatura do Nubank venceu no dia 24 e não está marcada como paga.");
    expect(a.detalhe).toBe("R$ 1380,40. Se já pagou, marque como paga na Carteira.");
  });

  it("categoria que mais passou do orçado, contando as outras", () => {
    const [a] = avisosDoInicio({
      categorias: [
        categoria(),
        categoria({ id: 8, categoria: "Mercado", restante: -150, gasto: 1150, orcado: 1000 }),
        categoria({ id: 9, categoria: "Lazer", situacao: "atencao", restante: 20 }),
      ],
      mostrar: brl,
    });
    expect(a.titulo).toBe("Mercado passou R$ 150,00 do orçado.");
    expect(a.detalhe).toBe("Mais 1 categoria passou também.");
    expect(
      avisosDoInicio({ categorias: [categoria()], mostrar: brl })[0].detalhe,
    ).toBe("Saiu R$ 680,00 de R$ 600,00.");
  });

  it("saídas sem categoria", () => {
    const [a] = avisosDoInicio({
      categorias: [{ id: "sem", categoria: "Sem categoria", gasto: 92.5, orcado: null, restante: null, situacao: null }],
      mostrar: brl,
    });
    expect(a.titulo).toBe("R$ 92,50 em saídas estão sem categoria.");
    expect(a.acao.para).toBe("/home/transações");
  });

  it("meta com 90% ou mais, sem a concluída", () => {
    const [a] = avisosDoInicio({ metas: [meta()], mostrar: brl });
    expect(a.titulo).toBe("Faltam R$ 300,00 para a meta Viagem.");
    expect(a.detalhe).toBe("Ela já tem 92% do valor.");
    expect(avisosDoInicio({ metas: [meta({ pct: 0.8 })], mostrar: brl })).toEqual([]);
    expect(avisosDoInicio({ metas: [meta({ concluida: true, falta: 0, pct: 1 })], mostrar: brl })).toEqual([]);
    expect(avisosDoInicio({ metas: [meta({ pct: null, falta: null })], mostrar: brl })).toEqual([]);
  });

  it("no máximo 3, na ordem fatura, orçado, sem categoria, meta", () => {
    const avisos = avisosDoInicio({
      faturas: [fatura()],
      categorias: [categoria(), { id: "sem", categoria: "Sem categoria", gasto: 10 }],
      metas: [meta()],
      mostrar: brl,
    });
    expect(avisos).toHaveLength(MAX_AVISOS);
    expect(avisos.map((a) => a.tipo)).toEqual(["fatura", "orcado", "sem-categoria"]);
  });
});
