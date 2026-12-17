import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import Privacidade from "./privacidade";
import Termos from "./termos";
import CaixaAceite from "../components/CaixaAceite";
import { CONTROLADOR, dataDaVersao } from "../utils/legal";

const html = (elemento) => renderToString(<MemoryRouter>{elemento}</MemoryRouter>);

describe("páginas de Termos e Privacidade", () => {
  it("a política mostra o controlador, o contato e a versão", () => {
    const pagina = html(<Privacidade />);
    expect(pagina).toContain("Política de Privacidade");
    expect(pagina).toContain(CONTROLADOR.nome);
    expect(pagina).toContain(`mailto:${CONTROLADOR.email}`);
    expect(pagina).toContain(dataDaVersao());
    expect(pagina).toContain("Estados Unidos");
    // quem envia os e-mails do login (SMTP próprio no Gmail do A Par)
    expect(pagina).toContain("Google (envio dos e-mails do");
  });

  it("os termos ligam para a política", () => {
    const pagina = html(<Termos />);
    expect(pagina).toContain("Termos de Uso");
    expect(pagina).toContain('href="/privacidade"');
  });

  it("a caixa de aceite é obrigatória e abre os textos em outra aba", () => {
    const caixa = html(<CaixaAceite marcado={false} onMudar={() => {}} />);
    expect(caixa).toContain('required=""');
    expect(caixa).toContain('href="/termos" target="_blank"');
    expect(caixa).toContain('href="/privacidade" target="_blank"');
  });
});
