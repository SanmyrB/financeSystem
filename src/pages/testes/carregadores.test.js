import { describe, expect, it, vi } from "vitest";

// Páginas de mentira: a Carteira demora a chegar; o Orçamento falha (como
// depois de uma publicação nova, quando o arquivo antigo some)
const porta = vi.hoisted(() => {
  let abrir;
  const aberta = new Promise((ok) => (abrir = ok));
  return { aberta, abrir: () => abrir() };
});
vi.mock("../wallet", async () => {
  await porta.aberta;
  return { default: "Carteira" };
});
vi.mock("../budget", () => {
  throw new Error("arquivo antigo sumiu");
});
vi.mock("../dashboard", () => ({ default: "Dashboard" }));

const { abrirPagina, adiantarPagina, soAdiantando } = await import(
  "../carregadores"
);

const esperar = () => new Promise((ok) => setTimeout(ok, 10));

describe("adiantar o download das páginas", () => {
  it("abrir usa o mesmo código que o adiantado já trouxe", async () => {
    adiantarPagina("dashboard");
    const modulo = await abrirPagina("dashboard")();
    expect(modulo.default).toBe("Dashboard");
    await esperar();
    expect(soAdiantando()).toBe(false);
  });

  it("nome desconhecido não faz nada", () => {
    expect(() => adiantarPagina("nao-existe")).not.toThrow();
    expect(soAdiantando()).toBe(false);
  });

  it("enquanto só o adiantado está a caminho, uma falha não recarrega; com o clique, sim", async () => {
    adiantarPagina("wallet");
    // Só o adiantado em andamento: o main.jsx não recarregaria
    expect(soAdiantando()).toBe(true);

    // A pessoa clicou: agora é abertura, e uma falha recarregaria
    const abrindo = abrirPagina("wallet")();
    expect(soAdiantando()).toBe(false);

    porta.abrir();
    expect((await abrindo).default).toBe("Carteira");
    await esperar();
    expect(soAdiantando()).toBe(false);
  });

  it("falha no adiantado fica quieta e não deixa contagem para trás", async () => {
    adiantarPagina("budget");
    await esperar();
    expect(soAdiantando()).toBe(false);
    // Ao abrir, a falha aparece (e o main.jsx recarrega)
    await expect(abrirPagina("budget")()).rejects.toThrow();
    expect(soAdiantando()).toBe(false);
  });
});
