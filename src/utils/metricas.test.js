import { describe, expect, it } from "vitest";
import {
  cascata,
  orcadoPorGrupo,
  porCategoria,
  resumo,
  ritmoComparado,
  sobraDoMes,
} from "./metricas";

const l = (tipo, valor, grupo, extra = {}) => ({
  data: "2026-12-05",
  tipo,
  valor,
  categorias: grupo === undefined ? undefined : { nome: grupo, grupo },
  ...extra,
});

// Um mês com todos os tipos de lançamento
const mes = [
  l("entrada", "5000"),
  l("saida", "1000", "fixo"),
  l("saida", "300", "essencial"),
  l("saida", "200"), // sem categoria: conta como supérfluo
  l("saida", "400", "investimento"), // saída antiga do grupo Investimento
  l("aporte", "600"),
  l("pagamento_fatura", "900"), // o gasto já foi a compra no crédito
  l("transferencia", "100"),
  l("resgate", "50"),
  l("provento", "20"),
];

describe("sobraDoMes", () => {
  it("investir não é gastar; fatura, transferência, resgate e provento ficam fora", () => {
    expect(sobraDoMes(mes)).toEqual({
      entradas: 5000,
      gastos: 1500,
      aportes: 1000,
      antes: 3500,
      depois: 2500,
    });
  });

  it("aceita outro jeito de achar o grupo", () => {
    const lanc = [{ tipo: "saida", valor: 10, categoria_id: 7 }];
    expect(sobraDoMes(lanc, () => "investimento").aportes).toBe(10);
  });
});

describe("resumo", () => {
  it("separa os gastos por grupo", () => {
    expect(resumo(mes)).toMatchObject({
      entradas: 5000,
      saidas: 1500,
      investiu: 1000,
      fixos: 1000,
      essenciais: 300,
      discricionarios: 200,
      sobra: 3500,
      sobraDepois: 2500,
    });
  });
});

describe("orcadoPorGrupo", () => {
  it("soma o orçado por grupo, com as metas no investimento", () => {
    const categorias = [
      { id: 1, tipo: "entrada" },
      { id: 2, tipo: "saida", grupo: "fixo" },
      { id: 3, tipo: "saida", grupo: null },
    ];
    const orcamentos = [
      { categoria_id: 1, valor: "5000" },
      { categoria_id: 2, valor: "1500" },
      { categoria_id: 3, valor: "200" },
      { categoria_id: 99, valor: "10" }, // categoria que não existe mais
    ];
    expect(orcadoPorGrupo(orcamentos, categorias, 300)).toEqual({
      entrada: 5000,
      fixo: 1500,
      essencial: 0,
      discricionario: 200,
      investimento: 300,
    });
  });
});

describe("cascata", () => {
  it("desce das entradas até a sobra e o investido", () => {
    const barras = cascata(resumo(mes));
    expect(barras.map((b) => [b.nome, b.base, b.valor])).toEqual([
      ["Entradas", 0, 5000],
      ["Fixos", 4000, 1000],
      ["Essenciais", 3700, 300],
      ["Supérfluos", 3500, 200],
      ["Sobra", 0, 3500],
      ["Investido", 2500, 1000],
    ]);
  });
});

describe("ritmoComparado", () => {
  const gasto = (data, valor, grupo = "essencial") => ({
    data,
    tipo: "saida",
    valor,
    categorias: { grupo },
  });
  const doMes = [
    gasto("2026-12-01", 100),
    gasto("2026-12-03", 50),
    gasto("2026-12-02", 999, "investimento"), // investimento não entra
  ];
  const antes = [
    gasto("2026-11-01", 200),
    gasto("2026-09-02", 100),
    // outubro sem gasto: não entra na mediana
  ];
  const r = ritmoComparado(doMes, antes, 2026, 12, 3, 2);

  it("mês típico = mediana dos meses anteriores que tiveram gasto", () => {
    expect(r.qtdMeses).toBe(2);
    expect(r.pontos[0].tipico).toBe(100); // mediana(200, 0)
    expect(r.pontos[1].tipico).toBe(150); // mediana(200, 100)
    expect(r.pontos[30].tipico).toBe(150); // mês curto repete o total
  });

  it("a linha do mês atual para no dia de hoje", () => {
    expect(r.pontos[0].gasto).toBe(100);
    expect(r.pontos[1].gasto).toBe(100);
    expect(r.pontos[2].gasto).toBeNull();
    expect(r.diaRef).toBe(2);
    expect(r.diferenca).toBe(-50);
  });

  it("compra no crédito entra no dia em que conta (vencimento da fatura)", () => {
    const fatura = ritmoComparado(
      [
        { ...gasto("2026-11-20", 300), dataQueConta: "2026-12-12" },
        gasto("2026-12-01", 100),
      ],
      [],
      2026,
      12,
    );
    expect(fatura.pontos[10].gasto).toBe(100); // dia 11
    expect(fatura.pontos[11].gasto).toBe(400); // dia 12: a fatura
    expect(fatura.pontos[30].gasto).toBe(400);
  });
});

describe("porCategoria", () => {
  it("põe os alertas primeiro (maior % antes) e o resto por gasto", () => {
    const cat = (id, nome, grupo) => ({ categoria_id: id, categorias: { nome, grupo } });
    const lanc = [
      { tipo: "saida", valor: 850, ...cat(1, "Mercado", "essencial") },
      { tipo: "saida", valor: 2000, ...cat(2, "Aluguel", "fixo") },
      { tipo: "saida", valor: 600, ...cat(3, "Lazer", "discricionario") },
      { tipo: "saida", valor: 50 },
      { tipo: "entrada", valor: 5000, ...cat(4, "Salário", null) },
    ];
    const orcamentos = [
      { categoria_id: 1, valor: 1000 },
      { categoria_id: 2, valor: 2000 },
      { categoria_id: 3, valor: 500 },
    ];
    const r = porCategoria(lanc, orcamentos);
    expect(r.map((c) => [c.categoria, c.situacao, c.alerta])).toEqual([
      ["Lazer", "estourou", true],
      ["Mercado", "atencao", true],
      ["Aluguel", "ok", false], // fixo em 100% é o esperado
      ["Sem categoria", "sem_orcamento", false],
    ]);
    expect(r[0].restante).toBe(-100);
  });

  it("a saída pessoal de um gasto da casa aparece como Gasto da casa, separada do sem categoria", () => {
    const r = porCategoria([
      { tipo: "saida", valor: 800, reflexo_de: 9 },
      { tipo: "saida", valor: 120, reflexo_de: 10 },
      { tipo: "saida", valor: 50 },
    ]);
    expect(r.map((c) => [c.id, c.categoria, c.gasto])).toEqual([
      ["casa", "Gasto da casa", 920],
      ["sem", "Sem categoria", 50],
    ]);
  });
});
