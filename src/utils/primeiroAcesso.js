// ---------------------------------------------------------------------
// Configuração do primeiro acesso (sem acesso ao banco)
// Os passos guardam as respostas em "dados". No fim, montarPayload()
// gera o que a função concluir_configuracao do banco grava de uma vez
// (supabase/primeiro-acesso.sql).
// ---------------------------------------------------------------------
import { CLASSIFICACOES, camposDaClassificacao } from "./categorias";
import { paraNumero } from "./numero";
import { CATEGORIA_FATURA, montarImportacao, temFatura } from "./importacao";

export const PASSOS = [
  "Perfil",
  "Renda",
  "Categorias",
  "Extrato",
  "Conta",
  "Revisão",
];

// Todo mundo começa pelo Individual. A Família já existe, mas nasce depois,
// por convite em Configurações; os outros perfis ainda não existem.
// "selo": o que aparece no cartão de quem não dá para escolher aqui.
export const PERFIS = [
  {
    valor: "individual",
    rotulo: "Individual",
    descricao: "As suas finanças pessoais.",
    disponivel: true,
  },
  {
    valor: "familia",
    rotulo: "Família",
    descricao:
      "As contas da casa com outra pessoa. Depois de concluir, crie a Família e convide em Configurações.",
    disponivel: false,
    selo: "Depois",
  },
  {
    valor: "negocio",
    rotulo: "Pequeno negócio",
    descricao: "Receitas e despesas de um comércio ou serviço.",
    disponivel: false,
    selo: "Em breve",
  },
  {
    valor: "condominio",
    rotulo: "Condomínio",
    descricao: "Arrecadação e despesas do condomínio.",
    disponivel: false,
    selo: "Em breve",
  },
];

// Benefícios e a categoria que cada um costuma pagar
export const BENEFICIOS = [
  { chave: "va", nome: "Vale-alimentação", sigla: "VA", paga: "mercado" },
  { chave: "vr", nome: "Vale-refeição", sigla: "VR", paga: "restaurantes" },
  { chave: "vt", nome: "Vale-transporte", sigla: "VT", paga: "transporte" },
];

// Os grupos que a pessoa monta no passo Categorias (investimento e "a
// classificar" ficam para depois), com os nomes de utils/categorias.js
const NO_PRIMEIRO_ACESSO = ["entrada", "fixo", "essencial", "discricionario"];
export const GRUPOS = CLASSIFICACOES.filter((c) =>
  NO_PRIMEIRO_ACESSO.includes(c.valor),
).map((c) => ({ classificacao: c.valor, titulo: c.titulo, rotulo: c.rotulo }));

// Modelo do perfil Individual. "chave" liga a categoria à renda e aos
// benefícios mesmo que o usuário mude o nome.
export const CATEGORIAS_PADRAO = [
  { chave: "salario", nome: "Salário", classificacao: "entrada" },
  { chave: "renda_extra", nome: "Renda extra", classificacao: "entrada" },
  { chave: "rendimentos", nome: "Rendimentos", classificacao: "entrada" },
  { chave: "aluguel", nome: "Aluguel ou financiamento", classificacao: "fixo" },
  { chave: "condominio", nome: "Condomínio", classificacao: "fixo" },
  { chave: "luz_agua", nome: "Luz e água", classificacao: "fixo" },
  { chave: "celular", nome: "Celular e internet", classificacao: "fixo" },
  { chave: "assinaturas", nome: "Assinaturas", classificacao: "fixo" },
  { chave: "plano_saude", nome: "Plano de saúde", classificacao: "fixo" },
  { chave: "educacao", nome: "Educação", classificacao: "fixo" },
  { chave: "mercado", nome: "Mercado", classificacao: "essencial" },
  { chave: "farmacia", nome: "Farmácia", classificacao: "essencial" },
  { chave: "combustivel", nome: "Combustível", classificacao: "essencial" },
  { chave: "transporte", nome: "Transporte", classificacao: "essencial" },
  { chave: "saude", nome: "Saúde", classificacao: "essencial" },
  { chave: "taxas", nome: "Taxas e impostos", classificacao: "essencial" },
  {
    chave: "restaurantes",
    nome: "Restaurantes e delivery",
    classificacao: "discricionario",
  },
  { chave: "lazer", nome: "Lazer", classificacao: "discricionario" },
  { chave: "compras", nome: "Compras", classificacao: "discricionario" },
  { chave: "viagens", nome: "Viagens", classificacao: "discricionario" },
  { chave: "presentes", nome: "Presentes", classificacao: "discricionario" },
];

// Entrada onde cai o crédito dos benefícios: só existe se houver benefício.
// O valor planejado dela vem do crédito de cada benefício (Orçamento).
export const CATEGORIA_BENEFICIOS = {
  chave: "beneficios",
  nome: "Benefícios",
  classificacao: "entrada",
  fixa: true,
};

// Nome da conta que a configuração sugere; com o extrato vira "Santander"
export const NOME_DA_CONTA = "Conta corrente";

export const estadoInicial = () => ({
  passo: 0,
  perfil: "individual",
  renda: "",
  beneficios: Object.fromEntries(
    BENEFICIOS.map((b) => [b.chave, { ativo: false, credito: "" }]),
  ),
  categorias: CATEGORIAS_PADRAO.map((c) => ({ ...c, marcada: true })),
  conta: { nome: NOME_DA_CONTA, saldo: "" },
  // Extrato em PDF (opcional): o que utils/extrato.js leu + o nome do
  // arquivo; escolhas = categoria de cada grupo { grupo: chave | null }
  extrato: null,
  escolhas: {},
});

// Respostas salvas no navegador (aba fechada no meio): completa com o
// estado inicial o que faltar, para não quebrar se o formato mudar.
export function restaurar(salvo) {
  const base = estadoInicial();
  if (!salvo || typeof salvo !== "object") return base;
  return {
    ...base,
    ...salvo,
    passo: Math.min(Math.max(Number(salvo.passo) || 0, 0), PASSOS.length - 1),
    beneficios: { ...base.beneficios, ...salvo.beneficios },
    conta: { ...base.conta, ...salvo.conta },
    extrato: salvo.extrato?.movimentos ? salvo.extrato : null,
    escolhas: { ...salvo.escolhas },
    categorias: Array.isArray(salvo.categorias)
      ? salvo.categorias
      : base.categorias,
  };
}

// paraNumero: "1.234,56" -> 1234.56 | "" -> null | inválido -> NaN
const invalido = (texto) => Number.isNaN(paraNumero(texto));

export const beneficiosAtivos = (dados) =>
  BENEFICIOS.filter((b) => dados.beneficios[b.chave]?.ativo);

// Categorias que vão para o banco: as marcadas + "Benefícios" (se houver
// benefício) + "Fatura do cartão" (se o extrato tiver pagamento de fatura)
export function categoriasFinais(dados) {
  const marcadas = dados.categorias.filter((c) => c.marcada);
  return [
    ...marcadas,
    ...(beneficiosAtivos(dados).length ? [CATEGORIA_BENEFICIOS] : []),
    ...(temFatura(dados.extrato) ? [CATEGORIA_FATURA] : []),
  ];
}

export const chavesEmUso = (dados) =>
  new Set(categoriasFinais(dados).map((c) => c.chave));

// Siglas dos benefícios que pagam a categoria: "mercado" -> ["VA"]
export const pagoCom = (dados, chave) =>
  beneficiosAtivos(dados)
    .filter((b) => b.paga === chave)
    .map((b) => b.sigla);

// Mensagem do que falta para sair do passo ("" = pode seguir).
// passo: o índice em PASSOS
export function validarPasso(passo, dados) {
  const nome = PASSOS[passo];
  if (nome === "Perfil") {
    const p = PERFIS.find((x) => x.valor === dados.perfil);
    return p?.disponivel ? "" : "Escolha um perfil disponível.";
  }

  if (nome === "Renda") {
    if (invalido(dados.renda) || paraNumero(dados.renda) < 0)
      return "Informe a renda em reais, por exemplo 3.500,00.";
    for (const b of beneficiosAtivos(dados)) {
      const c = dados.beneficios[b.chave].credito;
      if (invalido(c) || paraNumero(c) < 0)
        return `Informe o crédito do ${b.nome.toLowerCase()} em reais.`;
    }
    return "";
  }

  if (nome === "Categorias") {
    const finais = categoriasFinais(dados);
    if (finais.some((c) => !c.nome.trim()))
      return "Toda categoria marcada precisa de um nome.";
    const nomes = finais.map((c) => c.nome.trim().toLowerCase());
    const repetido = nomes.find((n, i) => nomes.indexOf(n) !== i);
    if (repetido) return `Há duas categorias com o nome "${repetido}".`;
    if (!finais.some((c) => c.classificacao !== "entrada"))
      return "Marque pelo menos uma categoria de saída.";
    const salario = dados.categorias.find((c) => c.chave === "salario");
    if (paraNumero(dados.renda) != null && !salario?.marcada)
      return "A renda fica na categoria Salário: deixe-a marcada (pode mudar o nome).";
    return "";
  }

  if (nome === "Conta") {
    const conta = dados.conta.nome.trim();
    if (!conta) return "Dê um nome para a conta.";
    if (
      beneficiosAtivos(dados).some(
        (b) => b.nome.toLowerCase() === conta.toLowerCase(),
      )
    )
      return "A conta precisa de um nome diferente dos benefícios.";
    // Com extrato, o saldo vem dele
    if (!dados.extrato && invalido(dados.conta.saldo))
      return "Informe o saldo em reais, por exemplo 1.250,00.";
    return "";
  }

  return "";
}

// O que a função concluir_configuracao recebe
export function montarPayload(dados) {
  const renda = paraNumero(dados.renda);
  const finais = categoriasFinais(dados);
  const chaves = new Set(finais.map((c) => c.chave));
  const importacao = dados.extrato
    ? montarImportacao(dados.extrato, dados.escolhas, chaves)
    : null;
  return {
    conta: {
      nome: dados.conta.nome.trim(),
      saldo_inicial: importacao
        ? importacao.saldoInicial
        : (paraNumero(dados.conta.saldo) ?? 0),
    },
    categorias: finais.map((c) => ({
      chave: c.chave,
      nome: c.nome.trim(),
      ...camposDaClassificacao(c.classificacao),
      valor_orcado: c.chave === "salario" ? renda : null,
    })),
    beneficios: beneficiosAtivos(dados).map((b) => ({
      nome: b.nome,
      credito_mensal: paraNumero(dados.beneficios[b.chave].credito),
      paga: chaves.has(b.paga) ? [b.paga] : [],
      entrada: CATEGORIA_BENEFICIOS.chave,
    })),
    aplicacoes: importacao?.aplicacoes ?? [],
    lancamentos: importacao?.lancamentos ?? [],
  };
}

// Nome repetido recusado pelo banco (erro 23505) ao concluir: diz o que
// já existe e onde trocar, em vez do genérico "já existe um item".
// O banco manda algo como:
//   message: duplicate key value violates unique constraint "carteiras_..."
//   details: Key (espaco_id, nome)=(<uuid do espaço>, Conta corrente) already exists.
// Nas tabelas com RLS (carteiras, categorias), o Postgres não manda o
// details para quem está sujeito à RLS, que é o caso do app: aí só dá para
// dizer se o nome repetido é de carteira ou de categoria, pelo nome da regra.
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const REPETIDOS = [
  { tabela: "carteira_categoria", oQue: null }, // ligação interna, sem nome
  { tabela: "carteira", oQue: "uma carteira", onde: "Conta" },
  { tabela: "categoria", oQue: "uma categoria", onde: "Categorias" },
  { tabela: "aplica", oQue: "uma aplicação", onde: "Extrato" },
];

export function nomeRepetido(err) {
  const restricao = /constraint "([^"]+)"/.exec(err?.message ?? "")?.[1] ?? "";
  const alvo = REPETIDOS.find((r) => restricao.includes(r.tabela));
  const chave = /Key \((.+?)\)=\((.+)\) already exists/.exec(err?.details ?? "");
  const nome =
    chave && chave[1].includes("nome")
      ? chave[2]
          .replace(new RegExp(`^${UUID},\\s*`, "i"), "")
          .replace(new RegExp(`,\\s*${UUID}$`, "i"), "")
      : null;

  if (!alvo?.oQue)
    return "Já existe um registro igual a um dos que você está criando. Confira os nomes em cada passo e tente de novo.";
  if (!nome)
    return `Já existe ${alvo.oQue} com um dos nomes que você escolheu. Clique em Editar, ao lado de ${alvo.onde}, e troque o nome.`;
  return `Já existe ${alvo.oQue} chamada "${nome}" no seu espaço. Clique em Editar, ao lado de ${alvo.onde}, e escolha outro nome.`;
}

// "Configurar depois": só o modelo de categorias e a conta com saldo zero
export const payloadPadrao = () => montarPayload(estadoInicial());

// Categoria criada pelo usuário no passo 3
export const novaCategoria = (nome, classificacao) => ({
  chave: `nova_${Date.now()}`,
  nome: nome.trim(),
  classificacao,
  marcada: true,
  criada: true,
});
