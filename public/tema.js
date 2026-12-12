// Aplica o tema antes de a página aparecer (sem piscar branco).
// Mesma regra de src/utils/tema.js: "claro" | "escuro" | "sistema".
// Fica num arquivo, e não escrito dentro do index.html, porque a
// Content-Security-Policy (vercel.json) só deixa rodar scripts que vêm de
// arquivos do próprio site: um script injetado na página não roda.
(function () {
  try {
    var tema = localStorage.getItem("tema");
    var escuro =
      tema === "escuro" ||
      (tema !== "claro" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (escuro) document.documentElement.classList.add("dark");
  } catch {
    /* sem armazenamento: fica no claro */
  }
})();
