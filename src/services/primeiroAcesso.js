import { supabase } from "./connectionLogin";
import { gravacao, TUDO } from "./cache";
import { espacoIndividual } from "./espacoAtivo";
import { CHAVES, apagarLocalSe } from "../utils/armazenamento";

// O espaço individual do usuário já passou pela configuração inicial
// (supabase/primeiro-acesso.sql)?
export async function buscarConfiguracao() {
  const { data, error } = await supabase
    .from("espacos")
    .select("configurado_em")
    .eq("id", await espacoIndividual())
    .single();
  if (error) throw error;
  return data.configurado_em != null;
}

// As respostas da configuração inicial ficam no navegador até concluir, para
// fechar a aba não perder nada. Elas têm extrato bancário, renda e saldos, então
// saem junto com a sessão (App.jsx, evento SIGNED_OUT): quem usar o mesmo
// navegador depois não as encontra. A chave é CHAVES.respostasDaConfiguracao.
const PREFIXO_DAS_RESPOSTAS = CHAVES.respostasDaConfiguracao("");

export const apagarRespostasLocais = () =>
  apagarLocalSe((chave) => chave.startsWith(PREFIXO_DAS_RESPOSTAS));

// Grava tudo de uma vez (ver montarPayload em utils/primeiroAcesso.js):
// carteiras, categorias, benefícios, aplicações e os lançamentos do extrato
// importado. Por isso apaga o cache inteiro (services/cache.js).
export const concluirConfiguracao = gravacao(TUDO, async (payload) => {
  const { error } = await supabase.rpc("concluir_configuracao", {
    p_dados: payload,
  });
  if (error) throw error;
});
