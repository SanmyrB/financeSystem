import { describe, expect, it, vi } from "vitest";
import { emailValido, mensagemErroPerfil, validarTrocaSenha } from "../perfil";
import { REGRA_DA_SENHA, avaliarSenha } from "../passwordStrenght";
import { periodoDoMes } from "../datas";

describe("avaliarSenha", () => {
  it("forte = 12+ caracteres, maiúscula, minúscula, número e símbolo", () => {
    expect(avaliarSenha("Abcdefghij1!").forte).toBe(true);
    expect(avaliarSenha("Abcdefgh1!").forte).toBe(false); // só 10 caracteres
    expect(avaliarSenha("abcdefghijk1!").regras.maiuscula).toBe(false);
    expect(avaliarSenha("Abcdefghijkl!").regras.numero).toBe(false);
    expect(avaliarSenha("Abcdefghijk12").regras.simbolo).toBe(false);
  });

  // Como o servidor: ç e acento não contam como símbolo e a regra os proíbe;
  // espaço pode, mas não é símbolo
  it("sem ç nem acento, e o espaço não conta como símbolo", () => {
    expect(REGRA_DA_SENHA).toContain("sem ç nem acento");
    expect(avaliarSenha("Abcdefghijç1").regras.simbolo).toBe(false);
    expect(avaliarSenha("Abcdefghijç1!").forte).toBe(false);
    expect(avaliarSenha("Ação-segura-2026").forte).toBe(false);
    expect(avaliarSenha("Abcdefghij 12").regras.simbolo).toBe(false);
    expect(avaliarSenha("Abcd efgh 1!").forte).toBe(true);
    for (const s of "!@#$%&*?-_.,;:/\\|[]{}()<>+=~^`'\"")
      expect(avaliarSenha(`Abcdefghij1${s}`).forte).toBe(true);
  });
});

describe("validarTrocaSenha", () => {
  const ok = { atual: "Antiga1234!x", nova: "NovaSenha123!", confirmar: "NovaSenha123!" };

  it("aceita uma troca válida", () => {
    expect(validarTrocaSenha(ok)).toBe("");
  });

  it("explica o que falta", () => {
    expect(validarTrocaSenha({ ...ok, atual: "" })).toBe("Informe a senha atual.");
    expect(validarTrocaSenha({ ...ok, nova: "fraca", confirmar: "fraca" })).toMatch(/12\+ caracteres/);
    expect(validarTrocaSenha({ ...ok, confirmar: "outra" })).toBe("As senhas não coincidem.");
    expect(validarTrocaSenha({ ...ok, atual: ok.nova })).toBe("A nova senha precisa ser diferente da atual.");
  });
});

describe("mensagemErroPerfil", () => {
  // O texto do 2FA (utils/doisFatores.js) registra o erro no console; aqui
  // isso só polui a saída
  vi.spyOn(console, "error").mockImplementation(() => {});

  it("senha atual errada, conferida no navegador ou no servidor", () => {
    expect(mensagemErroPerfil({ code: "senha_atual_errada" })).toBe("A senha atual está errada.");
    expect(mensagemErroPerfil({ code: "current_password_mismatch" })).toBe("A senha atual está errada.");
  });

  it("outros erros conhecidos do Supabase", () => {
    expect(mensagemErroPerfil({ code: "reauthentication_needed" })).toMatch(/saia e entre de novo/);
    expect(mensagemErroPerfil({ code: "email_exists" })).toMatch(/já está em uso/);
    expect(mensagemErroPerfil({ code: "over_email_send_rate_limit" })).toMatch(/Muitas tentativas/);
    expect(mensagemErroPerfil({ code: "qualquer" })).toMatch(/^Não foi possível salvar\. O servidor não respondeu/);
    expect(mensagemErroPerfil(new TypeError("Failed to fetch"), "outro")).toMatch(/^Sem conexão/);
    // Quem não está salvando (carregar, criar a conta) passa o próprio texto
    expect(mensagemErroPerfil({ code: "qualquer" }, "Não foi possível carregar.")).toBe("Não foi possível carregar.");
    expect(mensagemErroPerfil({ code: "same_password" }, "outro")).toBe("A nova senha precisa ser diferente da atual.");
  });

  it("senha recusada pelo servidor diz qual regra faltou", () => {
    expect(mensagemErroPerfil({ code: "weak_password", reasons: ["characters"] }, "outro")).toMatch(/símbolo como ! @ #/);
    expect(mensagemErroPerfil({ code: "weak_password", reasons: ["characters"] })).toMatch(/ç e espaço não contam/);
    expect(mensagemErroPerfil({ code: "weak_password", reasons: ["pwned"] })).toMatch(/vazamentos/);
    expect(mensagemErroPerfil({ code: "weak_password", reasons: ["length"] })).toMatch(/curta demais/);
    expect(mensagemErroPerfil({ code: "weak_password" })).toBe("Essa senha é fraca demais.");
  });

  it("regras do banco (apagar a conta) chegam com a mensagem delas", () => {
    expect(
      mensagemErroPerfil({ code: "P0001", message: "Por segurança, confirme a sua senha de novo." }),
    ).toBe("Por segurança, confirme a sua senha de novo.");
    expect(mensagemErroPerfil({ code: "PGRST202" })).toMatch(/ainda não está disponível/);
  });
});

describe("emailValido", () => {
  it("confere o formato do e-mail", () => {
    expect(emailValido(" pessoa@exemplo.com ")).toBe(true);
    expect(emailValido("pessoa@exemplo")).toBe(false);
    expect(emailValido("pessoa exemplo@x.com")).toBe(false);
  });
});

describe("periodoDoMes", () => {
  it("devolve o primeiro dia do mês e o do mês seguinte (fim exclusivo)", () => {
    expect(periodoDoMes(2026, 11)).toEqual({ inicio: "2026-11-01", fim: "2026-12-01" });
    expect(periodoDoMes(2026, 12)).toEqual({ inicio: "2026-12-01", fim: "2027-01-01" });
  });
});
