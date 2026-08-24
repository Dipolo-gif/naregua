import { copyFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * O GitHub Pages não reescreve rota: qualquer caminho fundo (/b/algum-slug)
 * cai no 404. Servindo o próprio app como 404.html, o roteador assume dali.
 */
function githubPagesFallback() {
  return {
    name: 'gh-pages-fallback',
    closeBundle() {
      const out = resolve(import.meta.dirname, 'dist')
      copyFileSync(resolve(out, 'index.html'), resolve(out, '404.html'))
      writeFileSync(resolve(out, '.nojekyll'), '')
    },
  }
}

export default defineConfig(({ command }) => ({
  // Em produção o site vive em /naregua/. No dev continua na raiz.
  base: command === 'build' ? '/naregua/' : '/',
  plugins: [react(), tailwindcss(), githubPagesFallback()],
  server: { port: 5175 },
}))
