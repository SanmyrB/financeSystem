import { describe, expect, it } from "vitest";
import {
  FORA_DA_COPIA,
  TABELAS_DA_COPIA,
  gerarJSON,
  montarCopia,
  nomeDoArquivo,
  nomeDoEspaco,
  planilhaDeTodosOsLancamentos,
} from "../exportacao";

const BOM = String.fromCharCode(0xfeff);
const linhas = (csv) => csv.replace(BOM, "").split("\r\n");

describe("cópia completa (JSON)", () => {
  const usuario = {
    id: "u1",
    email: "ana@exemplo.com",
    created_at: "2026-11-01T10:00:00Z",
    last_sign_in_at: "2026-12-12T09:00:00Z",
    user_metadata: {
      Complete_Name: "Ana Antiga",
      termos_versao: "2026-12-12",
      termos_aceitos_em: "2026-12-12T09:01:00Z",
    },
  };
  const tabelas = { lancamentos: [{ id: 1, valor: 12.5 }], metas: [] };

  it("traz a conta, o aceite dos termos e as tabelas", () => {
    const agora = new Date("2026-12-12T15:00:00Z");
    const copia = montarCopia({ usuario, perfil: { nome: "Ana" }, tabelas }, agora);
    expect(copia.sobre).toMatchObject({
      sistema: "A Par",
      gerado_em: "2026-12-12T15:00:00.000Z",
      formato: 1,
    });
    expect(copia.conta).toEqual({
      id: "u1",
      nome: "Ana",
      email: "ana@exemplo.com",
      criada_em: "2026-11-01T10:00:00Z",
      ultimo_acesso: "2026-12-12T09:00:00Z",
      termos_versao: "2026-12-12",
      termos_aceitos_em: "2026-12-12T09:01:00Z",
    });
    expect(copia.tabelas).toBe(tabelas);
  });

  it("sem perfil no banco, usa o nome do cadastro", () => {
    const copia = montarCopia({ usuario, perfil: null, tabelas });
    expect(copia.conta.nome).toBe("Ana Antiga");
  });

  it("o JSON volta igual ao ser lido", () => {
    const copia = montarCopia({ usuario, perfil: { nome: "Ana" }, tabelas });
    expect(JSON.parse(gerarJSON(copia))).toEqual(copia);
  });
});

describe("planilha com todos os lançamentos", () => {
  const contas = {
    carteiras: [{ id: 1, nome: "Conta" }],
    cartoes: [{ id: 7, nome: "Nubank" }],
  };
  const espacos = [
    { id: "e-eu", nome: "Ana", tipo: "individual" },
    { id: "e-fam", nome: "Casa", tipo: "familia" },
  ];
  const lancamentos = [
    {
      id: 1,
      espaco_id: "e-eu",
      data: "2026-11-30",
      descricao: "Mercado",
      tipo: "saida",
      valor: 50,
      forma_pagamento: "pix",
      carteira_id: 1,
      categorias: { nome: "Mercado" },
    },
    {
      id: 2,
      espaco_id: "e-fam",
      data: "2026-12-05",
      descricao: "Luz",
      tipo: "saida",
      valor: 120.4,
      forma_pagamento: "credito",
      cartao_id: 7,
      parcela: 1,
      compras_parceladas: { total_parcelas: 3 },
      categorias: { nome: "Casa" },
    },
    {
      id: 3,
      espaco_id: "e-eu",
      data: "2026-12-05",
      descricao: "Salário",
      tipo: "entrada",
      valor: 3000,
      forma_pagamento: "pix",
      carteira_id: 1,
      categorias: { nome: "Salário" },
    },
  ];

  it("tem a coluna Espaço e vai do mais novo para o mais antigo", () => {
    const csv = planilhaDeTodosOsLancamentos({ lancamentos, contas, espacos });
    expect(csv.startsWith(BOM)).toBe(true);
    expect(linhas(csv)).toEqual([
      "Espaço;Data;Descrição;Tipo;Categoria;Conta;Forma;Parcela;Valor",
      "Eu;05/12/2026;Salário;Entrada;Salário;Conta;Pix;;3000,00",
      "Casa;05/12/2026;Luz;Saída;Casa;Nubank;Crédito;1/3;-120,40",
      "Eu;30/11/2026;Mercado;Saída;Mercado;Conta;Pix;;-50,00",
    ]);
  });

  it("não muda a ordem da lista recebida", () => {
    const copia = [...lancamentos];
    planilhaDeTodosOsLancamentos({ lancamentos, contas, espacos });
    expect(lancamentos).toEqual(copia);
  });

  it("nome de Família começando com = vira texto no Excel", () => {
    const csv = planilhaDeTodosOsLancamentos({
      lancamentos: [lancamentos[1]],
      contas,
      espacos: [{ id: "e-fam", nome: "=HYPERLINK(1)", tipo: "familia" }],
    });
    expect(linhas(csv)[1].startsWith("'=HYPERLINK(1);")).toBe(true);
  });
});

describe("nomes", () => {
  it("o espaço pessoal é Eu; a Família usa o próprio nome", () => {
    expect(nomeDoEspaco({ tipo: "individual", nome: "Ana" })).toBe("Eu");
    expect(nomeDoEspaco({ tipo: "familia", nome: "Casa" })).toBe("Casa");
    expect(nomeDoEspaco({ tipo: "familia", nome: "" })).toBe("Família");
  });

  it("o arquivo leva a data local", () => {
    const agora = new Date(2026, 11, 12, 23, 30); // 12/12, 23h30 daqui
    expect(nomeDoArquivo("meus-dados", "json", agora)).toBe(
      "a-par-meus-dados-2026-12-12.json",
    );
  });
});

describe("tabelas da cópia completa", () => {
  // Todo .from("tabela") escrito no código do app
  const fontes = import.meta.glob(
    ["../../**/*.{js,jsx}", "!../../**/*.test.{js,jsx}"],
    { query: "?raw", import: "default", eager: true },
  );
  const usadas = new Set(
    Object.values(fontes).flatMap((codigo) =>
      [...codigo.matchAll(/\.from\(\s*["'`]([a-z_]+)["'`]\s*\)/g)].map((m) => m[1]),
    ),
  );
  const naCopia = TABELAS_DA_COPIA.map((t) => t.nome);

  it("toda tabela que o app usa entra na cópia ou tem o motivo de ficar fora", () => {
    expect(usadas.size).toBeGreaterThan(5);
    const esquecidas = [...usadas].filter(
      (t) => !naCopia.includes(t) && !(t in FORA_DA_COPIA),
    );
    expect(esquecidas).toEqual([]);
  });

  it("nenhuma tabela aparece duas vezes e todas têm ordem de leitura", () => {
    expect(new Set(naCopia).size).toBe(naCopia.length);
    for (const t of TABELAS_DA_COPIA) expect(t.ordem.length).toBeGreaterThan(0);
  });
});
