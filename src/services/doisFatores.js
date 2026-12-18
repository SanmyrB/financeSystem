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

// Confere a senha entrando de novo com ela, como em trocar a senha e apagar
// a conta (services/perfil.js). Assim, quem só tem a sessão aberta, num
// computador em que a pessoa esqueceu de sair, não liga a verificação com o
// celular dele (e tranca o dono fora) nem a desliga.
async function conferirSenha(email, senha) {
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });
  if (!error) return;
  // Muitas tentativas: mostra a mensagem de esperar, não a de senha errada
  if (error.status === 429) throw error;
  throw erro("senha_atual_errada");
}

// Passo 1 da ativação: confere a senha, cria o app autenticador (ainda não
// confirmado) e devolve o QR code. Antes, apaga tentativas que ficaram pela
// metade.
export async function iniciarAtivacao(email, senha) {
  await conferirSenha(email, senha);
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

// Desativa: pede a senha e o código de novo e remove os apps autenticadores.
// O login de conferência nasce em aal1, e o código o leva de volta a aal2
// (o Supabase só remove o app autenticador em aal2). comConfirmacao segura a
// tela de digitar o código enquanto isso.
export function desativar(email, senha, texto) {
  exigirCodigo(texto); // código mal digitado: nem entra de novo
  return comConfirmacao(async () => {
    await conferirSenha(email, senha);
    await verificarCodigo(texto);
    const { confirmados } = await fatores();
    for (const f of confirmados) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
      if (error) throw error;
    }
    // Atualiza a sessão guardada, que ainda listava o app autenticador
    await supabase.auth.refreshSession();
  });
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
