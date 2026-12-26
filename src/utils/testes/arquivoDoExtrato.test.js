import { describe, expect, it } from "vitest";
import { decodificar, lerArquivoDoExtrato } from "../arquivoDoExtrato";

// O File do navegador: só o que a leitura usa
const arquivo = (name, conteudo) => {
  const bytes = typeof conteudo === "string" ? new TextEncoder().encode(conteudo) : conteudo;
  return { name, size: bytes.length, arrayBuffer: async () => bytes.buffer };
};

const CSV = "Data;Descrição;Valor\n01/12/2026;Padaria;-10,00";
const OFX = "<OFX><STMTRS><BANKTRANLIST><STMTTRN><DTPOSTED>20261201<TRNAMT>-10.00<MEMO>Padaria</STMTTRN></BANKTRANLIST></STMTRS></OFX>";

describe("lerArquivoDoExtrato", () => {
  it("lê CSV e OFX e guarda o nome do arquivo", async () => {
    const csv = await lerArquivoDoExtrato(arquivo("extrato.csv", CSV));
    expect(csv).toMatchObject({ modelo: "csv", arquivo: "extrato.csv" });
    const ofx = await lerArquivoDoExtrato(arquivo("extrato.ofx", OFX));
    expect(ofx).toMatchObject({ modelo: "ofx", arquivo: "extrato.ofx" });
    expect(ofx.movimentos[0]).toMatchObject({ data: "2026-12-01", valor: -1000 });
  });

  it("OFX com outra extensão é reconhecido pelo conteúdo", async () => {
    expect((await lerArquivoDoExtrato(arquivo("extrato.txt", OFX))).modelo).toBe("ofx");
  });

  it("recusa PDF, Excel e outros arquivos com o que fazer", async () => {
    await expect(lerArquivoDoExtrato(arquivo("extrato.pdf", "%PDF"))).rejects.toThrow(/não lê extrato em PDF/);
    await expect(lerArquivoDoExtrato(arquivo("extrato.xlsx", "PK"))).rejects.toThrow(/salve como CSV/);
    await expect(lerArquivoDoExtrato(arquivo("foto.png", "x"))).rejects.toThrow(/Escolha um arquivo OFX ou CSV/);
  });

  it("recusa arquivo grande demais", async () => {
    const grande = { name: "extrato.csv", size: 6 * 1024 * 1024, arrayBuffer: async () => new ArrayBuffer(0) };
    await expect(lerArquivoDoExtrato(grande)).rejects.toThrow(/passa de 5 MB/);
  });
});

describe("decodificar", () => {
  it("UTF-8 e Windows-1252 (acentos de banco antigo)", () => {
    expect(decodificar(new TextEncoder().encode("Descrição"))).toBe("Descrição");
    // "Descrição" em Windows-1252: ç = 0xE7, ã = 0xE3
    const w1252 = new Uint8Array([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]);
    expect(decodificar(w1252)).toBe("Descrição");
  });

  it("OFX que diz CHARSET:1252 no cabeçalho", () => {
    const cabecalho = new TextEncoder().encode("OFXHEADER:100\nCHARSET:1252\n<OFX><MEMO>");
    const bytes = new Uint8Array([...cabecalho, 0x50, 0xe3, 0x6f]);
    expect(decodificar(bytes)).toMatch(/<MEMO>Pão$/);
  });
});
