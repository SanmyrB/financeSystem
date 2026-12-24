// ---------------------------------------------------------------------
// Casos que quebram nos concorrentes (PLANO-DE-ACAO.md, item 2.4). No
// Reclame Aqui aparecem: parcelas no mês errado, lançamentos em dobro,
// fatura diferente da do banco e pagamento total registrado como parcial.
// O que depende do banco (lixeira, desfazer pagamento) também está nos
// testes dos SQL; aqui ficam as contas que o app faz.
// ---------------------------------------------------------------------
import { describe, expect, it } from "vitest";
import {
  faltaPagar,
  faturaDaCompra,
  limiteDoCartao,
  parcelasDaCompra,
  proximasFaturas,
} from "../cartao";
import { mesQueConta } from "../competencia";

const p = (n) => String(n).padStart(2, "0");
const indiceDoMes = (iso) => {
  const [a, m] = iso.split("-").map(Number);
  return a * 12 + m;
};
const somaEmCentavos = (lista) =>
  lista.reduce((s, x) => s + Math.round(x.valor * 100), 0);

// Compras parceladas como o app grava: uma linha por parcela
const comoLancamentos = (divisao, extra = {}) =>
  divisao.map((x) => ({
    id: x.parcela,
    cartao_id: 1,
    tipo: "saida",
    forma_pagamento: "credito",
    data: x.data,
    valor: x.valor,
    parcela: x.parcela,
    ...extra,
  }));

describe("centavos da compra parcelada", () => {
  it("100 em 3x = 33,34 + 33,33 + 33,33", () => {
    const d = parcelasDaCompra({ valorTotal: 100, parcelas: 3, data: "2026-12-10" });
    expect(d.map((x) => x.valor)).toEqual([33.34, 33.33, 33.33]);
  });

  it("a soma das parcelas é sempre o total, sem sobrar nem faltar um centavo", () => {
    for (const total of [0.1, 1, 9.99, 99.99, 100, 123.45, 1000, 1999.9, 3333.33, 25000.01]) {
      for (let n = 1; n <= 48; n++) {
        if (Math.round(total * 100) < n) continue;
        const d = parcelasDaCompra({ valorTotal: total, parcelas: n, data: "2026-01-15" });
        expect(d).toHaveLength(n);
        expect(somaEmCentavos(d)).toBe(Math.round(total * 100));
        // nenhuma parcela com mais de 2 casas decimais
        expect(d.every((x) => Math.round(x.valor * 100) / 100 === x.valor)).toBe(true);
        // a 1ª leva o resto: nunca menor que as outras
        expect(d.every((x) => x.valor <= d[0].valor)).toBe(true);
      }
    }
  });

  it("valor menor que um centavo por parcela não é aceito", () => {
    expect(() => parcelasDaCompra({ valorTotal: 0.05, parcelas: 10, data: "2026-01-15" })).toThrow(
      "Cada parcela precisa ter pelo menos R$ 0,01.",
    );
    expect(() => parcelasDaCompra({ valorTotal: 10, parcelas: 0, data: "2026-01-15" })).toThrow();
  });
});

describe("parcelas no mês certo", () => {
  it("compra parcelada que atravessa o ano: uma parcela por mês, na virada também", () => {
    const d = parcelasDaCompra({ valorTotal: 400, parcelas: 4, data: "2026-11-15", diaFechamento: 10 });
    expect(d.map((x) => x.data)).toEqual(["2026-11-15", "2026-12-15", "2027-01-15", "2027-02-15"]);
    // fecha dia 10 e vence dia 20: as compras de 15 vão para a fatura seguinte
    const venc = d.map((x) => faturaDaCompra(x.data, 10, 20).vencimento);
    expect(venc).toEqual(["2026-12-20", "2027-01-20", "2027-02-20", "2027-03-20"]);
  });

  it("dia 31 vira o último dia dos meses mais curtos (inclusive 29/02 no ano bissexto)", () => {
    const d = parcelasDaCompra({ valorTotal: 300, parcelas: 4, data: "2028-01-31" });
    expect(d.map((x) => x.data)).toEqual(["2028-01-31", "2028-02-29", "2028-03-31", "2028-04-30"]);
  });

  it("compra em 29/01 num cartão que fecha dia 30: a 2ª parcela fica na fatura de março", () => {
    const d = parcelasDaCompra({ valorTotal: 400, parcelas: 4, data: "2027-01-29", diaFechamento: 30 });
    // 28/02 já é o fechamento de fevereiro: a parcela fica em 27/02
    expect(d[1].data).toBe("2027-02-27");
    const venc = d.map((x) => faturaDaCompra(x.data, 30, 10).vencimento);
    expect(venc).toEqual(["2027-02-10", "2027-03-10", "2027-04-10", "2027-05-10"]);
  });

  it("compra no dia do fechamento: todas as parcelas seguem no fechamento ou depois", () => {
    // 29/02/2028 é o fechamento de fevereiro de um cartão que fecha dia 30
    const d = parcelasDaCompra({ valorTotal: 300, parcelas: 3, data: "2028-02-29", diaFechamento: 30 });
    expect(d.map((x) => x.data)).toEqual(["2028-02-29", "2028-03-30", "2028-04-30"]);
    const venc = d.map((x) => faturaDaCompra(x.data, 30, 10).vencimento);
    expect(venc).toEqual(["2028-04-10", "2028-05-10", "2028-06-10"]);
  });

  it("em qualquer dia de compra e qualquer cartão, cada parcela cai numa fatura seguida", () => {
    const fechamentos = Array.from({ length: 31 }, (_, i) => i + 1);
    const vencimentos = [1, 10, 28, 31];
    const ruins = [];
    // 14 meses de compras, passando por fevereiro de ano bissexto
    for (let t = 2027 * 12 + 11; t < 2029 * 12 + 1; t++) {
      const ano = Math.floor(t / 12);
      const mes = (t % 12) + 1;
      const dias = new Date(ano, mes, 0).getDate();
      for (let dia = 1; dia <= dias; dia++) {
        const data = `${ano}-${p(mes)}-${p(dia)}`;
        for (const fecha of fechamentos) {
          const d = parcelasDaCompra({ valorTotal: 600, parcelas: 6, data, diaFechamento: fecha });
          for (const venc of vencimentos) {
            const v = d.map((x) => indiceDoMes(faturaDaCompra(x.data, fecha, venc).vencimento));
            if (v.some((x, i) => x !== v[0] + i)) ruins.push(`${data} fecha ${fecha} vence ${venc}`);
          }
          // e cada parcela continua no seu mês (um mês depois da anterior)
          if (d.some((x, i) => indiceDoMes(x.data) !== indiceDoMes(data) + i))
            ruins.push(`${data} fecha ${fecha}: parcela fora do mês`);
        }
      }
    }
    expect(ruins.slice(0, 5)).toEqual([]);
  }, 60_000);

  it("cada parcela conta nos totais no mês da sua fatura, uma por mês", () => {
    const cartoes = new Map([[1, { id: 1, dia_fechamento: 30, dia_vencimento: 10 }]]);
    const d = parcelasDaCompra({ valorTotal: 400, parcelas: 4, data: "2027-01-29", diaFechamento: 30 });
    const meses = comoLancamentos(d).map((l) => mesQueConta(l, cartoes));
    expect(meses).toEqual(["2027-02", "2027-03", "2027-04", "2027-05"]);
  });
});

describe("fatura igual à do banco", () => {
  const cartao = { id: 1, nome: "Nubank", dia_fechamento: 28, dia_vencimento: 5, limite: 5000 };
  const HOJE = "2026-12-01";
  // TV em 3x (300 cada) + um mercado à vista no crédito
  const tv = comoLancamentos(
    parcelasDaCompra({ valorTotal: 900, parcelas: 3, data: "2026-11-20", diaFechamento: 28 }),
  );
  const mercado = { id: 99, cartao_id: 1, data: "2026-11-25", valor: 150.5 };
  const compras = [...tv, mercado];

  it("cada fatura soma exatamente as parcelas e compras dela", () => {
    const f = proximasFaturas([cartao], compras, [], HOJE);
    expect(f.map((x) => [x.vencimento, x.valor, x.compras])).toEqual([
      ["2026-12-05", 450.5, 2],
      ["2027-01-05", 300, 1],
      ["2027-02-05", 300, 1],
    ]);
  });

  it("excluir só uma parcela tira só ela da fatura dela; as outras ficam", () => {
    const semA2 = compras.filter((l) => l.id !== 2);
    const f = proximasFaturas([cartao], semA2, [], HOJE);
    expect(f.map((x) => [x.vencimento, x.valor])).toEqual([
      ["2026-12-05", 450.5],
      ["2027-02-05", 300],
    ]);
    expect(limiteDoCartao(cartao, semA2, [], HOJE).usado).toBe(750.5);
  });

  it("excluir a compra inteira tira todas as parcelas e libera o limite delas", () => {
    const f = proximasFaturas([cartao], [mercado], [], HOJE);
    expect(f.map((x) => [x.vencimento, x.valor])).toEqual([["2026-12-05", 150.5]]);
    expect(limiteDoCartao(cartao, [mercado], [], HOJE).disponivel).toBe(4849.5);
  });

  it("editar o valor de uma parcela muda só a fatura dela", () => {
    const editada = compras.map((l) => (l.id === 2 ? { ...l, valor: 280 } : l));
    const f = proximasFaturas([cartao], editada, [], HOJE);
    expect(f.map((x) => x.valor)).toEqual([450.5, 280, 300]);
  });

  it("pagar a fatura tira só ela da lista e libera o limite dela", () => {
    const pagas = [{ cartao_id: 1, vencimento: "2026-12-05", valor: 450.5 }];
    const f = proximasFaturas([cartao], compras, pagas, HOJE);
    expect(f.map((x) => x.vencimento)).toEqual(["2027-01-05", "2027-02-05"]);
    expect(limiteDoCartao(cartao, compras, pagas, HOJE).usado).toBe(600);
  });

  it("desfazer o pagamento traz a fatura de volta, com o mesmo valor, e ocupa o limite de novo", () => {
    const pagas = [{ cartao_id: 1, vencimento: "2026-12-05", valor: 450.5 }];
    const antes = proximasFaturas([cartao], compras, [], HOJE);
    proximasFaturas([cartao], compras, pagas, HOJE);
    const depois = proximasFaturas([cartao], compras, [], HOJE);
    expect(depois).toEqual(antes);
    expect(limiteDoCartao(cartao, compras, [], HOJE).usado).toBe(1050.5);
  });

  it("a fatura de um cartão não mistura as compras de outro", () => {
    const outro = { id: 2, nome: "Inter", dia_fechamento: 28, dia_vencimento: 5 };
    const doOutro = { id: 50, cartao_id: 2, data: "2026-11-21", valor: 10 };
    const f = proximasFaturas([cartao, outro], [...compras, doOutro], [], HOJE);
    expect(f.filter((x) => x.vencimento === "2026-12-05").map((x) => [x.cartao, x.valor])).toEqual([
      ["Inter", 10],
      ["Nubank", 450.5],
    ]);
  });
});

describe("pagamento parcial da fatura (como o app faz hoje)", () => {
  // Comportamento atual, conferido em 17/12/2026: qualquer pagamento marca a
  // fatura inteira como paga. O que faltou pagar não passa para a fatura
  // seguinte. Este teste trava esse comportamento até a decisão de mudar.
  const cartao = { id: 1, nome: "Nubank", dia_fechamento: 28, dia_vencimento: 5, limite: 1000 };
  const compras = [
    { id: 1, cartao_id: 1, data: "2026-11-10", valor: 500 },
    { id: 2, cartao_id: 1, data: "2026-12-10", valor: 200 },
  ];

  it("pagar R$ 300 de uma fatura de R$ 500 marca a fatura como paga", () => {
    const pagas = [{ cartao_id: 1, vencimento: "2026-12-05", valor: 300 }];
    const f = proximasFaturas([cartao], compras, pagas, "2026-12-06");
    expect(f.map((x) => [x.vencimento, x.valor])).toEqual([["2027-01-05", 200]]);
  });

  it("e os R$ 200 que faltaram não ocupam o limite nem vão para a fatura seguinte", () => {
    const pagas = [{ cartao_id: 1, vencimento: "2026-12-05", valor: 300 }];
    expect(limiteDoCartao(cartao, compras, pagas, "2026-12-06").usado).toBe(200);
  });

  it("por isso a janela Pagar fatura avisa quanto falta, sem erro de centavos", () => {
    expect(faltaPagar(500, 300)).toBe(200);
    expect(faltaPagar(450.5, 450.49)).toBe(0.01);
    expect(faltaPagar(0.3, 0.1 + 0.2)).toBe(0); // 0,1 + 0,2 no computador dá 0,30000000000000004
    expect(faltaPagar(500, 500)).toBe(0);
    expect(faltaPagar(500, 600)).toBe(0); // pagou a mais: não avisa
  });
});
