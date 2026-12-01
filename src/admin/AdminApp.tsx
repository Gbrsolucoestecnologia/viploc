import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './admin.css'
import { Shell } from './layout/Shell'
import { AuthProvider, useAuth, type Modulo } from './lib/auth'
import { supabaseConfigurado } from './lib/supabase'
import { Carregando, EmBreve, ProvedoresUI } from './ui/base'
import { Login, RedefinirSenha } from './pages/Login'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Clientes = lazy(() => import('./pages/Clientes'))
const ClienteFicha = lazy(() => import('./pages/ClienteFicha'))
const Frota = lazy(() => import('./pages/Frota'))
const MotoFicha = lazy(() => import('./pages/MotoFicha'))
const Contratos = lazy(() => import('./pages/Contratos'))
const ContratoNovo = lazy(() => import('./pages/ContratoNovo'))
const ContratoDetalhe = lazy(() => import('./pages/ContratoDetalhe'))
const Financeiro = lazy(() => import('./pages/Financeiro'))
const Site = lazy(() => import('./pages/Site'))
const Configuracoes = lazy(() => import('./pages/Configuracoes'))

// Fontes do painel (Montserrat e Inter) e "noindex": só carregam em /admin.
function useCabecalhoAdmin() {
  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@600;700;800&display=swap'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.append(link, robots)
    const tituloAntes = document.title
    document.title = 'VIP LOC · Painel'
    return () => {
      link.remove()
      robots.remove()
      document.title = tituloAntes
    }
  }, [])
}

function Protegida({ modulo, children }: { modulo?: Modulo; children: ReactNode }) {
  const { carregando, perfil, pode } = useAuth()
  const local = useLocation()
  if (carregando) return <div className="min-h-dvh bg-fundo"><Carregando /></div>
  if (!perfil) return <Navigate to="/admin/login" replace state={{ de: local.pathname }} />
  if (modulo && !pode(modulo)) {
    return (
      <div className="cartao p-8">
        <h1 className="font-titulo text-lg font-bold">Sem acesso</h1>
        <p className="mt-2 text-[14px] text-cinza">Seu perfil não tem permissão para este módulo. Fale com um administrador.</p>
      </div>
    )
  }
  return <>{children}</>
}

function SemConfiguracao() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-fundo p-6 text-branco">
      <div className="cartao max-w-lg p-8">
        <h1 className="font-titulo text-xl font-bold">Painel ainda não conectado</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-cinza">
          Defina <code className="text-ouro-claro">VITE_SUPABASE_URL</code> e <code className="text-ouro-claro">VITE_SUPABASE_ANON_KEY</code> nas
          variáveis de ambiente (arquivo <code>.env</code> ou na Vercel) e publique de novo. O passo a passo está no README.
        </p>
      </div>
    </div>
  )
}

const pagina = (modulo: Modulo, el: ReactNode) => (
  <Protegida modulo={modulo}>
    <Suspense fallback={<Carregando />}>{el}</Suspense>
  </Protegida>
)

export default function AdminApp() {
  useCabecalhoAdmin()
  if (!supabaseConfigurado) return <SemConfiguracao />
  return (
    <AuthProvider>
      <ProvedoresUI>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route path="redefinir-senha" element={<RedefinirSenha />} />
          <Route element={<Protegida><Shell /></Protegida>}>
            <Route index element={pagina('dashboard', <Dashboard />)} />
            <Route path="clientes" element={pagina('clientes', <Clientes />)} />
            <Route path="clientes/:id" element={pagina('clientes', <ClienteFicha />)} />
            <Route path="frota" element={pagina('frota', <Frota />)} />
            <Route path="frota/:id" element={pagina('frota', <MotoFicha />)} />
            <Route path="contratos" element={pagina('contratos', <Contratos />)} />
            <Route path="contratos/novo" element={pagina('contratos', <ContratoNovo />)} />
            <Route path="contratos/:id" element={pagina('contratos', <ContratoDetalhe />)} />
            <Route path="financeiro" element={pagina('financeiro', <Financeiro />)} />
            <Route path="site" element={pagina('site', <Site />)} />
            <Route path="configuracoes" element={pagina('configuracoes', <Configuracoes />)} />
            <Route
              path="manutencao"
              element={pagina('manutencao', <EmBreve titulo="Revisões & Manutenção" itens={['Plano de manutenção preventiva por modelo (km e tempo)', 'Alertas de revisão próxima', 'Ordens de serviço com peças, mão de obra e fotos', 'Moto em manutenção automática ao abrir a OS', 'Custo lançado em contas a pagar e na rentabilidade', 'Indicadores de custo por moto e por km']} />)}
            />
            <Route
              path="garantias"
              element={pagina('garantias', <EmBreve titulo="Garantias" itens={['Garantias recebidas de fornecedores (nota fiscal, prazo em dias/km)', 'Garantias concedidas nas motos vendidas, com termo em PDF', 'Botão "Acionar garantia" com resultado', 'Alertas de garantias perto de vencer']} />)}
            />
            <Route
              path="patrimonio"
              element={pagina('patrimonio', <EmBreve titulo="Patrimônio" itens={['Capacetes, baús, rastreadores, ferramentas e móveis', 'Número de patrimônio e etiqueta com QR Code', 'Vínculo com contrato e conferência na devolução', 'Depreciação linear e valor atual', 'Movimentações com histórico']} />)}
            />
            <Route
              path="relatorios"
              element={pagina('relatorios', <EmBreve titulo="Relatórios" itens={['Faturamento recebido × previsto', 'Inadimplência e aging por cliente', 'Ocupação e rentabilidade por moto', 'Custos de manutenção', 'Contratos e clientes', 'DRE simplificada', 'PDF mensal automático por e-mail']} />)}
            />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </ProvedoresUI>
    </AuthProvider>
  )
}
