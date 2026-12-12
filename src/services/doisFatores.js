import { supabase } from "./connectionLogin";
import { limparCodigo } from "../utils/doisFatores";

// ---------------------------------------------------------------------
// Verificação em duas etapas com app autenticador (TOTP do Supabase).
// As regras e mensagens ficam em utils/doisFatores.js.
// ---------------------------------------------------------------------

function erro(codigo) {
  const e = new Error(codigo);
  e.code = codigo;
  return e;
}

function exigirCodigo(texto) {
  const codigo = limparCodigo(texto);
  if (!codigo) throw erro("codigo_invalido");
  return codigo;
}

// Apps autenticadores da pessoa: { confirmados, pendentes }
async function fatores() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  const totp = (data.all ?? []).filter((f) => f.factor_type === "totp");
  return {
    confirmados: totp.filter((f) => f.status === "verified"),
    pendentes: totp.filter((f) => f.status !== "verified"),
  };
}

// Data em que a verificação foi ativada (null = desativada)
export async function ativadaDesde() {
  const { confirmados } = await fatores();
  return confirmados[0]?.created_at ?? null;
}

// Passo 1 da ativação: cria o app autenticador (ainda não confirmado) e
// devolve o QR code. Antes, apaga tentativas que ficaram pela metade.
export async function iniciarAtivacao() {
  const { pendentes } = await fatores();
  for (const f of pendentes) await supabase.auth.mfa.unenroll({ factorId: f.id });

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `A Par ${new Date().toISOString().slice(0, 10)}`,
    issuer: "A Par",
  });
  if (error) throw error;
  return {
    id: data.id,
    qrCode: data.totp.qr_code,
    chave: data.totp.secret,
    link: data.totp.uri,
  };
}

// Passo 2: confere o primeiro código. O Supabase passa a sessão para aal2
// e desconecta os outros aparelhos.
export async function confirmarAtivacao(factorId, texto) {
  const code = exigirCodigo(texto);
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

// Desistiu no meio: apaga o app autenticador não confirmado
export async function cancelarAtivacao(factorId) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw error;
}

// Confere o código e passa a sessão para aal2 (login e confirmações)
export async function verificarCodigo(texto) {
  const code = exigirCodigo(texto);
  const { confirmados } = await fatores();
  if (!confirmados.length) throw erro("mfa_factor_not_found");
  let ultimoErro = null;
  // Em geral é um só; se houver mais de um, vale o código de qualquer um
  for (const f of confirmados) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code });
    if (!error) return;
    ultimoErro = error;
  }
  throw ultimoErro;
}

// Desativa: pede o código de novo e remove os apps autenticadores
export async function desativar(texto) {
  await verificarCodigo(texto);
  const { confirmados } = await fatores();
  for (const f of confirmados) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error) throw error;
  }
  // Atualiza a sessão guardada, que ainda listava o app autenticador
  await supabase.auth.refreshSession();
}

// ---------------------------------------------------------------------
// Confirmação de identidade (trocar senha, apagar conta)
// Elas entram de novo com a senha, e esse login novo nasce em aal1 até o
// código ser conferido. Enquanto isso acontece, o App não troca a tela pela
// de digitar o código: a janela de Meu perfil continua aberta.
// ---------------------------------------------------------------------
let confirmando = false;
const ouvintes = new Set();
const avisar = () => ouvintes.forEach((f) => f());

export const estaConfirmando = () => confirmando;
export function assinarConfirmacao(ouvinte) {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export async function comConfirmacao(acao) {
  confirmando = true;
  avisar();
  try {
    return await acao();
  } finally {
    confirmando = false;
    avisar();
  }
}
