import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase de mentira: anota a ordem das chamadas e confere a senha
const falso = vi.hoisted(() => ({
  chamadas: [],
  senhaCerta: "Senha-certa-123",
  fatores: [],
  limiteDeTentativas: false,
}));
vi.mock("../connectionLogin", () => {
  const anota = (nome, resposta) => async (args) => {
    falso.chamadas.push(nome);
    return typeof resposta === "function" ? resposta(args) : resposta;
  };
  return {
    supabase: {
      auth: {
        signInWithPassword: anota("entrar", ({ password }) => {
          if (falso.limiteDeTentativas)
            return { error: { status: 429, code: "over_request_rate_limit" } };
          return password === falso.senhaCerta
            ? { data: {}, error: null }
            : { error: { status: 400, code: "invalid_credentials" } };
        }),
        refreshSession: anota("atualizar", { error: null }),
        mfa: {
          listFactors: anota("listar", () => ({
            data: { all: falso.fatores },
            error: null,
          })),
          enroll: anota("criar", {
            data: { id: "novo", totp: { qr_code: "data:,", secret: "ABC", uri: "otpauth://" } },
            error: null,
          }),
          challengeAndVerify: anota("conferirCodigo", { error: null }),
          unenroll: anota("remover", { error: null }),
        },
      },
    },
  };
});

const { iniciarAtivacao, desativar, estaConfirmando } = await import("../doisFatores");

const ATIVO = { id: "f1", factor_type: "totp", status: "verified" };

beforeEach(() => {
  falso.chamadas = [];
  falso.fatores = [];
  falso.limiteDeTentativas = false;
});

describe("ativar a verificação em duas etapas", () => {
  it("com a senha certa, confere a senha antes de criar o app autenticador", async () => {
    const r = await iniciarAtivacao("a@b.com", falso.senhaCerta);
    expect(r.id).toBe("novo");
    expect(falso.chamadas).toEqual(["entrar", "listar", "criar"]);
  });

  it("com a senha errada, não cria nada", async () => {
    await expect(iniciarAtivacao("a@b.com", "errada")).rejects.toMatchObject({
      code: "senha_atual_errada",
    });
    expect(falso.chamadas).toEqual(["entrar"]);
  });

  it("muitas tentativas: devolve o erro do limite, não o de senha errada", async () => {
    falso.limiteDeTentativas = true;
    await expect(iniciarAtivacao("a@b.com", falso.senhaCerta)).rejects.toMatchObject({
      status: 429,
    });
    expect(falso.chamadas).toEqual(["entrar"]);
  });
});

describe("desativar a verificação em duas etapas", () => {
  it("pede a senha e o código antes de remover", async () => {
    falso.fatores = [ATIVO];
    await desativar("a@b.com", falso.senhaCerta, "123 456");
    expect(falso.chamadas).toEqual([
      "entrar",
      "listar",
      "conferirCodigo",
      "listar",
      "remover",
      "atualizar",
    ]);
    // a tela de digitar o código volta a valer no fim
    expect(estaConfirmando()).toBe(false);
  });

  it("com a senha errada, não remove", async () => {
    falso.fatores = [ATIVO];
    await expect(desativar("a@b.com", "errada", "123456")).rejects.toMatchObject({
      code: "senha_atual_errada",
    });
    expect(falso.chamadas).not.toContain("remover");
    expect(estaConfirmando()).toBe(false);
  });

  it("código mal digitado: nem confere a senha", () => {
    falso.fatores = [ATIVO];
    expect(() => desativar("a@b.com", falso.senhaCerta, "12345")).toThrow(
      "codigo_invalido",
    );
    expect(falso.chamadas).toEqual([]);
  });
});
