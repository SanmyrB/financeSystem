import { supabase } from "./connectionLogin";
import { conferirEspacoAtivo } from "./espacoAtivo";
import { comCache, gravacao, TUDO } from "./cache";
import { usuarioAtual } from "./sessao";
import { mensagemDoErro } from "../utils/erros";
import { lerEmPaginas } from "../utils/paginacao";
import { EVENTOS, avisarEvento } from "../utils/eventos";

// ---------------------------------------------------------------------
// Espaço "Família": criar, renomear e sair, as pessoas e as metas da casa.
// As regras ficam no banco (supabase/familia.sql); aqui só chamamos.
// Quem mostra a Família escuta EVENTOS.familiaMudou para recarregar.
// Criar, entrar e sair mexem em espaços inteiros: apagam o cache das
// leituras (gravacao, services/cache.js).
//
// Os outros assuntos da Família ficam em arquivos próprios: o convite
// (services/convite.js), as categorias divididas
// (services/categoriasDivididas.js), a janela dos gastos divididos
// (services/janelaDaFamilia.js) e o saldo da casa (services/saldoDaCasa.js).
// ---------------------------------------------------------------------

// Erros do banco já vêm em português (raise exception); o resto, genérico.
// Só monta o texto: quem chama registra o erro no console.
export const mensagemFamilia = (err) => mensagemDoErro(err, "concluir");

// { id, nome, membros: [{ id, nome, papel, eu }] } ou null se não houver
export async function buscarFamilia() {
  const { data: id, error } = await supabase.rpc("minha_familia");
  if (error) throw error;
  if (!id) return null;

  const [espaco, membros, eu] = await Promise.all([
    supabase.from("espacos").select("id, nome").eq("id", id).single(),
    supabase
      .from("espaco_membros")
      .select("user_id, papel, entrou_em")
      .eq("espaco_id", id)
      .order("entrou_em"),
    usuarioAtual(),
  ]);
  if (espaco.error) throw espaco.error;
  if (membros.error) throw membros.error;

  const ids = membros.data.map((m) => m.user_id);
  const { data: perfis, error: erroPerfis } = await supabase
    .from("perfis")
    .select("id, nome")
    .in("id", ids);
  if (erroPerfis) throw erroPerfis;
  const nomes = Object.fromEntries(perfis.map((p) => [p.id, p.nome]));

  return {
    id,
    nome: espaco.data.nome,
    membros: membros.data.map((m) => ({
      id: m.user_id,
      nome: nomes[m.user_id] || "Sem nome",
      papel: m.papel,
      eu: m.user_id === eu,
    })),
  };
}

export const criarFamilia = gravacao(TUDO, async (nome) => {
  const { data, error } = await supabase.rpc("criar_familia", { p_nome: nome });
  if (error) throw error;
  avisarEvento(EVENTOS.familiaMudou);
  return data;
});

export const renomearFamilia = gravacao(["espacos"], async (id, nome) => {
  const { error } = await supabase.rpc("renomear_familia", {
    p_espaco: id,
    p_nome: nome,
  });
  if (error) throw error;
  avisarEvento(EVENTOS.familiaMudou);
});

// Sai da Família. Se ela estava em uso, volta para o espaço individual
// (depois de sair, a pessoa não tem outra Família).
export const sairDaFamilia = gravacao(TUDO, async (id) => {
  const { error } = await supabase.rpc("sair_da_familia", { p_espaco: id });
  if (error) throw error;
  await conferirEspacoAtivo([]);
  avisarEvento(EVENTOS.familiaMudou);
});

// As metas da Família. familiaId explícito: o aporte para elas é lançado
// no espaço pessoal (components/ModalMovimento.jsx)
export const buscarMetasDaFamilia = comCache(
  "metasDaFamilia",
  ["metas"],
  async (_espaco, familiaId) => {
    const { data, error } = await supabase
      .from("metas")
      .select("id, nome, icone, tipo, valor_alvo, meses_reserva, prazo, ativa")
      .eq("espaco_id", familiaId)
      .order("nome");
    if (error) throw error;
    return data;
  },
);

// Os aportes e resgates de cada pessoa para as metas da Família em uso,
// sem a aplicação, a conta e a descrição (familia_aportes)
export const buscarAportesDaFamilia = comCache(
  "aportesDaFamilia",
  ["lancamentos", "metas", "espaco_membros"],
  (familia) =>
    lerEmPaginas((opcoes) =>
      supabase
        .rpc("familia_aportes", { p_familia: familia }, opcoes)
        .order("data", { ascending: false })
        .order("id", { ascending: false }),
    ),
);

