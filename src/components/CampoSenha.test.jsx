import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import CampoSenha from "./CampoSenha";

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
});
