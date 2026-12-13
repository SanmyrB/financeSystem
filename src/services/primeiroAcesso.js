import { supabase } from "./connectionLogin";
import { gravacao, TUDO } from "./cache";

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

// As respostas da configuração inicial ficam no navegador até concluir, para
// fechar a aba não perder nada. Elas têm extrato bancário, renda e saldos, então
// saem junto com a sessão (App.jsx, evento SIGNED_OUT): quem usar o mesmo
// navegador depois não as encontra.
const PREFIXO_LOCAL = "primeiro-acesso:";
export const chaveRespostasLocais = (usuarioId) =>
  `${PREFIXO_LOCAL}${usuarioId}`;

export function apagarRespostasLocais() {
  try {
    Object.keys(localStorage)
      .filter((chave) => chave.startsWith(PREFIXO_LOCAL))
      .forEach((chave) => localStorage.removeItem(chave));
  } catch {
    // sem localStorage: nada foi guardado
  }
}

// Grava tudo de uma vez (ver montarPayload em utils/primeiroAcesso.js):
// carteiras, categorias, benefícios, aplicações e os lançamentos do extrato
// importado. Por isso apaga o cache inteiro (services/cache.js).
export const concluirConfiguracao = gravacao(TUDO, async (payload) => {
  const { error } = await supabase.rpc("concluir_configuracao", {
    p_dados: payload,
  });
  if (error) throw error;
});
