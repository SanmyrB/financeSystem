import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import CampoSenha, { CaixaMostrarSenha } from "../CampoSenha";
import { tipoDaSenha } from "../senhaVisivel";

describe("CampoSenha", () => {
  it("abre escondida, sem o olho do Edge e com a caixa Mostrar senha", () => {
    const html = renderToString(
      <CampoSenha label="Senha" name="password" value="" onChange={() => {}} />,
    );
    expect(html).toContain('type="password"');
    expect(html).toContain("sem-olho");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("Mostrar senha");
  });

  it("num grupo, uma caixa só decide o tipo de todos os campos", () => {
    expect(tipoDaSenha(false)).toBe("password");
    expect(tipoDaSenha(true)).toBe("text");
    const html = renderToString(
      <CaixaMostrarSenha rotulo="Mostrar senhas" marcado onMudar={() => {}} />,
    );
    expect(html).toContain("Mostrar senhas");
    expect(html).toContain('checked=""');
  });
});
