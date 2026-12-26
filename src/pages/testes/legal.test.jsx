import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import Privacidade from "../privacidade";
import Termos from "../termos";
import CaixaAceite from "../../components/CaixaAceite";
import { CONTROLADOR, DIAS_DE_AVISO_DO_FIM, dataDaVersao } from "../../utils/legal";
import { DIAS_DO_CONVITE, LIMITE_DA_FAMILIA } from "../../utils/familia";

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

  // O texto dos Termos é escrito à mão: mudar um número dele pede um novo
  // aceite (VERSAO_TERMOS, utils/legal.js). Se o limite do banco mudar, este
  // teste lembra de mudar os Termos também.
  it("os termos dizem o mesmo limite da Família e prazo do convite do app", () => {
    const pagina = html(<Termos />).replace(/<!-- -->/g, "");
    expect(pagina).toContain(`A Família tem até ${LIMITE_DA_FAMILIA} pessoas`);
    expect(pagina).toContain(`cada convite vale ${DIAS_DO_CONVITE} dias`);
  });

  it("os termos prometem o aviso antes de encerrar, com o mesmo prazo do Quem faz", () => {
    const pagina = html(<Termos />).replace(/<!-- -->/g, "").replace(/\s+/g, " ");
    expect(pagina).toContain(
      `avisaremos com pelo menos ${DIAS_DE_AVISO_DO_FIM} dias de antecedência, por uma mensagem no sino do app`,
    );
    expect(pagina).not.toContain("antecedência razoável");
  });

  it("a caixa de aceite é obrigatória e abre os textos em outra aba", () => {
    const caixa = html(<CaixaAceite marcado={false} onMudar={() => {}} />);
    expect(caixa).toContain('required=""');
    expect(caixa).toContain('href="/termos" target="_blank"');
    expect(caixa).toContain('href="/privacidade" target="_blank"');
  });
});
