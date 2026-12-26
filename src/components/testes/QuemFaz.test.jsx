// Janela "Quem faz o A Par" (plano de ação 5.6, prévia 22) e o link que a
// abre no pé da tela de entrar. Só o primeiro desenho, sem navegador.
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import QuemFaz from "../QuemFaz";
import LinksLegais from "../LinksLegais";
import { CONTROLADOR, DIAS_DE_AVISO_DO_FIM, QUEM_FAZ } from "../../utils/legal";
import { ROTAS } from "../../utils/rotas";
import { SUPORTE } from "../../utils/suporte";

const nada = () => {};
// Sem as marcações e sem os comentários que o React põe entre trechos
const desenhar = (no) => renderToString(<MemoryRouter>{no}</MemoryRouter>);
const texto = (html) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "");

describe("Quem faz o A Par", () => {
  it("fechada não desenha nada", () => {
    expect(desenhar(<QuemFaz aberto={false} onFechar={nada} />)).toBe("");
  });

  it("aberta: quem é, contato pelo e-mail do A Par e os quatro assuntos", () => {
    const html = desenhar(<QuemFaz aberto onFechar={nada} />);
    const t = texto(html);
    expect(html).toContain('aria-label="Quem faz o A Par"');
    // O nome é o mesmo da Política de Privacidade; o contato, o do suporte
    expect(t).toContain(CONTROLADOR.nome);
    expect(t).toContain(QUEM_FAZ.cidade);
    expect(t).toContain(QUEM_FAZ.porQue);
    expect(html).toContain(`href="mailto:${SUPORTE.email}"`);
    expect(html).not.toContain(`mailto:${CONTROLADOR.email}"`);
    for (const titulo of [
      "Como o A Par se mantém de graça",
      "Onde ficam os seus dados",
      "O que protege a sua conta",
      "Para levar tudo ou ir embora",
    ]) {
      expect(t).toContain(titulo);
    }
    expect(t).toContain("Se um dia o A Par passar a cobrar, você fica sabendo antes e pode levar tudo.");
    expect(t).toContain("Verificação em duas etapas");
    expect(t).toContain("somem sozinhas em até 90 dias");
    // O mesmo prazo dos Termos, seção 7 (prévia 25)
    expect(t).toContain(
      `Se o A Par um dia fechar, você fica sabendo com pelo menos ${DIAS_DE_AVISO_DO_FIM} dias de antecedência, e o Exportar funciona até o fim.`,
    );
    expect(html).toContain(`href="${ROTAS.privacidade}"`);
    expect(html).toContain(`href="${ROTAS.termos}"`);
    expect(t).toContain("Fechar");
  });

  it('o "Quem faz" no pé só aparece onde a janela existe', () => {
    expect(texto(desenhar(<LinksLegais onQuemFaz={nada} />))).toContain("Quem faz");
    // As páginas legais usam o mesmo pé, sem o link
    expect(texto(desenhar(<LinksLegais />))).not.toContain("Quem faz");
  });
});
