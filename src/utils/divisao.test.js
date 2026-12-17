import { describe, expect, it } from "vitest";
import {
  dataDeHoje,
  divisaoDoMes,
  ehGastoDaCasa,
  fraseDoSaldo,
  saldoDaCasa,
  sugestaoDeAcerto,
  textoDoAcerto,
  validarAcerto,
  lerPartes,
  mesDeHoje,
  partesIguais,
  propostasEmAberto,
  quemPagouQuanto,
  situacaoDaProposta,
  somarMeses,
  textoDasPartes,
  validarProposta,
} from "./divisao";
import { nomesDosMembros } from "./transacoes";

const membros = [
  { id: "eu", nome: "Sanmyr Borges", eu: true },
  { id: "ana", nome: "Ana Souza", eu: false },
];

describe("meses", () => {
  it("mês de hoje e soma de meses", () => {
    expect(mesDeHoje(new Date(2026, 11, 31, 23, 59))).toBe("2026-12");
    expect(somarMeses("2026-12", 1)).toBe("2027-01");
    expect(somarMeses("2026-12", 13)).toBe("2028-01");
    expect(somarMeses("2027-01", -1)).toBe("2026-12");
  });
});

describe("partes", () => {
  it("partes iguais, inteiras, somando 100", () => {
    expect(partesIguais(["a", "b"])).toEqual({ a: 50, b: 50 });
    expect(partesIguais(["a", "b", "c"])).toEqual({ a: 34, b: 33, c: 33 });
    expect(partesIguais(["a", "b", "c", "d", "e", "f"])).toEqual({
      a: 17, b: 17, c: 17, d: 17, e: 16, f: 16,
    });
    expect(partesIguais([])).toEqual({});
  });

  it("lê só números inteiros", () => {
    expect(lerPartes({ a: " 60 ", b: "40" })).toEqual({ a: 60, b: 40 });
    expect(lerPartes({ a: "60,5", b: "39,5" })).toBeNull();
    expect(lerPartes({ a: "", b: "100" })).toBeNull();
    expect(lerPartes({ a: "-10", b: "110" })).toBeNull();
  });

  it("valida a proposta como o banco", () => {
    const ok = { eu: "60", ana: "40" };
    expect(validarProposta(ok, membros, "2026-12", "2026-12")).toBe("");
    expect(validarProposta(ok, membros, "2027-03", "2026-12")).toBe("");
    expect(validarProposta(ok, membros, "2026-11", "2026-12")).toMatch(/meses passados/);
    expect(validarProposta(ok, membros, "", "2026-12")).toMatch(/mês de início/);
    expect(validarProposta({ eu: "60", ana: "30" }, membros, "2026-12", "2026-12")).toBe(
      "As partes somam 90%. Precisam somar 100%.",
    );
    expect(validarProposta({ eu: "100" }, membros, "2026-12", "2026-12")).toMatch(
      /cada pessoa/,
    );
    expect(
      validarProposta({ eu: "50", ana: "40", bia: "10" }, membros, "2026-12", "2026-12"),
    ).toMatch(/cada pessoa/);
    expect(validarProposta({ eu: "150", ana: "-50" }, membros, "2026-12", "2026-12")).toMatch(
      /inteiros de 0 a 100/,
    );
    expect(validarProposta({ eu: "100" }, [membros[0]], "2026-12", "2026-12")).toMatch(
      /duas pessoas/,
    );
  });

  it("texto das partes: você primeiro, e quem saiu", () => {
    expect(textoDasPartes({ ana: 40, eu: 60 }, membros)).toBe("Você 60%, Ana 40%");
    expect(textoDasPartes({ eu: 50, bia: 50 }, membros)).toBe("Você 50%, quem saiu 50%");
  });
});

describe("divisão que vale no mês", () => {
  const d = (id, desde, combinada_em, criado_em = combinada_em ?? "2026-12-01") => ({
    id,
    valido_desde: `${desde}-01`,
    partes: {},
    combinada_em,
    criado_em,
    aceites: [],
  });

  it("a combinada por último entre as que já começaram", () => {
    const lista = [
      d(1, "2026-12", "2026-12-05T10:00:00Z"),
      d(2, "2027-01", "2026-12-10T10:00:00Z"),
      d(3, "2026-12", "2026-12-20T10:00:00Z"),
      d(4, "2026-12", null), // proposta em aberto não vale
    ];
    expect(divisaoDoMes(lista, "2026-11")).toBeNull();
    expect(divisaoDoMes(lista, "2026-12").id).toBe(3);
    // a 3 foi combinada depois da 2 e vale de dezembro em diante
    expect(divisaoDoMes(lista, "2027-01").id).toBe(3);
    expect(divisaoDoMes([d(1, "2026-12", "2026-12-05"), d(2, "2027-01", "2026-12-10")], "2027-01").id).toBe(2);
    expect(divisaoDoMes([], "2026-12")).toBeNull();
  });

  it("propostas em aberto, da mais nova para a mais antiga", () => {
    const lista = [
      d(1, "2026-12", "2026-12-05"),
      d(2, "2027-01", null, "2026-12-08"),
      d(3, "2027-02", null, "2026-12-09"),
    ];
    expect(propostasEmAberto(lista).map((x) => x.id)).toEqual([3, 2]);
  });

  it("situação da proposta: quem falta, mês que passou, Família que mudou", () => {
    const proposta = {
      valido_desde: "2027-01-01",
      partes: { eu: 60, ana: 40 },
      aceites: ["ana"],
    };
    expect(situacaoDaProposta(proposta, membros, "2026-12")).toEqual({
      euAceitei: false,
      faltam: ["você"],
      valeAinda: true,
      motivo: "",
    });
    expect(situacaoDaProposta(proposta, membros, "2027-02")).toMatchObject({
      valeAinda: false,
      motivo: "Começava num mês que já passou.",
    });
    const comBia = [...membros, { id: "bia", nome: "Bia", eu: false }];
    expect(situacaoDaProposta(proposta, comBia, "2026-12")).toMatchObject({
      valeAinda: false,
      motivo: "A Família mudou desde esta proposta.",
      faltam: ["você", "Bia"],
    });
  });
});

describe("quem pagou quanto", () => {
  const autores = nomesDosMembros(membros);
  const l = (valor, extra) => ({
    tipo: "saida",
    valor,
    carteira_id: null,
    cartao_id: null,
    categorias: { grupo: "essencial" },
    ...extra,
  });

  it("soma por quem pagou, com as contas da Família à parte", () => {
    const lista = [
      l(800, { pago_por: "eu" }),
      l(2000, { pago_por: "ana" }),
      l(200, { pago_por: "eu" }),
      l(150.1, { carteira_id: 30 }), // conta da Família
      l(99, { pago_por: "eu", privado: true }), // privado não entra
      l(500, { pago_por: "eu", categorias: { grupo: "investimento" } }), // não é gasto
      l(70, { pago_por: "bia" }), // saiu da Família
      l(30, { pago_por: null }), // conta apagada
      { tipo: "entrada", valor: 5000, carteira_id: 30 },
      { tipo: "pagamento_fatura", valor: 300, carteira_id: 30, cartao_id: 50 },
    ];
    expect(quemPagouQuanto(lista, autores)).toEqual({
      total: 3250.1,
      linhas: [
        { chave: "ana", rotulo: "Ana", valor: 2000, eu: false },
        { chave: "eu", rotulo: "Você", valor: 1000, eu: true },
        { chave: "familia", rotulo: "Contas da Família", valor: 150.1, eu: false },
        { chave: "saiu", rotulo: "Quem saiu da Família", valor: 70, eu: false },
        { chave: "apagado", rotulo: "Conta apagada", valor: 30, eu: false },
      ],
    });
  });

  it("gasto da casa: saída que não é investimento nem privada", () => {
    expect(ehGastoDaCasa(l(1, {}))).toBe(true);
    expect(ehGastoDaCasa(l(1, { categorias: null }))).toBe(true);
    expect(ehGastoDaCasa(l(1, { privado: true }))).toBe(false);
    expect(ehGastoDaCasa({ tipo: "aporte", valor: 1 })).toBe(false);
  });
});

// ---------- Saldo da casa e acerto ----------

const brl = (v) =>
  Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// Espaços do toLocaleString viram espaço comum, para comparar o texto
const limpo = (t) => t.replace(/\s/g, " ");
const dez = { id: 1, valido_desde: "2026-12-01", partes: { eu: 60, ana: 40 }, combinada_em: "2026-11-20T10:00:00Z" };
const gasto = (valor, pago_por, data = "2026-12-10", extra = {}) => ({
  tipo: "saida",
  privado: false,
  carteira_id: null,
  cartao_id: null,
  categorias: { grupo: "fixo" },
  valor,
  pago_por,
  data,
  ...extra,
});
const pessoa = (s, chave) => s.pessoas.find((p) => p.chave === chave);

describe("saldo da casa", () => {
  it("o exemplo do MODELO-DO-ACERTO.md: você deve R$ 800 a Ana", () => {
    const s = saldoDaCasa(
      {
        gastos: [gasto(800, "eu"), gasto("2000.00", "ana"), gasto(200, "eu")],
        divisoes: [dez],
        acertos: [],
      },
      membros,
    );
    expect(pessoa(s, "eu")).toMatchObject({ rotulo: "Você", eu: true, deveria: 1800, pagou: 1000, saldo: -800 });
    expect(pessoa(s, "ana")).toMatchObject({ rotulo: "Ana", deveria: 1200, pagou: 2000, saldo: 800 });
    expect(s.pessoas.map((p) => p.chave)).toEqual(["eu", "ana"]);
    expect(limpo(fraseDoSaldo(s, brl))).toBe("Você deve R$ 800,00 a Ana.");
    expect(sugestaoDeAcerto(s, membros)).toEqual({ de: "eu", para: "ana", valor: 800 });
  });

  it("o acerto zera a conta; quem recebe vê o outro lado", () => {
    const dados = {
      gastos: [gasto(800, "eu"), gasto(2000, "ana"), gasto(200, "eu")],
      divisoes: [dez],
      acertos: [{ id: 9, de: "eu", para: "ana", valor: 500, data: "2026-12-15" }],
    };
    const meio = saldoDaCasa(dados, membros);
    expect(pessoa(meio, "eu")).toMatchObject({ acertos: 500, saldo: -300 });
    expect(pessoa(meio, "ana")).toMatchObject({ acertos: -500, saldo: 300 });
    // A Ana vendo: ela tem a receber
    const daAna = membros.map((m) => ({ ...m, eu: m.id === "ana" }));
    expect(limpo(fraseDoSaldo(saldoDaCasa(dados, daAna), brl))).toBe("Sanmyr deve R$ 300,00 a você.");
    expect(sugestaoDeAcerto(saldoDaCasa(dados, daAna), daAna)).toEqual({ de: "eu", para: "ana", valor: 300 });

    dados.acertos.push({ id: 10, de: "eu", para: "ana", valor: "300.00", data: "2026-12-16" });
    const fim = saldoDaCasa(dados, membros);
    expect(pessoa(fim, "eu").saldo).toBe(0);
    expect(fraseDoSaldo(fim, brl)).toBe("Você está em dia com a casa.");
  });

  it("só entram os gastos da casa pagos com o dinheiro de alguém", () => {
    const s = saldoDaCasa(
      {
        gastos: [
          gasto(100, "eu"),
          gasto(999, null, "2026-12-10", { carteira_id: 30 }), // conta da Família
          gasto(999, null, "2026-12-10", { cartao_id: 50 }), // cartão da Família
          gasto(999, "eu", "2026-12-10", { privado: true }), // privado
          gasto(999, "eu", "2026-12-10", { categorias: { grupo: "investimento" } }),
          gasto(999, "eu", "2026-12-10", { tipo: "entrada" }),
        ],
        divisoes: [dez],
        acertos: [],
      },
      membros,
    );
    expect(pessoa(s, "eu")).toMatchObject({ pagou: 100, deveria: 60, saldo: 40 });
    expect(s.fora).toEqual({ quantidade: 0, valor: 0 });
  });

  it("gasto de mês sem divisão combinada fica de fora, e a conta diz quantos", () => {
    const proposta = { id: 2, valido_desde: "2026-11-01", partes: { eu: 50, ana: 50 }, combinada_em: null };
    const s = saldoDaCasa(
      {
        gastos: [gasto(300, "eu", "2026-11-28"), gasto(50.5, "ana", "2026-10-01"), gasto(100, "ana")],
        divisoes: [dez, proposta],
        acertos: [],
      },
      membros,
    );
    expect(s.fora).toEqual({ quantidade: 2, valor: 350.5 });
    expect(pessoa(s, "eu")).toMatchObject({ pagou: 0, deveria: 60, saldo: -60 });
    expect(s.temDivisao).toBe(true);
    expect(saldoDaCasa({ gastos: [], divisoes: [proposta], acertos: [] }, membros).temDivisao).toBe(false);
  });

  it("cada mês usa a divisão dele", () => {
    const jan = { id: 3, valido_desde: "2027-01-01", partes: { eu: 70, ana: 30 }, combinada_em: "2026-12-20T10:00:00Z" };
    const s = saldoDaCasa(
      { gastos: [gasto(1000, "ana", "2026-12-31"), gasto(1000, "ana", "2027-01-01")], divisoes: [dez, jan], acertos: [] },
      membros,
    );
    // dezembro: você 600; janeiro: você 700
    expect(pessoa(s, "eu")).toMatchObject({ deveria: 1300, saldo: -1300 });
    expect(pessoa(s, "ana")).toMatchObject({ deveria: 700, pagou: 2000, saldo: 1300 });
  });

  it("centavos não se perdem nem viram -0", () => {
    const tres = [...membros, { id: "bia", nome: "Bia Lima", eu: false }];
    const div = { id: 4, valido_desde: "2026-12-01", partes: { eu: 34, ana: 33, bia: 33 }, combinada_em: "2026-12-01T00:00:00Z" };
    const s = saldoDaCasa({ gastos: [gasto(0.01, "eu"), gasto(99.99, "bia")], divisoes: [div], acertos: [] }, tres);
    const soma = s.pessoas.reduce((t, p) => t + Math.round(p.saldo * 100), 0);
    expect(Math.abs(soma)).toBeLessThanOrEqual(1);
    expect(pessoa(s, "eu").deveria).toBe(34);
    const zero = saldoDaCasa({ gastos: [gasto(0.01, "eu")], divisoes: [dez], acertos: [] }, membros);
    expect(Object.is(pessoa(zero, "ana").saldo, -0)).toBe(false);
    expect(fraseDoSaldo(zero, brl)).toBe("Você está em dia com a casa.");
  });

  it("quem saiu da Família ou apagou a conta vira uma linha só, no fim", () => {
    const s = saldoDaCasa(
      {
        gastos: [gasto(100, "saiu-id"), gasto(100, null)],
        divisoes: [{ ...dez, partes: { eu: 50, "saiu-id": 50 } }],
        acertos: [{ id: 1, de: "eu", para: null, valor: 10, data: "2026-12-01" }],
      },
      membros,
    );
    expect(s.pessoas.map((p) => p.rotulo)).toEqual(["Você", "Ana", "Quem saiu da Família"]);
    expect(pessoa(s, "saiu")).toMatchObject({ membro: false, pagou: 200, deveria: 100, acertos: -10, saldo: 90 });
    expect(pessoa(s, "eu")).toMatchObject({ deveria: 100, acertos: 10, saldo: -90 });
    // Quem saiu não é contraparte do acerto: a frase não diz o nome
    expect(limpo(fraseDoSaldo(s, brl))).toBe("Você deve R$ 90,00.");
    expect(sugestaoDeAcerto(s, membros)).toEqual({ de: "eu", para: "ana", valor: null });
  });

  it("com mais de uma pessoa do outro lado, a frase não aponta ninguém", () => {
    const tres = [...membros, { id: "bia", nome: "Bia Lima", eu: false }];
    const div = { id: 5, valido_desde: "2026-12-01", partes: { eu: 50, ana: 25, bia: 25 }, combinada_em: "2026-12-01T00:00:00Z" };
    const s = saldoDaCasa({ gastos: [gasto(400, "eu")], divisoes: [div], acertos: [] }, tres);
    expect(limpo(fraseDoSaldo(s, brl))).toBe("Você tem R$ 200,00 a receber.");
    // Duas devem (Ana 125, Bia 25): continua sem apontar
    const s2 = saldoDaCasa({ gastos: [gasto(400, "eu"), gasto(100, "bia")], divisoes: [div], acertos: [] }, tres);
    expect(limpo(fraseDoSaldo(s2, brl))).toBe("Você tem R$ 150,00 a receber.");
    expect(pessoa(s2, "bia").saldo).toBe(-25);
    // Só uma deve (Bia em dia): aí a frase diz quem
    const div3 = { ...div, partes: { eu: 50, ana: 30, bia: 20 } };
    const s3 = saldoDaCasa({ gastos: [gasto(400, "eu"), gasto(100, "bia")], divisoes: [div3], acertos: [] }, tres);
    expect(pessoa(s3, "bia").saldo).toBe(0);
    expect(limpo(fraseDoSaldo(s3, brl))).toBe("Ana deve R$ 150,00 a você.");
    expect(sugestaoDeAcerto(s3, tres)).toEqual({ de: "ana", para: "eu", valor: 150 });
  });

  it("com o olho fechado, a frase usa o formatador da tela", () => {
    const s = saldoDaCasa({ gastos: [gasto(100, "ana")], divisoes: [dez], acertos: [] }, membros);
    expect(fraseDoSaldo(s, () => "R$ ••••")).toBe("Você deve R$ •••• a Ana.");
  });
});

describe("registrar acerto", () => {
  const ok = { de: "eu", para: "ana", valor: 10, data: "2026-12-17" };
  it("confere quem, valor e data", () => {
    expect(validarAcerto(ok, "eu", "2026-12-17")).toBe("");
    expect(validarAcerto({ ...ok, de: "ana", para: "eu" }, "eu", "2026-12-17")).toBe("");
    expect(validarAcerto({ ...ok, para: "" }, "eu", "2026-12-17")).toMatch(/quem pagou e quem recebeu/);
    expect(validarAcerto({ ...ok, para: "eu" }, "eu", "2026-12-17")).toMatch(/pessoas diferentes/);
    expect(validarAcerto({ ...ok, de: "ana", para: "bia" }, "eu", "2026-12-17")).toMatch(/em que pagou ou recebeu/);
    expect(validarAcerto({ ...ok, valor: null }, "eu", "2026-12-17")).toMatch(/maior que zero/);
    expect(validarAcerto({ ...ok, valor: NaN }, "eu", "2026-12-17")).toMatch(/maior que zero/);
    expect(validarAcerto({ ...ok, valor: 0 }, "eu", "2026-12-17")).toMatch(/maior que zero/);
    expect(validarAcerto({ ...ok, data: "" }, "eu", "2026-12-17")).toBe("Informe a data.");
    expect(validarAcerto({ ...ok, data: "2026-12-18" }, "eu", "2026-12-17")).toMatch(/depois de hoje/);
  });

  it("data de hoje no fuso do computador", () => {
    expect(dataDeHoje(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
    expect(dataDeHoje(new Date(2027, 0, 5))).toBe("2027-01-05");
  });

  it("texto do acerto, de quem está vendo", () => {
    const t = (a) => limpo(textoDoAcerto({ valor: 800, ...a }, membros, brl));
    expect(t({ de: "eu", para: "ana" })).toBe("Você pagou R$ 800,00 a Ana");
    expect(t({ de: "ana", para: "eu" })).toBe("Ana pagou R$ 800,00 a você");
    expect(t({ de: "x", para: "eu" })).toBe("Quem saiu da Família pagou R$ 800,00 a você");
    expect(t({ de: "eu", para: null })).toBe("Você pagou R$ 800,00 a alguém que apagou a conta");
  });
});
