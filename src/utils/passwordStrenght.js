export function avaliarSenha(senha) {
  const regras = {
    tamanho: senha.length >= 12,
    minuscula: /[a-z]/.test(senha),
    maiuscula: /[A-Z]/.test(senha),
    numero: /\d/.test(senha),
    simbolo: /[^A-Za-z0-9]/.test(senha),
  };
  const pontos = Object.values(regras).filter(Boolean).length;
  return { regras, pontos, forte: pontos === 5 };
}
