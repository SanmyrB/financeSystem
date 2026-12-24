import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

vi.mock("../../services/connectionLogin", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

const { default: RelatarProblema } = await import("../RelatarProblema");
const { default: LimiteDeErro } = await import("../LimiteDeErro");
const { SUPORTE } = await import("../../utils/suporte");

beforeEach(() => {
  vi.stubGlobal("window", {
    location: { pathname: "/home/carteira", origin: "https://financesystem-v1.vercel.app" },
  });
  vi.stubGlobal("navigator", {
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36",
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("Relatar um problema", () => {
  it("mostra o prazo, o e-mail, o botão do e-mail e os detalhes que vão junto", () => {
    const html = renderToString(<RelatarProblema onFechar={() => {}} />);
    expect(html).toContain("Relatar um problema");
    expect(html).toContain(`Respondemos em até <!-- -->${SUPORTE.prazo}`);
    expect(html).toContain(`href="mailto:${SUPORTE.email}?subject=A%20Par%3A%20problema%20em%20Carteira`);
    expect(html).toContain("Escrever o e-mail");
    expect(html).toContain("Página: Carteira (/home/carteira)");
    expect(html).toContain("Navegador: Chrome 131 no Windows");
    expect(html).toContain("Copiar detalhes");
    expect(html).toContain("Não mande senha");
  });
});

describe("LimiteDeErro", () => {
  it("sem erro, mostra a tela normal", () => {
    const html = renderToString(
      <LimiteDeErro chave="a">
        <p>conteúdo</p>
      </LimiteDeErro>,
    );
    expect(html).toContain("conteúdo");
  });

  it("com erro, mostra o aviso com o número e os dois botões", () => {
    const limite = new LimiteDeErro({ chave: "a", telaCheia: true });
    limite.state = { ...LimiteDeErro.getDerivedStateFromError(new Error("x")), codigo: 42 };
    const html = renderToString(limite.render());
    expect(html).toContain("Algo deu errado nesta tela");
    expect(html).toContain("#<!-- -->42");
    expect(html).toContain("Recarregar a página");
    expect(html).toContain("Relatar o problema");
    expect(html).toContain("min-h-screen");
  });

  it("ao trocar de página (chave), tenta desenhar de novo", () => {
    const limite = new LimiteDeErro({ chave: "/home/carteira|0" });
    limite.state = { erro: new Error("x"), codigo: 42 };
    limite.setState = vi.fn();
    limite.componentDidUpdate({ chave: "/home/carteira|0" });
    expect(limite.setState).not.toHaveBeenCalled();
    limite.props = { chave: "/home/inicio|0" };
    limite.componentDidUpdate({ chave: "/home/carteira|0" });
    expect(limite.setState).toHaveBeenCalledWith({ erro: null, codigo: null });
  });
});
