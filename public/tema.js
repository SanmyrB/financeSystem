// Aplica o tema antes de a página aparecer (sem piscar branco).
// Cópia da regra de src/utils/tema.js ("claro" | "escuro" | "sistema") e
// da chave CHAVES.tema de src/utils/armazenamento.js: mudou lá, mude aqui.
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
