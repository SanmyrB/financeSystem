import { describe, expect, it } from "vitest";
import {
  gastoMedioMensal,
  linhasInvestimentoOrcamento,
  montarMetas,
  posicao,
  rendimentoNoPeriodo,
} from "./investimentos";

describe("posicao: renda fixa (saldo informado)", () => {
  const cdb = { id: 1, classe: "renda_fixa" };
  const movimentos = [
    { id: 1, aplicacao_id: 1, data: "2026-10-01", tipo: "aporte", valor: "1000", criado_em: "2026-10-01T10:00:00Z" },
    { id: 2, aplicacao_id: 1, data: "2026-11-01", tipo: "aporte", valor: "500", criado_em: "2026-11-01T10:00:00Z" },
    // Mesmo dia do saldo: lançado antes dele (o saldo já incluía)...
    { id: 3, aplicacao_id: 1, data: "2026-11-15", tipo: "aporte", valor: "100", criado_em: "2026-11-15T11:00:00Z" },
    // ...e lançado depois dele (o saldo ainda não incluía)
    { id: 4, aplicacao_id: 1, data: "2026-11-15", tipo: "aporte", valor: "200", criado_em: "2026-11-15T13:00:00Z" },
    { id: 5, aplicacao_id: 1, data: "2026-12-01", tipo: "resgate", valor: "300", criado_em: "2026-12-01T10:00:00Z" },
    { id: 6, aplicacao_id: 2, data: "2026-12-01", tipo: "aporte", valor: "9999" }, // outra aplicação
  ];
  const atualizacoes = [
    { aplicacao_id: 1, data: "2026-11-15", saldo: "1650", criado_em: "2026-11-15T12:00:00Z" },
  ];

  it("saldo = último saldo informado + o que entrou e saiu depois dele", () => {
    const p = posicao(cdb, movimentos, atualizacoes);
    expect(p.aportado).toBe(1500); // 1000 + 500 + 100 + 200 − 300
    expect(p.depoisDoSaldo).toBe(-100); // 200 − 300
    expect(p.valor).toBe(1550);
    expect(p.rendimento).toBe(50);
    expect(p.pct).toBeCloseTo(50 / 1500, 10);
    expect(p.atualizadoEm).toBe("2026-11-15");
  });

  it("calcula como estava numa data passada", () => {
    const p = posicao(cdb, movimentos, atualizacoes, "2026-11-30");
    expect(p.aportado).toBe(1800);
    expect(p.valor).toBe(1850);
  });

  it("sem saldo informado, vale o que foi aportado", () => {
    const p = posicao(cdb, movimentos, []);
    expect(p.valor).toBe(1500);
    expect(p.rendimento).toBe(0);
  });
});

describe("posicao: cotas (preço médio)", () => {
  const fii = { id: 2, classe: "fii" };
  const movimentos = [
    { aplicacao_id: 2, data: "2026-01-10", tipo: "aporte", valor: "1000", quantidade: "10" },
    { aplicacao_id: 2, data: "2026-02-10", tipo: "aporte", valor: "1200", quantidade: "10" },
    { aplicacao_id: 2, data: "2026-03-10", tipo: "resgate", valor: "600", quantidade: "5" },
    { aplicacao_id: 2, data: "2026-03-15", tipo: "provento", valor: "30" },
  ];

  it("venda sai pelo preço médio e o que passou dele vira realizado", () => {
    const p = posicao(fii, movimentos, [{ aplicacao_id: 2, data: "2026-03-20", preco: "130" }]);
    expect(p.cotas).toBe(15);
    expect(p.precoMedio).toBe(110);
    expect(p.aportado).toBe(1650);
    expect(p.realizado).toBe(50); // vendeu 5 a 120, o preço médio era 110
    expect(p.precoAtual).toBe(130);
    expect(p.valor).toBe(1950);
    expect(p.variacao).toBe(300);
    expect(p.rendimento).toBe(380); // variação + proventos + realizado
  });

  it("cotação mais antiga que o último negócio perde para o preço do negócio", () => {
    const p = posicao(fii, movimentos, [{ aplicacao_id: 2, data: "2026-02-01", preco: "105" }]);
    expect(p.precoAtual).toBe(120);
    expect(p.valor).toBe(1800);
    expect(p.atualizadoEm).toBe("2026-03-10");
  });

  it("vender mais cotas do que tem zera a posição", () => {
    const p = posicao(fii, [
      { aplicacao_id: 2, data: "2026-01-10", tipo: "aporte", valor: "100", quantidade: "1" },
      { aplicacao_id: 2, data: "2026-01-11", tipo: "resgate", valor: "300", quantidade: "3" },
    ], []);
    expect(p.cotas).toBe(0);
    expect(p.aportado).toBe(0);
    expect(p.precoMedio).toBeNull();
  });
});

describe("rendimentoNoPeriodo", () => {
  it("valorização sem contar o dinheiro que entrou no período", () => {
    const cdb = { id: 1, classe: "renda_fixa" };
    const movimentos = [
      { aplicacao_id: 1, data: "2026-10-01", tipo: "aporte", valor: "1000" },
      { aplicacao_id: 1, data: "2026-11-10", tipo: "aporte", valor: "500" },
    ];
    const atualizacoes = [
      { aplicacao_id: 1, data: "2026-10-31", saldo: "1010" },
      { aplicacao_id: 1, data: "2026-11-30", saldo: "1525" },
    ];
    expect(rendimentoNoPeriodo(cdb, movimentos, atualizacoes, "2026-11-01", "2026-11-30")).toEqual({
      valorizacao: 15,
      proventos: 0,
      total: 15,
    });
  });
});

describe("gastoMedioMensal", () => {
  const g = (data, valor, grupo = "essencial") => ({ data, valor, categorias: { grupo } });

  it("média dos meses fechados; o mês atual e os aportes antigos ficam fora", () => {
    const gastos = [
      g("2026-08-10", 600),
      g("2026-09-10", 1000),
      g("2026-10-10", 2000),
      g("2026-11-10", 1000),
      g("2026-11-20", 500),
      g("2026-11-21", 700, "investimento"),
      g("2026-12-05", 9999), // mês atual
    ];
    const r = gastoMedioMensal(gastos, "2026-12-11", 3);
    expect(r.media).toBe(1500); // (1000 + 2000 + 1500) / 3
    expect(r.mediaAnterior).toBe(1200); // (600 + 1000 + 2000) / 3
    expect(r.qtdMeses).toBe(3);
  });

  it("mês sem gasto não puxa a média para baixo", () => {
    const r = gastoMedioMensal([g("2026-11-10", 900)], "2026-12-11", 3);
    expect(r.media).toBe(900);
    expect(r.qtdMeses).toBe(1);
  });

  it("sem histórico, sem média", () => {
    expect(gastoMedioMensal([], "2026-12-11").media).toBeNull();
  });
});

describe("montarMetas", () => {
  const investimentos = { porId: { 1: { id: 1, nome: "CDB", valor: 2200 } } };
  const movimentos = [
    { aplicacao_id: 1, tipo: "aporte", valor: "1000", meta_id: 7 },
    { aplicacao_id: 1, tipo: "aporte", valor: "1000", meta_id: null },
  ];

  it("a meta fica com a parte dela na aplicação, rendimento incluído", () => {
    const [meta] = montarMetas(
      [{ id: 7, nome: "Viagem", tipo: "valor", valor_alvo: "10000", prazo: "2027-05-01", ativa: true }],
      investimentos,
      movimentos,
      null,
      "2026-12-11",
    );
    expect(meta.valor).toBe(1100); // metade dos 2.200
    expect(meta.aportado).toBe(1000);
    expect(meta.rendimento).toBe(100);
    expect(meta.falta).toBe(8900);
    expect(meta.mesesRestantes).toBe(6); // dez a mai, o mês atual conta
    expect(meta.sugerido).toBeCloseTo(8900 / 6, 6);
    expect(meta.concluida).toBe(false);
    expect(meta.prazoPassou).toBe(false);
  });

  it("reserva: o alvo são meses do gasto médio, e ela vem primeiro", () => {
    const metas = montarMetas(
      [
        { id: 7, nome: "Viagem", tipo: "valor", valor_alvo: "10000", ativa: true },
        { id: 8, nome: "Reserva", tipo: "reserva", meses_reserva: 6, ativa: true },
        { id: 9, nome: "Encerrada", tipo: "valor", valor_alvo: "1", ativa: false },
      ],
      investimentos,
      [...movimentos, { aplicacao_id: 1, tipo: "aporte", valor: "0", meta_id: 8 }],
      { media: 1500, mediaAnterior: 1000 },
      "2026-12-11",
    );
    expect(metas.map((m) => m.nome)).toEqual(["Reserva", "Viagem"]);
    expect(metas[0].alvo).toBe(9000);
    expect(metas[0].alvoAnterior).toBe(6000);
  });
});

describe("linhasInvestimentoOrcamento", () => {
  it("cada meta vira uma linha; aporte sem meta (ou de meta apagada) vai junto", () => {
    const linhas = linhasInvestimentoOrcamento(
      [{ id: 7, nome: "Viagem", icone: "✈️", sugerido: 1483.3333, prazo: "2027-05-01" }],
      [
        { tipo: "aporte", valor: "300", meta_id: 7 },
        { tipo: "aporte", valor: "200", meta_id: null },
        { tipo: "aporte", valor: "50", meta_id: 99 },
        { tipo: "resgate", valor: "100", meta_id: 7 }, // resgate não desconta
      ],
    );
    expect(linhas.map((l) => [l.nome, l.orcado, l.realizado])).toEqual([
      ["✈️ Viagem", 1483.33, 300],
      ["Aportes sem meta", null, 250],
    ]);
  });
});
