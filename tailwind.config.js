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
      // Gravura (dez/2026): cantos menores (etiqueta 6, campo e botão 8,
      // cartão 10, janela 14) e linha fina no lugar de sombra cinza. As
      // classes continuam as mesmas (rounded-xl, shadow-lg...), só o valor
      // mudou.
      borderRadius: {
        xl: "10px",
        "2xl": "14px",
      },
      boxShadow: {
        // botões de alternar e etiquetas marcadas: só um apoio, em marrom
        sm: "0 1px 2px rgb(58 35 24 / 0.10)",
        DEFAULT: "0 1px 2px rgb(58 35 24 / 0.12)",
        // o que flutua (janelas, menus, avisos): linha da borda e uma
        // sombra marrom bem leve embaixo
        md: "0 0 0 1px rgb(var(--cor-borda) / 0.55), 0 8px 20px -12px rgb(58 35 24 / 0.30)",
        lg: "0 0 0 1px rgb(var(--cor-borda) / 0.55), 0 12px 28px -14px rgb(58 35 24 / 0.32)",
        xl: "0 0 0 1px rgb(var(--cor-borda) / 0.55), 0 18px 40px -18px rgb(58 35 24 / 0.35)",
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
