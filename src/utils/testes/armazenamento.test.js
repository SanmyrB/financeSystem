import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHAVES,
  apagarLocal,
  apagarLocalSe,
  gravarLocal,
  lerLocal,
} from "../armazenamento";
import { TEMAS, ehEscuro, lerTema } from "../tema";

// localStorage de mentira (o vitest roda no node, sem navegador)
function armazenamentoFalso(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  const falso = {
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => dados.set(k, String(v)),
    removeItem: (k) => dados.delete(k),
  };
  // Object.keys(localStorage) devolve as chaves guardadas
  return new Proxy(falso, {
    ownKeys: () => [...dados.keys()],
    getOwnPropertyDescriptor: (_, k) =>
      dados.has(k) ? { enumerable: true, configurable: true, value: dados.get(k) } : undefined,
  });
}

const bloqueado = new Proxy(
  {},
  {
    get() {
      throw new Error("SecurityError");
    },
    ownKeys() {
      throw new Error("SecurityError");
    },
  },
);

afterEach(() => vi.unstubAllGlobals());

describe("chaves", () => {
  // Mudar o texto de uma chave faz quem já usa o app perder o que escolheu
  it("continuam com os nomes que já estão nos navegadores", () => {
    expect(CHAVES.tema).toBe("tema");
    expect(CHAVES.olho).toBe("saldoOculto");
    expect(CHAVES.abaInvestimentos).toBe("abaInvestimentos");
    expect(CHAVES.convitePendente).toBe("convite_pendente");
    expect(CHAVES.recuperacao).toBe("recuperacao_senha");
    expect(CHAVES.espacoAtivo("u1")).toBe("espaco_ativo:u1");
    expect(CHAVES.tutorialVisto("u1", "dashboard")).toBe("tutorial-visto:u1:dashboard");
    expect(CHAVES.lembreteDoisFatores("u1")).toBe("lembrete_2fa:u1");
    expect(CHAVES.respostasDaConfiguracao("u1")).toBe("primeiro-acesso:u1");
  });

  // Apagar a conta tira toda chave que tem o id (services/perfil.js)
  it("as da pessoa levam o id dela", () => {
    for (const chave of [
      CHAVES.espacoAtivo("u1"),
      CHAVES.tutorialVisto("u1", "inicio"),
      CHAVES.lembreteDoisFatores("u1"),
      CHAVES.respostasDaConfiguracao("u1"),
    ])
      expect(chave).toContain("u1");
  });
});

describe("ler, gravar e apagar", () => {
  it("guardam e devolvem texto", () => {
    vi.stubGlobal("localStorage", armazenamentoFalso());
    expect(lerLocal("x")).toBeNull();
    gravarLocal("x", "1");
    expect(lerLocal("x")).toBe("1");
    apagarLocal("x");
    expect(lerLocal("x")).toBeNull();
  });

  it("apagarLocalSe apaga só as escolhidas", () => {
    const falso = armazenamentoFalso({ "primeiro-acesso:u1": "a", "primeiro-acesso:u2": "b", tema: "escuro" });
    vi.stubGlobal("localStorage", falso);
    apagarLocalSe((chave) => chave.startsWith("primeiro-acesso:"));
    expect(Object.keys(falso)).toEqual(["tema"]);
  });

  it("sem localStorage (bloqueado), nada quebra", () => {
    vi.stubGlobal("localStorage", bloqueado);
    expect(lerLocal("x")).toBeNull();
    expect(() => gravarLocal("x", "1")).not.toThrow();
    expect(() => apagarLocal("x")).not.toThrow();
    expect(() => apagarLocalSe(() => true)).not.toThrow();
  });
});

// public/tema.js roda antes do app, sem imports (a CSP só deixa rodar
// arquivo do site): é uma cópia da regra de utils/tema.js. Os dois têm de
// decidir igual, senão a tela pisca ao abrir.
describe("public/tema.js e utils/tema.js", () => {
  const script = readFileSync(new URL("../../../public/tema.js", import.meta.url), "utf-8");

  function escuroNoScript(salvo, sistemaEscuro) {
    const classes = new Set();
    runInNewContext(script, {
      localStorage: armazenamentoFalso(salvo == null ? {} : { [CHAVES.tema]: salvo }),
      window: { matchMedia: () => ({ matches: sistemaEscuro }) },
      document: { documentElement: { classList: { add: (c) => classes.add(c) } } },
    });
    return classes.has("dark");
  }

  it("lê a mesma chave e chega ao mesmo tema", () => {
    const salvos = [...TEMAS.map((t) => t.valor), null, "azul"];
    for (const sistemaEscuro of [false, true]) {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: sistemaEscuro }) });
      for (const salvo of salvos) {
        vi.stubGlobal(
          "localStorage",
          armazenamentoFalso(salvo == null ? {} : { [CHAVES.tema]: salvo }),
        );
        expect(escuroNoScript(salvo, sistemaEscuro), `${salvo}, sistema escuro: ${sistemaEscuro}`).toBe(
          ehEscuro(lerTema()),
        );
      }
    }
  });
});
