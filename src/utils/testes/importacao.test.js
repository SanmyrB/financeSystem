import { describe, expect, it } from "vitest";
import {
  agrupar,
  categoriaDoGrupo,
  classificar,
  ehOTitular,
  montarImportacao,
  temFatura,
} from "../importacao";
import { normalizar } from "../texto";

const TITULAR = "Maria Silva Souza";
const m = (tipo, contraparte, valor, data = "2026-12-01") => ({ data, tipo, contraparte, valor });

describe("normalizar", () => {
  it("tira acentos, espaços extras e maiúsculas", () => {
    expect(normalizar("  Supermercado   São Luís ")).toBe("supermercado sao luis");
    expect(normalizar(null)).toBe("");
  });
});

describe("ehOTitular", () => {
  it("aceita o 2º nome cortado pelo extrato", () => {
    expect(ehOTitular("MARIA S", TITULAR)).toBe(true);
    expect(ehOTitular("Maria", TITULAR)).toBe(true);
  });

  it("recusa outra pessoa", () => {
    expect(ehOTitular("JOAO SILVA", TITULAR)).toBe(false);
    expect(ehOTitular("MARIA OLIVEIRA", TITULAR)).toBe(false);
    expect(ehOTitular("", TITULAR)).toBe(false);
  });
});

describe("classificar", () => {
  it("Pix para a própria conta não é renda nem gasto: vai para o saldo", () => {
    expect(classificar(m("PIX RECEBIDO", "MARIA SILVA", 20000), TITULAR)).toMatchObject({
      acao: "saldo",
      automatico: true,
      grupo: "auto:titular",
    });
  });

  it("Pix de outra pessoa é entrada comum", () => {
    expect(classificar(m("PIX RECEBIDO", "Fulano", 20000), TITULAR)).toMatchObject({
      acao: "lancamento",
      tipo: "entrada",
      forma: "pix",
      sugestao: null,
    });
  });

  it("pagamento de fatura vira gasto na categoria da fatura", () => {
    expect(classificar(m("PAGAMENTO DE FATURA", "", -40000), TITULAR)).toMatchObject({
      acao: "lancamento",
      tipo: "saida",
      sugestao: "fatura_cartao",
      automatico: true,
    });
  });

  it("aplicação e resgate de CDB viram aporte e resgate", () => {
    expect(classificar(m("APLICACAO CDB", "", -50000), TITULAR).acao).toBe("aporte");
    expect(classificar(m("RESGATE CDB", "", 30000), TITULAR).acao).toBe("resgate");
  });

  it("sugere a categoria pelo tipo da linha e pelo nome do estabelecimento", () => {
    expect(classificar(m("CREDITO DE SALARIO", "EMPRESA X", 500000), TITULAR).sugestao).toBe("salario");
    expect(classificar(m("COMPRA CARTAO DEB", "Supermercado São Luís", -12345), TITULAR).sugestao).toBe("mercado");
    expect(classificar(m("COMPRA CARTAO DEB", "UBER *TRIP", -2500), TITULAR).sugestao).toBe("transporte");
    const posto = classificar(m("PIX ENVIADO", "Posto Shell", -15000), TITULAR);
    expect(posto).toMatchObject({ sugestao: "combustivel", forma: "pix" });
  });

  it("entrada nunca recebe categoria sugerida pelo nome", () => {
    expect(classificar(m("PIX RECEBIDO", "Supermercado X", 1000), TITULAR).sugestao).toBeNull();
  });
});

describe("categoriaDoGrupo", () => {
  const emUso = new Set(["mercado", "compras", "fatura_cartao"]);
  const grupo = { chave: "g", automatico: false, sugestao: "mercado" };

  it("usa a sugestão se a categoria estiver em uso", () => {
    expect(categoriaDoGrupo(grupo, {}, emUso)).toBe("mercado");
    expect(categoriaDoGrupo({ ...grupo, sugestao: "viagens" }, {}, emUso)).toBeNull();
  });

  it("a escolha do usuário vale mais que a sugestão, até 'sem categoria'", () => {
    expect(categoriaDoGrupo(grupo, { g: "compras" }, emUso)).toBe("compras");
    expect(categoriaDoGrupo(grupo, { g: null }, emUso)).toBeNull();
    expect(categoriaDoGrupo(grupo, { g: "desmarcada" }, emUso)).toBeNull();
  });

  it("grupo automático não deixa escolher", () => {
    expect(categoriaDoGrupo({ chave: "f", automatico: true, sugestao: "fatura_cartao" }, { f: "compras" }, emUso)).toBe(
      "fatura_cartao",
    );
  });
});

describe("montarImportacao", () => {
  const extrato = {
    modelo: "santander",
    titular: TITULAR,
    resumo: { saldoInicial: 100000 },
    movimentos: [
      m("PIX RECEBIDO", "MARIA SILVA", 20000, "2026-12-01"),
      m("APLICACAO CDB", "", -50000, "2026-12-02"),
      m("RESGATE CDB", "", 70000, "2026-12-03"), // mais do que foi aplicado no período
      m("RESGATE CDB", "", 30000, "2026-12-04"),
      m("PAGAMENTO DE FATURA", "", -40000, "2026-12-05"),
      m("COMPRA CARTAO DEB", "Supermercado", -12345, "2026-12-06"),
      m("COMPRA CARTAO DEB", "Loja Estranha", -1000, "2026-12-07"),
    ],
  };
  const emUso = new Set(["mercado", "compras", "fatura_cartao"]);
  const r = montarImportacao(extrato, { "nome:loja estranha:saida": "compras" }, emUso);

  it("Pix próprio e resgate maior que o aplicado entram no saldo inicial", () => {
    expect(r.saldoInicial).toBe(1900); // 1.000 + 200 + 700
  });

  it("monta os lançamentos em reais, com categoria e aplicação", () => {
    expect(r.lancamentos.map((l) => [l.data, l.tipo, l.valor, l.categoria, l.aplicacao])).toEqual([
      ["2026-12-02", "aporte", 500, null, "cdb_extrato"],
      ["2026-12-04", "resgate", 300, null, "cdb_extrato"],
      ["2026-12-05", "saida", 400, "fatura_cartao", null],
      ["2026-12-06", "saida", 123.45, "mercado", null],
      ["2026-12-07", "saida", 10, "compras", null],
    ]);
    expect(r.lancamentos[3]).toMatchObject({
      descricao: "COMPRA CARTAO DEB · Supermercado",
      forma_pagamento: "debito",
    });
  });

  it("cria a aplicação do CDB só quando há aporte ou resgate", () => {
    expect(r.aplicacoes).toEqual([
      { chave: "cdb_extrato", nome: "CDB Santander", classe: "renda_fixa", instituicao: "Santander" },
    ]);
    const semCdb = montarImportacao(
      { ...extrato, movimentos: extrato.movimentos.slice(4) },
      {},
      emUso,
    );
    expect(semCdb.aplicacoes).toEqual([]);
  });

  it("agrupa para a revisão do maior total para o menor", () => {
    const grupos = agrupar(extrato);
    expect(grupos[0].chave).toBe("auto:aplicacao"); // 500 + 700 + 300
    expect(grupos[0].qtd).toBe(3);
    expect(grupos[0].total).toBe(150000);
    expect(temFatura(extrato)).toBe(true);
  });
});
