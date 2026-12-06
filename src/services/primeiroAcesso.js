import { supabase } from "./connectionLogin";

// O espaço do usuário já passou pela configuração inicial?
// Se a coluna ainda não existe (SQL de supabase/primeiro-acesso.sql não
// rodado), responde que sim, para não travar quem já usa o app.
export async function buscarConfiguracao() {
  const { data: espaco, error: erroEspaco } = await supabase.rpc(
    "meu_espaco_individual",
  );
  if (erroEspaco) throw erroEspaco;

  const { data, error } = await supabase
    .from("espacos")
    .select("configurado_em")
    .eq("id", espaco)
    .single();
  if (error) {
    if (error.code === "42703") return true; // coluna ainda não criada
    throw error;
  }
  return data.configurado_em != null;
}

// Grava tudo de uma vez (ver montarPayload em utils/primeiroAcesso.js)
export async function concluirConfiguracao(payload) {
  const { error } = await supabase.rpc("concluir_configuracao", {
    p_dados: payload,
  });
  if (error) throw error;
}
