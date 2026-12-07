import { supabase } from "./connectionLogin";

// ---------------------------------------------------------------------
// Espaço em uso: o individual (padrão) ou, no futuro, o da Família.
//
// A segurança do banco deixa cada pessoa ver TODOS os espaços de que é
// membro. Por isso toda leitura e toda gravação dos serviços passa por
// aqui: sem esse filtro, quem estiver no espaço da Família veria os
// lançamentos pessoais e os da Família misturados.
//
// A escolha fica guardada neste navegador, separada por usuário. Se o
// espaço guardado não existir mais (ou a pessoa saiu dele), volta para o
// individual.
// ---------------------------------------------------------------------

const PREFIXO = "espaco_ativo:";
let cache = null; // { usuario, promessa }

async function usuarioAtual() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

function lerGuardado(usuario) {
  try {
    return localStorage.getItem(PREFIXO + usuario);
  } catch {
    return null;
  }
}

async function descobrir(usuario) {
  const guardado = usuario ? lerGuardado(usuario) : null;
  if (guardado) {
    const { data } = await supabase
      .from("espacos")
      .select("id")
      .eq("id", guardado)
      .maybeSingle();
    if (data) return data.id;
  }
  const { data, error } = await supabase.rpc("meu_espaco_individual");
  if (error) throw error;
  if (!data)
    throw new Error("Não encontramos o seu espaço. Saia e entre de novo.");
  return data;
}

// id (uuid) do espaço em uso. Pergunta ao banco uma vez por usuário.
export async function espacoAtivo() {
  const usuario = await usuarioAtual();
  if (cache?.usuario === usuario) return cache.promessa;
  const promessa = descobrir(usuario);
  cache = { usuario, promessa };
  // Se der erro (ex.: sem internet), tenta de novo na próxima chamada
  promessa.catch(() => {
    if (cache?.promessa === promessa) cache = null;
  });
  return promessa;
}

// id do espaço individual (o "Eu"), guardado por usuário
let cacheIndividual = null; // { usuario, promessa }
export async function espacoIndividual() {
  const usuario = await usuarioAtual();
  if (cacheIndividual?.usuario === usuario) return cacheIndividual.promessa;
  const promessa = supabase.rpc("meu_espaco_individual").then(({ data, error }) => {
    if (error) throw error;
    return data;
  });
  cacheIndividual = { usuario, promessa };
  promessa.catch(() => {
    if (cacheIndividual?.promessa === promessa) cacheIndividual = null;
  });
  return promessa;
}

// Troca o espaço em uso (seletor "Eu / Família", que vem na fase 1).
// Quem mostra dados escuta o evento "espaco-ativo" para recarregar.
export async function escolherEspaco(id) {
  const usuario = await usuarioAtual();
  if (!usuario) return;
  try {
    localStorage.setItem(PREFIXO + usuario, id);
  } catch {
    // navegador sem localStorage: vale só até recarregar
  }
  cache = { usuario, promessa: Promise.resolve(id) };
  window.dispatchEvent(new CustomEvent("espaco-ativo", { detail: id }));
}
