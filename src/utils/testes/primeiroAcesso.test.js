import { describe, expect, it } from "vitest";
import {
  CATEGORIAS_DA_CASA,
  CATEGORIAS_PADRAO,
  NOME_DA_CONTA,
  estadoInicial,
  gruposDe,
  montarPayload,
  nomeRepetido,
  passosDe,
  restaurar,
  validarPasso,
} from "../primeiroAcesso";

// Estado com algumas respostas, a partir do inicial
const com = (mudancas) => ({ ...estadoInicial(), ...mudancas });
const comBeneficio = (credito) =>
  com({
    renda: "3.500,00",
    beneficios: { ...estadoInicial().beneficios, va: { ativo: true, credito } },
  });

describe("restaurar", () => {
  it("dado salvo estragado volta ao início", () => {
    expect(restaurar(null)).toEqual(estadoInicial());
    expect(restaurar("texto")).toEqual(estadoInicial());
  });

  it("mantém o passo dentro dos limites e completa o que faltar", () => {
    expect(restaurar({ passo: 99 }).passo).toBe(4);
    expect(restaurar({ passo: -3 }).passo).toBe(0);
    // o extrato em PDF guardado por uma versão antiga fica de fora
    const r = restaurar({ conta: { nome: "Minha conta" }, extrato: { movimentos: [] }, escolhas: {} });
    expect(r.conta).toEqual({ nome: "Minha conta", saldo: "" });
    expect(r).not.toHaveProperty("extrato");
    expect(r).not.toHaveProperty("escolhas");
    expect(r.categorias).toHaveLength(estadoInicial().categorias.length);
  });

  it("perfil que não dá mais para escolher volta ao padrão; o da casa tem 3 passos", () => {
    expect(restaurar({ perfil: "familia", passo: 3 })).toMatchObject({ perfil: "individual", passo: 3 });
    expect(restaurar({ perfil: "casa", passo: 5 })).toMatchObject({ perfil: "casa", passo: 2 });
    expect(restaurar({ perfil: "casa" }).categoriasDaCasa).toEqual(estadoInicial().categoriasDaCasa);
  });
});

describe("caminho Só as contas da casa", () => {
  const casa = (mudancas) => com({ perfil: "casa", ...mudancas });

  it("tem 3 passos e não mostra o grupo Entradas", () => {
    expect(passosDe("casa")).toEqual(["Perfil", "Categorias da casa", "Revisão"]);
    expect(passosDe("individual")).toEqual(["Perfil", "Renda", "Categorias", "Conta", "Revisão"]);
    expect(gruposDe(casa()).map((g) => g.classificacao)).not.toContain("entrada");
    expect(gruposDe(com())).toHaveLength(4);
  });

  it("começa com 10 categorias da casa, com os nomes do modelo e 5 marcadas", () => {
    const nomes = new Set(CATEGORIAS_PADRAO.map((c) => c.nome));
    expect(CATEGORIAS_DA_CASA).toHaveLength(10);
    expect(CATEGORIAS_DA_CASA.every((c) => nomes.has(c.nome) && c.classificacao !== "entrada")).toBe(true);
    expect(estadoInicial().categoriasDaCasa.filter((c) => c.marcada).map((c) => c.chave)).toEqual([
      "aluguel",
      "condominio",
      "luz_agua",
      "celular",
      "mercado",
    ]);
  });

  it("categorias da casa: pelo menos uma saída, sem exigir o Salário", () => {
    // Renda e Salário desmarcado do outro caminho não atrapalham
    const semSalario = estadoInicial().categorias.map((c) => (c.chave === "salario" ? { ...c, marcada: false } : c));
    expect(validarPasso(1, casa({ renda: "3.500,00", categorias: semSalario }))).toBe("");
    const nenhuma = estadoInicial().categoriasDaCasa.map((c) => ({ ...c, marcada: false }));
    expect(validarPasso(1, casa({ categoriasDaCasa: nenhuma }))).toMatch(/pelo menos uma categoria de saída/);
  });

  it("grava só as categorias da casa e a conta padrão com saldo zero", () => {
    // O que foi respondido no outro caminho fica de fora
    const d = {
      ...comBeneficio("600,00"),
      perfil: "casa",
      conta: { nome: "Nubank", saldo: "1.250,00" },
    };
    const p = montarPayload(d);
    expect(p.conta).toEqual({ nome: NOME_DA_CONTA, saldo_inicial: 0 });
    expect(p.categorias.map((c) => c.chave)).toEqual(["aluguel", "condominio", "luz_agua", "celular", "mercado"]);
    expect(p.categorias.every((c) => c.valor_orcado === null)).toBe(true);
    expect(p.beneficios).toEqual([]);
  });
});

describe("validarPasso", () => {
  it("renda e crédito dos benefícios precisam ser números válidos", () => {
    expect(validarPasso(1, com({ renda: "abc" }))).toMatch(/Informe a renda/);
    expect(validarPasso(1, com({ renda: "-10" }))).toMatch(/Informe a renda/);
    expect(validarPasso(1, com({ renda: "" }))).toBe("");
    expect(validarPasso(1, comBeneficio("xyz"))).toMatch(/vale-alimentação/);
    expect(validarPasso(1, comBeneficio("600,00"))).toBe("");
  });

  it("categorias: nomes únicos, pelo menos uma saída e o Salário marcado com renda", () => {
    const d = com({ renda: "3.500,00" });
    expect(validarPasso(2, d)).toBe("");

    const repetida = d.categorias.map((c) => (c.chave === "lazer" ? { ...c, nome: "Mercado" } : c));
    expect(validarPasso(2, { ...d, categorias: repetida })).toMatch(/duas categorias com o nome "mercado"/);

    const soEntradas = d.categorias.map((c) => ({ ...c, marcada: c.classificacao === "entrada" }));
    expect(validarPasso(2, { ...d, categorias: soEntradas })).toMatch(/pelo menos uma categoria de saída/);

    const semSalario = d.categorias.map((c) => (c.chave === "salario" ? { ...c, marcada: false } : c));
    expect(validarPasso(2, { ...d, categorias: semSalario })).toMatch(/Salário/);
  });

  it("conta: precisa de nome diferente dos benefícios e de saldo válido", () => {
    const d = comBeneficio("600,00");
    expect(validarPasso(3, { ...d, conta: { nome: "", saldo: "" } })).toMatch(/nome para a conta/);
    expect(validarPasso(3, { ...d, conta: { nome: "Vale-alimentação", saldo: "" } })).toMatch(/diferente dos benefícios/);
    expect(validarPasso(3, { ...d, conta: { nome: "Conta", saldo: "abc" } })).toMatch(/Informe o saldo/);
    expect(validarPasso(3, { ...d, conta: { nome: "Conta", saldo: "1.250,00" } })).toBe("");
  });
});

describe("montarPayload", () => {
  it("leva a renda para o orçado do Salário e liga o VA ao Mercado", () => {
    const d = { ...comBeneficio("600,00"), conta: { nome: " Conta corrente ", saldo: "1.250,50" } };
    const p = montarPayload(d);
    expect(p.conta).toEqual({ nome: "Conta corrente", saldo_inicial: 1250.5 });
    expect(p.categorias.find((c) => c.chave === "salario")).toMatchObject({
      tipo: "entrada",
      grupo: null,
      valor_orcado: 3500,
    });
    expect(p.categorias.find((c) => c.chave === "beneficios")).toBeTruthy();
    expect(p.beneficios).toEqual([
      { nome: "Vale-alimentação", credito_mensal: 600, paga: ["mercado"], entrada: "beneficios" },
    ]);
    // sem o extrato, a configuração não grava lançamentos nem aplicações
    expect(p).not.toHaveProperty("lancamentos");
    expect(p).not.toHaveProperty("aplicacoes");
  });

  it("benefício não liga a categoria que foi desmarcada", () => {
    const d = comBeneficio("600,00");
    d.categorias = d.categorias.map((c) => (c.chave === "mercado" ? { ...c, marcada: false } : c));
    expect(montarPayload(d).beneficios[0].paga).toEqual([]);
  });

  it("sem saldo informado, a conta começa em zero", () => {
    expect(montarPayload(estadoInicial()).conta.saldo_inicial).toBe(0);
  });
});

describe("nomeRepetido", () => {
  it("diz o nome repetido e onde trocar", () => {
    const err = {
      message: 'duplicate key value violates unique constraint "carteiras_espaco_id_nome_key"',
      details:
        "Key (espaco_id, nome)=(3f1c2b4a-1d2e-4f50-8a9b-0c1d2e3f4a5b, Conta corrente) already exists.",
    };
    expect(nomeRepetido(err)).toBe(
      'Já existe uma carteira chamada "Conta corrente" no seu espaço. Clique em Editar, ao lado de Conta, e escolha outro nome.',
    );
  });

  it("erro desconhecido recebe a mensagem genérica", () => {
    expect(nomeRepetido({ message: "outro erro" })).toMatch(/^Já existe um registro igual/);
    // Com RLS, o banco não manda o details: diz ao menos onde trocar
    expect(
      nomeRepetido({
        code: "23505",
        message: 'duplicate key value violates unique constraint "carteiras_espaco_id_nome_key"',
        details: null,
      }),
    ).toBe(
      "Já existe uma carteira com um dos nomes que você escolheu. Clique em Editar, ao lado de Conta, e troque o nome.",
    );
    expect(
      nomeRepetido({
        message: 'duplicate key value violates unique constraint "categorias_espaco_id_nome_key"',
      }),
    ).toMatch(/uma categoria com um dos nomes.*ao lado de Categorias/);
  });
});
