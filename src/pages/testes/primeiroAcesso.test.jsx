// Teste de fumaça do primeiro acesso: os dois caminhos ("As minhas finanças"
// e "Só as contas da casa") e a versão de quem abriu um convite desenham sem
// quebrar. Só o primeiro desenho (sem navegador): as respostas salvas e o
// convite vêm dos mocks abaixo.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

const { local, convite } = vi.hoisted(() => ({
  local: { salvo: null },
  convite: { codigo: null },
}));

vi.mock("../../services/primeiroAcesso", () => ({
  abrirDepoisDeConcluir: vi.fn(),
  concluirConfiguracao: vi.fn(),
}));
vi.mock("../../services/lerPdf", () => ({ lerExtratoPdf: vi.fn() }));
vi.mock("../../services/perfil", () => ({ sair: vi.fn() }));
vi.mock("../../services/convite", () => ({
  lerConvitePendente: () => convite.codigo,
}));
vi.mock("../../utils/armazenamento", () => ({
  CHAVES: { respostasDaConfiguracao: (id) => `respostas:${id}` },
  lerLocal: () => local.salvo,
  gravarLocal: vi.fn(),
  apagarLocal: vi.fn(),
}));

const { default: PrimeiroAcesso } = await import("../primeiroAcesso");

const SESSAO = { user: { id: "u", user_metadata: { Complete_Name: "Ana Souza" } } };
const desenhar = () =>
  renderToString(<PrimeiroAcesso session={SESSAO} onConcluido={() => {}} />)
    // o React separa trechos de texto com comentários
    .replace(/<!-- -->/g, "");
const salvar = (dados) => {
  local.salvo = JSON.stringify(dados);
};

beforeEach(() => {
  local.salvo = null;
  convite.codigo = null;
});

describe("primeiro acesso", () => {
  it("passo 1 mostra os dois caminhos com a quantidade de passos", () => {
    const html = desenhar();
    expect(html).toContain("As minhas finanças");
    expect(html).toContain("Só as contas da casa");
    expect(html).toContain("6 passos");
    expect(html).toContain("3 passos");
    expect(html).toContain("Passo 1 de 6");
    expect(html).not.toContain("Você abriu um convite");
  });

  it("quem abriu um convite vê o aviso e o caminho da casa já marcado", () => {
    convite.codigo = "a".repeat(64);
    const html = desenhar();
    expect(html).toContain("Você abriu um convite para uma Família.");
    expect(html).toContain("Passo 1 de 3");
  });

  it("com respostas salvas, o convite não troca o caminho escolhido", () => {
    convite.codigo = "a".repeat(64);
    salvar({ perfil: "individual", passo: 0 });
    expect(desenhar()).toContain("Passo 1 de 6");
  });

  it("categorias da casa: sem o grupo Entradas", () => {
    salvar({ perfil: "casa", passo: 1 });
    const html = desenhar();
    expect(html).toContain("Passo 2 de 3");
    expect(html).toContain("As categorias da casa");
    expect(html).toContain("Aluguel ou financiamento");
    expect(html).not.toContain("Entradas");
    expect(html).not.toContain("Salário");
  });

  it("revisão da casa: a conta criada sozinha e o que vem depois", () => {
    salvar({ perfil: "casa", passo: 2 });
    let html = desenhar();
    expect(html).toContain("Passo 3 de 3");
    expect(html).toContain("criada com saldo zero");
    expect(html).toContain("Fixos (4):");
    expect(html).toContain("Depois de concluir: a Família");

    convite.codigo = "a".repeat(64);
    html = desenhar();
    expect(html).toContain("Depois de concluir: o convite");
  });
});
