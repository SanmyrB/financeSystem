// Teste de fumaça da janela Importar extrato: cada etapa desenha sem quebrar
// e mostra o que as prévias aprovadas pedem (16 a 20, plano de ação 5.3).
// Só o primeiro desenho (sem navegador): os cliques ficam com os testes das
// regras (utils/testes/importarExtrato.test.js).
import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

vi.mock("../../services/searchData", () => ({
  buscarLancamentos: vi.fn(async () => []),
  criarLancamentosImportados: vi.fn(async (linhas) => linhas.length),
}));
vi.mock("../../hooks/useMoeda", async () => {
  const { formatadores } = await import("../../utils/moeda");
  return { default: () => formatadores(false) };
});

const { default: JanelaImportar, EscolherColunas, RevisaoDoExtrato, Pronto } = await import("../JanelaImportar");

const nada = () => {};
// O React separa trechos de texto com comentários; o real usa espaço que
// não quebra entre "R$" e o número
const desenhar = (no) =>
  renderToString(no).replace(/<!-- -->/g, "").replace(/\u00a0/g, " ");

const CARTEIRAS = [{ id: 7, nome: "Conta Inter" }];
const CATEGORIAS = [
  { id: 1, nome: "Mercado", tipo: "saida" },
  { id: 2, nome: "Salário", tipo: "entrada" },
];
const mov = (ordem, data, valor, tipo, contraparte = "") => ({
  ordem, data, valor, tipo, contraparte, descricao: contraparte ? `${tipo} - ${contraparte}` : tipo,
});
const EXTRATO = {
  modelo: "ofx",
  arquivo: "extrato.ofx",
  periodo: { inicio: "2026-12-01", fim: "2026-12-20" },
  saldoFinal: { valor: 311220, data: "2026-12-20" },
  conferencia: null,
  movimentos: [
    mov(0, "2026-12-01", 620000, "CREDITO DE SALARIO", "EMPRESA X"),
    mov(1, "2026-12-02", -15230, "Compra débito", "SUPERMERCADO BOM PRECO"),
    mov(2, "2026-12-03", -8400, "Compra débito", "LOJA DO ZE"),
    mov(3, "2026-12-04", -100000, "PIX ENVIADO", "ANA MARIA S"),
    mov(4, "2026-12-10", -123000, "PAGAMENTO DE FATURA"),
  ],
};
const revisao = (props = {}) =>
  desenhar(
    <RevisaoDoExtrato
      extrato={EXTRATO}
      existentes={[{ data: "2026-12-01", tipo: "entrada", valor: 6200, carteira_id: 7, forma_pagamento: "pix" }]}
      carteiraId={7}
      temCartao
      categorias={CATEGORIAS}
      titular="Ana Maria Souza"
      onVoltar={nada}
      onGravado={nada}
      {...props}
    />,
  );

describe("Importar extrato", () => {
  it("fechada não desenha nada", () => {
    expect(desenhar(<JanelaImportar aberto={false} carteiras={CARTEIRAS} categorias={[]} />)).toBe("");
  });

  it("etapa 1: conta, arquivo OFX ou CSV e os avisos", () => {
    const html = desenhar(
      <JanelaImportar aberto onFechar={nada} onImportado={nada} carteiras={CARTEIRAS} temCartao={false} categorias={CATEGORIAS} titular="Ana" />,
    );
    expect(html).toContain("Importar extrato");
    expect(html).toContain("Conta Inter");
    expect(html).toContain("Escolher o arquivo");
    expect(html).toContain('accept=".ofx,.qfx,.csv,.txt"');
    expect(html).toContain("OFX ou CSV, até 5 MB");
    expect(html).toContain("PDF e planilha do Excel não são lidos.");
    // O começo do aviso vem em negrito: compara sem as marcações
    expect(html.replace(/<[^>]+>/g, "")).toContain(
      "A fatura do cartão de crédito não entra por aqui: lance as compras do cartão à mão, em Nova transação.",
    );
    expect(html).toContain("vem desmarcado, para não duplicar");
  });

  it("etapa 1 sem conta: pede para cadastrar uma em Carteira", () => {
    const html = desenhar(<JanelaImportar aberto onFechar={nada} carteiras={[]} categorias={[]} />);
    expect(html).toContain("Cadastre uma conta em Carteira antes de importar o extrato.");
  });

  it("etapa 2: as colunas do CSV, com a amostra", () => {
    const html = desenhar(
      <EscolherColunas
        colunas={{ linhaDosTitulos: 0, titulos: ["Quando", "O quê", "Quanto"], amostra: [["01/12/2026", "Mercado", "-10,00"]] }}
        onVoltar={nada}
        onContinuar={nada}
      />,
    );
    expect(html).toContain("Não reconhecemos as colunas deste CSV.");
    expect(html).toContain("Escolha a coluna");
    expect(html).toContain("O valor vem em duas colunas");
    expect(html).toContain("As primeiras linhas do arquivo");
    expect(html).toContain("fica de fora");
    expect(html).toContain("Na maior parte dos bancos esta tela nem aparece");
  });

  it("etapa 3: grupos, sugestão, repetidos, de fora e o total", () => {
    const html = revisao();
    expect(html).toContain("5 movimentos de 01/12/2026 a 20/12/2026");
    expect(html).toContain("saldo no banco em 20/12: R$ 3.112,20");
    expect(html).toContain("O OFX não traz o saldo do começo");
    expect(html).toContain("Escolha a categoria (1)");
    expect(html).toContain("Já sugerimos (1)");
    expect(html).toContain("Não importar");
    expect(html).toContain("Já estão no app (1)");
    expect(html).toContain("Ficam de fora (2)");
    expect(html).toContain("Transferências entre contas suas");
    expect(html).toContain("Você paga a fatura pela Carteira");
    // o número de lançamentos vem em negrito: compara só o texto
    expect(html.replace(/<[^>]+>/g, "")).toContain("Vão entrar 2 lançamentos: R$ 236,30 de saídas.");
    expect(html).toContain("Importar 2 lançamentos");
  });

  it("etapa 3 com CSV: a conferência pelo saldo", () => {
    expect(revisao({ extrato: { ...EXTRATO, modelo: "csv", conferencia: { situacao: "ok" } } })).toContain(
      "O saldo de cada linha bate com o valor dela.",
    );
    expect(
      revisao({ extrato: { ...EXTRATO, modelo: "csv", conferencia: { situacao: "nao_fecha", data: "2026-12-05" } } }),
    ).toContain("O saldo parou de fechar em 05/12/2026.");
    expect(revisao({ extrato: { ...EXTRATO, modelo: "csv", conferencia: { situacao: "sem_saldo" } } })).toContain(
      "O arquivo não tem coluna de saldo",
    );
  });

  it("etapa 4: quantos entraram, os sem categoria e a Lixeira", () => {
    const texto = (resultado) =>
      desenhar(<Pronto resultado={resultado} conta={CARTEIRAS[0]} onFechar={nada} />).replace(/<[^>]+>/g, "");
    const varios = texto({ quantos: 16, semCategoria: 3, inicio: "2026-12-01", fim: "2026-12-20" });
    expect(varios).toContain("16 lançamentos entraram na Conta Inter, de 01/12 a 20/12. Eles já contam no Início");
    expect(varios).toContain("3 ficaram sem categoria: dá para escolher editando o lançamento.");
    expect(varios).toContain("eles ficam 30 dias na Lixeira");
    const um = texto({ quantos: 1, semCategoria: 0, inicio: "2026-12-05", fim: "2026-12-05" });
    expect(um).toContain("1 lançamento entrou na Conta Inter, em 05/12. Ele já conta");
    expect(um).not.toContain("sem categoria");
  });
});
