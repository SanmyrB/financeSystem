// ---------------------------------------------------------------------
// Mensagens de erro que dizem o que aconteceu e o que fazer, em vez de só
// "Não foi possível salvar. Tente novamente.".
//
// acao: o que a pessoa tentou, no infinitivo ("salvar", "excluir",
// "desativar"...). especificas: { codigo: mensagem } para os casos de cada
// tela (ex.: { 23505: "Já existe um cartão com esse nome." }), que valem
// antes das gerais.
// ---------------------------------------------------------------------

const SEM_REDE = /failed to fetch|networkerror|load failed|network request failed/i;
// Sessão vencida: o app pede para entrar de novo (e o registro de erros,
// utils/registroDeErros.js, não guarda)
export const SESSAO_VENCIDA = /jwt expired|invalid jwt|refresh token|not authenticated/i;

export function semInternet(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return SEM_REDE.test(String(err?.message ?? ""));
}

function sessaoTerminou(err) {
  return (
    err?.status === 401 ||
    err?.code === "PGRST301" ||
    err?.code === "PGRST303" ||
    SESSAO_VENCIDA.test(String(err?.message ?? ""))
  );
}

// Erro que nenhuma regra abaixo reconhece: avisa quem pediu para saber (o
// registro de erros, ligado em main.jsx). O aviso entra por aqui, e não por
// um import do banco, para este arquivo continuar fácil de testar.
let aoErroInesperado = null;
export function quandoErroInesperado(ouvir) {
  aoErroInesperado = ouvir;
}
// As telas montam a mensagem a cada desenho: cada erro avisa uma vez só
const avisados = new WeakSet();
function avisarUmaVez(err, acao) {
  if (err !== null && typeof err === "object") {
    if (avisados.has(err)) return;
    avisados.add(err);
  }
  aoErroInesperado?.(err, acao);
}

// Só monta o texto: quem chama registra o erro no console, uma vez
export function mensagemDoErro(err, acao = "salvar", especificas = {}) {
  const inicio = `Não foi possível ${acao}.`;
  if (err?.code && especificas[err.code]) return especificas[err.code];
  if (semInternet(err))
    return `${inicio} Sem conexão com a internet: confira a rede e tente de novo.`;
  if (sessaoTerminou(err))
    return `${inicio} Sua sessão terminou: saia e entre de novo para continuar.`;
  if (err?.code === "42501")
    return `${inicio} Você não tem permissão para mudar isso neste espaço.`;
  if (err?.code === "23505") return `${inicio} Já existe um item com esse nome.`;
  if (err?.code === "23503")
    return `${inicio} Há lançamentos ligados a este item.`;
  // Mensagem escrita pelo próprio banco (raise exception nas funções)
  if (err?.code === "P0001" && err.message) return err.message;
  try {
    avisarUmaVez(err, acao);
  } catch {
    // o registro nunca atrapalha a mensagem
  }
  return `${inicio} O servidor não respondeu como esperado: tente de novo em alguns instantes e, se continuar, recarregue a página.`;
}
