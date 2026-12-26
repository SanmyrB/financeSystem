import { describe, expect, it } from "vitest";
import {
  FORA,
  acharDuplicados,
  agruparParaImportar,
  categoriaSugerida,
  classificarParaImportar,
  escolhaDoGrupo,
  mencionaOTitular,
  montarLancamentos,
} from "../importarExtrato";

const TITULAR = "Ana Maria Souza";
const mov = (ordem, data, valor, tipo, contraparte = "") => ({
  ordem, data, valor, tipo, contraparte, descricao: contraparte ? `${tipo} - ${contraparte}` : tipo,
});
const CATEGORIAS = [
  { id: 1, nome: "Mercado", tipo: "saida" },
  { id: 2, nome: "Salário", tipo: "entrada" },
  { id: 3, nome: "Restaurantes", tipo: "saida" },
  { id: 4, nome: "fatura do cartao", tipo: "saida" },
];

describe("mencionaOTitular", () => {
  it("precisa do 1º e do 2º nome juntos, sem diferenciar acento e maiúsculas", () => {
    expect(mencionaOTitular("Pix enviado - ANA MARIA SOUZA", TITULAR)).toBe(true);
    expect(mencionaOTitular("Pix enviado - Ana Paula", TITULAR)).toBe(false);
    expect(mencionaOTitular("Pix enviado - BANANA MARIA", TITULAR)).toBe(false);
    expect(mencionaOTitular("Pix enviado - Ana", "Ana")).toBe(false);
  });
});

describe("classificarParaImportar", () => {
  const opcoes = { titular: TITULAR, temCartao: false };

  it("Pix para conta sua fica de fora, com o nome separado ou no texto do banco", () => {
    expect(classificarParaImportar(mov(0, "2026-12-01", -1000, "PIX ENVIADO", "ANA MARIA S"), opcoes).fora).toBe("titular");
    expect(classificarParaImportar(mov(0, "2026-12-01", -1000, "Transferência enviada pelo Pix - Ana Maria Souza"), opcoes).fora).toBe("titular");
    expect(classificarParaImportar(mov(0, "2026-12-01", -1000, "PIX ENVIADO", "JOAO"), opcoes).fora).toBeNull();
  });

  it("aplicação e resgate ficam de fora", () => {
    expect(classificarParaImportar(mov(0, "2026-12-01", -50000, "APLICACAO CDB"), opcoes).fora).toBe("aplicacao");
    expect(classificarParaImportar(mov(0, "2026-12-01", 50000, "RESGATE CDB"), opcoes).fora).toBe("aplicacao");
  });

  it("fatura: de fora para quem tem cartão; sugestão para quem não tem", () => {
    const fatura = mov(0, "2026-12-10", -80000, "PAGAMENTO DE FATURA");
    expect(classificarParaImportar(fatura, { ...opcoes, temCartao: true }).fora).toBe("fatura");
    expect(classificarParaImportar(fatura, opcoes)).toMatchObject({ fora: null, sugestao: "fatura_cartao", tipo: "saida" });
  });

  it("forma de pagamento: Pix em qualquer lugar do texto, boleto, o resto débito", () => {
    const forma = (tipo) => classificarParaImportar(mov(0, "2026-12-01", -100, tipo, "LOJA"), opcoes).forma;
    expect(forma("Transferência enviada pelo Pix")).toBe("pix");
    expect(forma("PAGAMENTO DE BOLETO")).toBe("boleto");
    expect(forma("COMPRA CARTAO")).toBe("debito");
  });
});

describe("agruparParaImportar", () => {
  it("junta a mesma loja, do maior total para o menor", () => {
    const extrato = {
      movimentos: [
        mov(0, "2026-12-01", -1000, "COMPRA", "PADARIA X"),
        mov(1, "2026-12-02", -3000, "COMPRA", "SUPERMERCADO Y"),
        mov(2, "2026-12-03", -1500, "COMPRA", "PADARIA X"),
      ],
    };
    const grupos = agruparParaImportar(extrato, { titular: TITULAR, temCartao: false });
    expect(grupos.map((g) => [g.rotulo, g.qtd, g.total])).toEqual([
      ["SUPERMERCADO Y", 1, 3000],
      ["PADARIA X", 2, 2500],
    ]);
    expect(grupos[1].linhas.map((l) => l.forma)).toEqual(["debito", "debito"]);
  });
});

describe("categorias", () => {
  it("a sugestão vale se a pessoa tiver a categoria com o nome do modelo", () => {
    expect(categoriaSugerida("mercado", "saida", CATEGORIAS)).toBe(1);
    expect(categoriaSugerida("fatura_cartao", "saida", CATEGORIAS)).toBe(4);
    expect(categoriaSugerida("viagens", "saida", CATEGORIAS)).toBeNull();
    expect(categoriaSugerida("mercado", "entrada", CATEGORIAS)).toBeNull();
    expect(categoriaSugerida(null, "saida", CATEGORIAS)).toBeNull();
  });

  it("escolha: sugestão, sem categoria, outra categoria ou de fora", () => {
    const g = { chave: "g", tipo: "saida", fora: null, sugestao: "mercado" };
    expect(escolhaDoGrupo(g, {}, CATEGORIAS)).toEqual({ fora: false, categoriaId: 1 });
    expect(escolhaDoGrupo(g, { g: null }, CATEGORIAS)).toEqual({ fora: false, categoriaId: null });
    expect(escolhaDoGrupo(g, { g: 3 }, CATEGORIAS)).toEqual({ fora: false, categoriaId: 3 });
    expect(escolhaDoGrupo(g, { g: 2 }, CATEGORIAS)).toEqual({ fora: false, categoriaId: null });
    expect(escolhaDoGrupo(g, { g: FORA }, CATEGORIAS)).toEqual({ fora: true, categoriaId: null });
    expect(escolhaDoGrupo({ ...g, fora: "titular" }, {}, CATEGORIAS)).toEqual({ fora: true, categoriaId: null });
  });
});

describe("acharDuplicados", () => {
  const movimentos = [
    mov(0, "2026-12-05", -5000, "COMPRA", "PADARIA"),
    mov(1, "2026-12-05", -5000, "COMPRA", "PADARIA"),
    mov(2, "2026-12-06", 100000, "PIX RECEBIDO", "JOAO"),
    mov(3, "2026-12-07", -2000, "COMPRA", "LOJA"),
  ];

  it("mesma data, valor e sentido na mesma conta; cada lançamento serve uma vez", () => {
    const existentes = [
      { data: "2026-12-05", tipo: "saida", valor: 50, carteira_id: 7, forma_pagamento: "debito" },
      { data: "2026-12-06", tipo: "entrada", valor: "1000.00", carteira_id: 7, forma_pagamento: "pix" },
      { data: "2026-12-07", tipo: "entrada", valor: 20, carteira_id: 7, forma_pagamento: "pix" },
    ];
    expect([...acharDuplicados(movimentos, existentes, 7)]).toEqual([0, 2]);
  });

  it("outra conta, compra no crédito e transferência não contam", () => {
    const existentes = [
      { data: "2026-12-05", tipo: "saida", valor: 50, carteira_id: 8, forma_pagamento: "debito" },
      { data: "2026-12-05", tipo: "saida", valor: 50, carteira_id: 7, forma_pagamento: "credito" },
      { data: "2026-12-07", tipo: "transferencia", valor: 20, carteira_id: 7, forma_pagamento: "pix" },
    ];
    expect(acharDuplicados(movimentos, existentes, 7).size).toBe(0);
  });
});

describe("montarLancamentos", () => {
  const extrato = {
    movimentos: [
      mov(0, "2026-12-01", 350000, "CREDITO DE SALARIO"),
      mov(1, "2026-12-02", -5000, "COMPRA", "SUPERMERCADO Y"),
      mov(2, "2026-12-03", -1000, "PIX ENVIADO", "ANA MARIA S"),
      mov(3, "2026-12-04", -2500, "COMPRA", "LOJA ESTRANHA"),
      mov(4, "2026-12-05", -5000, "COMPRA", "SUPERMERCADO Y"),
    ],
  };
  const grupos = agruparParaImportar(extrato, { titular: TITULAR, temCartao: false });
  const base = { escolhas: {}, categorias: CATEGORIAS, carteiraId: 7 };

  it("linhas na ordem do extrato, com a categoria sugerida e sem a transferência sua", () => {
    expect(montarLancamentos(grupos, base)).toEqual([
      { carteira_id: 7, data: "2026-12-01", descricao: "CREDITO DE SALARIO", tipo: "entrada", valor: 3500, forma_pagamento: "debito", categoria_id: 2 },
      { carteira_id: 7, data: "2026-12-02", descricao: "COMPRA - SUPERMERCADO Y", tipo: "saida", valor: 50, forma_pagamento: "debito", categoria_id: 1 },
      { carteira_id: 7, data: "2026-12-04", descricao: "COMPRA - LOJA ESTRANHA", tipo: "saida", valor: 25, forma_pagamento: "debito", categoria_id: null },
      { carteira_id: 7, data: "2026-12-05", descricao: "COMPRA - SUPERMERCADO Y", tipo: "saida", valor: 50, forma_pagamento: "debito", categoria_id: 1 },
    ]);
  });

  it("grupo de fora e repetidos ficam fora; repetido incluído de volta entra", () => {
    const chave = grupos.find((g) => g.rotulo === "LOJA ESTRANHA").chave;
    const linhas = montarLancamentos(grupos, {
      ...base,
      escolhas: { [chave]: FORA },
      repetidos: new Set([1, 4]),
      incluidos: new Set([4]),
    });
    expect(linhas.map((l) => l.data)).toEqual(["2026-12-01", "2026-12-05"]);
  });
});
