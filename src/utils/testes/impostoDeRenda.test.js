import { describe, expect, it } from "vitest";
import { SEM_CATEGORIA } from "../categorias";
import {
  anoPadrao,
  anosParaEscolher,
  categoriasDosPagamentos,
  contasNoFimDoAno,
  csvDoResumo,
  dataDoResumo,
  discriminacao,
  ehCodigoDeBDR,
  investimentosNoFimDoAno,
  itensDePagamento,
  montarResumo,
  observacaoDoInvestimento,
  ordemDasCategorias,
  pagamentosEscolhidos,
  categoriasParaComecar,
  PARA_JUNTAR,
  proventosDoAno,
} from "../impostoDeRenda";

const BOM = String.fromCharCode(0xfeff);
const linhas = (csv) => csv.replace(BOM, "").split("\r\n");

// ---------------------------------------------------------------------
describe("o ano", () => {
  it("vem escolhido o ano passado, que é o da declaração deste ano", () => {
    expect(anoPadrao("2027-03-10")).toBe(2026);
  });

  it("dá para escolher do ano atual até o do primeiro lançamento", () => {
    expect(anosParaEscolher("2027-03-10", "2025-11-20")).toEqual([2027, 2026, 2025]);
  });

  it("o ano passado sempre está na lista, mesmo sem lançamento nele", () => {
    expect(anosParaEscolher("2027-03-10", "2027-01-05")).toEqual([2027, 2026]);
    expect(anosParaEscolher("2027-03-10", null)).toEqual([2027, 2026]);
  });

  it("conta até 31/12, ou até hoje se o ano ainda não acabou", () => {
    expect(dataDoResumo(2026, "2027-03-10")).toBe("2026-12-31");
    expect(dataDoResumo(2026, "2026-12-25")).toBe("2026-12-25");
  });
});

// ---------------------------------------------------------------------
describe("parte 1: contas em 31/12", () => {
  const carteiras = [
    { id: 1, nome: "Nubank", tipo: "conta_corrente", saldo_inicial: "1000", ativa: true },
    { id: 2, nome: "VA", tipo: "beneficio", saldo_inicial: 0, ativa: true },
    { id: 3, nome: "Reserva", tipo: "fundo_reserva", saldo_inicial: 500, ativa: true },
    { id: 4, nome: "Carteira", tipo: "dinheiro", saldo_inicial: 80, ativa: true },
    { id: 5, nome: "Conta antiga", tipo: "conta_corrente", saldo_inicial: 0, ativa: false },
    { id: 6, nome: "Banco fechado depois", tipo: "conta_corrente", saldo_inicial: 300, ativa: false },
  ];
  const mov = (data, tipo, valor, carteira_id, extra = {}) => ({
    data,
    tipo,
    valor,
    carteira_id,
    carteira_destino_id: null,
    ...extra,
  });
  const movimentos = [
    mov("2026-12-05", "entrada", "5000", 1),
    mov("2026-12-20", "saida", "200", 1),
    mov("2027-01-05", "entrada", "9999", 1), // ano seguinte: não entra
    mov("2026-12-01", "entrada", "600", 2),
    // Compra no crédito em dezembro, fatura paga em janeiro: não mexe na
    // conta em 31/12
    mov("2026-12-22", "saida", "700", 1, { forma_pagamento: "credito" }),
    mov("2027-01-10", "pagamento_fatura", "700", 1),
  ];
  const r = contasNoFimDoAno(carteiras, movimentos, "2026-12-31");
  const nomes = (l) => l.map((c) => c.nome);

  it("o saldo no fim do dia 31/12, sem o que veio depois nem a compra no crédito", () => {
    const nubank = r.contas.find((c) => c.id === 1);
    expect(nubank.saldo).toBe(5800); // 1000 + 5000 − 200
  });

  it("dinheiro em espécie numa linha à parte; benefício fora das contas", () => {
    expect(nomes(r.especie)).toEqual(["Carteira"]);
    expect(nomes(r.beneficios)).toEqual(["VA"]);
    expect(nomes(r.contas)).not.toContain("VA");
    expect(nomes(r.contas)).not.toContain("Carteira");
  });

  it("o total soma contas e espécie, sem o benefício", () => {
    // 5800 + 500 + 300 + 80
    expect(r.total).toBe(6680);
  });

  it("desativada sem dinheiro naquele dia fica de fora; com dinheiro, entra", () => {
    expect(nomes(r.contas)).not.toContain("Conta antiga");
    expect(nomes(r.contas)).toContain("Banco fechado depois");
  });

  it("marca as contas que podem guardar o mesmo dinheiro de uma aplicação", () => {
    expect(r.contas.find((c) => c.id === 3).podeRepetir).toBe(true);
    expect(r.contas.find((c) => c.id === 1).podeRepetir).toBe(false);
  });

  it("em ordem de nome", () => {
    expect(nomes(r.contas)).toEqual(["Banco fechado depois", "Nubank", "Reserva"]);
  });
});

// ---------------------------------------------------------------------
describe("parte 2: investimentos em 31/12", () => {
  const aplicacoes = [
    {
      id: 1,
      nome: "CDB",
      classe: "renda_fixa",
      rentabilidade: "110% do CDI",
      vencimento: "2028-03-15",
      instituicao: "Santander",
    },
    { id: 2, nome: "Petrobras", classe: "acao", codigo: "PETR4", instituicao: "XP" },
    { id: 3, nome: "Vale", classe: "acao", codigo: "VALE3", instituicao: "XP" },
    { id: 4, nome: "Novo em 2027", classe: "renda_fixa" },
    { id: 5, nome: "Acabou em 2025", classe: "renda_fixa" },
    { id: 6, nome: "Tesouro", classe: "renda_fixa" },
  ];
  const m = (aplicacao_id, data, tipo, valor, quantidade = null) => ({
    aplicacao_id,
    data,
    tipo,
    valor,
    quantidade,
  });
  const movimentos = [
    m(1, "2026-03-01", "aporte", 1000),
    m(1, "2027-01-10", "aporte", 5000), // depois de 31/12
    // Preço médio com venda parcial: 10 a 10 + 10 a 20 = 20 por 300;
    // vende 5 (sai 75 de custo): ficam 15 por 225
    m(2, "2026-02-01", "aporte", 100, 10),
    m(2, "2026-05-01", "aporte", 200, 10),
    m(2, "2026-08-01", "resgate", 150, 5),
    // Vale: comprada em 2025, vendida toda em 2026
    m(3, "2025-06-01", "aporte", 500, 10),
    m(3, "2026-04-01", "resgate", 600, 10),
    m(4, "2027-02-01", "aporte", 100),
    m(5, "2025-01-01", "aporte", 100),
    m(5, "2025-06-01", "resgate", 100),
    m(6, "2026-01-10", "aporte", 400),
  ];
  const atualizacoes = [
    { aplicacao_id: 1, data: "2026-12-10", saldo: 1080 },
    { aplicacao_id: 1, data: "2027-01-31", saldo: 6200 },
  ];
  const r = investimentosNoFimDoAno(aplicacoes, movimentos, atualizacoes, 2026, "2026-12-31");
  const porId = (id) => [...r.saldo, ...r.cotas].find((l) => l.id === id);

  it("renda fixa: o último saldo informado até 31/12, com a data", () => {
    expect(porId(1)).toMatchObject({
      modo: "saldo",
      valor: 1080,
      atualizadoEm: "2026-12-10",
      aportado: 1000, // o aporte de janeiro de 2027 não entra
    });
    expect(observacaoDoInvestimento(porId(1))).toBe("saldo informado em 10/12/2026");
  });

  it("sem saldo informado, vale o que foi aportado, e a tela diz isso", () => {
    expect(porId(6)).toMatchObject({ valor: 400, atualizadoEm: null });
    expect(observacaoDoInvestimento(porId(6))).toBe("sem saldo informado: é o que foi aportado");
  });

  it("cotas: quantidade e custo pelo preço médio, com venda parcial", () => {
    expect(porId(2)).toMatchObject({ modo: "cotas", cotas: 15, custo: 225, precoMedio: 15 });
    expect(observacaoDoInvestimento(porId(2))).toBe("custo pelo preço médio");
  });

  it("encerrada no ano aparece com zero", () => {
    expect(porId(3)).toMatchObject({ encerrada: true, cotas: 0, custo: 0 });
    expect(porId(3).discriminacao).toBe("VALE3 (Vale), tudo vendido em 2026, XP");
    expect(observacaoDoInvestimento(porId(3))).toBe("encerrada no ano");
  });

  it("a que começou depois do ano ou acabou antes dele fica de fora", () => {
    expect(porId(4)).toBeUndefined();
    expect(porId(5)).toBeUndefined();
  });

  it("separa saldo de cotas e avisa quando tem ação (por causa dos BDRs)", () => {
    expect(r.saldo.map((l) => l.id)).toEqual([1, 6]);
    expect(r.cotas.map((l) => l.id)).toEqual([2, 3]);
    expect(r.temAcao).toBe(true);
  });
});

describe("ordem da parte 2", () => {
  it("ação, FII, ETF e cripto, com as encerradas no ano por último", () => {
    const apl = (id, classe) => ({ id, nome: `A${id}`, classe });
    const compra = (id) => ({ aplicacao_id: id, data: "2026-02-01", tipo: "aporte", valor: 10, quantidade: 1 });
    const aplicacoes = [apl(1, "cripto"), apl(2, "etf"), apl(3, "acao"), apl(4, "fii"), apl(5, "acao")];
    const movimentos = [
      ...[1, 2, 3, 4, 5].map(compra),
      { aplicacao_id: 3, data: "2026-06-01", tipo: "resgate", valor: 12, quantidade: 1 }, // vendeu tudo
    ];
    const r = investimentosNoFimDoAno(aplicacoes, movimentos, [], 2026, "2026-12-31");
    expect(r.cotas.map((l) => l.id)).toEqual([5, 4, 2, 1, 3]);
  });
});

// ---------------------------------------------------------------------
describe("texto da Discriminação", () => {
  const cotas = (n) => ({ cotas: n });

  it("ação: quantidade, código, nome e instituição", () => {
    const a = { nome: "Petrobras", classe: "acao", codigo: "PETR4", instituicao: "XP" };
    expect(discriminacao(a, cotas(100), 2026)).toBe("100 ações PETR4 (Petrobras), XP");
    expect(discriminacao(a, cotas(1), 2026)).toBe("1 ação PETR4 (Petrobras), XP");
  });

  it("BDR pelo código (31 a 39 no fim)", () => {
    expect(ehCodigoDeBDR("AAPL34")).toBe(true);
    expect(ehCodigoDeBDR("A1MD34")).toBe(true);
    expect(ehCodigoDeBDR("PETR4")).toBe(false);
    expect(ehCodigoDeBDR("TAEE11")).toBe(false);
    const a = { nome: "Apple", classe: "acao", codigo: "AAPL34" };
    expect(discriminacao(a, cotas(3), 2026)).toBe("3 BDRs AAPL34 (Apple)");
  });

  it("FII e ETF em cotas; cripto só com a quantidade", () => {
    expect(discriminacao({ nome: "MXRF11", classe: "fii", codigo: "MXRF11" }, cotas(50), 2026)).toBe(
      "50 cotas MXRF11",
    );
    expect(
      discriminacao({ nome: "Bitcoin", classe: "cripto", codigo: "BTC", instituicao: "Binance" }, cotas(0.05), 2026),
    ).toBe("0,05 BTC (Bitcoin), Binance");
  });

  it("renda fixa: nome, rentabilidade, vencimento e instituição; o que falta fica de fora", () => {
    const cdb = {
      nome: "CDB",
      classe: "renda_fixa",
      rentabilidade: "110% do CDI",
      vencimento: "2028-03-15",
      instituicao: "Santander",
    };
    expect(discriminacao(cdb, {}, 2026)).toBe("CDB, 110% do CDI, vence em 15/03/2028, Santander");
    expect(discriminacao({ nome: "Tesouro Selic", classe: "renda_fixa" }, {}, 2026)).toBe("Tesouro Selic");
    expect(discriminacao({ nome: "CDB", classe: "renda_fixa" }, {}, 2026, true)).toBe(
      "CDB, resgatado em 2026",
    );
  });
});

// ---------------------------------------------------------------------
describe("parte 3: proventos do ano", () => {
  const aplicacoes = [
    { id: 1, nome: "Itaú", classe: "acao", codigo: "ITUB4", instituicao: "XP" },
    { id: 2, nome: "MXRF11", classe: "fii", codigo: "MXRF11" },
    { id: 3, nome: "Sem provento", classe: "acao" },
  ];
  const p = (aplicacao_id, data, valor) => ({ aplicacao_id, data, tipo: "provento", valor });
  const movimentos = [
    p(1, "2026-03-01", "10.50"),
    p(1, "2026-09-01", "20"),
    p(1, "2027-01-02", "99"), // ano seguinte
    p(2, "2026-05-15", "8.10"),
    { aplicacao_id: 3, data: "2026-02-01", tipo: "aporte", valor: 100, quantidade: 1 },
  ];
  const r = proventosDoAno(aplicacoes, movimentos, 2026, "2026-12-31");

  it("o total do ano por aplicação, com o nome do provento da classe", () => {
    expect(r).toEqual([
      { id: 2, nome: "MXRF11", classe: "fii", rotulo: "Rendimentos de FII", instituicao: "", total: 8.1 },
      {
        id: 1,
        nome: "ITUB4 (Itaú)",
        classe: "acao",
        rotulo: "Dividendos e JCP",
        instituicao: "XP",
        total: 30.5,
      },
    ]);
  });
});

// ---------------------------------------------------------------------
describe("parte 4: pagamentos do ano", () => {
  const saude = { nome: "Saúde", grupo: "essencial" };
  const s = (id, data, valor, extra = {}) => ({
    id,
    data,
    tipo: "saida",
    valor,
    descricao: `Gasto ${id}`,
    categoria_id: 1,
    categorias: saude,
    compra_parcelada_id: null,
    parcela: null,
    ...extra,
  });
  // Dentista de R$ 3.000 em 10x, em outubro: 3 parcelas caem no ano
  const dentista = (id, data, parcela) =>
    s(id, data, 300, {
      descricao: "Dentista",
      compra_parcelada_id: 7,
      parcela,
      compras_parceladas: { valor_total: "3000.00", total_parcelas: 10 },
    });
  const saidas = [
    dentista(10, "2026-10-05", 1),
    dentista(11, "2026-11-05", 2),
    dentista(12, "2026-12-05", 3),
    // Parcela 3 de uma compra feita no ano anterior
    s(20, "2026-01-08", 100, {
      descricao: "Óculos",
      compra_parcelada_id: 8,
      parcela: 3,
      compras_parceladas: { valor_total: 300, total_parcelas: 3 },
    }),
    // Compra no cartão em dezembro, com fatura em janeiro: conta na data da compra
    s(30, "2026-12-28", 250, { descricao: "Consulta", forma_pagamento: "credito" }),
    s(40, "2026-06-01", 1500, {
      descricao: "Aluguel",
      categoria_id: 2,
      categorias: { nome: "Moradia", grupo: "fixo" },
    }),
    s(50, "2026-04-01", 80, { categoria_id: null, categorias: null, descricao: "Sem nada" }),
    // Aporte antigo, numa categoria de investimento
    s(60, "2026-02-01", 500, { categoria_id: 3, categorias: { nome: "Investir", grupo: "investimento" } }),
    s(70, "2027-01-03", 999), // ano seguinte
    { ...s(80, "2026-05-01", 10), tipo: "entrada" },
  ];
  const itens = itensDePagamento(saidas, 2026, "2026-12-31");
  const ids = (l) => l.map((i) => i.id);

  it("a compra parcelada aparece uma vez, na data da compra, com o total e as parcelas", () => {
    const d = itens.filter((i) => i.descricao === "Dentista");
    expect(d).toEqual([
      {
        id: 10,
        data: "2026-10-05",
        descricao: "Dentista",
        valor: 3000,
        parcelas: 10,
        categoria: 1,
        nomeCategoria: "Saúde",
      },
    ]);
  });

  it("as parcelas de uma compra do ano anterior não entram", () => {
    expect(ids(itens)).not.toContain(20);
  });

  it("a compra no cartão de dezembro entra no ano da compra", () => {
    expect(ids(itens)).toContain(30);
  });

  it("fora: ano seguinte, entradas e categoria de investimento", () => {
    expect(ids(itens)).not.toContain(70);
    expect(ids(itens)).not.toContain(80);
    expect(ids(itens)).not.toContain(60);
  });

  it("em ordem de data", () => {
    expect(ids(itens)).toEqual([50, 40, 10, 30]);
  });

  it("as categorias para escolher, com o total do ano; sem categoria também", () => {
    expect(categoriasDosPagamentos(itens)).toEqual([
      { chave: 2, nome: "Moradia", total: 1500, quantos: 1 },
      { chave: 1, nome: "Saúde", total: 3250, quantos: 2 },
      { chave: SEM_CATEGORIA, nome: "Sem categoria", total: 80, quantos: 1 },
    ]);
  });

  it("só as categorias escolhidas, cada uma com os pagamentos", () => {
    const r = pagamentosEscolhidos(itens, [1]);
    expect(r.map((c) => c.nome)).toEqual(["Saúde"]);
    expect(ids(r[0].itens)).toEqual([10, 30]);
  });

  it("na ordem em que foram passadas", () => {
    const r = pagamentosEscolhidos(itens, [SEM_CATEGORIA, 1, 99]);
    expect(r.map((c) => c.nome)).toEqual(["Sem categoria", "Saúde"]);
  });
});

// ---------------------------------------------------------------------
describe("tudo junto e o CSV", () => {
  const dados = {
    carteiras: [
      { id: 1, nome: "Nubank", tipo: "conta_corrente", saldo_inicial: 100, ativa: true },
      { id: 2, nome: "VA", tipo: "beneficio", saldo_inicial: 50, ativa: true },
      { id: 3, nome: "Reserva", tipo: "fundo_reserva", saldo_inicial: 10, ativa: true },
    ],
    movimentosDasCarteiras: [],
    aplicacoes: [
      { id: 1, nome: "Petrobras", classe: "acao", codigo: "PETR4", instituicao: "XP" },
    ],
    movimentos: [
      { aplicacao_id: 1, data: "2026-02-01", tipo: "aporte", valor: 300, quantidade: 10 },
      { aplicacao_id: 1, data: "2026-07-01", tipo: "provento", valor: 12 },
    ],
    atualizacoes: [],
    saidas: [
      {
        id: 1,
        data: "2026-03-02",
        tipo: "saida",
        valor: 200,
        descricao: "=HYPERLINK(\"x\")",
        categoria_id: 1,
        categorias: { nome: "Saúde", grupo: "essencial" },
      },
      {
        id: 2,
        data: "2026-03-03",
        tipo: "saida",
        valor: 50,
        descricao: "Cinema",
        categoria_id: 2,
        categorias: { nome: "Lazer", grupo: "discricionario" },
      },
    ],
  };
  const resumo = montarResumo(dados, 2026, "2027-03-10");

  it("monta as 4 partes do ano escolhido", () => {
    expect(resumo).toMatchObject({ ano: 2026, ate: "2026-12-31", anoAcabou: true });
    expect(resumo.contas.total).toBe(110);
    expect(resumo.investimentos.cotas).toHaveLength(1);
    expect(resumo.proventos[0].total).toBe(12);
    expect(resumo.pagamentos.categorias.map((c) => c.nome)).toEqual(["Lazer", "Saúde"]);
  });

  it("o ano que ainda não acabou conta até hoje", () => {
    const r = montarResumo(dados, 2026, "2026-12-25");
    expect(r).toMatchObject({ ate: "2026-12-25", anoAcabou: false });
  });

  const csv = linhas(csvDoResumo(resumo, [1]));

  it("tem o cabeçalho com a parte e a Discriminação", () => {
    expect(csv[0]).toBe("Parte;Nome;Discriminação;Data;Quantidade;Valor;Observação");
  });

  it("uma linha por conta (sem o benefício), aplicação, provento e pagamento escolhido", () => {
    expect(csv.slice(1)).toEqual([
      "1. Contas;Nubank;Conta corrente;31/12/2026;;100,00;",
      "1. Contas;Reserva;Fundo de reserva;31/12/2026;;10,00;se for o mesmo dinheiro de uma aplicação, declare uma vez só",
      "2. Investimentos;Petrobras;10 ações PETR4 (Petrobras), XP;31/12/2026;10;300,00;custo pelo preço médio",
      "3. Proventos;PETR4 (Petrobras);Dividendos e JCP, XP;;;12,00;",
      `4. Pagamentos;"'=HYPERLINK(""x"")";Saúde;02/03/2026;;200,00;`,
    ]);
  });

  it("começa com o BOM, para o Excel abrir os acentos", () => {
    expect(csvDoResumo(resumo, []).startsWith(BOM)).toBe(true);
  });
});

// ---------------------------------------------------------------------
describe("escolha das categorias e lista do que juntar", () => {
  const categorias = [
    { chave: 1, nome: "Mercado", total: 6000 },
    { chave: 2, nome: "Saúde", total: 3500 },
    { chave: 3, nome: "Moradia", total: 21600 },
    { chave: 4, nome: "Educação dos filhos", total: 3600 },
    { chave: 5, nome: "Farmácia", total: 400 },
  ];

  it("saúde e educação já vêm marcadas, pelo nome, sem ligar para acento", () => {
    expect(categoriasParaComecar(categorias)).toEqual([2, 4]);
  });

  it("as marcadas primeiro, depois as de maior total", () => {
    expect(ordemDasCategorias(categorias, [2, 4]).map((c) => c.chave)).toEqual([4, 2, 3, 1, 5]);
  });

  it("a lista do que juntar é fixa e pede o recibo do ano passado", () => {
    expect(PARA_JUNTAR).toHaveLength(9);
    expect(PARA_JUNTAR.some((t) => t.includes("12 dígitos"))).toBe(true);
  });
});
