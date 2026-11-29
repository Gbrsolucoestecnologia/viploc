import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { config } from '../config'
import { ajustar, criar, desenhar, type P } from '../lib/particulas'
import { Borboleta } from './Borboleta'

const W = 360, H = 170, INICIO = 300, ESCRITA = 2600

export function Intro({ onAbrir, aoClicar }: { onAbrir: () => void; aoClicar: () => void }) {
  const reduzido = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [pronto, setPronto] = useState(false)
  const [fase, setFase] = useState(reduzido ? 2 : 0) // 0 escrevendo, 1 frase, 2 botão
  const [saindo, setSaindo] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const maskRef = useRef<SVGRectElement>(null)
  const bbRef = useRef<HTMLDivElement>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)

  // espera a fonte caligráfica carregar (no máximo 1,2 s)
  useEffect(() => {
    let ok = true
    Promise.race([document.fonts?.load('100px "Great Vibes"'), new Promise((r) => setTimeout(r, 1200))]).finally(() => ok && setPronto(true))
    return () => { ok = false }
  }, [])

  useEffect(() => {
    if (!pronto || reduzido) return
    const c = ajustar(cvRef.current!)
    const ps: P[] = []
    const t0 = performance.now()
    let raf = 0
    const t1 = setTimeout(() => setFase(1), INICIO + ESCRITA + 500)
    const t2 = setTimeout(() => setFase(2), INICIO + ESCRITA + 1200)
    const loop = (agora: number) => {
      const t = agora - t0
      const box = svgRef.current?.getBoundingClientRect()
      if (box && bbRef.current) {
        const esc = box.width / W
        let sx: number, sy: number
        const p = Math.min(1, Math.max(0, (t - INICIO) / ESCRITA))
        const e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
        if (t < INICIO) { // entrando voando
          const k = t / INICIO
          sx = -60 + k * (box.left + 30 * esc + 60); sy = box.top + (H * .2 + (1 - k) * 80) * esc
        } else if (p < 1) { // escrevendo o nome
          const x = 30 + e * (W - 50)
          sx = box.left + x * esc; sy = box.top + (70 + Math.sin(e * Math.PI * 7) * 30) * esc
        } else { // pousa e sobe suavemente
          const k = Math.min(1, (t - INICIO - ESCRITA) / 900)
          sx = box.left + (W - 30 - k * 20) * esc; sy = box.top + (70 - k * 60) * esc + Math.sin(t / 300) * 4
        }
        maskRef.current?.setAttribute('width', String(t < INICIO ? 0 : 20 + e * (W - 20)))
        bbRef.current.style.transform = `translate(${sx - 36}px, ${sy - 30}px) rotate(${Math.sin(t / 180) * 10}deg)`
        if (t < INICIO + ESCRITA + 1500) for (let i = 0; i < 3; i++) ps.push(criar(sx + (Math.random() - .5) * 14, sy + 8))
      }
      c.clearRect(0, 0, innerWidth, innerHeight)
      desenhar(c, ps)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2) }
  }, [pronto, reduzido])

  const abrir = () => {
    if (saindo) return
    setSaindo(true)
    aoClicar() // dentro do clique: libera o áudio no navegador
    setTimeout(onAbrir, reduzido ? 50 : 1100)
  }

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#F9D5E5,#F4A6C8_40%,#C8A2D8_80%,#9B72CF)] px-4"
      animate={saindo ? { opacity: 0, scale: 1.08 } : { opacity: 1 }}
      transition={{ duration: .9, ease: 'easeInOut', delay: saindo ? .25 : 0 }}
    >
      <canvas ref={cvRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <button onClick={abrir} className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full bg-white/30 px-3 py-1 text-sm font-semibold text-white backdrop-blur">
        Pular ›
      </button>

      {pronto && (
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="relative w-full max-w-md" role="img" aria-label={config.crianca}>
          <defs>
            <linearGradient id="nomeGrad" x1="0" x2="1">
              <stop offset="0" stopColor="#FFFFFF" /><stop offset=".45" stopColor="#FFE3F0" /><stop offset="1" stopColor="#F3E6FF" />
            </linearGradient>
            <mask id="revela"><rect ref={maskRef} x="0" y="0" width={reduzido ? W : 0} height={H} fill="white" /></mask>
            <filter id="cintila"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <g mask="url(#revela)" fontFamily="'Great Vibes', cursive" fontSize="118" textAnchor="middle">
            <text x={W / 2} y="118" className="nome-preenche" fill="url(#nomeGrad)" filter="url(#cintila)">{config.crianca}</text>
            <text x={W / 2} y="118" className="nome-traco" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round">{config.crianca}</text>
          </g>
        </svg>
      )}

      {!reduzido && (
        <div ref={bbRef} className="pointer-events-none fixed left-0 top-0 will-change-transform" style={{ transform: 'translate(-100px,-100px)' }}>
          <Borboleta tamanho={72} velocidade={0.18} />
        </div>
      )}

      <AnimatePresence>
        {fase >= 1 && (
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}
            className="relative mt-2 max-w-xs text-center text-lg font-semibold text-white drop-shadow">
            Você está convidado(a) para o meu 1º aninho! 🦋
          </motion.p>
        )}
        {fase >= 2 && (
          <motion.button initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .5 }}
            onClick={abrir} className="relative mt-8 rounded-full bg-white px-8 py-4 text-lg font-bold text-lilas-escuro shadow-xl shadow-uva/30 active:scale-95">
            Abrir convite ✨
          </motion.button>
        )}
      </AnimatePresence>

      {/* ao abrir, a tela se desfaz em borboletas */}
      {saindo && !reduzido && Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2
        return (
          <motion.div key={i} className="pointer-events-none absolute left-1/2 top-1/2"
            initial={{ x: -20, y: -20, opacity: 1, scale: .4 }}
            animate={{ x: Math.cos(a) * 520, y: Math.sin(a) * 620 - 120, opacity: 0, scale: 1 + (i % 3) * .3 }}
            transition={{ duration: 1.2, ease: 'easeOut', delay: (i % 5) * .04 }}>
            <Borboleta tamanho={34} velocidade={0.14} />
          </motion.div>
        )
      })}
    </motion.div>
  )
}
