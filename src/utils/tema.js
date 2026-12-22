// ---------------------------------------------------------------------
// Tema claro/escuro
// A escolha fica no navegador (cada aparelho tem a sua):
//   "sistema" = igual ao navegador/sistema (padrão) | "claro" | "escuro"
// O tema escuro liga a classe "dark" no <html>; as cores mudam pelas
// variáveis de src/theme/tailwind.css.
// O public/tema.js (chamado no index.html) aplica o tema antes de a página
// aparecer (sem piscar branco); a mesma regra e a mesma chave estão lá, em
// versão curta. É uma cópia de propósito: a CSP só roda arquivo do site, e
// ele roda antes do app, sem os imports. Mudou a regra aqui, mude lá.
// ---------------------------------------------------------------------
import { CHAVES, gravarLocal, lerLocal } from "./armazenamento";

export const TEMAS = [
  { valor: "sistema", rotulo: "Navegador", dica: "Igual ao navegador" },
  { valor: "claro", rotulo: "Claro", dica: "Claro" },
  { valor: "escuro", rotulo: "Escuro", dica: "Escuro" },
];

const consulta = () =>
  typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

export function lerTema() {
  const salvo = lerLocal(CHAVES.tema);
  return TEMAS.some((t) => t.valor === salvo) ? salvo : "sistema";
}

// O tema escolhido resulta em escuro agora?
export const ehEscuro = (tema) =>
  tema === "escuro" || (tema === "sistema" && !!consulta()?.matches);

export function aplicarTema(tema = lerTema()) {
  document.documentElement.classList.toggle("dark", ehEscuro(tema));
}

export function salvarTema(tema) {
  gravarLocal(CHAVES.tema, tema);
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
