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
let cache = null; // { usuario, promessa, resolvido? }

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

function espacoDe(usuario) {
  if (cache?.usuario === usuario) return cache.promessa;
  const promessa = descobrir(usuario);
  const atual = { usuario, promessa };
  cache = atual;
  promessa.then(
    (id) => {
      atual.resolvido = id;
    },
    // Se der erro (ex.: sem internet), tenta de novo na próxima chamada
    () => {
      if (cache === atual) cache = null;
    },
  );
  return promessa;
}

// id (uuid) do espaço em uso. Pergunta ao banco uma vez por usuário.
export async function espacoAtivo() {
  return espacoDe(await usuarioAtual());
}

// Usuário e espaço em uso, juntos: são a chave do cache das leituras
// (services/cache.js), para nada de um aparecer no outro
export async function escopoAtivo() {
  const usuario = await usuarioAtual();
  return { usuario, espaco: await espacoDe(usuario) };
}

// O mesmo, sem esperar: só se o espaço já é conhecido (senão, null). Serve
// para a página mostrar na hora o que já está no cache.
export function escopoAgora() {
  return cache?.resolvido
    ? { usuario: cache.usuario, espaco: cache.resolvido }
    : null;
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
  cache = { usuario, promessa: Promise.resolve(id), resolvido: id };
  window.dispatchEvent(new CustomEvent("espaco-ativo", { detail: id }));
}
