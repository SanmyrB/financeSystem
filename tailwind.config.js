/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        celeste: "#A9C8E0",
        grafite: "#2B3138",
        nevoa: "#F2F4F6",
        ardosia: "#5B7690",
        latte: "#E7D9C7",
        salvia: "#C7D5C1",
        // apoio: não estão na paleta, mas a interface precisa
        superficie: "#FAFBFC",
        borda: "#C3CBD3",
        muda: "#6B757F",
        erro: { DEFAULT: "#B5473F", fundo: "#F6E3E1" },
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
