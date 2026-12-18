import { supabase } from "./connectionLogin";
import { comCache, gravacao } from "./cache";

// ---------------------------------------------------------------------
// O sino no topo do app (supabase/avisos.sql): avisos da Família (a outra
// pessoa excluiu ou editou um lançamento seu) e mensagens do A Par. Tudo
// passa por funções do banco; as tabelas não abrem para o app.
// ---------------------------------------------------------------------

// Os avisos dos últimos 30 dias, do mais novo para o mais antigo. Depende
// de lançamentos porque diz se o excluído ainda pode ser restaurado.
export const buscarAvisos = comCache(
  "avisos",
  ["avisos", "lancamentos"],
  async () => {
    const { data, error } = await supabase.rpc("ver_avisos");
    if (error) throw error;
    return data ?? [];
  },
);

// ids: os avisos a marcar (todos, se vier vazio)
export const marcarAvisosLidos = gravacao(["avisos"], async (ids) => {
  const { error } = await supabase.rpc("marcar_avisos_lidos", {
    p_ids: ids?.length ? ids : null,
  });
  if (error) throw error;
});

// ---------- Administrador ----------

// Se a conta é a do administrador (para mostrar a tela de mensagens). A
// permissão de verdade fica no banco, em cada função.
export const souAdministrador = comCache(
  "souAdministrador",
  ["administradores"],
  async () => {
    const { data, error } = await supabase.rpc("sou_administrador");
    if (error) throw error;
    return data === true;
  },
);

// para: e-mail de uma pessoa, ou vazio para todos. Devolve para quantas
// pessoas foi.
export const enviarMensagem = gravacao(
  ["avisos"],
  async ({ titulo, texto, para }) => {
    const { data, error } = await supabase.rpc("enviar_mensagem", {
      p_titulo: titulo,
      p_texto: texto,
      p_para: para || null,
    });
    if (error) throw error;
    return data;
  },
);

// As enviadas nos últimos 30 dias, com quantas pessoas leram. Sem cache:
// a tela do administrador quer ver o número de agora.
export async function buscarMensagensEnviadas() {
  const { data, error } = await supabase.rpc("mensagens_enviadas");
  if (error) throw error;
  return data ?? [];
}

// Apaga a mensagem do sino de todo mundo
export const apagarMensagem = gravacao(["avisos"], async (id) => {
  const { error } = await supabase.rpc("apagar_mensagem", { p_id: id });
  if (error) throw error;
});
