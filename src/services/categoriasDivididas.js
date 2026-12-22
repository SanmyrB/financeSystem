import { supabase } from "./connectionLogin";
import { espacoIndividual } from "./espacoAtivo";
import { comCache, gravacao } from "./cache";
import { mesDeHoje } from "../utils/datas";

// ---------------------------------------------------------------------
// O que cada um divide com a Família (supabase/familia-janela.sql)
// ---------------------------------------------------------------------
// Modelo 2 (MODELO-DO-ACERTO.md): cada pessoa escolhe quais categorias do
// espaço pessoal são da casa, e com quem. O banco confere as regras (só as
// próprias categorias de saída, não privadas, com quem é da Família) e só
// mostra a cada pessoa os compartilhamentos dela. Contas em
// utils/compartilhamentos.js.

const COMPARTILHAMENTOS = ["compartilhamentos"];

// Os compartilhamentos de quem está usando o app nesta Família: [{ id, categoria_id, com_quem, ate, criado_em }]
export const buscarCompartilhamentos = comCache(
  "compartilhamentos",
  COMPARTILHAMENTOS,
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("compartilhamentos")
      .select("id, categoria_id, com_quem, ate, criado_em")
      .eq("familia_id", familiaId)
      .order("id");
    if (error) throw error;
    return data;
  },
);

// As categorias do espaço pessoal, qualquer que seja o espaço em uso
// (Configurações abre nos dois)
export const buscarCategoriasPessoais = comCache(
  "categoriasPessoais",
  ["categorias"],
  async () => {
    const { data, error } = await supabase
      .from("categorias")
      .select("id, nome, tipo, grupo, ativa, privada")
      .eq("espaco_id", await espacoIndividual())
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Os nomes das categorias da Família (a sugestão de nomes iguais)
export const buscarCategoriasDaFamilia = comCache(
  "categoriasDaFamilia",
  ["categorias"],
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("categorias")
      .select("id, nome, tipo, grupo, ativa")
      .eq("espaco_id", familiaId)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Liga uma categoria pessoal: a Família passa a ver os gastos dela,
// inclusive os antigos. comQuem: ids das pessoas da Família.
export const dividirCategoria = gravacao(
  COMPARTILHAMENTOS,
  async (familiaId, categoriaId, comQuem) => {
    const { error } = await supabase
      .from("compartilhamentos")
      .insert({ familia_id: familiaId, categoria_id: categoriaId, com_quem: comQuem });
    if (error) throw error;
  },
);

// Para de dividir: os gastos até o mês anterior continuam na Família. O
// banco grava sempre o mês anterior ao de hoje, qualquer que seja a data
// enviada.
export const pararDeDividir = gravacao(COMPARTILHAMENTOS, async (id) => {
  const { error } = await supabase
    .from("compartilhamentos")
    .update({ ate: `${mesDeHoje()}-01` })
    .eq("id", id);
  if (error) throw error;
});

// Volta a dividir: a Família vê de novo todos os gastos da categoria
export const voltarADividir = gravacao(COMPARTILHAMENTOS, async (id) => {
  const { error } = await supabase
    .from("compartilhamentos")
    .update({ ate: null })
    .eq("id", id);
  if (error) throw error;
});

export const mudarComQuem = gravacao(COMPARTILHAMENTOS, async (id, comQuem) => {
  const { error } = await supabase
    .from("compartilhamentos")
    .update({ com_quem: comQuem })
    .eq("id", id);
  if (error) throw error;
});

// Desfaz por completo (ligada neste mês): a Família deixa de ver até os
// gastos antigos da categoria
export const desfazerDivisao = gravacao(COMPARTILHAMENTOS, async (id) => {
  const { error } = await supabase.from("compartilhamentos").delete().eq("id", id);
  if (error) throw error;
});

// Cria uma categoria de saída no espaço pessoal (com o nome de uma
// categoria da Família) e devolve { id, nome }
export const criarCategoriaPessoal = gravacao(["categorias"], async ({ nome, grupo }) => {
  const { data, error } = await supabase
    .from("categorias")
    .insert({ espaco_id: await espacoIndividual(), nome, tipo: "saida", grupo })
    .select("id, nome")
    .single();
  if (error) throw error;
  return data;
});

