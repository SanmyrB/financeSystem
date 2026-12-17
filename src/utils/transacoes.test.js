import { describe, expect, it } from "vitest";
import {
  AUTOR_APAGADO,
  AUTOR_SAIU,
  ajustarRascunho,
  autorDe,
  autoresDoMes,
  chaveConta,
  contasDoMes,
  ehReflexo,
  filtrar,
  nomeDaConta,
  pagoComDinheiroProprio,
  podeMudarValor,
  quemPagou,
  selecionaveis,
  gerarCSV,
  ordenar,
  paraBanco,
  nomesDosMembros,
  paraRascunho,
  sinal,
  validarRascunho,
} from "./transacoes";

const nomes = {
  carteiras: [
    { id: 1, nome: "Conta", ativa: true },
    { id: 2, nome: "Reserva", ativa: true },
  ],
  cartoes: [{ id: 5, nome: "Nubank", ativo: true }],
};

describe("gerarCSV", () => {
  const BOM = String.fromCharCode(0xfeff);
  const linhas = (csv) => csv.replace(BOM, "").split("\r\n");

  it("abre direto no Excel em português: BOM, ';' e vírgula decimal", () => {
    const csv = gerarCSV(
      [
        {
          data: "2026-12-05",
          descricao: "Mercado",
          tipo: "saida",
          categorias: { nome: "Mercado" },
          forma_pagamento: "pix",
          carteira_id: 1,
          valor: "12.5",
        },
        {
          data: "2026-12-06",
          descricao: "Salário",
          tipo: "entrada",
          forma_pagamento: "pix",
          carteira_id: 1,
          valor: "5000",
        },
      ],
      nomes,
    );
    expect(csv.startsWith(BOM)).toBe(true);
    expect(linhas(csv)).toEqual([
      "Data;Descrição;Tipo;Categoria;Conta;Forma;Parcela;Valor",
      "05/12/2026;Mercado;Saída;Mercado;Conta;Pix;;-12,50",
      "06/12/2026;Salário;Entrada;;Conta;Pix;;5000,00",
    ]);
  });

  it("texto que começa com = + - @ não vira fórmula no Excel", () => {
    const csv = gerarCSV(
      [
        {
          data: "2026-12-05",
          descricao: '=HYPERLINK("http://x";"a")',
          tipo: "saida",
          categorias: { nome: "+Mercado" },
          forma_pagamento: "debito",
          carteira_id: 3,
          valor: "1",
        },
      ],
      { carteiras: [{ id: 3, nome: "@Conta" }], cartoes: [] },
    );
    expect(linhas(csv)[1]).toBe(
      `05/12/2026;"'=HYPERLINK(""http://x"";""a"")";Saída;'+Mercado;'@Conta;Débito;;-1,00`,
    );
  });

  it("aspas, ';' e quebras de linha (inclusive \\r) ficam entre aspas", () => {
    const csv = gerarCSV(
      [
        {
          data: "2026-12-05",
          descricao: "linha 1\rlinha 2",
          tipo: "transferencia",
          forma_pagamento: "pix",
          carteira_id: 1,
          carteira_destino_id: 2,
          valor: "100",
        },
      ],
      nomes,
    );
    // Transferência não é entrada nem saída: vai com valor zero
    expect(linhas(csv.replace('"linha 1\rlinha 2"', "X"))[1]).toBe(
      "05/12/2026;X;Transferência;;Conta → Reserva;Pix;;0,00",
    );
  });
});

describe("sinal", () => {
  it("entrada soma, transferência é neutra e o resto diminui", () => {
    expect(sinal({ tipo: "entrada" })).toBe(1);
    expect(sinal({ tipo: "transferencia" })).toBe(0);
    expect(sinal({ tipo: "saida" })).toBe(-1);
    expect(sinal({ tipo: "pagamento_fatura" })).toBe(-1);
  });
});

describe("filtrar", () => {
  const lista = [
    { id: 1, tipo: "saida", descricao: "Supermercado São Luís", categoria_id: 2, categorias: { nome: "Mercado" }, forma_pagamento: "debito", carteira_id: 1 },
    { id: 2, tipo: "saida", descricao: "Cinema", categoria_id: 3, categorias: { nome: "Lazer" }, forma_pagamento: "credito", cartao_id: 5 },
    { id: 3, tipo: "entrada", descricao: "Salário", categoria_id: 1, categorias: { nome: "Salário" }, forma_pagamento: "pix", carteira_id: 1 },
  ];
  const base = { busca: "", tipo: "todos", categoria: "", conta: "", forma: "" };
  const ids = (filtros) => filtrar(lista, { ...base, ...filtros }, nomes).map((l) => l.id);

  it("busca sem acento e sem diferenciar maiúsculas", () => {
    expect(ids({ busca: "SAO LUIS" })).toEqual([1]);
  });

  it("busca também pela categoria e pela conta", () => {
    expect(ids({ busca: "lazer" })).toEqual([2]);
    expect(ids({ busca: "nubank" })).toEqual([2]);
  });

  it("filtra por tipo, categoria, conta e forma", () => {
    expect(ids({ tipo: "entrada" })).toEqual([3]);
    expect(ids({ categoria: "2" })).toEqual([1]);
    expect(ids({ conta: "carteira:1" })).toEqual([1, 3]);
    expect(ids({ conta: "cartao:5" })).toEqual([2]);
    expect(ids({ forma: "pix" })).toEqual([3]);
  });
});

describe("ordenar", () => {
  const lista = [
    { id: 1, data: "2026-12-01", descricao: "b", valor: "10" },
    { id: 2, data: "2026-12-03", descricao: "a", valor: "50" },
    { id: 3, data: "2026-12-03", descricao: "c", valor: "10" },
  ];
  const ids = (ordem) => ordenar(lista, ordem).map((l) => l.id);

  it("ordena por valor e, no empate, o mais novo primeiro", () => {
    expect(ids({ campo: "valor", dir: "desc" })).toEqual([2, 3, 1]);
    expect(ids({ campo: "valor", dir: "asc" })).toEqual([3, 1, 2]);
  });

  it("ordena por data e por descrição", () => {
    expect(ids({ campo: "data", dir: "asc" })).toEqual([1, 3, 2]);
    expect(ids({ campo: "descricao", dir: "asc" })).toEqual([2, 1, 3]);
  });

  it("não altera a lista original", () => {
    ordenar(lista, { campo: "valor", dir: "desc" });
    expect(lista.map((l) => l.id)).toEqual([1, 2, 3]);
  });
});

describe("edição na tabela", () => {
  const lancamento = {
    tipo: "saida",
    data: "2026-12-05",
    descricao: "Mercado",
    categoria_id: 2,
    valor: "1234.5",
    forma_pagamento: "debito",
    carteira_id: 1,
    cartao_id: null,
  };

  it("ida e volta: o banco recebe o mesmo valor", () => {
    const r = paraRascunho(lancamento);
    expect(r.valor).toBe("1234,50");
    expect(paraBanco(r)).toEqual({
      data: "2026-12-05",
      descricao: "Mercado",
      tipo: "saida",
      valor: 1234.5,
      forma_pagamento: "debito",
      categoria_id: 2,
      carteira_id: 1,
      cartao_id: null,
    });
  });

  it("lê o valor digitado com separador de milhar", () => {
    expect(paraBanco({ ...paraRascunho(lancamento), valor: "1.234,56" }).valor).toBe(1234.56);
  });

  it("ponto nos centavos (teclado de celular) não vira milhar", () => {
    expect(paraBanco({ ...paraRascunho(lancamento), valor: "12.50" }).valor).toBe(12.5);
  });

  it("valor que não é número não passa na validação", () => {
    expect(validarRascunho({ ...paraRascunho(lancamento), valor: "1.2.3" })).toBe(
      "Informe um valor maior que zero.",
    );
  });

  it("no crédito grava o cartão e não a carteira", () => {
    const r = { ...paraRascunho(lancamento), forma_pagamento: "credito", cartao_id: "5" };
    expect(paraBanco(r)).toMatchObject({ carteira_id: null, cartao_id: 5 });
  });

  it("trocar para entrada limpa a categoria e tira o crédito", () => {
    const r = { ...paraRascunho(lancamento), forma_pagamento: "credito", cartao_id: "5" };
    const n = ajustarRascunho(r, { tipo: "entrada" }, nomes);
    expect(n.categoria_id).toBe("");
    expect(n.forma_pagamento).toBe("debito");
  });

  it("escolher crédito sem cartão usa o primeiro cartão ativo", () => {
    const r = { ...paraRascunho(lancamento), cartao_id: "" };
    expect(ajustarRascunho(r, { forma_pagamento: "credito" }, nomes).cartao_id).toBe("5");
  });

  it("valida o rascunho antes de salvar", () => {
    const r = paraRascunho(lancamento);
    expect(validarRascunho(r)).toBe("");
    expect(validarRascunho({ ...r, descricao: "  " })).toBe("Informe a descrição.");
    expect(validarRascunho({ ...r, valor: "0" })).toBe("Informe um valor maior que zero.");
    expect(validarRascunho({ ...r, categoria_id: "" })).toBe("Escolha uma categoria.");
    expect(validarRascunho({ ...r, forma_pagamento: "credito", cartao_id: "" })).toBe(
      "Escolha um cartão.",
    );
  });
});

describe("quem lançou (Família)", () => {
  const membros = [
    { id: "eu", nome: "Sanmyr Borges", eu: true },
    { id: "ana", nome: "Ana Souza", eu: false },
  ];
  const autores = nomesDosMembros(membros);

  it("usa o primeiro nome e marca quem está usando", () => {
    expect(autores.get("eu")).toEqual({ nome: "Sanmyr", eu: true });
    expect(autores.get("ana")).toEqual({ nome: "Ana", eu: false });
  });

  it("primeiro nome repetido: usa o nome inteiro", () => {
    const m = nomesDosMembros([
      { id: "a", nome: "Ana Souza" },
      { id: "b", nome: " Ana  Lima " },
      { id: "c", nome: "" },
    ]);
    expect(m.get("a").nome).toBe("Ana Souza");
    expect(m.get("b").nome).toBe("Ana  Lima");
    expect(m.get("c").nome).toBe("Sem nome");
  });

  it("você, outro membro, quem saiu e conta apagada", () => {
    expect(autorDe({ criado_por: "eu" }, autores)).toMatchObject({
      chave: "eu",
      rotulo: "Você",
      frase: "você",
      nome: "Sanmyr",
    });
    expect(autorDe({ criado_por: "ana" }, autores)).toMatchObject({
      chave: "ana",
      rotulo: "Ana",
      frase: "Ana",
    });
    expect(autorDe({ criado_por: "bia" }, autores)).toMatchObject({
      chave: AUTOR_SAIU,
      rotulo: "Saiu da Família",
    });
    expect(autorDe({ criado_por: null }, autores)).toMatchObject({
      chave: AUTOR_APAGADO,
      rotulo: "Conta apagada",
    });
  });

  const lista = [
    { id: 1, tipo: "saida", descricao: "Mercado", criado_por: "ana", forma_pagamento: "pix", carteira_id: 1 },
    { id: 2, tipo: "saida", descricao: "Farmácia", criado_por: null, forma_pagamento: "pix", carteira_id: 1 },
    { id: 3, tipo: "saida", descricao: "Padaria", criado_por: "eu", forma_pagamento: "pix", carteira_id: 1 },
    { id: 4, tipo: "saida", descricao: "Luz", criado_por: "bia", forma_pagamento: "pix", carteira_id: 1 },
    { id: 5, tipo: "entrada", descricao: "Salário", criado_por: "ana", forma_pagamento: "pix", carteira_id: 1 },
  ];

  it("filtro: você primeiro, depois os outros, quem saiu e as contas apagadas", () => {
    expect(autoresDoMes(lista, autores)).toEqual([
      { chave: "eu", rotulo: "Você" },
      { chave: "ana", rotulo: "Ana" },
      { chave: AUTOR_SAIU, rotulo: "Saiu da Família" },
      { chave: AUTOR_APAGADO, rotulo: "Conta apagada" },
    ]);
  });

  const base = { busca: "", tipo: "todos", categoria: "", conta: "", forma: "", autor: "" };
  const ids = (filtros, a = autores) =>
    filtrar(lista, { ...base, ...filtros }, nomes, a).map((l) => l.id);

  it("filtra por quem lançou e junta com os outros filtros", () => {
    expect(ids({ autor: "ana" })).toEqual([1, 5]);
    expect(ids({ autor: "ana", tipo: "saida" })).toEqual([1]);
    expect(ids({ autor: AUTOR_SAIU })).toEqual([4]);
    expect(ids({ autor: AUTOR_APAGADO })).toEqual([2]);
  });

  it("busca pelo nome de quem lançou, e por \"você\"", () => {
    expect(ids({ busca: "ana" })).toEqual([1, 5]);
    expect(ids({ busca: "voce" })).toEqual([3]);
    expect(ids({ busca: "sanmyr" })).toEqual([3]);
  });

  it("fora da Família, sem autores, nada muda", () => {
    expect(ids({}, null)).toEqual([1, 2, 3, 4, 5]);
    expect(ids({ busca: "ana" }, null)).toEqual([]);
  });

  it("a planilha da Família ganha \"Lançado por\", com o nome e sem \"Você\"", () => {
    const csv = gerarCSV(
      [
        { ...lista[2], data: "2026-12-05", valor: "10" },
        { ...lista[0], data: "2026-12-06", valor: "20" },
      ],
      nomes,
      { autores },
    );
    const [cabecalho, primeira, segunda] = csv.replace(String.fromCharCode(0xfeff), "").split("\r\n");
    expect(cabecalho.split(";").slice(0, 3)).toEqual(["Data", "Descrição", "Lançado por"]);
    expect(primeira.split(";")[2]).toBe("Sanmyr");
    expect(segunda.split(";")[2]).toBe("Ana");
  });

  it("nome que começa com = não vira fórmula na planilha", () => {
    const perigo = nomesDosMembros([{ id: "x", nome: "=HYPERLINK(\"a\")" }]);
    const csv = gerarCSV(
      [{ ...lista[0], criado_por: "x", data: "2026-12-05", valor: "1" }],
      nomes,
      { autores: perigo },
    );
    expect(csv).toContain(`"'=HYPERLINK(""a"")"`);
  });
});

describe("gasto da casa pago com o dinheiro de alguém (Família)", () => {
  const membros = [
    { id: "eu", nome: "Sanmyr Borges", eu: true },
    { id: "ana", nome: "Ana Souza", eu: false },
  ];
  const autores = nomesDosMembros(membros);
  const gasto = (pago_por, extra = {}) => ({
    id: 9,
    data: "2026-12-10",
    descricao: "Mercado",
    tipo: "saida",
    valor: 800,
    forma_pagamento: "credito",
    categoria_id: 3,
    carteira_id: null,
    cartao_id: null,
    pago_por,
    ...extra,
  });

  it("reconhece o gasto sem conta e o reflexo", () => {
    expect(pagoComDinheiroProprio(gasto("eu"))).toBe(true);
    expect(pagoComDinheiroProprio(gasto(null))).toBe(true); // conta apagada
    expect(pagoComDinheiroProprio(gasto("eu", { cartao_id: 5 }))).toBe(false);
    expect(pagoComDinheiroProprio(gasto("eu", { tipo: "entrada" }))).toBe(false);
    expect(ehReflexo({ reflexo_de: 9 })).toBe(true);
    expect(ehReflexo({ reflexo_de: null })).toBe(false);
  });

  it("quem pagou: você, outro membro, quem saiu e conta apagada", () => {
    expect(quemPagou(gasto("eu"), autores)).toMatchObject({
      rotulo: "Seu dinheiro",
      planilha: "Dinheiro de Sanmyr",
      eu: true,
      membro: true,
    });
    expect(quemPagou(gasto("ana"), autores)).toMatchObject({
      rotulo: "Dinheiro de Ana",
      eu: false,
      membro: true,
    });
    expect(quemPagou(gasto("bia"), autores)).toMatchObject({
      chave: AUTOR_SAIU,
      rotulo: "Dinheiro de quem saiu",
    });
    expect(quemPagou(gasto(null), autores)).toMatchObject({
      chave: AUTOR_APAGADO,
      rotulo: "Dinheiro de conta apagada",
    });
  });

  it("só quem pagou muda o valor; se saiu ou apagou a conta, quem ficou pode", () => {
    expect(podeMudarValor(gasto("eu"), autores)).toBe(true);
    expect(podeMudarValor(gasto("ana"), autores)).toBe(false);
    expect(podeMudarValor(gasto("bia"), autores)).toBe(true);
    expect(podeMudarValor(gasto(null), autores)).toBe(true);
    // lançamento comum: sem trava
    expect(podeMudarValor(gasto("ana", { cartao_id: 5 }), autores)).toBe(true);
  });

  it("coluna Conta, filtro por conta e planilha", () => {
    expect(nomeDaConta(gasto("ana"), nomes, autores)).toBe("Dinheiro de Ana");
    expect(nomeDaConta(gasto("ana"), nomes)).toBe("Dinheiro de quem pagou");
    expect(chaveConta(gasto("ana"), autores)).toBe("dinheiro:ana");
    expect(chaveConta(gasto("bia"), autores)).toBe(`dinheiro:${AUTOR_SAIU}`);
    const lista = [
      gasto("ana"),
      gasto("eu", { id: 10 }),
      gasto("ana", { id: 11, cartao_id: 5 }),
    ];
    expect(contasDoMes(lista, nomes, autores)).toEqual([
      { chave: "dinheiro:ana", nome: "Dinheiro de Ana" },
      { chave: "cartao:5", nome: "Nubank (cartão)" },
      { chave: "dinheiro:eu", nome: "Seu dinheiro" },
    ]);
    const filtros = {
      busca: "",
      tipo: "todos",
      categoria: "",
      conta: "dinheiro:ana",
      forma: "",
      autor: "",
    };
    expect(filtrar(lista, filtros, nomes, autores).map((l) => l.id)).toEqual([9]);
    expect(
      filtrar(lista, { ...filtros, conta: "", busca: "seu dinheiro" }, nomes, autores).map(
        (l) => l.id,
      ),
    ).toEqual([10]);
    // A planilha pode ir para a outra pessoa: nada de "Seu dinheiro"
    const csv = gerarCSV([gasto("eu", { criado_por: "eu" })], nomes, { autores });
    expect(csv).toContain("Dinheiro de Sanmyr");
    expect(csv).not.toContain("Seu dinheiro");
  });

  it("edição pela Família: muda valor, data, descrição e categoria, nunca a conta nem a forma", () => {
    const r = paraRascunho(gasto("eu"));
    expect(r.dinheiroProprio).toBe(true);
    // trocar a descrição não inventa uma conta da Família
    const n = ajustarRascunho(r, { descricao: "Feira" }, nomes);
    expect(n.cartao_id).toBe("");
    expect(validarRascunho({ ...n, valor: "900" })).toBe("");
    expect(paraBanco({ ...n, valor: "900", data: "2026-12-12" })).toEqual({
      data: "2026-12-12",
      descricao: "Feira",
      valor: 900,
      categoria_id: 3,
    });
  });

  it("reflexo: sem categoria, e só a conta, o cartão e a forma vão para o banco", () => {
    const reflexo = {
      ...gasto(null),
      pago_por: null,
      categoria_id: null,
      cartao_id: 5,
      reflexo_de: 9,
    };
    const r = paraRascunho(reflexo);
    expect(r.reflexo).toBe(true);
    expect(validarRascunho(r)).toBe("");
    const n = ajustarRascunho(r, { forma_pagamento: "debito" }, nomes);
    expect(paraBanco(n)).toEqual({
      forma_pagamento: "debito",
      carteira_id: 1,
      cartao_id: null,
    });
  });

  it("o reflexo não entra na seleção em lote", () => {
    const lista = [gasto("eu"), { ...gasto(null), id: 12, cartao_id: 5, reflexo_de: 9 }];
    expect(selecionaveis(lista).map((l) => l.id)).toEqual([9]);
  });
});
