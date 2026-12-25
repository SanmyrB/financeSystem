// ---------------------------------------------------------------------
// Botão "Exportar" da página Transações: monta os arquivos (a planilha
// CSV também serve ao "Exportar CSV" da lista de Transações).
// A leitura do banco fica em services/exportacao.js. Aqui fica só a
// montagem, para dar para testar sem banco.
//
// "Todos os meus dados" atende a LGPD (art. 18, II e V: acesso e
// portabilidade). A segurança do banco já limita cada leitura ao que a
// pessoa vê no app: os espaços de que ela participa (Eu e Família), sem
// os lançamentos privados das outras pessoas.
// ---------------------------------------------------------------------

import { dataBR, hojeISO } from "./datas";
import { paraCampo } from "./numero";
import { nomeDoPerfil } from "./texto";
import { FORMAS, TIPOS, nomeDaConta, sinal, textoParcela } from "./lancamentos";

// Tabelas da cópia completa, na ordem do arquivo, com as colunas que fixam
// a ordem da leitura (ela vem em páginas, e sem ordem fixa uma linha
// poderia vir duas vezes ou faltar). Tabela nova no banco entra aqui: o
// teste testes/exportacao.test.js falha se o app usar uma tabela que não está
// nesta lista nem em FORA_DA_COPIA.
export const TABELAS_DA_COPIA = [
  { nome: "espacos", ordem: ["id"] },
  { nome: "espaco_membros", ordem: ["espaco_id", "user_id"] },
  { nome: "lancamentos", ordem: ["id"] },
  { nome: "compras_parceladas", ordem: ["id"] },
  { nome: "categorias", ordem: ["id"] },
  { nome: "orcamentos", ordem: ["id"] },
  { nome: "carteiras", ordem: ["id"] },
  { nome: "carteira_categorias", ordem: ["carteira_id", "categoria_id"] },
  { nome: "cartoes", ordem: ["id"] },
  { nome: "faturas_pagas", ordem: ["id"] },
  { nome: "metas", ordem: ["id"] },
  { nome: "aplicacoes", ordem: ["id"] },
  { nome: "aplicacao_atualizacoes", ordem: ["id"] },
  // Divisão dos gastos da casa na Família (supabase/acerto-etapa-1.sql)
  { nome: "divisoes", ordem: ["id"] },
  { nome: "divisao_aceites", ordem: ["divisao_id", "user_id"] },
  // Acertos entre as pessoas da Família (supabase/acerto-etapa-2.sql)
  { nome: "acertos", ordem: ["id"] },
  // Categorias pessoais divididas com a Família (supabase/familia-janela.sql)
  { nome: "compartilhamentos", ordem: ["id"] },
];

// Tabelas que o app usa e ficam fora da lista acima, e o motivo
export const FORA_DA_COPIA = {
  perfis:
    'o nome da pessoa vai em "conta"; os perfis dos outros membros da Família não são dados dela',
  espaco_convites: "são códigos de convite temporários, não dados da pessoa",
  familia_saidas:
    "é o registro fixo dos gastos de quem saiu da Família, guardado para quem fica; quem saiu já não lê",
};

// Nome do espaço como aparece no app: o pessoal é "Eu"
export const nomeDoEspaco = (espaco) =>
  espaco.tipo === "familia" ? espaco.nome || "Família" : "Eu";

// Cópia completa: { sobre, conta, tabelas }
// usuario: o do login (supabase.auth.getUser); perfil: { nome } ou null;
// tabelas: { nome_da_tabela: [linhas] }
export function montarCopia({ usuario, perfil, tabelas }, agora = new Date()) {
  const cadastro = usuario.user_metadata ?? {};
  return {
    sobre: {
      sistema: "A Par",
      gerado_em: agora.toISOString(),
      formato: 1,
      conteudo:
        'Todos os dados da sua conta no A Par. Cada item de "tabelas" é uma tabela do banco de dados, com o que você vê no app: o seu espaço pessoal e a Família, se você participar de uma. Lançamentos privados de outras pessoas ficam de fora. Valores em reais.',
    },
    conta: {
      id: usuario.id,
      nome: nomeDoPerfil(perfil, usuario),
      email: usuario.email,
      criada_em: usuario.created_at ?? null,
      ultimo_acesso: usuario.last_sign_in_at ?? null,
      // Os campos do aceite (dadosDoAceite, utils/legal.js)
      termos_versao: cadastro.termos_versao ?? null,
      termos_aceitos_em: cadastro.termos_aceitos_em ?? null,
    },
    tabelas,
  };
}

export const gerarJSON = (copia) => JSON.stringify(copia, null, 2);

// CSV no formato que o Excel em português abre direto:
// ";" separa colunas, vírgula decimal, BOM para os acentos.
const celula = (v) => {
  const t = String(v ?? "");
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

// Texto escrito por alguém (descrição, nomes) que começa com = + - @ ou
// tab/CR o Excel roda como fórmula, mesmo entre aspas: um membro da Família
// poderia mandar dados da planilha para fora. O ' na frente faz o Excel
// mostrar como texto. Não vale para Data e Valor, que o app monta.
export const textoDoCSV = (v) => {
  const t = String(v ?? "");
  return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
};

// Linhas (a primeira é o cabeçalho) viram o arquivo, com o BOM
export const montarCSV = (linhas) =>
  "\uFEFF" + linhas.map((c) => c.map(celula).join(";")).join("\r\n");

// nomes: { carteiras, cartoes } (para a coluna Conta).
// espacos ([{ id, nome }], opcional): acrescenta a coluna "Espaço", para a
// planilha com os lançamentos de todos os espaços
export function gerarCSV(lista, nomes, { espacos } = {}) {
  const texto = textoDoCSV;
  const espaco = (id) => espacos.find((e) => e.id === id)?.nome ?? "—";
  const cabecalho = [
    ...(espacos ? ["Espaço"] : []),
    "Data",
    "Descrição",
    "Tipo",
    "Categoria",
    "Conta",
    "Forma",
    "Parcela",
    "Valor",
  ];
  const linhas = lista.map((l) => [
    ...(espacos ? [texto(espaco(l.espaco_id))] : []),
    dataBR(l.data),
    texto(l.descricao),
    texto(TIPOS[l.tipo] ?? l.tipo),
    texto(l.categorias?.nome ?? ""),
    texto(nomeDaConta(l, nomes)),
    texto(FORMAS[l.forma_pagamento] ?? l.forma_pagamento),
    texto(textoParcela(l)),
    paraCampo(sinal(l) * Number(l.valor)),
  ]);
  return montarCSV([cabecalho, ...linhas]);
}

// Faz o navegador baixar um texto como arquivo
export function baixarArquivo(conteudo, nome, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

// Planilha com todos os lançamentos de todos os espaços, do mais novo para
// o mais antigo (como a tabela da página), com a coluna "Espaço"
export function planilhaDeTodosOsLancamentos({ lancamentos, contas, espacos }) {
  const ordenados = [...lancamentos].sort(
    (a, b) => b.data.localeCompare(a.data) || b.id - a.id,
  );
  return gerarCSV(ordenados, contas, {
    espacos: espacos.map((e) => ({ id: e.id, nome: nomeDoEspaco(e) })),
  });
}

// "a-par-dados-2026-12-12.json", com a data daqui (não a de Greenwich)
export const nomeDoArquivo = (oQue, extensao, agora = new Date()) =>
  `a-par-${oQue}-${hojeISO(agora)}.${extensao}`;
