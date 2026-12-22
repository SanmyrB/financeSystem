import { supabase } from "./connectionLogin";

// ---------------------------------------------------------------------
// Quem está na conta neste navegador. Um ouvinte só do Supabase Auth: o
// cache das leituras (services/cache.js) e o espaço em uso
// (services/espacoAtivo.js) perguntam aqui.
// ---------------------------------------------------------------------

let atual = null;
const ouvintes = new Set();

supabase.auth.onAuthStateChange((evento, sessao) => {
  const usuario = sessao?.user?.id ?? null;
  const anterior = atual;
  atual = usuario;
  for (const ouvir of ouvintes) ouvir(evento, usuario, anterior);
});

// A sessão guardada neste navegador, ou null. Vale também antes do primeiro
// aviso do Supabase, logo ao abrir o app, e espera o cliente terminar de ler
// um link de e-mail (pages/newPassword.jsx).
export async function sessaoAtual() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

// id de quem está na conta, ou null
export async function usuarioAtual() {
  return (await sessaoAtual())?.user?.id ?? null;
}

// O mesmo, sem esperar: o último usuário que o Supabase avisou (null antes
// do primeiro aviso)
export const usuarioDaSessao = () => atual;

// ouvir(evento, usuario, anterior) a cada aviso do Supabase (SIGNED_IN,
// SIGNED_OUT, TOKEN_REFRESHED...). Devolve a função que para de ouvir.
export function aoMudarDeSessao(ouvir) {
  ouvintes.add(ouvir);
  return () => ouvintes.delete(ouvir);
}
