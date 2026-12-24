import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DIAS_DE_PAUSA,
  chaveDoLembrete,
  fimDaPausa,
  formatarChave,
  limparCodigo,
  mensagemErroDoisFatores,
  mostrarLembrete,
  nivelDaSessao,
  precisaDoCodigo,
  temDoisFatores,
} from "../doisFatores";
import { mensagemErroPerfil } from "../perfil";

// Token de acesso de mentira (só o miolo importa aqui), em base64url
const token = (conteudo) => {
  const miolo = btoa(JSON.stringify(conteudo)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `cabecalho.${miolo}.assinatura`;
};
const confirmado = { factor_type: "totp", status: "verified" };
const pendente = { factor_type: "totp", status: "unverified" };

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("quem tem verificação em duas etapas", () => {
  it("só conta app autenticador confirmado", () => {
    expect(temDoisFatores({ factors: [confirmado] })).toBe(true);
    expect(temDoisFatores({ factors: [pendente] })).toBe(false);
    expect(temDoisFatores({ factors: [{ factor_type: "phone", status: "verified" }] })).toBe(false);
    expect(temDoisFatores({})).toBe(false);
    expect(temDoisFatores(null)).toBe(false);
  });
});

describe("nível da sessão", () => {
  it("lê o aal do token", () => {
    expect(nivelDaSessao({ access_token: token({ aal: "aal2", sub: "x" }) })).toBe("aal2");
    expect(nivelDaSessao({ access_token: token({ aal: "aal1" }) })).toBe("aal1");
  });

  it("token estranho conta como só senha (aal1)", () => {
    expect(nivelDaSessao({ access_token: "lixo" })).toBe("aal1");
    expect(nivelDaSessao({})).toBe("aal1");
  });

  it("lê token com caracteres de base64url (- e _)", () => {
    // "ção" e "?>" geram + e / no base64 comum
    const t = token({ aal: "aal2", nome: "ção?>?>" });
    expect(t).toMatch(/[-_]/);
    expect(nivelDaSessao({ access_token: t })).toBe("aal2");
  });
});

describe("quando pedir o código", () => {
  const sessao = (aal, factors) => ({ access_token: token({ aal }), user: { factors } });

  it("pede para quem ativou e entrou só com a senha", () => {
    expect(precisaDoCodigo(sessao("aal1", [confirmado]))).toBe(true);
  });

  it("não pede depois do código, nem para quem não ativou ou não terminou de ativar", () => {
    expect(precisaDoCodigo(sessao("aal2", [confirmado]))).toBe(false);
    expect(precisaDoCodigo(sessao("aal1", []))).toBe(false);
    expect(precisaDoCodigo(sessao("aal1", [pendente]))).toBe(false);
    expect(precisaDoCodigo(null)).toBe(false);
  });
});

describe("código e chave", () => {
  it("aceita 6 números, com ou sem espaço", () => {
    expect(limparCodigo("123456")).toBe("123456");
    expect(limparCodigo(" 123 456 ")).toBe("123456");
    expect(limparCodigo("12345")).toBeNull();
    expect(limparCodigo("12345a")).toBeNull();
    expect(limparCodigo(undefined)).toBeNull();
  });

  it("mostra a chave em grupos de 4", () => {
    expect(formatarChave("ABCDEFGHIJKLMN")).toBe("ABCD EFGH IJKL MN");
  });
});

describe("mensagens de erro", () => {
  it("código errado, desligado no servidor e tentativas demais", () => {
    expect(mensagemErroDoisFatores({ code: "mfa_verification_failed" })).toMatch(/errado ou vencido/);
    expect(mensagemErroDoisFatores({ code: "codigo_invalido" })).toMatch(/6 números/);
    expect(mensagemErroDoisFatores({ code: "mfa_totp_enroll_not_enabled" })).toMatch(/desligada no servidor/);
    expect(mensagemErroDoisFatores({ status: 429 })).toMatch(/Muitas tentativas/);
    expect(mensagemErroDoisFatores(new Error("rede"))).toMatch(/internet/);
  });

  it("Meu perfil usa as mesmas mensagens para o código", () => {
    expect(mensagemErroPerfil({ code: "mfa_verification_failed" })).toMatch(/errado ou vencido/);
    expect(mensagemErroPerfil({ code: "codigo_invalido" })).toMatch(/6 números/);
    expect(mensagemErroPerfil({ code: "42501", hint: "dois_fatores", message: "x" })).toMatch(/Confirme o código/);
    // O que já existia continua igual
    expect(mensagemErroPerfil({ code: "senha_atual_errada" })).toBe("A senha atual está errada.");
  });
});

describe("lembrete para ativar", () => {
  const agora = new Date("2026-12-12T12:00:00Z");
  const semFator = { id: "u1", factors: [] };

  it("aparece para quem não ativou", () => {
    expect(mostrarLembrete(semFator, null, agora)).toBe(true);
  });

  it("não aparece para quem ativou", () => {
    expect(mostrarLembrete({ id: "u1", factors: [confirmado] }, null, agora)).toBe(false);
    expect(mostrarLembrete(null, null, agora)).toBe(false);
  });

  it('"Agora não" esconde por 30 dias', () => {
    const fim = fimDaPausa(agora);
    expect(new Date(fim) - agora).toBe(DIAS_DE_PAUSA * 24 * 60 * 60 * 1000);
    expect(mostrarLembrete(semFator, fim, agora)).toBe(false);
    expect(mostrarLembrete(semFator, fim, new Date(new Date(fim).getTime() + 1))).toBe(true);
  });

  it("pausa ilegível não esconde o lembrete", () => {
    expect(mostrarLembrete(semFator, "ontem", agora)).toBe(true);
  });

  it("a chave leva o id da pessoa (apagar a conta limpa ela)", () => {
    expect(chaveDoLembrete("abc-123")).toContain("abc-123");
  });
});
