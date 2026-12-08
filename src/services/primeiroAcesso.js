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

// O cadastro já cria uma carteira "Conta corrente" e categorias (Salário,
// Mercado...). Sem limpar esse modelo, o assistente grava os mesmos nomes
// e o banco recusa (23505: "Já existe um item com esse nome").
// A função só apaga se o espaço ainda não foi configurado e não tem
// lançamentos (supabase/primeiro-acesso-reaproveitar.sql).
async function limparPadraoDoCadastro() {
  const { error } = await supabase.rpc("limpar_padrao_do_cadastro");
  // SQL ainda não rodado: segue, como antes
  if (error && error.code !== "PGRST202" && error.code !== "42883")
    throw error;
}

// Grava tudo de uma vez (ver montarPayload em utils/primeiroAcesso.js)
export async function concluirConfiguracao(payload) {
  await limparPadraoDoCadastro();
  const { error } = await supabase.rpc("concluir_configuracao", {
    p_dados: payload,
  });
  if (error) throw error;
}
