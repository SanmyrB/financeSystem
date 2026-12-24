import { describe, expect, it } from "vitest";
import { VALOR_OCULTO, brl, compacto, formatadores, preco } from "../moeda";
import * as investimentos from "../investimentos";
import * as orcamento from "../orcamento";
import * as transacoes from "../transacoes";

// O toLocaleString põe um espaço especial entre "R$" e o número
const limpo = (texto) => texto.replace(/\s/g, " ");

describe("brl", () => {
  it("formata em reais", () => {
    expect(limpo(brl(1234.5))).toBe("R$ 1.234,50");
    expect(limpo(brl(-10))).toBe("-R$ 10,00");
  });

  it("vazio ou inválido vira zero, sem quebrar a tela", () => {
    for (const v of [null, undefined, "", "abc", NaN]) expect(limpo(brl(v))).toBe("R$ 0,00");
    expect(limpo(brl("12.5"))).toBe("R$ 12,50");
  });
});

describe("preco", () => {
  it("até 8 casas abaixo de R$ 1 (cripto e cota)", () => {
    expect(limpo(preco(0.00012345))).toBe("R$ 0,00012345");
    expect(limpo(preco(130))).toBe("R$ 130,00");
  });
});

describe("compacto", () => {
  it("números do eixo dos gráficos", () => {
    expect(limpo(compacto(1500))).toBe("1,5 mil");
  });
});

describe("formatadores", () => {
  it("olho aberto: os valores de verdade", () => {
    const f = formatadores(false);
    expect(f.oculto).toBe(false);
    expect(f.brl(10)).toBe(brl(10));
    expect(f.preco(0.5)).toBe(preco(0.5));
    expect(f.compacto(1500)).toBe(compacto(1500));
  });

  it("olho fechado: nenhum número aparece", () => {
    const f = formatadores(true);
    expect(f.oculto).toBe(true);
    expect(f.brl(1234.5)).toBe(VALOR_OCULTO);
    expect(VALOR_OCULTO).toBe("R$\u00a0••••••"); // não quebra a linha no meio
    expect(f.preco(0.5)).toBe(VALOR_OCULTO);
    expect(f.compacto(1500)).not.toMatch(/\d/);
  });
});

describe("uma função só", () => {
  // Os utilitários antigos não têm mais cópia nem reexport: quem formata
  // importa de moeda.js (sem cópias que possam ficar diferentes)
  it("orcamento, transacoes e investimentos não têm o seu brl", () => {
    for (const m of [orcamento, transacoes, investimentos]) {
      expect(m.brl).toBeUndefined();
      expect(m.preco).toBeUndefined();
    }
  });

  it("nenhuma tela formata reais por conta própria", () => {
    // Toda tela passa por utils/moeda.js (via useMoeda), para o olho valer
    // em todo lugar. Só moeda.js e o leitor de extrato (que trabalha em
    // centavos, na configuração inicial) chamam o formatador de moeda.
    const arquivos = import.meta.glob(["../../**/*.{js,jsx}", "!../../**/*.test.*"], {
      query: "?raw",
      import: "default",
      eager: true,
    });
    // (comparados pelo caminho inteiro: o Vite escreve a chave a partir
    // desta pasta de testes)
    const permitidos = ["/src/utils/moeda.js", "/src/utils/extrato.js"];
    // Olha o src inteiro (páginas, componentes, serviços), não só utils
    expect(Object.keys(arquivos).length).toBeGreaterThan(100);
    const ehPermitido = (caminho) =>
      permitidos.some((p) => new URL(caminho, import.meta.url).pathname.endsWith(p));
    const comFormatador = Object.entries(arquivos)
      .filter(([, codigo]) => /currency:\s*["']BRL["']/.test(codigo))
      .map(([caminho]) => caminho)
      .filter((caminho) => !ehPermitido(caminho));
    expect(comFormatador).toEqual([]);
  });
});
