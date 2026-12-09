import { motion } from 'framer-motion'
import { Gift, Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { config } from '../config'
import { useAcoes } from './acoes'
import { fadeUp, inView, stagger } from './motion'

// Especial de Natal: liga sozinho de 1º de dezembro a 6 de janeiro (horário de
// Fortaleza). Para testar fora da época: ?natal=1 (ou ?natal=0 para desligar).
export function natalAtivo(agora = new Date()) {
  try {
    const q = new URLSearchParams(window.location.search).get('natal')
    if (q === '1') return true
    if (q === '0') return false
  } catch {
    /* sem window */
  }
  const [m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', month: '2-digit', day: '2-digit' })
    .format(agora)
    .split('-')
    .map(Number)
  return m === 12 || (m === 1 && d <= 6)
}
export const NATAL = natalAtivo()

// Neve dourada e branca caindo de leve sobre o site (desliga se o sistema pede menos movimento).
export function Neve() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let w = 0, h = 0, raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const qtd = window.innerWidth < 640 ? 38 : 80
    const flocos = Array.from({ length: qtd }, () => ({
      x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.4, v: 0.25 + Math.random() * 0.7,
      fase: Math.random() * Math.PI * 2, ouro: Math.random() < 0.3, a: 0.35 + Math.random() * 0.5,
    }))
    const medir = () => {
      w = window.innerWidth
      h = window.innerHeight
      cv.width = w * dpr
      cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    medir()
    window.addEventListener('resize', medir)
    let t = 0
    const passo = () => {
      t += 0.01
      ctx.clearRect(0, 0, w, h)
      for (const f of flocos) {
        f.y += (f.v * f.r) / h * 0.9
        if (f.y > 1.02) {
          f.y = -0.02
          f.x = Math.random()
        }
        const x = f.x * w + Math.sin(t * 1.4 + f.fase) * 14
        ctx.beginPath()
        ctx.arc(x, f.y * h, f.r, 0, Math.PI * 2)
        ctx.fillStyle = f.ouro ? `rgba(246,204,92,${f.a})` : `rgba(255,255,255,${f.a})`
        ctx.fill()
      }
      raf = requestAnimationFrame(passo)
    }
    const visivel = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(passo)
    }
    document.addEventListener('visibilitychange', visivel)
    raf = requestAnimationFrame(passo)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', medir)
      document.removeEventListener('visibilitychange', visivel)
    }
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[45] h-full w-full" />
}

// Cordão de luzinhas piscando logo abaixo do topo.
export function Luzinhas() {
  return (
    <div aria-hidden="true" className="vl-luzes">
      {Array.from({ length: 40 }, (_, i) => (
        <span key={i} style={{ animationDelay: `${(i % 5) * 0.35}s` }} />
      ))}
    </div>
  )
}

// Selo do Hero.
export function SeloNatal() {
  return (
    <span className="vl-selo-natal">
      <Sparkles size={15} aria-hidden="true" /> Especial de Natal VIP LOC
    </span>
  )
}

// Seção de boas-festas, antes da frota.
export function EspecialNatal() {
  const { alugar } = useAcoes()
  const ano = new Date().getMonth() === 0 ? new Date().getFullYear() : new Date().getFullYear() + 1
  return (
    <section id="natal" aria-labelledby="natal-titulo" className="vl-natal relative overflow-hidden border-t border-line py-16 lg:py-20">
      <div aria-hidden="true" className="vl-natal-brilho" />
      <motion.div {...inView} variants={stagger(0.05, 0.1)} className="relative mx-auto flex max-w-5xl flex-col items-center gap-5 px-4 text-center sm:px-6">
        <motion.div variants={fadeUp} className="vl-natal-arvore" aria-hidden="true">
          <svg viewBox="0 0 64 80" width="64" height="80">
            <path d="M32 4l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#f6cc5c" />
            <path d="M32 22L14 46h9L9 64h46L41 46h9z" fill="#1d6b3a" />
            <path d="M32 22L14 46h9L9 64h46L41 46h9z" fill="url(#g)" opacity=".35" />
            <rect x="27" y="64" width="10" height="10" rx="1.5" fill="#7a4a1d" />
            <circle cx="24" cy="52" r="2.6" fill="#e23b3b" />
            <circle cx="40" cy="56" r="2.6" fill="#f6cc5c" />
            <circle cx="33" cy="40" r="2.4" fill="#e23b3b" />
            <circle cx="20" cy="60" r="2.2" fill="#f6cc5c" />
            <circle cx="45" cy="61" r="2.2" fill="#e23b3b" />
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff" />
                <stop offset="1" stopColor="#000" />
              </linearGradient>
            </defs>
          </svg>
        </motion.div>
        <motion.p variants={fadeUp} className="text-[13px] font-extrabold uppercase tracking-[0.22em] text-gold">Especial de Natal</motion.p>
        <motion.h2 variants={fadeUp} id="natal-titulo" className="display text-[clamp(30px,4.6vw,56px)] leading-[1.02]">
          Neste Natal, presenteie-se com <span className="gold-text pr-1">liberdade</span>
        </motion.h2>
        <motion.p variants={fadeUp} className="max-w-2xl text-lg leading-relaxed text-text-2">
          A família VIP LOC deseja a você um Feliz Natal e um {ano} cheio de conquistas. Comece o ano novo sobre duas rodas: moto pronta para trabalhar, sem consulta ao SPC/Serasa.
        </motion.p>
        <motion.div variants={fadeUp} className="flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={() => alugar()} className="btn-gold">
            <Gift size={18} aria-hidden="true" /> Quero minha moto
          </button>
          <a href={`https://wa.me/${config.whatsapp}?text=${encodeURIComponent('Olá! Vi o Especial de Natal no site da VIP LOC e quero saber mais.')}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            Falar no WhatsApp
          </a>
        </motion.div>
      </motion.div>
    </section>
  )
}
