// ---------------------------------------------------------------------
// Tema claro/escuro
// A escolha fica no navegador (cada aparelho tem a sua):
//   "sistema" = igual ao navegador/sistema (padrão) | "claro" | "escuro"
// O tema escuro liga a classe "dark" no <html>; as cores mudam pelas
// variáveis de src/theme/tailwind.css.
// O public/tema.js (chamado no index.html) aplica o tema antes de a página
// aparecer (sem piscar branco); a mesma regra está lá, em versão curta.
// ---------------------------------------------------------------------

const CHAVE = "tema";
export const TEMAS = [
  { valor: "sistema", rotulo: "Igual ao navegador" },
  { valor: "claro", rotulo: "Claro" },
  { valor: "escuro", rotulo: "Escuro" },
];

const consulta = () =>
  typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

export function lerTema() {
  try {
    const salvo = localStorage.getItem(CHAVE);
    return TEMAS.some((t) => t.valor === salvo) ? salvo : "sistema";
  } catch {
    return "sistema";
  }
}

// O tema escolhido resulta em escuro agora?
export const ehEscuro = (tema) =>
  tema === "escuro" || (tema === "sistema" && !!consulta()?.matches);

export function aplicarTema(tema = lerTema()) {
  document.documentElement.classList.toggle("dark", ehEscuro(tema));
}

export function salvarTema(tema) {
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
    // navegador sem armazenamento: vale só até recarregar
  }
  aplicarTema(tema);
}

// Em "Igual ao navegador", acompanha a troca do sistema na hora
// (ex.: o computador escurece sozinho à noite). Devolve o "desligar".
export function acompanharSistema() {
  const c = consulta();
  if (!c) return () => {};
  const mudou = () => lerTema() === "sistema" && aplicarTema("sistema");
  c.addEventListener("change", mudou);
  return () => c.removeEventListener("change", mudou);
}
