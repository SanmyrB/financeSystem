import { describe, expect, it } from "vitest";
import { acharColunas, conferir, dataDoCsv, lerCsv, lerTabela, valorDoCsv } from "../csv";

describe("lerTabela", () => {
  it("acha o separador e respeita as aspas", () => {
    expect(lerTabela('a;b;c\n1;"x;y";3')).toEqual([["a", "b", "c"], ["1", "x;y", "3"]]);
    expect(lerTabela('a,b\n"1,5","diz ""oi"""')).toEqual([["a", "b"], ["1,5", 'diz "oi"']]);
    expect(lerTabela("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("aspas com quebra de linha continuam na mesma célula; tira o BOM", () => {
    expect(lerTabela('\uFEFFa;b\n"linha\nseguinte";2')).toEqual([["a", "b"], ["linha\nseguinte", "2"]]);
  });
});

describe("datas e valores", () => {
  it("lê as datas mais comuns", () => {
    expect(dataDoCsv("05/12/2026")).toBe("2026-12-05");
    expect(dataDoCsv("5/12/26")).toBe("2026-12-05");
    expect(dataDoCsv("2026-12-05T10:00:00")).toBe("2026-12-05");
    expect(dataDoCsv("05.12.2026 10:30")).toBe("2026-12-05");
    expect(dataDoCsv("31/02/2026")).toBeNull();
    expect(dataDoCsv("Total")).toBeNull();
  });
  it("lê os valores com sinal, parênteses, D/C e R$", () => {
    expect(valorDoCsv("-1.234,56")).toBe(-123456);
    expect(valorDoCsv("1234.56")).toBe(123456);
    expect(valorDoCsv("(50,00)")).toBe(-5000);
    expect(valorDoCsv("50,00-")).toBe(-5000);
    expect(valorDoCsv("R$ 50,00 D")).toBe(-5000);
    expect(valorDoCsv("50,00 C")).toBe(5000);
    expect(valorDoCsv("+10")).toBe(1000);
    expect(valorDoCsv("")).toBeNull();
    expect(valorDoCsv("abc")).toBeNull();
  });
});

describe("acharColunas", () => {
  it("acha a linha de títulos depois das linhas do cabeçalho do banco", () => {
    const linhas = lerTabela("Extrato da conta\nAgência;1234\nData Lançamento;Histórico;Descrição;Valor;Saldo\n01/12/2026;Pix enviado;Maria;-10,00;90,00");
    expect(acharColunas(linhas)).toEqual({
      linhaDosTitulos: 2, data: 0, valor: 3, debito: null, credito: null,
      historico: 1, descricao: 2, saldo: 4, natureza: null,
    });
  });
  it("débito e crédito em colunas separadas", () => {
    const linhas = lerTabela("Data;Descrição;Débito;Crédito;Saldo");
    expect(acharColunas(linhas)).toMatchObject({ valor: null, debito: 2, credito: 3, descricao: 1, saldo: 4 });
  });
  it("sem data ou sem valor: não reconhece", () => {
    expect(acharColunas(lerTabela("Quando;Quanto\n01/12/2026;10"))).toBeNull();
    expect(acharColunas(lerTabela("Data;Descrição\n01/12/2026;x"))).toBeNull();
  });
});

describe("lerCsv", () => {
  // Como o Inter: histórico e descrição separados, saldo, do mais novo para o mais antigo
  const INTER = `Extrato Conta Corrente
Data Lançamento;Histórico;Descrição;Valor;Saldo
05/12/2026;Compra no debito;PADARIA SAO JOSE;-50,00;3.450,00
02/12/2026;Pix recebido;EMPRESA X;3.500,00;3.500,00
01/12/2026;Saldo anterior;;;0,00`;

  it("lê, ordena e confere pelo saldo", () => {
    const ex = lerCsv(INTER);
    expect(ex.modelo).toBe("csv");
    expect(ex.periodo).toEqual({ inicio: "2026-12-02", fim: "2026-12-05" });
    expect(ex.saldoFinal).toEqual({ valor: 345000, data: "2026-12-05" });
    expect(ex.conferencia).toEqual({ situacao: "ok" });
    expect(ex.movimentos.map((m) => [m.ordem, m.data, m.valor, m.descricao, m.contraparte])).toEqual([
      [0, "2026-12-02", 350000, "Pix recebido - EMPRESA X", "EMPRESA X"],
      [1, "2026-12-05", -5000, "Compra no debito - PADARIA SAO JOSE", "PADARIA SAO JOSE"],
    ]);
  });

  it("saldo que não fecha fica marcado na data", () => {
    const ex = lerCsv(INTER.replace("3.450,00", "3.400,00"));
    expect(ex.conferencia).toEqual({ situacao: "nao_fecha", data: "2026-12-05" });
  });

  it("como o Nubank: vírgula, valor com ponto e sem saldo", () => {
    const ex = lerCsv("Data,Valor,Identificador,Descrição\n01/12/2026,-9.90,abc,Spotify\n03/12/2026,100.00,def,Transferência recebida pelo Pix - Fulano");
    expect(ex.movimentos.map((m) => [m.valor, m.descricao])).toEqual([
      [-990, "Spotify"],
      [10000, "Transferência recebida pelo Pix - Fulano"],
    ]);
    expect(ex.conferencia).toEqual({ situacao: "sem_saldo" });
    expect(ex.saldoFinal).toBeNull();
  });

  it("débito e crédito separados; coluna D/C para valor sem sinal", () => {
    const dc = lerCsv("Data;Descrição;Débito;Crédito\n01/12/2026;Mercado;50,00;\n02/12/2026;Salário;;1.000,00");
    expect(dc.movimentos.map((m) => m.valor)).toEqual([-5000, 100000]);
    const natureza = lerCsv("Data;Lançamento;Valor;Tipo Lançamento\n01/12/2026;Mercado;50,00;Saída\n02/12/2026;Salário;1.000,00;Entrada");
    expect(natureza.movimentos.map((m) => m.valor)).toEqual([-5000, 100000]);
  });

  it("pula saldo do dia, total, rodapé e linhas sem valor", () => {
    const ex = lerCsv("Data;Descrição;Valor\n01/12/2026;Mercado;-10,00\n01/12/2026;SALDO DO DIA;\nTotal;;-10,00\nGerado em 10/12/2026;;");
    expect(ex.movimentos).toHaveLength(1);
  });

  it("colunas não reconhecidas: o erro leva os títulos e uma amostra", () => {
    let erro;
    try {
      lerCsv("Quando;O quê;Quanto\n01/12/2026;Mercado;-10,00");
    } catch (e) {
      erro = e;
    }
    expect(erro.message).toMatch(/Não reconhecemos as colunas/);
    expect(erro.colunas).toEqual({
      linhaDosTitulos: 0,
      titulos: ["Quando", "O quê", "Quanto"],
      amostra: [["01/12/2026", "Mercado", "-10,00"]],
    });
  });

  it("com o mapa escolhido na tela, lê as mesmas colunas", () => {
    const mapa = { linhaDosTitulos: 0, data: 0, descricao: 1, historico: null, valor: 2, saldo: null, natureza: null };
    const ex = lerCsv("Quando;O quê;Quanto\n01/12/2026;Mercado;-10,00", mapa);
    expect(ex.movimentos.map((m) => [m.data, m.valor, m.descricao])).toEqual([["2026-12-01", -1000, "Mercado"]]);
  });

  it("célula em duas linhas (Santander): uma linha só, com tipo e nome separados", () => {
    const santander = 'Data;Descrição;Valor;Saldo\n23/12/2026;"Pix enviado\nMaria da Silva";-100,00;-19,08\n22/12/2026;"Compra cartao deb mc\n22/12 padaria";-5,00;80,92';
    const [compra, pix] = lerCsv(santander).movimentos;
    expect(pix).toMatchObject({ descricao: "Pix enviado - Maria da Silva", tipo: "Pix enviado", contraparte: "Maria da Silva" });
    expect(compra.descricao).toBe("Compra cartao deb mc - 22/12 padaria");
    expect(compra.tipo).toBe("Compra cartao deb mc");
  });

  it("a fatura do cartão não entra como extrato da conta", () => {
    // A do Nubank: a compra vem positiva e viraria entrada
    expect(() => lerCsv('date,title,amount\n2026-03-05,Uber,"11,82"\n2026-02-24,Loja,"350,00"')).toThrow(
      /fatura do cartão/,
    );
    // Outro banco: parcelas e quase tudo positivo
    const fatura = "Data;Descrição;Valor\n08/02/2026;Amazon - Parcela 3/3;38,33\n24/02/2026;Loja;350,00\n01/03/2026;Uber;18,08";
    expect(() => lerCsv(fatura)).toThrow(/fatura do cartão/);
    // A recusa diz onde lançar as compras do cartão
    expect(() => lerCsv(fatura)).toThrow(/lance as compras do cartão à mão, em Nova transação/);
    // Na conta, a parcela do empréstimo é saída: continua sendo extrato
    const conta = "Data;Descrição;Valor\n05/03/2026;PARC 03/24 EMPRESTIMO;-300,00\n06/03/2026;Salário;5000,00\n07/03/2026;Mercado;-80,00";
    expect(lerCsv(conta).movimentos).toHaveLength(3);
  });

  it("arquivo vazio ou sem movimentos", () => {
    expect(() => lerCsv("")).toThrow(/vazio/);
    expect(() => lerCsv("Data;Descrição;Valor\nTotal;;0")).toThrow(/Não encontramos movimentos/);
  });
});

describe("conferir", () => {
  it("linhas sem saldo somam até a próxima que tem", () => {
    const m = [
      { data: "2026-12-01", valor: 100, saldo: 100 },
      { data: "2026-12-02", valor: -30, saldo: null },
      { data: "2026-12-02", valor: -20, saldo: 50 },
    ];
    expect(conferir(m)).toEqual({ situacao: "ok" });
    expect(conferir(m, 10)).toEqual({ situacao: "nao_fecha", data: "2026-12-01" });
  });
});
