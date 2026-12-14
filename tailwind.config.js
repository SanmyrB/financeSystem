/** @type {import('tailwindcss').Config} */

// As cores vêm de variáveis CSS (src/theme/tailwind.css): cada uma tem um
// valor no tema claro e outro no escuro. "bg-ardosia/40" continua valendo.
const cor = (nome) => `rgb(var(--cor-${nome}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  // Tema escuro quando o <html> tem a classe "dark" (ver src/utils/tema.js)
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        celeste: cor("celeste"),
        grafite: cor("grafite"),
        nevoa: cor("nevoa"),
        ardosia: { DEFAULT: cor("ardosia"), forte: cor("ardosia-forte") },
        latte: { DEFAULT: cor("latte"), forte: cor("latte-forte") },
        salvia: cor("salvia"),
        // apoio: não estão na paleta, mas a interface precisa
        cartao: cor("cartao"), // fundo dos cartões (branco no claro)
        superficie: cor("superficie"),
        borda: cor("borda"),
        muda: cor("muda"),
        erro: { DEFAULT: cor("erro"), fundo: cor("erro-fundo") },
        secundaria: cor("secundaria"),
        // dinheiro que entra e que sai, e o aviso de perto do limite
        entrada: cor("entrada"),
        saida: cor("saida"),
        alerta: cor("alerta"),
      },
      fontFamily: {
        titulo: ['"Bricolage Grotesque"', "system-ui", "sans-serif"],
        sans: ["Figtree", "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
