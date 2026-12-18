// ---------------------------------------------------------------------
// Verificação em duas etapas (app autenticador): regras sem banco.
// A conversa com o Supabase fica em services/doisFatores.js.
//
// É opcional: cada pessoa ativa em Meu perfil, e o app recomenda ativar.
// Para quem ativou, a sessão aberta só com a senha fica no nível "aal1"; ela
// passa a "aal2" depois do código. O banco recusa tudo de quem ativou e
// ainda está em aal1 (supabase/dois-fatores.sql), então o app pede o código
// antes de qualquer página interna.
// ---------------------------------------------------------------------

// A pessoa tem um app autenticador confirmado?
export const temDoisFatores = (usuario) =>
  (usuario?.factors ?? []).some(
    (f) => f.factor_type === "totp" && f.status === "verified",
  );

// Nível da sessão ("aal1" | "aal2"), lido do token de acesso
export function nivelDaSessao(sessao) {
  try {
    const parte = sessao.access_token.split(".")[1];
    const base64 = parte.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
    return json.aal === "aal2" ? "aal2" : "aal1";
  } catch {
    return "aal1";
  }
}

// Falta digitar o código para usar o app?
export const precisaDoCodigo = (sessao) =>
  !!sessao && temDoisFatores(sessao.user) && nivelDaSessao(sessao) !== "aal2";

// "123 456" -> "123456"; null se não tiver 6 dígitos
export function limparCodigo(texto) {
  const digitos = String(texto ?? "").replace(/\s/g, "");
  return /^\d{6}$/.test(digitos) ? digitos : null;
}

// Chave para digitar no app (sem o QR code), em grupos de 4: "ABCD EFGH ..."
export const formatarChave = (chave) =>
  String(chave ?? "").replace(/\s/g, "").replace(/(.{4})/g, "$1 ").trim();

// Mensagem amigável para os erros do Supabase nesta área
export function mensagemErroDoisFatores(err) {
  console.error(err);
  const codigo = err?.code ?? "";
  if (codigo === "codigo_invalido") return "Digite os 6 números do app autenticador.";
  if (codigo === "senha_atual_errada") return "A senha está errada.";
  if (codigo === "mfa_verification_failed" || codigo === "mfa_challenge_expired")
    return "Código errado ou vencido. Espere o próximo código do app e tente de novo.";
  if (codigo === "mfa_totp_enroll_not_enabled" || codigo === "mfa_totp_verify_not_enabled")
    return "A verificação em duas etapas está desligada no servidor. Avise o responsável pelo A Par.";
  if (codigo === "too_many_enrolled_mfa_factors")
    return "Há tentativas de ativação demais pendentes. Saia, entre de novo e tente outra vez.";
  if (codigo === "over_request_rate_limit" || err?.status === 429)
    return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  if (codigo === "insufficient_aal")
    return "Por segurança, saia e entre de novo com o código antes de fazer isso.";
  return "Não foi possível concluir. Confira a internet e tente de novo.";
}

// ---------- Lembrete para ativar ----------
// "Agora não" esconde o lembrete por 30 dias, neste navegador
export const DIAS_DE_PAUSA = 30;
export const chaveDoLembrete = (usuarioId) => `lembrete_2fa:${usuarioId}`;

export const fimDaPausa = (agora = new Date()) =>
  new Date(agora.getTime() + DIAS_DE_PAUSA * 24 * 60 * 60 * 1000).toISOString();

// Mostra o lembrete? Só para quem não ativou e não está na pausa
export function mostrarLembrete(usuario, pausaAte, agora = new Date()) {
  if (!usuario || temDoisFatores(usuario)) return false;
  const fim = pausaAte ? new Date(pausaAte) : null;
  return !(fim && !Number.isNaN(fim.getTime()) && fim > agora);
}
