import { ChevronsLeft, ChevronsRight, LogOut, Menu, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { PERFIS } from '../lib/tipos'
import { BuscaGlobal } from './Busca'
import { MENU } from './menu'
import { Dicas } from './Dicas'
import { Notificacoes } from './Notificacoes'
import { Tutorial } from '../ui/Tutorial'
import { BotaoTema } from '../ui/BotaoTema'

export function Shell() {
  const { perfil, pode, sair } = useAuth()
  const [recolhida, setRecolhida] = useState(() => localStorage.getItem('viploc-sidebar') === '1')
  const [menuMovel, setMenuMovel] = useState(false)
  const [busca, setBusca] = useState(false)
  const local = useLocation()
  const itens = MENU.filter((m) => pode(m.modulo))

  useEffect(() => setMenuMovel(false), [local.pathname])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setBusca(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const link = (m: (typeof MENU)[number], compacto: boolean) => (
    <NavLink
      key={m.rota}
      to={m.rota}
      end={m.rota === '/admin'}
      data-tour={`menu-${m.modulo}`}
      title={compacto ? m.rotulo : undefined}
      className={({ isActive }) =>
        `flex min-h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition ${
          isActive ? 'bg-ouro/12 text-ouro-claro ring-1 ring-ouro/25' : 'text-cinza hover:bg-white/[0.04] hover:text-branco'
        } ${compacto ? 'justify-center px-0' : ''}`
      }
    >
      <m.icone size={19} className="shrink-0" />
      {!compacto && <span className="truncate">{m.rotulo}</span>}
    </NavLink>
  )

  const principais = itens.slice(0, 4)

  return (
    <div className="min-h-dvh bg-fundo">
      {/* Sidebar (desktop) */}
      <aside className={`tema-escuro nao-imprimir fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-borda bg-painel transition-[width] lg:flex ${recolhida ? 'w-[76px]' : 'w-[248px]'}`}>
        <div className={`flex h-[68px] items-center border-b border-borda ${recolhida ? 'justify-center' : 'px-5'}`}>
          <img src={recolhida ? '/img/emblema.webp' : '/img/logo-viploc-600.webp'} alt="VIP LOC" className={recolhida ? 'h-9 w-auto' : 'h-9 w-auto'} />
        </div>
        <nav aria-label="Menu do painel" data-tour="menu" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {itens.map((m) => link(m, recolhida))}
        </nav>
        <button
          type="button"
          onClick={() => {
            setRecolhida((r) => !r)
            localStorage.setItem('viploc-sidebar', recolhida ? '0' : '1')
          }}
          className="flex min-h-12 items-center justify-center gap-2 border-t border-borda text-[13px] text-cinza-2 hover:text-branco"
          aria-label={recolhida ? 'Expandir menu' : 'Recolher menu'}
        >
          {recolhida ? <ChevronsRight size={18} /> : (<><ChevronsLeft size={18} /> Recolher</>)}
        </button>
      </aside>

      <div className={`transition-[padding] ${recolhida ? 'lg:pl-[76px]' : 'lg:pl-[248px]'}`}>
        {/* Topo */}
        <header className="nao-imprimir sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-borda bg-fundo/90 px-4 backdrop-blur sm:px-6">
          <button type="button" className="flex size-11 items-center justify-center rounded-xl text-cinza hover:bg-white/5 lg:hidden" aria-label="Abrir menu" onClick={() => setMenuMovel(true)}>
            <Menu size={21} />
          </button>
          <img src="/img/emblema.webp" alt="" className="h-8 w-auto lg:hidden" />
          <button
            type="button"
            onClick={() => setBusca(true)}
            data-tour="busca"
            className="ml-auto flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-borda-2 bg-painel px-3 text-left text-[14px] text-cinza-2 hover:border-ouro/50 sm:max-w-md lg:ml-0"
          >
            <Search size={17} />
            <span className="truncate"><span className="sm:hidden">Buscar…</span><span className="hidden sm:inline">Buscar placa, nome, CPF, contrato…</span></span>
            <kbd className="ml-auto hidden rounded border border-borda-2 px-1.5 text-[11px] sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <BotaoTema />
            <Dicas />
            <Notificacoes />
            <div className="hidden text-right sm:block">
              <p className="text-[14px] leading-tight font-semibold">{perfil?.nome}</p>
              <p className="text-[12px] leading-tight text-cinza-2">{PERFIS[perfil?.perfil ?? ''] ?? ''}</p>
            </div>
            <button type="button" onClick={() => sair()} aria-label="Sair" title="Sair" data-tour="sair" className="flex size-11 items-center justify-center rounded-xl text-cinza hover:bg-white/5 hover:text-erro">
              <LogOut size={19} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 pt-6 pb-28 sm:px-6 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Menu inferior (celular) */}
      <nav aria-label="Atalhos" data-tour="menu" className="nao-imprimir fixed inset-x-0 bottom-0 z-40 grid border-t border-borda bg-painel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" style={{ gridTemplateColumns: `repeat(${principais.length + 1}, 1fr)` }}>
        {principais.map((m) => (
          <NavLink key={m.rota} to={m.rota} end={m.rota === '/admin'} className={({ isActive }) => `flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-ouro' : 'text-cinza-2'}`}>
            <m.icone size={20} />
            {m.curto}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMenuMovel(true)} className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-cinza-2">
          <Menu size={20} /> Mais
        </button>
      </nav>

      {/* Menu completo (celular) */}
      {menuMovel && (
        <div className="fixed inset-0 z-50 bg-black/70 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setMenuMovel(false)}>
          <div className="tema-escuro flex h-full w-[min(86vw,320px)] flex-col border-r border-borda bg-painel">
            <div className="flex h-[68px] items-center justify-between border-b border-borda px-4">
              <img src="/img/logo-viploc-600.webp" alt="VIP LOC" className="h-9 w-auto" />
              <button type="button" onClick={() => setMenuMovel(false)} aria-label="Fechar menu" className="flex size-11 items-center justify-center rounded-xl text-cinza">
                <X size={21} />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">{itens.map((m) => link(m, false))}</nav>
            <div className="border-t border-borda px-4 pt-4"><BotaoTema completo /></div>
            <div className="p-4 text-[13px] text-cinza-2">
              {perfil?.nome} · {PERFIS[perfil?.perfil ?? '']}
            </div>
          </div>
        </div>
      )}

      <BuscaGlobal aberta={busca} onFechar={() => setBusca(false)} />
      <Tutorial />
    </div>
  )
}
