import { describe, expect, it } from "vitest";
import {
  ajustarRascunho,
  filtrar,
  selecionaveis,
  ordenar,
  rotuloDoDia,
  totaisPorDia,
  paraBanco,
  paraRascunho,
  validarRascunho,
} from "../transacoes";
import { nomeDaConta, sinal } from "../lancamentos";
import { gerarCSV } from "../exportacao";
import { nomesDosMembros } from "../membros";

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

describe("nomeDaConta", () => {
  it("cartão no crédito, carteira no resto, origem e destino na transferência", () => {
    expect(nomeDaConta({ forma_pagamento: "credito", cartao_id: 5 }, nomes)).toBe("Nubank");
    expect(nomeDaConta({ forma_pagamento: "pix", carteira_id: 1 }, nomes)).toBe("Conta");
    expect(
      nomeDaConta({ tipo: "transferencia", carteira_id: 1, carteira_destino_id: 2 }, nomes),
    ).toBe("Conta → Reserva");
    expect(nomeDaConta({ forma_pagamento: "debito", carteira_id: 99 }, nomes)).toBe("—");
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

describe("nomes das pessoas da Família", () => {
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
});

describe("seleção em lote", () => {
  it("só entradas e saídas entram", () => {
    const lista = [
      { id: 1, tipo: "saida" },
      { id: 2, tipo: "entrada" },
      { id: 3, tipo: "transferencia" },
      { id: 4, tipo: "pagamento_fatura" },
    ];
    expect(selecionaveis(lista).map((l) => l.id)).toEqual([1, 2]);
  });
});

describe("lista agrupada por dia", () => {
  it("subtítulo com o dia da semana, e o ano só quando não é o atual", () => {
    expect(rotuloDoDia("2026-12-03", 2026)).toBe("Quinta, 3 de dezembro");
    expect(rotuloDoDia("2026-11-30", 2027)).toBe("Segunda, 30 de novembro de 2026");
  });

  it("soma o que entrou e o que saiu de cada dia, sem as transferências", () => {
    const dias = totaisPorDia([
      { data: "2026-12-01", tipo: "entrada", valor: "6200" },
      { data: "2026-12-01", tipo: "saida", valor: "1800" },
      { data: "2026-12-01", tipo: "saida", valor: "110.1" },
      { data: "2026-12-01", tipo: "transferencia", valor: "500" },
      { data: "2026-12-02", tipo: "saida", valor: "0.1" },
      { data: "2026-12-02", tipo: "saida", valor: "0.2" },
    ]);
    expect(dias["2026-12-01"]).toEqual({ entrou: 6200, saiu: 1910.1 });
    expect(dias["2026-12-02"]).toEqual({ entrou: 0, saiu: 0.3 });
  });
});
