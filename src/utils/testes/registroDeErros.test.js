import { describe, expect, it } from "vitest";
import {
  descreverNavegador,
  limparTexto,
  montarRegistro,
  paginaSemDados,
} from "../registroDeErros";

const SITE = "https://financesystem-v1.vercel.app";
const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const contexto = {
  origem: "tela",
  pagina: "/home/transa%C3%A7%C3%B5es",
  userAgent: CHROME,
  origemDoSite: SITE,
  versao: "abc1234",
};

function erroComPilha(mensagem, pilha) {
  const e = new TypeError(mensagem);
  e.stack = pilha;
  return e;
}

describe("limparTexto", () => {
  it("tira e-mail, id, token e código de link", () => {
    const t = limparTexto(
      "falhou para ana.souza+teste@gmail.com no espaço 3f2a1b4c-1234-4abc-9def-0123456789ab " +
        "com eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghij em /x?code=AbC123&y=1",
    );
    expect(t).not.toMatch(/ana\.souza|gmail/);
    expect(t).not.toMatch(/3f2a1b4c/);
    expect(t).not.toMatch(/eyJhbGci/);
    expect(t).not.toMatch(/AbC123/);
    expect(t).toMatch(/\[e-mail\].*\[id\].*\[token\].*code=\[código\]&y=1/);
  });

  it("tira valores citados pelo banco e números com separador", () => {
    expect(limparTexto('Key (nome)=(Mercado São Luís) already exists.')).toBe(
      "Key (nome)=([valor]) already exists.",
    );
    expect(limparTexto('invalid input syntax for type numeric: "12,50"')).toBe(
      'invalid input syntax for type numeric: "[valor]"',
    );
    expect(limparTexto("saldo R$ 1.234,56 e 99,90 e conta 123456789")).toBe(
      "saldo [valor] e [n] e conta [n]",
    );
  });

  it("mantém o que ajuda a achar o erro", () => {
    expect(limparTexto("Cannot read properties of undefined (reading 'valor')")).toBe(
      "Cannot read properties of undefined (reading 'valor')",
    );
    expect(limparTexto('new row violates row-level security policy for table "lancamentos"')).toBe(
      'new row violates row-level security policy for table "lancamentos"',
    );
    expect(limparTexto("Minified React error #185; HTTP 500")).toBe(
      "Minified React error #185; HTTP 500",
    );
  });

  it("na pilha, linha e coluna ficam", () => {
    expect(limparTexto("at f (/assets/index-Bx1.js:1:23456)", { numeros: false })).toBe(
      "at f (/assets/index-Bx1.js:1:23456)",
    );
  });
});

describe("paginaSemDados", () => {
  it("decodifica a aba e esconde o código do convite", () => {
    expect(paginaSemDados("/home/transa%C3%A7%C3%B5es")).toBe("/home/transações");
    expect(paginaSemDados("/convite/k9Xq2LmZp8RtVw4Yb7Nc")).toBe("/convite/[código]");
  });

  it("esconde pedaços longos ou ids", () => {
    expect(paginaSemDados("/algo/3f2a1b4c-1234-4abc-9def-0123456789ab")).toBe("/algo/[id]");
    expect(paginaSemDados("/x/abcdefghijklmnopqrstuvwxyz")).toBe("/x/[id]");
  });

  it("endereço mal formado não quebra", () => {
    expect(paginaSemDados("/home/%E0%A4%A")).toBe("/home/%E0%A4%A");
    expect(paginaSemDados(undefined)).toBe("/");
  });
});

describe("descreverNavegador", () => {
  it("resume em navegador, versão e sistema", () => {
    expect(descreverNavegador(CHROME)).toBe("Chrome 131 no Windows");
    expect(
      descreverNavegador(`${CHROME} Edg/131.0.2903.86`),
    ).toBe("Edge 131 no Windows");
    expect(
      descreverNavegador(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
      ),
    ).toBe("Safari 18 no macOS");
    expect(
      descreverNavegador("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"),
    ).toBe("Firefox 133 no Linux");
    expect(descreverNavegador("")).toBe("Navegador desconhecido");
  });
});

describe("montarRegistro", () => {
  it("monta o que vai para registrar_erro", () => {
    const erro = erroComPilha(
      "Cannot read properties of undefined (reading 'valor')",
      `TypeError: Cannot read properties of undefined (reading 'valor')\n    at Grafico (${SITE}/assets/index-Bx1.js:12:345)`,
    );
    expect(montarRegistro(erro, { ...contexto, componentes: "\n    at Grafico\n    at Inicio" })).toEqual({
      p_origem: "tela",
      p_mensagem: "TypeError: Cannot read properties of undefined (reading 'valor')",
      p_pilha:
        "TypeError: Cannot read properties of undefined (reading 'valor')\n    at Grafico (/assets/index-Bx1.js:12:345)\nComponentes:\n    at Grafico\n    at Inicio",
      p_pagina: "/home/transações",
      p_navegador: "Chrome 131 no Windows",
      p_versao: "abc1234",
    });
  });

  it("erro do Supabase: o código vai na frente e os dados saem", () => {
    const r = montarRegistro(
      { code: "22P02", message: 'invalid input syntax for type uuid: "joao@x.com"' },
      { ...contexto, origem: "acao" },
    );
    expect(r.p_mensagem).toBe('[22P02] invalid input syntax for type uuid: "[valor]"');
    expect(r.p_pilha).toBeNull();
  });

  it("objeto sem mensagem não vira texto (pode ter dados)", () => {
    const r = montarRegistro({ valor: 1234.56, descricao: "Aluguel" }, contexto);
    expect(r.p_mensagem).toBe("Erro sem mensagem (object)");
    expect(JSON.stringify(r)).not.toMatch(/Aluguel|1234\.5/);
    expect(montarRegistro(undefined, contexto).p_mensagem).toBe("Erro sem mensagem");
    expect(montarRegistro("deu ruim", contexto).p_mensagem).toBe("deu ruim");
  });

  it("corta mensagem e pilha grandes", () => {
    const r = montarRegistro(erroComPilha("x".repeat(900), "y".repeat(9000)), contexto);
    expect(r.p_mensagem.length).toBe(500);
    expect(r.p_pilha.length).toBe(6000);
  });

  it("ignora o que não é falha do app", () => {
    const ignorados = [
      new TypeError("Failed to fetch"),
      new Error("ResizeObserver loop completed with undelivered notifications."),
      "Script error.",
      new TypeError("Failed to fetch dynamically imported module: /assets/x.js"),
      { message: "JWT expired", code: "PGRST301" },
      Object.assign(new Error("signal is aborted without reason"), { name: "AbortError" }),
    ];
    for (const erro of ignorados) expect(montarRegistro(erro, contexto)).toBeNull();
  });

  it("ignora erro de extensão, antivírus ou outro site", () => {
    const daExtensao = erroComPilha("x", "Error: x\n    at chrome-extension://abc/content.js:1:2");
    expect(montarRegistro(daExtensao, contexto)).toBeNull();
    const deOutroSite = erroComPilha("x", "Error: x\n    at https://gc.kis.v2.scr.kaspersky-labs.com/main.js:1:2");
    expect(montarRegistro(deOutroSite, contexto)).toBeNull();
    expect(
      montarRegistro(new Error("x"), { ...contexto, arquivo: "https://outro.site/script.js" }),
    ).toBeNull();
    expect(
      montarRegistro(new Error("x"), { ...contexto, arquivo: `${SITE}/assets/index.js` }),
    ).not.toBeNull();
  });
});
