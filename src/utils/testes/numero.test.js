import { describe, expect, it } from "vitest";
import { paraNumero } from "../numero";

describe("paraNumero", () => {
  it("lê o padrão brasileiro", () => {
    expect(paraNumero("1.234,56")).toBe(1234.56);
    expect(paraNumero("12,50")).toBe(12.5);
    expect(paraNumero("1234,5")).toBe(1234.5);
    expect(paraNumero("1.234")).toBe(1234);
    expect(paraNumero("1.234.567,89")).toBe(1234567.89);
    expect(paraNumero("0,00042")).toBe(0.00042);
    expect(paraNumero(",50")).toBe(0.5);
    expect(paraNumero("10,")).toBe(10);
  });

  it("ponto nos centavos (teclado de celular) não vira milhar", () => {
    expect(paraNumero("12.50")).toBe(12.5);
    expect(paraNumero("12.5")).toBe(12.5);
    expect(paraNumero("0.5")).toBe(0.5);
    expect(paraNumero("0.123")).toBe(0.123);
    expect(paraNumero("1234.56")).toBe(1234.56);
    expect(paraNumero("1234.567")).toBe(1234.567);
  });

  it("lê o padrão americano completo", () => {
    expect(paraNumero("1,234.56")).toBe(1234.56);
    expect(paraNumero("1,234,567.8")).toBe(1234567.8);
  });

  it("aceita R$, espaços, sinal de menos e número inteiro", () => {
    expect(paraNumero("R$ 10,5")).toBe(10.5);
    expect(paraNumero(" R$1.000,00 ")).toBe(1000);
    expect(paraNumero("-50")).toBe(-50);
    expect(paraNumero("-1.234,5")).toBe(-1234.5);
    expect(paraNumero("-0")).toBe(0);
    expect(paraNumero("300")).toBe(300);
    expect(paraNumero(250)).toBe(250);
  });

  it("vazio é null", () => {
    expect(paraNumero("")).toBeNull();
    expect(paraNumero("   ")).toBeNull();
    expect(paraNumero(null)).toBeNull();
    expect(paraNumero(undefined)).toBeNull();
  });

  it("texto que não é valor dá NaN (em vez de um número errado)", () => {
    for (const t of ["abc", "12a", "-", ".", ",", "1.2.3", "1,2,3", "1.234,5,6", "1,23.4,5", "--5", "5-"]) {
      expect(paraNumero(t), t).toBeNaN();
    }
  });
});
