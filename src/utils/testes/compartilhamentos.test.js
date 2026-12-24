import { describe, expect, it } from "vitest";
import {
  chaveDoNome,
  naCategoriaDaCasa,
  semCategoriaDaCasa,
  faturasDaCasa,
  categoriasPorNome,
  divididoNaFamilia,
  gastoDaJanela,
  orcadosPorNome,
  quantoCadaUmPagou,
  comQuemAoLigar,
  comQuemAoMudar,
  jeitoDeDesligar,
  linhasDaLista,
  nomesQueFaltam,
} from "../compartilhamentos";
import { juntarNomes, normalizar } from "../texto";
import { separarPeloMes } from "../competencia";

const membros = [
  { id: "eu", nome: "Sanmyr", eu: true },
  { id: "ana", nome: "Ana", eu: false },
  { id: "bia", nome: "Bia", eu: false },
];

describe("normalizar", () => {
  it("ignora acento, maiúsculas e espaços", () => {
    expect(normalizar("  Luz e  Água ")).toBe("luz e agua");
    expect(normalizar("FARMÁCIA")).toBe(normalizar("farmacia"));
  });
  it("vazio vira texto vazio", () => {
    expect(normalizar(null)).toBe("");
  });
});

describe("linhasDaLista", () => {
  const categorias = [
    { id: 1, nome: "Mercado", tipo: "saida", privada: false, ativa: true },
    { id: 2, nome: "Salário", tipo: "entrada", privada: false, ativa: true },
    { id: 3, nome: "Terapia", tipo: "saida", privada: true, ativa: true },
    { id: 4, nome: "Antiga", tipo: "saida", privada: false, ativa: false },
    { id: 5, nome: "Antiga dividida", tipo: "saida", privada: false, ativa: false },
    { id: 6, nome: "Aluguel", tipo: "saida", privada: false, ativa: true },
  ];
  const compartilhamentos = [
    { id: 10, categoria_id: 1, com_quem: ["ana"], ate: null },
    { id: 11, categoria_id: 5, com_quem: ["ana"], ate: "2026-11-01" },
  ];

  it("só saídas não privadas; desativada só se estiver dividida; em ordem de nome", () => {
    const linhas = linhasDaLista(categorias, compartilhamentos);
    expect(linhas.map((l) => l.categoria.id)).toEqual([6, 5, 1]);
  });

  it("ligada só quando vale agora (sem 'até')", () => {
    const linhas = linhasDaLista(categorias, compartilhamentos);
    const de = (id) => linhas.find((l) => l.categoria.id === id);
    expect(de(1).ligada).toBe(true);
    expect(de(5).ligada).toBe(false);
    expect(de(5).compartilhamento.id).toBe(11);
    expect(de(6).compartilhamento).toBeNull();
  });

  it("marca as que têm o nome de uma categoria da Família", () => {
    const linhas = linhasDaLista(categorias, [], ["mercado ", "Condomínio"]);
    expect(linhas.find((l) => l.categoria.id === 1).nomeDaCasa).toBe(true);
    expect(linhas.find((l) => l.categoria.id === 6).nomeDaCasa).toBe(false);
  });

  it("sem dados ainda: lista vazia", () => {
    expect(linhasDaLista(undefined, undefined)).toEqual([]);
  });
});

describe("nomesQueFaltam", () => {
  const daFamilia = [
    { nome: "Mercado", tipo: "saida", grupo: "essencial" },
    { nome: "Condomínio", tipo: "saida", grupo: "fixo" },
    { nome: "Contribuições", tipo: "entrada", grupo: null },
    { nome: "Viagens", tipo: "saida", grupo: "discricionario", ativa: false },
    { nome: "Luz e água", tipo: "saida", grupo: "fixo" },
  ];

  it("só as saídas ativas da Família que a pessoa ainda não tem", () => {
    const pessoais = [
      { nome: "mercado", tipo: "saida" },
      { nome: "Luz e Agua", tipo: "saida" },
    ];
    expect(nomesQueFaltam(daFamilia, pessoais)).toEqual([
      { nome: "Condomínio", grupo: "fixo" },
    ]);
  });

  it("um nome que a pessoa já usa numa entrada também conta como existente", () => {
    const pessoais = [{ nome: "Condomínio", tipo: "entrada" }];
    expect(nomesQueFaltam(daFamilia, pessoais).map((n) => n.nome)).toEqual([
      "Luz e água",
      "Mercado",
    ]);
  });

  it("não repete nomes iguais", () => {
    const repetidos = [
      { nome: "Mercado", tipo: "saida" },
      { nome: "MERCADO", tipo: "saida" },
    ];
    expect(nomesQueFaltam(repetidos, [])).toHaveLength(1);
  });
});

describe("com quem", () => {
  it("ao ligar, com todas as outras pessoas", () => {
    expect(comQuemAoLigar(membros)).toEqual(["ana", "bia"]);
  });

  it("ao mudar, mantém quem já saiu da Família", () => {
    expect(comQuemAoMudar(["ana", "caio"], membros, ["bia"])).toEqual(["bia", "caio"]);
  });

  it("ao mudar, não repete", () => {
    expect(comQuemAoMudar(["ana"], membros, ["ana", "ana"])).toEqual(["ana"]);
  });
});

describe("jeitoDeDesligar", () => {
  it("ligada neste mês: desfaz tudo", () => {
    const c = { criado_em: new Date(2026, 11, 3, 10).toISOString() };
    expect(jeitoDeDesligar(c, "2026-12")).toBe("desfazer");
  });
  it("ligada num mês anterior: só para de dividir", () => {
    const c = { criado_em: new Date(2026, 10, 28, 10).toISOString() };
    expect(jeitoDeDesligar(c, "2026-12")).toBe("parar");
  });
});

it("juntarNomes", () => {
  expect(juntarNomes([])).toBe("");
  expect(juntarNomes(["Ana"])).toBe("Ana");
  expect(juntarNomes(["Ana", "Bia", "Caio"])).toBe("Ana, Bia e Caio");
});

describe("janela da Família", () => {
  const daCasa = categoriasPorNome([
    { nome: "Mercado", tipo: "saida", grupo: "essencial" },
    { nome: "Contribuições", tipo: "entrada", grupo: null },
  ]);
  const linha = {
    id: 7, dono: "ana", categoria: "mercado ", valor: "120.50", data: "2026-11-28",
    data_que_conta: "2026-12-12", cartao_id: 3, cartao: "Roxinho", parcela: 2,
    total_parcelas: 5, participantes: ["ana", "eu"],
  };

  it("vira um lançamento de saída sem descrição, com a categoria da casa de mesmo nome", () => {
    const g = gastoDaJanela(linha, daCasa);
    expect(g).toMatchObject({
      id: 7, tipo: "saida", valor: 120.5, descricao: null, data: "2026-11-28",
      dataQueConta: "2026-12-12", mes: "2026-12", forma_pagamento: "credito",
      cartao: "Roxinho", parcela: 2, total_parcelas: 5, dono: "ana",
      categoria_id: "nome:mercado", categorias: { nome: "Mercado", grupo: "essencial" },
    });
  });

  it("sem categoria da casa de mesmo nome, fica o nome de quem lançou, sem grupo", () => {
    const g = gastoDaJanela({ ...linha, categoria: "Uber", cartao_id: null, cartao: null }, daCasa);
    expect(g.categorias).toEqual({ nome: "Uber", grupo: null });
    expect(g.forma_pagamento).toBeNull();
  });

  it("separa o que conta no mês do que tem data no mês", () => {
    const a = gastoDaJanela(linha, daCasa); // comprado em novembro, conta em dezembro
    const b = gastoDaJanela({ ...linha, id: 8, data: "2026-12-20", data_que_conta: "2027-01-12" }, daCasa);
    const { lista, porData } = separarPeloMes([a, b], "2026-12-01", "2027-01-01");
    expect(lista.map((g) => g.id)).toEqual([7]);
    expect(porData.map((g) => g.id)).toEqual([8]);
  });

  it("orçado pelo nome, só das saídas ativas com valor", () => {
    expect(
      orcadosPorNome([
        { nome: "Mercado", tipo: "saida", valor_orcado: 900, ativa: true },
        { nome: "Lazer", tipo: "saida", valor_orcado: null, ativa: true },
        { nome: "Viagens", tipo: "saida", valor_orcado: 300, ativa: false },
      ]),
    ).toEqual([{ categoria_id: "nome:mercado", valor: 900 }]);
  });

  it("quanto cada um pagou", () => {
    expect(
      quantoCadaUmPagou([
        { dono: "ana", valor: 10.1 },
        { dono: "eu", valor: 50 },
        { dono: "ana", valor: 0.2 },
      ]),
    ).toEqual([{ id: "eu", valor: 50 }, { id: "ana", valor: 10.3 }]);
  });
});

describe("divididoNaFamilia", () => {
  const porCategoria = new Map([
    [1, { id: 10, categoria_id: 1, ate: null }],
    [2, { id: 11, categoria_id: 2, ate: "2026-11-01" }],
  ]);
  it("saída de categoria dividida aparece", () => {
    expect(divididoNaFamilia({ tipo: "saida", categoria_id: 1, data: "2026-12-05" }, porCategoria)?.id).toBe(10);
  });
  it("depois do último mês dividido, não aparece", () => {
    expect(divididoNaFamilia({ tipo: "saida", categoria_id: 2, data: "2026-11-30" }, porCategoria)?.id).toBe(11);
    expect(divididoNaFamilia({ tipo: "saida", categoria_id: 2, data: "2026-12-01" }, porCategoria)).toBeNull();
  });
  it("entrada, privado ou categoria não dividida não aparecem", () => {
    expect(divididoNaFamilia({ tipo: "entrada", categoria_id: 1, data: "2026-12-05" }, porCategoria)).toBeNull();
    expect(divididoNaFamilia({ tipo: "saida", privado: true, categoria_id: 1, data: "2026-12-05" }, porCategoria)).toBeNull();
    expect(divididoNaFamilia({ tipo: "saida", categoria_id: 3, data: "2026-12-05" }, porCategoria)).toBeNull();
    expect(divididoNaFamilia({ tipo: "saida", categoria_id: 1, data: "2026-12-05" }, null)).toBeNull();
  });
});

describe("faturasDaCasa", () => {
  const credito = (id, dono, cartao_id, cartao, valor, data, conta, extra = {}) => ({
    id, dono, cartao_id, cartao, valor, data, dataQueConta: conta, mes: conta.slice(0, 7),
    tipo: "saida", categorias: { nome: "Mercado" }, ...extra,
  });
  const gastos = [
    credito(1, "ana", 3, "Roxinho", 90, "2026-11-28", "2026-12-12", { parcela: 1, total_parcelas: 3 }),
    credito(2, "ana", 3, "Roxinho", 90, "2026-12-28", "2027-01-12", { parcela: 2, total_parcelas: 3 }),
    credito(3, "eu", 7, "Nubank", 200.1, "2026-12-03", "2026-12-15"),
    credito(4, "eu", 7, "Nubank", 50.2, "2026-12-05", "2026-12-15"),
    credito(5, "eu", 7, "Nubank", 999, "2026-10-01", "2026-11-15"), // fatura de um mês que já passou
    { id: 6, dono: "eu", cartao_id: null, valor: 40, data: "2026-12-06", dataQueConta: "2026-12-06", mes: "2026-12" }, // à vista
  ];

  it("só o crédito, do mês escolhido em diante, por mês, pessoa e cartão", () => {
    const meses = faturasDaCasa(gastos, "2026-12", ["eu", "ana"]);
    expect(meses.map((m) => [m.mes, m.valor, m.compras])).toEqual([
      ["2026-12", 340.3, 3],
      ["2027-01", 90, 1],
    ]);
    const dez = meses[0].faturas;
    expect(dez.map((f) => [f.dono, f.cartao, f.vencimento, f.valor, f.compras])).toEqual([
      ["eu", "Nubank", "2026-12-15", 250.3, 2],
      ["ana", "Roxinho", "2026-12-12", 90, 1],
    ]);
    // Os itens do mais novo para o mais antigo
    expect(dez[0].itens.map((i) => i.id)).toEqual([4, 3]);
  });

  it("sem compras no crédito, nenhuma fatura", () => {
    expect(faturasDaCasa([gastos[5]], "2026-12")).toEqual([]);
  });
});

describe("orçamento da Família pelo nome", () => {
  const casa = [
    { id: 100, nome: "Mercado", tipo: "saida" },
    { id: 101, nome: "Luz e água", tipo: "saida" },
    { id: 120, nome: "Contribuições", tipo: "entrada" },
  ];
  const g = (id, nome, valor) => ({ id, valor, tipo: "saida", categoria_id: chaveDoNome(nome), categorias: { nome } });

  it("o gasto vai para a categoria da casa de mesmo nome; sem nome igual, fica de fora", () => {
    const lista = naCategoriaDaCasa([g(1, "mercado", 10), g(2, "Luz e Água", 20), g(3, "Uber", 30)], casa);
    expect(lista.map((x) => x.categoria_id)).toEqual([100, 101, "nome:uber"]);
  });

  it("os sem categoria da casa, somados pelo nome", () => {
    const lista = naCategoriaDaCasa(
      [g(1, "Uber", 30), g(2, "uber", 5.5), g(3, "Aluguel", 1800), g(4, "Mercado", 10)],
      casa,
    );
    expect(semCategoriaDaCasa(lista)).toEqual([
      { chave: "nome:aluguel", nome: "Aluguel", valor: 1800 },
      { chave: "nome:uber", nome: "Uber", valor: 35.5 },
    ]);
  });
});
