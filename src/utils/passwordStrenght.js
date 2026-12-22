// Senha forte: o que o cadastro, a troca de senha e a nova senha pedem
export const TAMANHO_DA_SENHA = 12;

// A regra em texto, para as telas ("Use ..." ou "A nova senha precisa de ...")
export const REGRA_DA_SENHA = `${TAMANHO_DA_SENHA}+ caracteres, maiúscula, minúscula, número e símbolo, sem ç nem acento`;

// Símbolo, como o servidor (Supabase Auth) conta: os sinais do teclado
// americano (! @ # $ % & * ? - ...), sem o espaço
const SIMBOLO = /[!-/:-@[-`{-~]/;
// ç, letra com acento e o resto fora do teclado americano (o espaço vale)
const FORA_DO_TECLADO = /[^ -~]/;

export function avaliarSenha(senha) {
  const regras = {
    tamanho: senha.length >= TAMANHO_DA_SENHA,
    minuscula: /[a-z]/.test(senha),
    maiuscula: /[A-Z]/.test(senha),
    numero: /\d/.test(senha),
    simbolo: SIMBOLO.test(senha),
    semAcento: !FORA_DO_TECLADO.test(senha),
  };
  return { regras, forte: Object.values(regras).every(Boolean) };
}
