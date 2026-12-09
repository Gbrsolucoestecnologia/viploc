import { Luzinhas, NATAL } from './Natal'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAcoes } from './acoes'

const links = [
  { href: '#inicio', label: 'Início' },
  { href: '#motos', label: 'Nossas Motos' },
  { href: '#planos', label: 'Planos' },
  { href: '#como-funciona', label: 'Como Funciona' },
  { href: '#olx', label: 'OLX' },
  { href: '#localizacao', label: 'Localização' },
]

// Cabeçalho transparente sobre o banner; ganha fundo escuro ao rolar.
export function Header() {
  const { alugar } = useAcoes()
  const [aberto, setAberto] = useState(false)
  const [rolou, setRolou] = useState(false)

  useEffect(() => {
    const onScroll = () => setRolou(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = aberto ? 'hidden' : ''
  }, [aberto])

  const solido = rolou || aberto

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300 ${
        solido ? 'border-b border-line bg-ink/85 backdrop-blur-xl' : 'border-b border-transparent bg-transparent'
      }`}
    >
      <nav aria-label="Principal" className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
        <a href="#inicio" onClick={() => setAberto(false)} className="flex min-h-11 shrink-0 items-center" aria-label="VIPLOC Motos — início">
          <img src="/img/logo-viploc-600.webp" alt="VIPLOC — Locação de Motos" width={600} height={193} className="h-10 w-auto sm:h-11" />
        </a>

        <div className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-4 py-2 text-[14px] font-bold text-gold transition hover:bg-gold/10 hover:text-gold-light"
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => alugar()} className="btn hidden min-h-11 border-2 border-gold px-5 text-[13px] text-gold hover:bg-gold/12 hover:text-gold-light sm:inline-flex">
            Alugar agora
          </button>
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-mobile"
            aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
            className="flex size-11 items-center justify-center rounded-full border border-gold/50 bg-ink/40 text-gold backdrop-blur lg:hidden"
          >
            {aberto ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </nav>
      {NATAL && <Luzinhas />}

      <AnimatePresence>
        {aberto && (
          <motion.div
            id="menu-mobile"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'calc(100dvh - 72px)' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
            className="overflow-hidden bg-ink lg:hidden"
          >
            <motion.ul
              className="flex flex-col px-4 pt-4 pb-8"
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.08 } } }}
            >
              {links.map((l) => (
                <motion.li key={l.href} variants={{ hidden: { opacity: 0, x: -14 }, show: { opacity: 1, x: 0 } }}>
                  <a href={l.href} onClick={() => setAberto(false)} className="display flex min-h-14 items-center border-b border-line text-[22px] text-gold">
                    {l.label}
                  </a>
                </motion.li>
              ))}
              <motion.li variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }} className="pt-6">
                <button
                  type="button"
                  onClick={() => {
                    setAberto(false)
                    alugar()
                  }}
                  className="btn w-full border-2 border-gold text-gold hover:bg-gold/12"
                >
                  Alugar agora
                </button>
              </motion.li>
            </motion.ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
