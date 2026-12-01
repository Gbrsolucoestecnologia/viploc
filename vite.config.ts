import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Endereço base: "/" no domínio próprio (Vercel) e "/viploc/" no GitHub Pages.
const base = process.env.BASE_PATH || '/'

// Quando o site roda num subcaminho, prefixa os caminhos fixos de arquivos
// públicos ("/img/…", "/video/…") e os links simples (href="/…") do código.
// As rotas do React Router usam o "basename" e não precisam disso.
function caminhosComBase(): Plugin {
  return {
    name: 'viploc-caminhos-com-base',
    enforce: 'pre',
    transform(code, id) {
      if (base === '/' || !/\/src\/.*\.(t|j)sx?$/.test(id)) return null
      // Base relativa ("./", usada no artefato): as rotas do painel viram "#/admin…".
      const rota = base === './' ? (q: string, resto: string) => (resto.startsWith('admin') ? `${q}#/${resto}` : `${q}./${resto}`) : (q: string, resto: string) => `${q}${base}${resto}`
      const novo = code
        .replace(/(["'`])\/(img|video)\//g, `$1${base}$2/`)
        .replace(/href=(["'])\/(?!\/)([^"']*)/g, (_m, q: string, resto: string) => `href=${rota(q, resto)}`)
        .replace(/href=\{`\/(?!\/)/g, `href={\`${base}`)
      return novo === code ? null : { code: novo, map: null }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [caminhosComBase(), react(), tailwindcss()],
})
