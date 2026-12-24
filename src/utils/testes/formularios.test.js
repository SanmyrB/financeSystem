// As validações dos formulários (janelas de Nova transação, aplicação, meta,
// cartão, carteira e categoria): o primeiro problema que a pessoa vê, na
// mesma ordem e com o mesmo texto de quando cada janela tinha a sua.
import { describe, expect, it } from "vitest";
import {
  MAX_PARCELAS,
  camposDaCategoria,
  paraDia,
  problemaDaCarteira,
  problemaDaCategoria,
  problemaDaMeta,
  problemaDaTransacao,
  problemaDoCartao,
  problemaDoMovimento,
} from "../formularios";

const brl = (v) => `R$ ${v}`;

describe("transação", () => {
  const certa = { valor: 10, categoriaId: "1", credito: false, cartaoId: "", carteiraId: 2, parcelas: 1 };
  const noCredito = { ...certa, credito: true, cartaoId: 1 };

  it("sem problema, devolve vazio", () => {
    expect(problemaDaTransacao(certa)).toBe("");
  });

  it("valor, categoria e conta", () => {
    expect(problemaDaTransacao({ ...certa, valor: 0 })).toBe("Informe um valor maior que zero.");
    expect(problemaDaTransacao({ ...certa, categoriaId: "" })).toBe("Escolha uma categoria.");
    expect(problemaDaTransacao({ ...certa, carteiraId: "" })).toBe("Cadastre uma carteira antes.");
    expect(problemaDaTransacao({ ...certa, credito: true })).toBe("Cadastre um cartão antes.");
  });

  it("parcelas de 1 ao máximo, cada uma com pelo menos um centavo", () => {
    const faixa = `Informe de 1 a ${MAX_PARCELAS} parcelas.`;
    expect(problemaDaTransacao({ ...noCredito, parcelas: MAX_PARCELAS + 1 })).toBe(faixa);
    expect(problemaDaTransacao({ ...noCredito, parcelas: 0 })).toBe(faixa);
    expect(problemaDaTransacao({ ...noCredito, parcelas: MAX_PARCELAS })).toBe("");
    expect(problemaDaTransacao({ ...noCredito, valor: 0.02, parcelas: 3 })).toBe(
      "Cada parcela precisa ter pelo menos R$ 0,01.",
    );
  });
});

describe("movimento de investimento", () => {
  const apl = { nome: "CDB", cotas: 2 };
  const certo = { aplicacao: apl, data: "2026-12-01", aba: "aporte", cotas: false, valor: 10, carteiraId: "1", limiteDaMeta: null };

  it("aplicação, data, conta e valor", () => {
    expect(problemaDoMovimento({ ...certo, aplicacao: undefined }, brl)).toBe("Cadastre uma aplicação antes.");
    expect(problemaDoMovimento({ ...certo, data: "" }, brl)).toBe("Informe a data.");
    expect(problemaDoMovimento({ ...certo, carteiraId: "" }, brl)).toBe("Cadastre uma conta na página Carteira antes.");
    expect(problemaDoMovimento({ ...certo, valor: NaN }, brl)).toBe("Informe um valor maior que zero.");
    expect(problemaDoMovimento(certo, brl)).toBe("");
  });

  it("atualizar o saldo não pede conta, e zero vale", () => {
    const atualizar = { ...certo, aba: "atualizar" };
    expect(problemaDoMovimento({ ...atualizar, novoValor: 0 }, brl)).toBe("");
    expect(problemaDoMovimento({ ...atualizar, novoValor: 5, carteiraId: "" }, brl)).toBe("");
    expect(problemaDoMovimento({ ...atualizar, novoValor: null }, brl)).toBe("Informe quanto vale hoje.");
    expect(problemaDoMovimento({ ...atualizar, cotas: true, novoValor: 0 }, brl)).toBe("Informe o preço da cota.");
  });

  it("cotas: quantidade, preço e o que dá para vender", () => {
    const cotas = { ...certo, cotas: true };
    expect(problemaDoMovimento({ ...cotas, quantidade: null, preco: 1 }, brl)).toBe("Informe a quantidade.");
    expect(problemaDoMovimento({ ...cotas, quantidade: 1, preco: 0 }, brl)).toBe("Informe o preço.");
    expect(problemaDoMovimento({ ...cotas, aba: "resgate", quantidade: 3, preco: 1 }, brl)).toBe("Você tem 2 para vender.");
    expect(problemaDoMovimento({ ...cotas, aba: "provento", valor: 0 }, brl)).toBe("Informe um valor maior que zero.");
  });

  it("resgate ligado a uma meta: até o que a meta tem ali (meio centavo de folga)", () => {
    const resgate = { ...certo, aba: "resgate" };
    expect(problemaDoMovimento({ ...resgate, valor: 10.004, limiteDaMeta: 10 }, brl)).toBe("");
    expect(problemaDoMovimento({ ...resgate, valor: 11, limiteDaMeta: 10, daCasa: true }, brl)).toBe(
      "Esta meta tem R$ 10 em CDB vindos dos seus aportes. Resgate até esse valor.",
    );
    expect(problemaDoMovimento({ ...resgate, valor: 11, limiteDaMeta: 0 }, brl)).toBe("Esta meta não tem dinheiro em CDB.");
  });
});

describe("meta", () => {
  const certa = { nome: "X", reserva: false, alvo: 10, meses: 6, prazoMes: "", prazoAno: "" };

  it("nome, valor, meses da reserva e prazo", () => {
    expect(problemaDaMeta(certa)).toBe("");
    expect(problemaDaMeta({ ...certa, nome: " " })).toBe("Dê um nome para a meta.");
    expect(problemaDaMeta({ ...certa, alvo: null })).toBe("Informe o valor da meta.");
    expect(problemaDaMeta({ ...certa, reserva: true, alvo: null, meses: 25 })).toBe("Use de 1 a 24 meses.");
    expect(problemaDaMeta({ ...certa, prazoMes: "03" })).toBe("Escolha o mês e o ano do prazo, ou deixe sem prazo.");
    expect(problemaDaMeta({ ...certa, prazoMes: "03", prazoAno: "2027" })).toBe("");
  });
});

describe("cartão, carteira e categoria", () => {
  it("dia de 1 a 31", () => {
    expect(paraDia("5")).toBe(5);
    expect(paraDia("")).toBeNull();
    expect(paraDia("32")).toBeNull();
  });

  it("cartão: limite opcional, mas não negativo", () => {
    const certo = { nome: "C", limite: null, fechamento: 1, vencimento: 5 };
    expect(problemaDoCartao(certo)).toBe("");
    expect(problemaDoCartao({ ...certo, limite: NaN })).toBe("Limite inválido.");
    expect(problemaDoCartao({ ...certo, limite: -1 })).toBe("Limite inválido.");
    expect(problemaDoCartao({ ...certo, limite: 1, fechamento: null })).toBe(
      "Informe os dias de fechamento e vencimento (1 a 31).",
    );
  });

  it("carteira e categoria", () => {
    expect(problemaDaCarteira({ nome: "", saldo: 0 })).toBe("Dê um nome para a carteira.");
    expect(problemaDaCarteira({ nome: "a", saldo: NaN })).toBe("Saldo inicial inválido.");
    expect(problemaDaCategoria(" ")).toBe("Dê um nome para a categoria.");
    expect(camposDaCategoria({ nome: " Ab ", privada: false, classificacao: "discricionario" })).toEqual({
      nome: "Ab",
      privada: false,
      tipo: "saida",
      grupo: "discricionario",
    });
  });
});
