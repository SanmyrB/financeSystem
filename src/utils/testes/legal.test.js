import { describe, expect, it } from "vitest";
import { dadosDoAceite, dataDaVersao, precisaAceitarTermos, VERSAO_TERMOS } from "../legal";

describe("precisaAceitarTermos", () => {
  it("quem ainda não aceitou (conta antiga) vê a tela de aceite", () => {
    expect(precisaAceitarTermos({ user_metadata: {} })).toBe(true);
    expect(precisaAceitarTermos({})).toBe(true);
  });

  it("quem aceitou uma versão antiga aceita de novo", () => {
    expect(precisaAceitarTermos({ user_metadata: { termos_versao: "2020-01-01" } })).toBe(true);
  });

  it("quem aceitou a versão atual segue direto", () => {
    expect(precisaAceitarTermos({ user_metadata: { termos_versao: VERSAO_TERMOS } })).toBe(false);
  });

  it("sem usuário não há o que aceitar", () => {
    expect(precisaAceitarTermos(null)).toBe(false);
  });
});

describe("dadosDoAceite", () => {
  it("guarda a versão e o momento do aceite", () => {
    expect(dadosDoAceite(new Date("2026-12-11T15:00:00Z"))).toEqual({
      termos_versao: VERSAO_TERMOS,
      termos_aceitos_em: "2026-12-11T15:00:00.000Z",
    });
  });

  it("o que vai no aceite libera a tela", () => {
    expect(precisaAceitarTermos({ user_metadata: dadosDoAceite() })).toBe(false);
  });
});

describe("dataDaVersao", () => {
  it("mostra a data no formato brasileiro", () => {
    expect(dataDaVersao("2026-12-11")).toBe("11/12/2026");
  });
});
