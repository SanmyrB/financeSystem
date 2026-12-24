import { describe, expect, it } from "vitest";
import {
  agruparLixeira,
  diasRestantes,
  textoDasParcelas,
  textoDosDias,
} from "../lixeira";

const EM = "2026-12-17T13:00:00+00:00";
const base = (extra) => ({
  data: "2026-12-05",
  descricao: "Pizza",
  tipo: "saida",
  valor: "50",
  categoria: "Lazer",
  conta: "Conta",
  cartao: null,
  aplicacao: null,
  compra_parcelada_id: null,
  parcela: null,
  total_parcelas: null,
  fatura_paga: false,
  excluido_em: EM,
  excluido_por: "u1",
  ...extra,
});

describe("agruparLixeira", () => {
  it("junta as parcelas de uma compra excluída inteira", () => {
    const itens = agruparLixeira([
      base({ id: 3, compra_parcelada_id: 9, parcela: 3, total_parcelas: 3, valor: "300", data: "2027-02-05", conta: null, cartao: "Nubank" }),
      base({ id: 2, compra_parcelada_id: 9, parcela: 2, total_parcelas: 3, valor: "300", data: "2027-01-05", conta: null, cartao: "Nubank" }),
      base({ id: 1 }),
    ]);
    expect(itens).toHaveLength(2);
    expect(itens[0]).toMatchObject({ ids: [3, 2], valor: 600, data: "2027-01-05", conta: "Nubank" });
    expect(textoDasParcelas(itens[0])).toBe("2 de 3 parcelas");
    expect(itens[1]).toMatchObject({ ids: [1], valor: 50, conta: "Conta" });
    expect(textoDasParcelas(itens[1])).toBeNull();
  });

  it("a mesma compra excluída em duas vezes vira dois itens", () => {
    const itens = agruparLixeira([
      base({ id: 2, compra_parcelada_id: 9, parcela: 2, total_parcelas: 3 }),
      base({ id: 1, compra_parcelada_id: 9, parcela: 1, total_parcelas: 3, excluido_em: "2026-12-10T10:00:00+00:00" }),
    ]);
    expect(itens).toHaveLength(2);
    expect(textoDasParcelas(itens[0])).toBe("parcela 2/3");
  });

  it("marca o pagamento de fatura e os tipos que não são entrada nem saída", () => {
    const [item] = agruparLixeira([base({ id: 5, tipo: "pagamento_fatura", fatura_paga: true, descricao: "  " })]);
    expect(item).toMatchObject({ faturaPaga: true, rotuloDoTipo: "Pagamento de fatura", descricao: "Sem descrição" });
  });

  it("lista vazia ou sem dados", () => {
    expect(agruparLixeira([])).toEqual([]);
    expect(agruparLixeira(null)).toEqual([]);
  });
});

describe("dias na lixeira", () => {
  const agora = new Date(EM).getTime();
  const DIA = 24 * 60 * 60 * 1000;
  it("conta os dias até a faxina", () => {
    expect(diasRestantes(EM, agora)).toBe(30);
    expect(diasRestantes(EM, agora + DIA / 2)).toBe(30);
    expect(diasRestantes(EM, agora + 29.5 * DIA)).toBe(1);
    expect(diasRestantes(EM, agora + 31 * DIA)).toBe(0);
  });
  it("texto", () => {
    expect(textoDosDias(1)).toBe("Fica mais 1 dia");
    expect(textoDosDias(12)).toBe("Fica mais 12 dias");
    expect(textoDosDias(0)).toBe("Sai da lixeira na próxima madrugada");
  });
});
