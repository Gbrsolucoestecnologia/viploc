import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { aplicarCache } from './lib/conteudo'

// A área administrativa é carregada só quando alguém entra em /admin,
// para não pesar no site público.
const AdminApp = lazy(() => import('./admin/AdminApp.tsx'))

// Conteúdo do painel já visto antes: aplica já, sem esperar a rede.
// No GitHub Pages o site roda em /viploc/; no domínio próprio, em /.
// Com base relativa ("./", ex.: artefato do claude.ai) as rotas usam "#/admin".
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')
const HASH = import.meta.env.BASE_URL === './'
const Roteador = HASH ? HashRouter : BrowserRouter
if (!location.pathname.startsWith(`${BASE}/admin`) && !location.hash.startsWith('#/admin')) aplicarCache()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Roteador basename={HASH ? undefined : BASE || undefined}>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#080808' }} />}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route path="*" element={<App />} />
      </Routes>
    </Roteador>
  </StrictMode>,
)
