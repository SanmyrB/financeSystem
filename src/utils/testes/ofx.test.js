import { describe, expect, it } from "vitest";
import { dataDoOfx, lerOfx } from "../ofx";

// O fuso como os bancos escrevem, montado em pedaços: escrito inteiro, o
// Tailwind (que lê o src) o tomaria por uma classe e quebraria o build
const FUSO = "[-3" + ":BRT]";

// OFX 1.x (SGML): as tags de valor não fecham
const SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<CURDEF>BRL
<BANKACCTFROM><BANKID>0341<ACCTID>12345-6</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20261201000000${FUSO}
<DTEND>20261210000000${FUSO}
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205120000${FUSO}
<TRNAMT>-50.00
<FITID>A1
<MEMO>COMPRA CARTAO 05/12 PADARIA SAO JOSE
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261202
<TRNAMT>3500.00
<FITID>A2
<NAME>CREDITO DE SALARIO
<MEMO>EMPRESA X &amp; CIA
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205
<TRNAMT>-12,50
<FITID>A3
<MEMO>PIX ENVIADO FULANO DE TAL
</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>1234.56<DTASOF>20261210</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

// OFX 2.x (XML): tudo fecha
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<?OFX OFXHEADER="200" VERSION="220"?>
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261208</DTPOSTED><TRNAMT>-20.00</TRNAMT><FITID>B2</FITID><MEMO>Transferência enviada pelo Pix - Maria - •••.123.456-••</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261203</DTPOSTED><TRNAMT>-9.90</TRNAMT><FITID>B1</FITID><MEMO>Spotify</MEMO></STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

describe("dataDoOfx", () => {
  it("lê a data com ou sem hora e fuso", () => {
    expect(dataDoOfx(`20261205120000${FUSO}`)).toBe("2026-12-05");
    expect(dataDoOfx("20261205")).toBe("2026-12-05");
  });
  it("recusa o que não é data", () => {
    expect(dataDoOfx("20261332")).toBeNull();
    expect(dataDoOfx("ontem")).toBeNull();
    expect(dataDoOfx(null)).toBeNull();
  });
});

describe("lerOfx", () => {
  it("lê o OFX 1.x: valores em centavos, do mais antigo para o mais novo", () => {
    const ex = lerOfx(SGML);
    expect(ex.modelo).toBe("ofx");
    expect(ex.periodo).toEqual({ inicio: "2026-12-01", fim: "2026-12-10" });
    expect(ex.saldoFinal).toEqual({ valor: 123456, data: "2026-12-10" });
    expect(ex.conferencia).toBeNull();
    expect(ex.movimentos.map((m) => [m.ordem, m.data, m.valor, m.id])).toEqual([
      [0, "2026-12-02", 350000, "A2"],
      [1, "2026-12-05", -5000, "A1"],
      [2, "2026-12-05", -1250, "A3"],
    ]);
  });

  it("junta NAME e MEMO e tira os números do rótulo do grupo", () => {
    const [salario, padaria] = lerOfx(SGML).movimentos;
    expect(salario.descricao).toBe("CREDITO DE SALARIO - EMPRESA X & CIA");
    expect(padaria.descricao).toBe("COMPRA CARTAO 05/12 PADARIA SAO JOSE");
    expect(padaria.contraparte).toBe("COMPRA CARTAO PADARIA SAO JOSE");
  });

  it("lê o OFX 2.x (XML) que vem do mais novo para o mais antigo", () => {
    const ex = lerOfx(XML);
    expect(ex.movimentos.map((m) => m.id)).toEqual(["B1", "B2"]);
    expect(ex.periodo).toEqual({ inicio: "2026-12-03", fim: "2026-12-08" });
    expect(ex.saldoFinal).toBeNull();
    expect(ex.movimentos[1].contraparte).toBe("Transferência enviada pelo Pix - Maria");
  });

  it("recusa o que não é OFX, a fatura do cartão e o arquivo sem movimentos", () => {
    expect(() => lerOfx("data;valor")).toThrow(/não parece um extrato em OFX/);
    expect(() => lerOfx("<OFX><CREDITCARDMSGSRSV1><CCSTMTRS></CCSTMTRS></OFX>")).toThrow(
      /fatura do cartão\. O app importa só o extrato da conta: lance as compras do cartão à mão, em Nova transação/,
    );
    expect(() => lerOfx("<OFX><STMTRS></STMTRS></OFX>")).toThrow(/Não encontramos movimentos/);
  });

  it("um movimento sem valor impede a importação inteira", () => {
    const quebrado = SGML.replace("<TRNAMT>-50.00", "<TRNAMT>");
    expect(() => lerOfx(quebrado)).toThrow(/1º movimento está sem data ou valor\). Nada foi importado/);
  });
});
