import { supabase } from "./connectionLogin";
import { TABELAS_DA_COPIA } from "../utils/exportacao";

// ---------------------------------------------------------------------
// Leituras do botão "Exportar" (página Transações). Diferente das outras
// leituras do app, estas NÃO filtram pelo espaço ativo: a cópia leva tudo
// o que a pessoa vê, no Eu e na Família. Quem limita é a segurança do banco
// (só os espaços de que ela participa, sem os lançamentos privados dos
// outros). A montagem dos arquivos fica em utils/exportacao.js.
// ---------------------------------------------------------------------

// Lê a tabela inteira. O Supabase devolve no máximo 1000 linhas por
// consulta (ou menos, conforme a configuração do projeto), então lê em
// páginas, a partir de onde parou, até vir uma página vazia.
async function lerTudo(tabela, campos, ordem) {
  const linhas = [];
  for (;;) {
    let consulta = supabase.from(tabela).select(campos);
    for (const coluna of ordem) consulta = consulta.order(coluna);
    const { data, error } = await consulta.range(
      linhas.length,
      linhas.length + 999,
    );
    if (error) throw error;
    if (!data?.length) return linhas;
    linhas.push(...data);
  }
}

// Tudo para a cópia completa: { usuario, perfil, tabelas }
export async function buscarTodosOsDados() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const usuario = data.user;

  const [perfil, ...listas] = await Promise.all([
    supabase
      .from("perfis")
      .select("nome")
      .eq("id", usuario.id)
      .maybeSingle()
      .then(({ data: p, error: e }) => {
        if (e) throw e;
        return p;
      }),
    ...TABELAS_DA_COPIA.map((t) => lerTudo(t.nome, "*", t.ordem)),
  ]);

  const tabelas = Object.fromEntries(
    TABELAS_DA_COPIA.map((t, i) => [t.nome, listas[i]]),
  );
  return { usuario, perfil, tabelas };
}

// Todos os lançamentos, com o que a planilha precisa para mostrar nomes:
// { lancamentos, contas: { carteiras, cartoes }, espacos }
export async function buscarTodosOsLancamentos() {
  const [lancamentos, carteiras, cartoes, espacos] = await Promise.all([
    lerTudo(
      "lancamentos",
      "id, espaco_id, data, descricao, tipo, valor, forma_pagamento, carteira_id, carteira_destino_id, cartao_id, parcela, categorias(nome), compras_parceladas(total_parcelas)",
      ["id"],
    ),
    lerTudo("carteiras", "id, nome", ["id"]),
    lerTudo("cartoes", "id, nome", ["id"]),
    lerTudo("espacos", "id, nome, tipo", ["id"]),
  ]);
  return { lancamentos, contas: { carteiras, cartoes }, espacos };
}
