import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Testes automáticos (npm test): ficam ao lado do arquivo testado, em *.test.js
  test: {
    include: ['src/**/*.test.{js,jsx}'],
    environment: 'node',
  },
})
