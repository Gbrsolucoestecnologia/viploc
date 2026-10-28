import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'

const links = [
  { href: '#a-loja', label: 'A loja' },
  { href: '#frota', label: 'Frota' },
  { href: '#planos', label: 'Planos' },
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#orcamento', label: 'Orçamento' },
  { href: '#localizacao', label: 'Localização' },
]

export function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
  }, [open])

  return (
    <header
      className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors duration-300 ${
        scrolled ? 'border-line bg-ink/85' : 'border-transparent bg-ink/60'
      }`}
    >
      <nav aria-label="Principal" className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
        <a href="#topo" className="shrink-0" onClick={() => setOpen(false)}>
          <img src="/img/logo-480.webp" alt="VIP Loc — Locação de motos" width={480} height={159} className="h-11 w-auto mix-blend-lighten sm:h-13" />
        </a>

        <div className="hidden items-center gap-7 text-[15px] font-semibold lg:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="group relative py-1.5 text-text-2 transition hover:text-text">
              {l.label}
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left scale-x-0 bg-gold transition-transform duration-300 group-hover:scale-x-100" />
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <a
            href="#orcamento"
            className="hidden min-h-11 items-center rounded-full bg-gold px-5 text-[15px] font-bold whitespace-nowrap text-ink transition hover:bg-gold-light sm:inline-flex"
          >
            Solicite seu orçamento
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            className="flex size-11 items-center justify-center rounded-xl border border-line-2 text-text lg:hidden"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="menu-mobile"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'calc(100dvh - 68px)' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
            className="overflow-hidden border-t border-line bg-ink lg:hidden"
          >
            <motion.ul
              className="flex flex-col gap-1 px-4 py-6"
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } } }}
            >
              {links.map((l) => (
                <motion.li key={l.href} variants={{ hidden: { opacity: 0, x: -16 }, show: { opacity: 1, x: 0 } }}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="title-display block border-b border-line py-4 text-2xl"
                  >
                    {l.label}
                  </a>
                </motion.li>
              ))}
              <motion.li variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }} className="pt-6">
                <a href="#orcamento" onClick={() => setOpen(false)} className="btn-gold w-full">
                  Solicite seu orçamento
                </a>
              </motion.li>
            </motion.ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
