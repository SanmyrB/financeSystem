// Validações e mensagens de Meu perfil (a janela só exibe)
import { avaliarSenha } from "./passwordStrenght";
import { mensagemErroDoisFatores } from "./doisFatores";
import { mensagemDoErro, semInternet } from "./erros";

export const emailValido = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());

// Texto do erro, ou "" se dá para trocar a senha
export function validarTrocaSenha({ atual, nova, confirmar }) {
  if (!atual) return "Informe a senha atual.";
  if (!avaliarSenha(nova).forte)
    return "A nova senha precisa de 12+ caracteres, maiúscula, minúscula, número e símbolo.";
  if (nova !== confirmar) return "As senhas não coincidem.";
  if (nova === atual) return "A nova senha precisa ser diferente da atual.";
  return "";
}

// Senha recusada pelo servidor (Supabase Auth). reasons diz qual regra
// falhou: "characters" (falta um tipo de caractere), "length" (curta) ou
// "pwned" (apareceu em vazamentos). Na regra de caracteres, o Supabase só
// conta como símbolo os sinais do teclado americano: acento, ç e espaço
// não contam, embora o medidor do app (passwordStrenght.js) os aceite.
export function mensagemSenhaFraca(motivos = []) {
  if (motivos.includes("pwned"))
    return "Essa senha já apareceu em vazamentos de dados na internet. Escolha outra.";
  if (motivos.includes("characters"))
    return "O servidor não aceitou essa senha: ela precisa de pelo menos um símbolo como ! @ # $ % & * ? ou -. Letras com acento, ç e espaço não contam como símbolo.";
  if (motivos.includes("length"))
    return "Essa senha é curta demais para o servidor. Use uma mais longa.";
  return "Essa senha é fraca demais.";
}

// Mensagem amigável para erros do login (Supabase Auth)
// padrao: o texto quando o erro não é nenhum dos conhecidos
// padrao: o texto de quem não está salvando (carregar, criar a conta...);
// sem ele, vale a mensagem geral de utils/erros.js
export function mensagemErroPerfil(err, padrao) {
  console.error(err);
  const codigo = err?.code ?? "";
  const texto = String(err?.message ?? "");
  // senha_atual_errada: conferida no navegador; current_password_*: no servidor
  if (codigo === "senha_atual_errada" || codigo.startsWith("current_password"))
    return "A senha atual está errada.";
  if (codigo === "same_password")
    return "A nova senha precisa ser diferente da atual.";
  if (codigo === "weak_password") return mensagemSenhaFraca(err?.reasons);
  if (codigo === "email_exists" || texto.includes("already been registered"))
    return "Esse e-mail já está em uso em outra conta.";
  if (codigo === "email_address_invalid") return "Esse e-mail não é válido.";
  if (
    codigo === "over_email_send_rate_limit" ||
    codigo === "over_request_rate_limit"
  )
    return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
  if (codigo === "reauthentication_needed")
    return "Por segurança, saia e entre de novo antes de trocar a senha.";
  // Código do app autenticador (verificação em duas etapas)
  if (codigo === "codigo_invalido" || codigo.startsWith("mfa_") || codigo === "insufficient_aal")
    return mensagemErroDoisFatores(err);
  if (err?.hint === "dois_fatores") return "Confirme o código do app autenticador.";
  // Regras das funções do banco (ex.: apagar_minha_conta) já vêm em português
  if (codigo === "P0001" && texto) return texto;
  // Função ainda não criada no banco (SQL não rodado)
  if (codigo === "PGRST202")
    return "Isso ainda não está disponível. Tente de novo mais tarde.";
  if (semInternet(err))
    return "Sem conexão com a internet: confira a rede e tente de novo.";
  return padrao ?? mensagemDoErro(err);
}
