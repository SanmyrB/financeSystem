import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { env } from 'node:process'

// Versão do app nos erros registrados e no "Relatar um problema": o commit
// publicado, que a Vercel informa na hora de montar o site. Fora da Vercel
// (npm run dev, build na máquina) fica "local".
const versao =
  env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || (env.VERCEL ? 'vercel' : 'local')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_VERSAO': JSON.stringify(versao),
  },
  // Testes automáticos (npm test): ficam na pasta testes/ ao lado do código
  // testado (ex.: src/utils/testes/datas.test.js), em *.test.js
  test: {
    include: ['src/**/*.test.{js,jsx}'],
    environment: 'node',
  },
})
