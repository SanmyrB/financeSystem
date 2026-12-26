import { describe, expect, it } from "vitest";
import {
  ZERADO,
  combinadaPorUltimo,
  divisaoDoMes,
  fraseDoSaldo,
  saldoPorPar,
  temSaldoEmAberto,
  sugestaoDeAcerto,
  textoDoAcerto,
  validarAcerto,
  lerPartes,
  partesIguais,
  partesPelaRenda,
  primeiroAcerto,
  propostasEmAberto,
  quemNaoLancou,
  situacaoDaProposta,
  textoDasPartes,
  validarProposta,
} from "../divisao";
import { AUTOR_SAIU } from "../membros";
import { hojeISO, mesDeHoje, somarMeses } from "../datas";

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

describe("partes pela renda", () => {
  it("divide na proporção das rendas", () => {
    expect(partesPelaRenda({ eu: 6000, ana: 4000 })).toEqual({ eu: 60, ana: 40 });
    expect(partesPelaRenda({ eu: 7000, ana: 2000, bia: 1000 })).toEqual({ eu: 70, ana: 20, bia: 10 });
  });

  it("arredonda para múltiplos de 5% e sempre soma 100", () => {
    // 62,5% / 37,5%: o empate vai para quem ganha mais
    expect(partesPelaRenda({ eu: 5000, ana: 3000 })).toEqual({ eu: 65, ana: 35 });
    // 4.321 / 2.987: 59,1% / 40,9%
    expect(partesPelaRenda({ eu: 4321, ana: 2987 })).toEqual({ eu: 60, ana: 40 });
    const tres = partesPelaRenda({ eu: 1000, ana: 1000, bia: 1000 });
    expect(Object.values(tres).reduce((a, b) => a + b, 0)).toBe(100);
    expect(Object.values(tres).every((n) => n % 5 === 0)).toBe(true);
  });

  it("quem não tem renda fica com 0%", () => {
    expect(partesPelaRenda({ eu: 3000, ana: 0 })).toEqual({ eu: 100, ana: 0 });
  });

  it("sem renda válida não sugere nada", () => {
    expect(partesPelaRenda({ eu: 3000, ana: null })).toBeNull();
    expect(partesPelaRenda({ eu: 3000, ana: NaN })).toBeNull();
    expect(partesPelaRenda({ eu: -10, ana: 100 })).toBeNull();
    expect(partesPelaRenda({ eu: 0, ana: 0 })).toBeNull();
    expect(partesPelaRenda({})).toBeNull();
  });

  it("a sugestão passa na validação da proposta", () => {
    const partes = partesPelaRenda({ eu: 5000, ana: 3000 });
    const digitadas = Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, String(v)]));
    expect(validarProposta(digitadas, membros, "2027-01", "2026-12")).toBe("");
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

  it("a combinada por último vale daqui em diante, qualquer que seja o mês", () => {
    const lista = [
      d(1, "2026-12", "2026-12-05T10:00:00Z"),
      d(2, "2027-03", "2026-12-10T10:00:00Z"),
      d(4, "2026-12", null),
    ];
    expect(combinadaPorUltimo(lista).id).toBe(2);
    // é a de divisaoDoMes quando o mês dela já começou
    expect(divisaoDoMes(lista, "2027-03")).toBe(combinadaPorUltimo(lista));
    expect(combinadaPorUltimo([d(4, "2026-12", null)])).toBeNull();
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

// ---------- Saldo da casa e acerto ----------

const brl = (v) =>
  Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// Espaços do toLocaleString viram espaço comum, para comparar o texto
const limpo = (t) => t.replace(/\s/g, " ");
const dez = { id: 1, valido_desde: "2026-12-01", partes: { eu: 60, ana: 40 }, combinada_em: "2026-11-20T10:00:00Z" };
// Um gasto da janela (gastoDaJanela): quem lançou, valor, mês que conta
const gasto = (valor, dono, participantes = ["ana", "eu"], data = "2026-12-10", mes = data.slice(0, 7)) => ({
  dono,
  valor,
  data,
  mes,
  participantes,
});
const par = (s, chave) => s.pares.find((p) => p.chave === chave);
const tres = [...membros, { id: "bia", nome: "Bia Lima", eu: false }];
const div3 = { id: 5, valido_desde: "2026-12-01", partes: { eu: 50, ana: 30, bia: 20 }, combinada_em: "2026-12-01T00:00:00Z" };

describe("saldo da casa, por par", () => {
  it("o exemplo do MODELO-DO-ACERTO.md: você deve R$ 800 a Ana", () => {
    const s = saldoPorPar(
      { gastos: [gasto(800, "eu"), gasto("2000.00", "ana"), gasto(200, "eu")], divisoes: [dez], acertos: [] },
      membros,
    );
    // Ana: 40% dos seus 1000 = 400; você: 60% dos 2000 dela = 1200
    expect(par(s, "ana")).toMatchObject({ rotulo: "Ana", membro: true, aReceber: 400, aPagar: 1200, saldo: -800 });
    expect(s.pares.map((p) => p.chave)).toEqual(["ana"]);
    expect(limpo(fraseDoSaldo(s, brl))).toBe("Para acertar, passe R$ 800,00 para Ana.");
    expect(temSaldoEmAberto(s)).toBe(true);
    expect(sugestaoDeAcerto(s, membros)).toEqual({ de: "eu", para: "ana", valor: 800 });
  });

  it("abaixo de meio centavo a conta está em dia (sobra de arredondamento)", () => {
    expect(temSaldoEmAberto({ pares: [{ saldo: ZERADO / 2 }, { saldo: -ZERADO / 2 }] })).toBe(false);
    expect(temSaldoEmAberto({ pares: [{ saldo: ZERADO }] })).toBe(true);
  });

  it("o acerto zera a conta; quem recebe vê o outro lado", () => {
    const dados = {
      gastos: [gasto(800, "eu"), gasto(2000, "ana"), gasto(200, "eu")],
      divisoes: [dez],
      acertos: [{ id: 9, de: "eu", para: "ana", valor: 500, data: "2026-12-15" }],
    };
    expect(par(saldoPorPar(dados, membros), "ana")).toMatchObject({ acertos: 500, saldo: -300 });
    const daAna = membros.map((m) => ({ ...m, eu: m.id === "ana" }));
    const visto = saldoPorPar(dados, daAna);
    expect(limpo(fraseDoSaldo(visto, brl))).toBe("Para acertar, Sanmyr passa R$ 300,00 para você.");
    expect(sugestaoDeAcerto(visto, daAna)).toEqual({ de: "eu", para: "ana", valor: 300 });

    dados.acertos.push({ id: 10, de: "eu", para: "ana", valor: "300.00", data: "2026-12-16" });
    const fim = saldoPorPar(dados, membros);
    expect(par(fim, "ana").saldo).toBe(0);
    expect(fraseDoSaldo(fim, brl)).toBe("Você está em dia com a casa.");
    expect(temSaldoEmAberto(fim)).toBe(false);
  });

  it("gasto de mês sem divisão combinada fica de fora, e a conta diz quantos", () => {
    const proposta = { id: 2, valido_desde: "2026-11-01", partes: { eu: 50, ana: 50 }, combinada_em: null };
    const s = saldoPorPar(
      {
        gastos: [gasto(300, "eu", undefined, "2026-11-28"), gasto(50.5, "ana", undefined, "2026-10-01"), gasto(100, "ana")],
        divisoes: [dez, proposta],
        acertos: [],
      },
      membros,
    );
    expect(s.fora).toEqual({ quantidade: 2, valor: 350.5 });
    expect(s.desde).toBe("2026-12");
    expect(par(s, "ana")).toMatchObject({ aReceber: 0, aPagar: 60, saldo: -60 });
    expect(s.temDivisao).toBe(true);
    expect(saldoPorPar({ gastos: [], divisoes: [proposta], acertos: [] }, membros).temDivisao).toBe(false);
  });

  it("vale o mês em que o gasto conta (a fatura), com a divisão dele", () => {
    const jan = { id: 3, valido_desde: "2027-01-01", partes: { eu: 70, ana: 30 }, combinada_em: "2026-12-20T10:00:00Z" };
    const s = saldoPorPar(
      {
        gastos: [
          gasto(1000, "ana", undefined, "2026-12-31"),
          gasto(1000, "ana", undefined, "2026-12-20", "2027-01"), // compra de dezembro na fatura de janeiro
        ],
        divisoes: [dez, jan],
        acertos: [],
      },
      membros,
    );
    // dezembro: 600; janeiro: 700
    expect(par(s, "ana")).toMatchObject({ aPagar: 1300, saldo: -1300 });
  });

  it("com parte da Família, a divisão é recalculada entre as pessoas do gasto", () => {
    // Seu gasto só com a Bia: 50/(50+20) e 20/(50+20) -> Bia deve 20/70 de 700 = 200
    const s = saldoPorPar({ gastos: [gasto(700, "eu", ["bia", "eu"])], divisoes: [div3], acertos: [] }, tres);
    expect(par(s, "bia")).toMatchObject({ aReceber: 200, saldo: 200 });
    expect(par(s, "ana")).toMatchObject({ aReceber: 0, saldo: 0 });
    // Gasto da Ana com os três: sua parte é 50%
    const s2 = saldoPorPar({ gastos: [gasto(100, "ana", ["ana", "bia", "eu"])], divisoes: [div3], acertos: [] }, tres);
    expect(par(s2, "ana")).toMatchObject({ aPagar: 50, saldo: -50 });
    expect(par(s2, "bia").saldo).toBe(0);
    // Gasto de que você não participa não entra
    const s3 = saldoPorPar({ gastos: [gasto(100, "ana", ["ana", "bia"])], divisoes: [div3], acertos: [] }, tres);
    expect(s3.pares.every((p) => p.saldo === 0)).toBe(true);
  });

  it("uma frase por pessoa com conta em aberto", () => {
    const s = saldoPorPar(
      { gastos: [gasto(700, "eu", ["bia", "eu"]), gasto(100, "ana", ["ana", "bia", "eu"])], divisoes: [div3], acertos: [] },
      tres,
    );
    expect(limpo(fraseDoSaldo(s, brl))).toBe("Para acertar, passe R$ 50,00 para Ana. Para acertar, Bia passa R$ 200,00 para você.");
    expect(sugestaoDeAcerto(s, tres)).toEqual({ de: "bia", para: "eu", valor: 200 });
  });

  it("quem entrou depois da divisão combinada fica com parte zero até a próxima", () => {
    const s = saldoPorPar({ gastos: [gasto(100, "eu", ["bia", "eu"])], divisoes: [dez], acertos: [] }, tres);
    expect(par(s, "bia").saldo).toBe(0);
    expect(s.fora.quantidade).toBe(0);
    // Só com a Bia (0%) e com você sem parte: ninguém tem parte, o saldo não muda
    const s2 = saldoPorPar(
      { gastos: [gasto(100, "eu", ["bia", "eu"])], divisoes: [{ ...dez, partes: { ana: 100 } }], acertos: [] },
      tres,
    );
    expect(s2.fora.quantidade).toBe(0);
    expect(s2.pares.every((p) => p.saldo === 0)).toBe(true);
  });

  it("quem saiu: o registro fixo entra, e nos seus gastos ela só conta até o dia da saída", () => {
    const saidas = [
      {
        user_id: "caio",
        saiu_em: "2026-12-11T02:00:00Z", // 10/12 em Brasília
        gastos: [{ mes: "2026-12-01", participantes: ["caio", "eu"], valor: 300, quantidade: 2 }],
      },
    ];
    const divCaio = { ...dez, partes: { eu: 50, caio: 50 } };
    const s = saldoPorPar(
      {
        gastos: [
          gasto(100, "eu", ["caio", "eu"], "2026-12-10"), // conta: ele ainda estava
          gasto(100, "eu", ["caio", "eu"], "2026-12-11"), // não conta: ele já tinha saído
        ],
        saidas,
        divisoes: [divCaio],
        acertos: [{ id: 1, de: "eu", para: null, valor: 10, data: "2026-12-01" }],
      },
      membros,
    );
    expect(s.pares.map((p) => p.rotulo)).toEqual(["Ana", "Quem saiu da Família"]);
    // ele deve 50; você deve 150 do registro fixo; você pagou 10 a quem apagou a conta
    expect(par(s, AUTOR_SAIU)).toMatchObject({ membro: false, aReceber: 50, aPagar: 150, acertos: 10, saldo: -90 });
    expect(limpo(fraseDoSaldo(s, brl))).toBe("Para acertar, passe R$ 90,00 para quem saiu da Família.");
    // Quem saiu não é sugerido no acerto
    expect(sugestaoDeAcerto(s, membros)).toEqual({ de: "eu", para: "ana", valor: null });
  });

  it("centavos não se perdem nem viram -0", () => {
    const div = { ...div3, partes: { eu: 34, ana: 33, bia: 33 } };
    const s = saldoPorPar(
      { gastos: [gasto(0.01, "eu", ["ana", "bia", "eu"]), gasto(99.99, "bia", ["ana", "bia", "eu"])], divisoes: [div], acertos: [] },
      tres,
    );
    expect(par(s, "bia").aPagar).toBe(34);
    const zero = saldoPorPar({ gastos: [gasto(0.01, "eu")], divisoes: [dez], acertos: [] }, membros);
    expect(Object.is(par(zero, "ana").saldo, -0)).toBe(false);
    expect(fraseDoSaldo(zero, brl)).toBe("Você está em dia com a casa.");
  });

  it("com o olho fechado, a frase usa o formatador da tela", () => {
    const s = saldoPorPar({ gastos: [gasto(100, "ana")], divisoes: [dez], acertos: [] }, membros);
    expect(fraseDoSaldo(s, () => "R$ ••••")).toBe("Para acertar, passe R$ •••• para Ana.");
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
    expect(hojeISO(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
    expect(hojeISO(new Date(2027, 0, 5))).toBe("2027-01-05");
  });

  it("texto do acerto, de quem está vendo", () => {
    const t = (a) => limpo(textoDoAcerto({ valor: 800, ...a }, membros, brl));
    expect(t({ de: "eu", para: "ana" })).toBe("Você pagou R$ 800,00 a Ana");
    expect(t({ de: "ana", para: "eu" })).toBe("Ana pagou R$ 800,00 a você");
    expect(t({ de: "x", para: "eu" })).toBe("Quem saiu da Família pagou R$ 800,00 a você");
    expect(t({ de: "eu", para: null })).toBe("Você pagou R$ 800,00 a alguém que apagou a conta");
  });
});

// Prévia 23 do plano de ação: a casa sem nada no saldo
describe("primeiro acerto", () => {
  const vazio = (divisoes, gastos = [], acertos = []) =>
    saldoPorPar({ gastos, divisoes, acertos }, membros);

  it("conta quantos gastos e acertos entraram no saldo", () => {
    expect(vazio([dez]).entraram).toBe(0);
    expect(vazio([dez], [gasto(100, "ana"), gasto(50, "eu")]).entraram).toBe(2);
    // gasto de antes da divisão fica de fora e não conta
    expect(vazio([dez], [gasto(100, "ana", undefined, "2026-11-10")]).entraram).toBe(0);
    // um acerto sozinho já conta
    expect(vazio([dez], [], [{ id: 1, de: "eu", para: "ana", valor: 10, data: "2026-12-02" }]).entraram).toBe(1);
  });

  it("com a divisão valendo e nada no saldo: o caminho pelo extrato deste mês", () => {
    const p = primeiroAcerto(vazio([dez]), "2026-12");
    expect(p).toEqual({
      frase: "O primeiro acerto aparece quando entrar o primeiro gasto da casa.",
      linha:
        "A divisão combinada vale desde dezembro de 2026. Para ver ainda hoje quem passa quanto para quem, cada um importa o extrato deste mês no próprio espaço:",
      passos: true,
      desde: "01/12",
      fora: "",
    });
  });

  it("divisão de um mês que já passou: o extrato desde aquele mês", () => {
    expect(primeiroAcerto(vazio([dez]), "2027-02").linha).toContain(
      "cada um importa o extrato desde dezembro de 2026 no próprio espaço:",
    );
  });

  it("diz quantos gastos de antes da divisão não entram", () => {
    const um = vazio([dez], [gasto(100, "ana", undefined, "2026-11-10")]);
    expect(primeiroAcerto(um, "2026-12").fora).toBe(
      "O gasto de antes de dezembro de 2026 não entra: ainda não havia divisão combinada.",
    );
    const dois = vazio([dez], [gasto(100, "ana", undefined, "2026-11-10"), gasto(5, "eu", undefined, "2026-10-01")]);
    expect(primeiroAcerto(dois, "2026-12").fora).toBe(
      "Os 2 gastos de antes de dezembro de 2026 não entram: ainda não havia divisão combinada.",
    );
  });

  it("divisão que só começa no mês que vem: sem passos", () => {
    const jan = { id: 3, valido_desde: "2027-01-01", partes: { eu: 50, ana: 50 }, combinada_em: "2026-12-20T10:00:00Z" };
    expect(primeiroAcerto(vazio([jan]), "2026-12")).toEqual({
      frase: "O acerto começa em janeiro de 2027, quando a divisão combinada passa a valer.",
      linha: "Os gastos da casa a partir de 01/01 aparecem aqui sozinhos.",
      passos: false,
      desde: "01/01",
      fora: "",
    });
  });

  it("some com o primeiro gasto ou acerto, e não vale sem divisão", () => {
    expect(primeiroAcerto(vazio([dez], [gasto(100, "ana")]), "2026-12")).toBeNull();
    expect(primeiroAcerto(vazio([dez], [], [{ id: 1, de: "ana", para: "eu", valor: 10, data: "2026-12-02" }]), "2026-12")).toBeNull();
    const proposta = { ...dez, combinada_em: null };
    expect(primeiroAcerto(vazio([proposta]), "2026-12")).toBeNull();
  });
});

// Prévia 24 (item 5.7): quem passou o mês anterior sem lançar gasto da casa
describe("quem não lançou no mês anterior", () => {
  const nov = { id: 7, valido_desde: "2026-11-01", partes: { eu: 60, ana: 40 }, combinada_em: "2026-10-20T10:00:00Z" };
  const deNov = (dono, dia = "2026-11-12") => gasto(100, dono, undefined, dia);
  const linhas = (gastos, divisoes = [nov], quem = membros, hoje = "2026-12-26") =>
    quemNaoLancou({ gastos, divisoes }, quem, hoje);

  it("a outra pessoa sem gasto no mês anterior", () => {
    expect(linhas([deNov("eu")])).toEqual([
      {
        id: "ana",
        titulo: "Ana não lançou nenhum gasto da casa em novembro.",
        detalhe: "Se pagou alguma conta da casa no mês, ela ainda não está no acerto.",
      },
    ]);
  });

  it("você sem gasto no mês anterior", () => {
    expect(linhas([deNov("ana")])).toEqual([
      {
        id: "eu",
        titulo: "Você não lançou nenhum gasto da casa em novembro.",
        detalhe: "Se pagou alguma conta da casa no mês, importe o extrato em “Eu”, em Transações.",
      },
    ]);
  });

  it("ninguém lançou: uma linha só", () => {
    expect(linhas([gasto(100, "ana", undefined, "2026-10-05")])).toEqual([
      {
        id: "ninguem",
        titulo: "Ninguém lançou gasto da casa em novembro.",
        detalhe: "Se alguém pagou uma conta da casa no mês, ela ainda não está no acerto.",
      },
    ]);
  });

  it("os dois lançaram: nada", () => {
    expect(linhas([deNov("ana"), deNov("eu", "2026-11-30")])).toEqual([]);
  });

  it("conta pela data da compra, não pelo mês da fatura", () => {
    // compra de novembro que conta na fatura de dezembro: a Ana lançou
    const naFatura = gasto(100, "ana", undefined, "2026-11-28", "2026-12");
    expect(linhas([naFatura, deNov("eu")])).toEqual([]);
    // compra de dezembro não vale para novembro
    expect(linhas([deNov("eu"), gasto(100, "ana")]).map((l) => l.id)).toEqual(["ana"]);
  });

  it("sem divisão no mês anterior, nada (o mês não entra no saldo)", () => {
    expect(linhas([], [dez])).toEqual([]);
    expect(linhas([], [])).toEqual([]);
  });

  it("em janeiro, olha dezembro", () => {
    expect(linhas([gasto(100, "eu", undefined, "2026-12-03")], [nov], membros, "2027-01-04").map((l) => l.titulo)).toEqual([
      "Ana não lançou nenhum gasto da casa em dezembro.",
    ]);
  });

  it("com três pessoas, cada uma só vê os gastos de que participa", () => {
    const nov3 = { ...nov, partes: { eu: 50, ana: 30, bia: 20 } };
    const l = linhas([gasto(100, "eu", ["ana", "bia", "eu"], "2026-11-02")], [nov3], tres);
    expect(l.map((x) => x.titulo)).toEqual([
      "Ana não lançou nenhum gasto da casa com você em novembro.",
      "Bia não lançou nenhum gasto da casa com você em novembro.",
    ]);
  });

  it("quem entrou depois da divisão do mês não conta", () => {
    // Bia não tinha parte em novembro: só Ana e você contam
    expect(linhas([deNov("eu"), deNov("ana")], [nov], tres)).toEqual([]);
  });
});
