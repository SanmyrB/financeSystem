import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Supabase de mentira: sessão ligada/desligada e a função registrar_erro
const falso = vi.hoisted(() => ({
  sessao: { user: { id: "u1" } },
  proximoCodigo: 1,
  chamadas: [],
  falhar: false,
}));
vi.mock("../connectionLogin", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: falso.sessao } }),
    },
    rpc: async (nome, args) => {
      falso.chamadas.push({ nome, args });
      if (falso.falhar) throw new Error("rede caiu");
      return { data: falso.proximoCodigo++, error: null };
    },
  },
}));

const { registrarErro, ultimoErroRegistrado, limparRegistroDeErros } = await import(
  "../registroDeErros"
);

const SITE = "https://financesystem-v1.vercel.app";

beforeEach(() => {
  vi.stubEnv("DEV", false);
  vi.stubGlobal("window", { location: { pathname: "/home/inicio", origin: SITE } });
  vi.stubGlobal("navigator", { userAgent: "Chrome/131.0 Windows", onLine: true });
  Object.assign(falso, { sessao: { user: { id: "u1" } }, proximoCodigo: 1, chamadas: [], falhar: false });
  limparRegistroDeErros();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("registrarErro", () => {
  it("manda para registrar_erro e guarda o número", async () => {
    const codigo = await registrarErro(new Error("quebrou"), "tela");
    expect(codigo).toBe(1);
    expect(falso.chamadas).toHaveLength(1);
    expect(falso.chamadas[0].nome).toBe("registrar_erro");
    expect(falso.chamadas[0].args).toMatchObject({
      p_origem: "tela",
      p_mensagem: "quebrou",
      p_pagina: "/home/inicio",
    });
    expect(ultimoErroRegistrado().codigo).toBe(1);
  });

  it("o mesmo erro em menos de 1 minuto não é mandado de novo", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    expect(await registrarErro(new Error("quebrou"))).toBe(1);
    expect(await registrarErro(new Error("quebrou"))).toBe(1);
    expect(falso.chamadas).toHaveLength(1);

    vi.setSystemTime(new Date("2026-12-16T12:01:01Z"));
    expect(await registrarErro(new Error("quebrou"))).toBe(2);
    expect(await registrarErro(new Error("outro erro"))).toBe(3);
  });

  it("sem login não manda", async () => {
    falso.sessao = null;
    expect(await registrarErro(new Error("quebrou"))).toBeNull();
    expect(falso.chamadas).toHaveLength(0);
  });

  it("erro esperado (sem internet) não manda", async () => {
    expect(await registrarErro(new TypeError("Failed to fetch"))).toBeNull();
    expect(falso.chamadas).toHaveLength(0);
  });

  it("se o envio falha, não lança erro", async () => {
    falso.falhar = true;
    await expect(registrarErro(new Error("quebrou"))).resolves.toBeNull();
    expect(ultimoErroRegistrado()).toBeNull();
  });

  it("no npm run dev não manda nada", async () => {
    vi.stubEnv("DEV", true);
    vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await registrarErro(new Error("quebrou"))).toBeNull();
    expect(falso.chamadas).toHaveLength(0);
  });
});
