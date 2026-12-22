// ---------------------------------------------------------------------
// Classificação das categorias. Na tela é um campo só; no banco vira
// tipo + grupo da categoria. "Supérfluo" é o grupo "discricionario".
// rotulo: uma categoria ("Fixo"); titulo: o grupo todo ("Fixos").
// ---------------------------------------------------------------------
export const CLASSIFICACOES = [
  { valor: "entrada", rotulo: "Entrada", titulo: "Entradas", tipo: "entrada", grupo: null },
  { valor: "fixo", rotulo: "Fixo", titulo: "Fixos", tipo: "saida", grupo: "fixo" },
  {
    valor: "essencial",
    rotulo: "Essencial",
    titulo: "Essenciais",
    tipo: "saida",
    grupo: "essencial",
  },
  {
    valor: "discricionario",
    rotulo: "Supérfluo",
    titulo: "Supérfluos",
    tipo: "saida",
    grupo: "discricionario",
  },
  {
    valor: "investimento",
    rotulo: "Investimento",
    titulo: "Investimentos",
    tipo: "saida",
    grupo: "investimento",
  },
  {
    valor: "a_classificar",
    rotulo: "A classificar",
    titulo: "A classificar",
    tipo: "saida",
    grupo: null,
  },
];

export const classificacaoDe = (c) =>
  c.tipo === "entrada" ? "entrada" : (c.grupo ?? "a_classificar");

export function camposDaClassificacao(valor) {
  const { tipo, grupo } = CLASSIFICACOES.find((x) => x.valor === valor);
  return { tipo, grupo };
}

// Classes de uma categoria de saída (a Família só tem saídas)
export const CLASSES_DE_SAIDA = CLASSIFICACOES.filter((c) => c.tipo === "saida");

// As que a pessoa escolhe ao criar a categoria no meio de uma transação:
// quem cria ali já sabe o que ela é
export const CLASSES_DE_NOVA_SAIDA = CLASSES_DE_SAIDA.filter(
  (c) => c.valor !== "a_classificar",
);

// Título do grupo pela classificação: "fixo" -> "Fixos"
export const tituloDe = (valor) =>
  CLASSIFICACOES.find((c) => c.valor === valor).titulo;

// Chave das saídas sem categoria nas somas por categoria (Orçamento,
// Início e revisão da semana)
export const SEM_CATEGORIA = "sem";
