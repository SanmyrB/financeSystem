import { supabase } from "./connectionLogin";
import { escolherEspaco } from "./espacoAtivo";
import { gravacao, TUDO } from "./cache";
import { EVENTOS, avisarEvento } from "../utils/eventos";
import { rotaDoConvite } from "../utils/rotas";
import {
  CHAVES,
  apagarLocal,
  gravarLocal,
  lerLocal,
} from "../utils/armazenamento";

// ---------------------------------------------------------------------
// Convite para a Família: o link, ver e aceitar (supabase/familia.sql) e o
// convite aberto antes de entrar na conta. O link vale DIAS_DO_CONVITE
// (utils/familia.js).
// ---------------------------------------------------------------------

export const linkDoConvite = (codigo) =>
  `${window.location.origin}${rotaDoConvite(codigo)}`;

// Link ainda válido e não usado: { codigo, expira_em } ou null
export async function buscarConviteAtivo(espacoId) {
  const { data, error } = await supabase
    .from("espaco_convites")
    .select("codigo, expira_em")
    .eq("espaco_id", espacoId)
    .is("usado_por", null)
    .gt("expira_em", new Date().toISOString())
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Gera um link novo (o anterior deixa de valer)
export const criarConvite = gravacao(["espaco_convites"], async (espacoId) => {
  const { data, error } = await supabase.rpc("criar_convite", {
    p_espaco: espacoId,
  });
  if (error) throw error;
  return data[0];
});

export const cancelarConvite = gravacao(["espaco_convites"], async (codigo) => {
  const { error } = await supabase
    .from("espaco_convites")
    .delete()
    .eq("codigo", codigo);
  if (error) throw error;
});

// { situacao, familia, convidado_por, expira_em }
// situacao: ok | invalido | expirado | usado | ja_membro | outra_familia | cheio
export async function verConvite(codigo) {
  const { data, error } = await supabase.rpc("ver_convite", {
    p_codigo: codigo,
  });
  if (error) throw error;
  return data[0];
}

// Entra na Família e já passa a usá-la
export const aceitarConvite = gravacao(TUDO, async (codigo) => {
  const { data: espaco, error } = await supabase.rpc("aceitar_convite", {
    p_codigo: codigo,
  });
  if (error) throw error;
  limparConvitePendente();
  await escolherEspaco(espaco);
  avisarEvento(EVENTOS.familiaMudou);
  return espaco;
});

// ---------- Convite aberto antes de entrar na conta ----------
// Guardado no navegador (CHAVES.convitePendente) para voltar ao convite
// depois do login/cadastro

// O código vem da URL, e o app navega para /convite/<código> depois do login.
// Os códigos do banco são 64 caracteres hexadecimais (familia.sql,
// criar_convite); aqui basta não deixar passar "/", "." ou "%", que mudariam
// o caminho (um "../.." levava a um redirecionamento sem fim).
const CODIGO_SEGURO = /^[A-Za-z0-9_-]{1,128}$/;
export const codigoConviteValido = (codigo) =>
  CODIGO_SEGURO.test(String(codigo ?? ""));

// Sem localStorage, nada fica guardado: a pessoa abre o link de novo
export function guardarConvitePendente(codigo) {
  if (codigoConviteValido(codigo)) gravarLocal(CHAVES.convitePendente, codigo);
}

// Um valor fora do formato (gravado por uma versão antiga) é descartado
export function lerConvitePendente() {
  const codigo = lerLocal(CHAVES.convitePendente);
  if (codigo == null || codigoConviteValido(codigo)) return codigo;
  apagarLocal(CHAVES.convitePendente);
  return null;
}

export const limparConvitePendente = () => apagarLocal(CHAVES.convitePendente);
