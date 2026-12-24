import { describe, expect, it } from "vitest";
import {
  incluirMetasNasSecoes,
  medianaPorCategoria,
  mensalDoAnual,
  montarBeneficios,
  montarSecoes,
  totalPorCategoria,
  resumoOrcamento,
} from "../orcamento";
import { situacao } from "../metricas";
import { janelaHistorico } from "../datas";
import { paraNumero } from "../numero";

describe("gasto do ano", () => {
  it("divide o valor do ano em 12 meses, em centavos", () => {
    expect(mensalDoAnual(1200)).toBe(100);
    expect(mensalDoAnual(1000)).toBe(83.33);
    expect(mensalDoAnual(2500.5)).toBe(208.38);
  });
});

describe("paraNumero", () => {
  it("lê o número no formato brasileiro", () => {
    expect(paraNumero("1.234,56")).toBe(1234.56);
    expect(paraNumero("R$ 10,5")).toBe(10.5);
    expect(paraNumero("0,00042")).toBe(0.00042);
  });

  it("vazio vira null e texto inválido vira NaN", () => {
    expect(paraNumero("")).toBeNull();
    expect(paraNumero(null)).toBeNull();
    expect(paraNumero("abc")).toBeNaN();
  });
});

describe("situacao", () => {
  it("limite: atenção a partir de 80% e estourou acima de 100%", () => {
    expect(situacao(100, 79.99, "limite", "essencial")).toBe("ok");
    expect(situacao(100, 80, "limite", "essencial")).toBe("atencao");
    expect(situacao(100, 100, "limite", "essencial")).toBe("atencao");
    expect(situacao(100, 100.01, "limite", "essencial")).toBe("estourou");
  });

  it("fixo não tem atenção: chegar em 100% é o esperado", () => {
    expect(situacao(100, 100, "limite", "fixo")).toBe("ok");
    expect(situacao(100, 101, "limite", "fixo")).toBe("estourou");
  });

  it("meta: chegar ao orçado é bom", () => {
    expect(situacao(100, 50, "meta")).toBe("ok");
    expect(situacao(100, 100, "meta")).toBe("meta_ok");
  });

  it("gasto sem orçado só chama atenção nas saídas", () => {
    expect(situacao(null, 10, "limite")).toBe("sem_orcamento");
    expect(situacao(null, 0, "limite")).toBe("ok");
    expect(situacao(null, 10, "meta")).toBe("ok");
  });
});

describe("janelaHistorico", () => {
  it("devolve os 6 meses antes, com o fim exclusivo", () => {
    expect(janelaHistorico(2026, 3, 6)).toEqual({ inicio: "2025-09-01", fim: "2026-03-01" });
  });
});

describe("totalPorCategoria", () => {
  it("soma por categoria; saída sem categoria vai para 'sem'", () => {
    expect(
      totalPorCategoria([
        { categoria_id: 1, tipo: "saida", valor: "10.10" },
        { categoria_id: 1, tipo: "saida", valor: "5" },
        { categoria_id: null, tipo: "saida", valor: "3" },
        { categoria_id: null, tipo: "entrada", valor: "100" },
      ]),
    ).toEqual({ 1: 15.1, sem: 3 });
  });
});

describe("medianaPorCategoria", () => {
  it("mês sem lançamento não puxa a mediana para baixo", () => {
    const lanc = [
      { categoria_id: 1, data: "2026-09-03", valor: 100 },
      { categoria_id: 1, data: "2026-09-20", valor: 100 },
      { categoria_id: 1, data: "2026-10-03", valor: 100 },
      { categoria_id: 1, data: "2026-11-03", valor: 400 },
      { categoria_id: 2, data: "2026-11-03", valor: 50 },
      { categoria_id: 2, data: "2026-10-03", valor: 150 },
    ];
    expect(medianaPorCategoria(lanc)).toEqual({
      1: { mediana: 200, meses: 3 },
      2: { mediana: 100, meses: 2 },
    });
  });
});

describe("montarSecoes", () => {
  const categorias = [
    { id: 1, nome: "Salário", tipo: "entrada", grupo: null, ativa: true },
    { id: 2, nome: "Mercado", tipo: "saida", grupo: "essencial", ativa: true },
    { id: 3, nome: "Farmácia", tipo: "saida", grupo: "essencial", ativa: true },
    { id: 4, nome: "Antiga", tipo: "saida", grupo: "essencial", ativa: false },
    { id: 5, nome: "Usada", tipo: "saida", grupo: "essencial", ativa: false },
    { id: 6, nome: "Nova", tipo: "saida", grupo: null, ativa: true },
  ];
  const orcamentos = [
    { categoria_id: 1, valor: "5000" },
    { categoria_id: 2, valor: "1000" },
  ];
  const realizado = { 1: 5000, 2: 900, 5: 30 };

  it("separa por seção na ordem da tela e soma cada uma", () => {
    const secoes = montarSecoes(categorias, orcamentos, realizado);
    expect(secoes.map((s) => s.chave)).toEqual(["a_classificar", "entrada", "essencial"]);
    const essencial = secoes.find((s) => s.chave === "essencial");
    // Desativada só aparece se teve lançamento no mês; nomes em ordem alfabética
    expect(essencial.itens.map((c) => c.nome)).toEqual(["Farmácia", "Mercado", "Usada"]);
    expect(essencial.orcado).toBe(1000);
    expect(essencial.realizado).toBe(930);
    expect(essencial.situacao).toBe("atencao");
    expect(secoes.find((s) => s.chave === "entrada").situacao).toBe("meta_ok");
  });

  it("mostra as desativadas quando pedido", () => {
    const secoes = montarSecoes(categorias, orcamentos, realizado, true);
    const essencial = secoes.find((s) => s.chave === "essencial");
    expect(essencial.itens.map((c) => c.nome)).toContain("Antiga");
  });
});

describe("incluirMetasNasSecoes", () => {
  it("cria a seção Investimentos quando ela não existe", () => {
    const linhas = [{ id: "meta-1", nome: "Viagem", orcado: 500, realizado: 600 }];
    const secoes = incluirMetasNasSecoes([], linhas);
    expect(secoes).toHaveLength(1);
    expect(secoes[0]).toMatchObject({
      chave: "investimento",
      orcado: 500,
      realizado: 600,
      situacao: "meta_ok",
    });
    expect(secoes[0].itens[0].restante).toBe(-100);
  });

  it("sem linhas não muda nada", () => {
    const secoes = [{ chave: "entrada", itens: [] }];
    expect(incluirMetasNasSecoes(secoes, [])).toBe(secoes);
  });
});

describe("montarBeneficios", () => {
  const beneficios = [
    { id: 10, nome: "VA", credito_mensal: "600" },
    { id: 11, nome: "VR", credito_mensal: "400" },
  ];
  const categorias = [
    { id: 1, nome: "Mercado", tipo: "saida", grupo: "essencial", ativa: true, valor_orcado: "1000" },
    { id: 2, nome: "Restaurante", tipo: "saida", grupo: "discricionario", ativa: true, valor_orcado: "300" },
    { id: 3, nome: "Benefícios", tipo: "entrada", grupo: null, ativa: true },
  ];
  const ligacoes = [
    { carteira_id: 10, categoria_id: 1 },
    { carteira_id: 11, categoria_id: 1 },
    { carteira_id: 11, categoria_id: 2 },
    { carteira_id: 10, categoria_id: 3 },
    { carteira_id: 11, categoria_id: 3 },
  ];
  const lancamentos = [
    { carteira_id: 10, tipo: "entrada", valor: "600" },
    { carteira_id: 10, tipo: "saida", valor: "450" },
    { carteira_id: 11, tipo: "entrada", valor: "400" },
    { carteira_id: 11, tipo: "saida", valor: "380" },
    { carteira_id: 1, tipo: "saida", valor: "999" }, // da conta, não do benefício
  ];
  const r = montarBeneficios(beneficios, ligacoes, categorias, lancamentos);
  const va = r.lista.find((b) => b.nome === "VA");
  const vr = r.lista.find((b) => b.nome === "VR");

  it("categoria em dois benefícios é dividida pelo crédito de cada um", () => {
    expect(va.orcadoCategorias).toBeCloseTo(600, 2); // 60% de 1000
    expect(vr.orcadoCategorias).toBeCloseTo(700, 2); // 40% de 1000 + 300
    expect(va.compartilhadas).toEqual([
      { id: 1, nome: "Mercado", com: ["VR"], parte: 0.6 },
    ]);
  });

  it("o que o benefício não cobre vai para a sobra livre", () => {
    expect(va).toMatchObject({ cobertura: 600, falta: 0, sobraOrcada: 0 });
    expect(vr.cobertura).toBe(400);
    expect(vr.falta).toBeCloseTo(300, 2);
  });

  it("recebido e usado vêm só da carteira do benefício", () => {
    expect(va).toMatchObject({ recebido: 600, usado: 450, sobraRealizada: 150 });
    expect(vr).toMatchObject({ recebido: 400, usado: 380, sobraRealizada: 20 });
    expect(r.totais).toMatchObject({ credito: 1000, recebido: 1000, usado: 830, sobraRealizada: 170 });
  });

  it("a entrada dos benefícios vale a soma dos créditos ligados a ela", () => {
    expect(r.creditoPorCategoria).toEqual({ 3: 1000 });
    expect(r.idsCredito.has(3)).toBe(true);
  });
});

describe("resumoOrcamento", () => {
  it("usa a mesma sobra do Dashboard (investir não é gastar)", () => {
    const secoes = [
      { chave: "entrada", orcado: 5000 },
      { chave: "fixo", orcado: 1500 },
      { chave: "discricionario", orcado: 500 },
      { chave: "investimento", orcado: 800 },
    ];
    const categorias = [
      { id: 1, tipo: "entrada", grupo: null },
      { id: 2, tipo: "saida", grupo: "fixo" },
      { id: 4, tipo: "saida", grupo: "investimento" },
    ];
    const lancamentos = [
      { tipo: "entrada", valor: 5000, categoria_id: 1 },
      { tipo: "saida", valor: 1200, categoria_id: 2 },
      { tipo: "saida", valor: 300, categoria_id: 4 },
      { tipo: "aporte", valor: 200 },
    ];
    const r = resumoOrcamento(secoes, { sem: 0 }, null, lancamentos, categorias);
    expect(r).toMatchObject({
      entradas: { orcado: 5000, realizado: 5000 },
      saidas: { orcado: 2000, realizado: 1200 },
      investimentos: { orcado: 800, realizado: 500 },
      sobra: { orcado: 3000, realizado: 3800, depoisOrcado: 2200, depoisRealizado: 3300 },
      temBeneficios: false,
    });
  });
});
