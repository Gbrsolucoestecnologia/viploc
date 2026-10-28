import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'vl-intro-visto'
const CROSS = 1.7 // segundos da moto atravessando a tela

function jaViu() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

// Abertura: a moto dourada atravessa a tela e vai revelando a logo por onde passa.
// Depois a linha dourada cresce embaixo e o slogan aparece. Só na primeira visita.
export function Intro() {
  const reduce = useReducedMotion()
  const [show, setShow] = useState(() => !jaViu())
  const [leaving, setLeaving] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const dims = useRef({ vw: 1280, mw: 200, left: 0, width: 600 })
  const p = useMotionValue(0)

  // Posição da moto (px, relativo à tela) e borda da revelação da logo (0..1).
  const motoX = useTransform(p, (v) => -dims.current.mw + v * (dims.current.vw + dims.current.mw * 2))
  const reveal = useTransform(motoX, (x) => {
    const { left, width, mw } = dims.current
    const edge = (x + mw * 0.55 - left) / width
    return Math.min(1, Math.max(0, edge))
  })
  const clip = useTransform(reveal, (r) => `inset(-10% ${(1 - r) * 100}% -10% 0)`)
  const glowOpacity = useTransform(reveal, [0, 1], [0, 1])

  const finish = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* armazenamento indisponível: a abertura só volta a aparecer */
    }
    setShow(false)
  }

  useLayoutEffect(() => {
    if (!show || reduce) return
    const measure = () => {
      const r = stageRef.current?.getBoundingClientRect()
      const vw = window.innerWidth
      const mw = Math.min(220, vw * 0.36)
      dims.current = { vw, mw, left: r?.left ?? 0, width: r?.width ?? vw }
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [show, reduce])

  useEffect(() => {
    if (!show || reduce) return
    document.body.style.overflow = 'hidden'
    const controls = animate(p, 1, { duration: CROSS, ease: [0.3, 0.1, 0.4, 1], delay: 0.2 })
    const t1 = setTimeout(() => setLeaving(true), 3100)
    const t2 = setTimeout(finish, 3700)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish()
    window.addEventListener('keydown', onKey)
    return () => {
      controls.stop()
      clearTimeout(t1)
      clearTimeout(t2)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [show, reduce, p])

  if (!show || reduce) return null

  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-ink"
      initial={{ clipPath: 'inset(0 0 0 0)' }}
      animate={leaving ? { clipPath: 'inset(0 0 100% 0)' } : undefined}
      transition={{ duration: 0.6, ease: [0.7, 0, 0.3, 1] }}
    >
      {/* brilho dourado que acende atrás da logo conforme ela aparece */}
      <motion.div
        style={{ opacity: glowOpacity }}
        className="pointer-events-none absolute left-1/2 top-1/2 size-[110vmax] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(227,168,43,0.2),transparent_65%)]"
      />

      <div ref={stageRef} className="relative flex w-[min(720px,88vw)] flex-col items-center gap-5 sm:gap-7">
        <motion.img
          src="/img/logo.webp"
          alt=""
          width={1356}
          height={450}
          style={{ clipPath: clip }}
          className="w-full mix-blend-lighten"
        />
        <motion.div
          className="h-[3px] w-full origin-left rounded-full bg-[linear-gradient(90deg,transparent,var(--color-gold)_15%,var(--color-gold-light)_50%,var(--color-gold)_85%,transparent)]"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: CROSS + 0.15, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
        />
        <motion.span
          className="font-display text-[clamp(12px,2vw,16px)] font-extrabold uppercase tracking-[0.26em] text-text-2"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: CROSS + 0.55, duration: 0.6 }}
        >
          Liberdade sobre duas rodas
        </motion.span>
      </div>

      {/* a moto que atravessa a tela */}
      <motion.div
        className="pointer-events-none absolute left-0 top-1/2"
        style={{ x: motoX, width: 'min(220px, 36vw)', marginTop: 'calc(min(220px, 36vw) * -0.43 - 26px)' }}
      >
        <motion.div
          className="relative"
          animate={{ y: [0, -2, 0, -1.5, 0], rotate: [0, -1.5, 0, -1, 0] }}
          transition={{ duration: 0.35, repeat: Infinity }}
        >
          {/* rastros de velocidade */}
          <div className="absolute right-[72%] top-[16%] flex h-[66%] w-[150%] flex-col justify-between">
            {[70, 100, 82, 58, 90].map((w, i) => (
              <span
                key={i}
                className="ml-auto block h-[3px] rounded-full bg-[linear-gradient(90deg,transparent,var(--color-gold))]"
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
          <img src="/img/moto-emblema.webp" alt="" width={496} height={428} className="relative w-full drop-shadow-[0_0_24px_rgba(227,168,43,0.55)]" />
        </motion.div>
      </motion.div>

      <button
        type="button"
        onClick={finish}
        className="absolute bottom-5 right-5 min-h-11 rounded-full border border-line-2 px-5 text-sm font-bold text-text-2 transition hover:border-gold hover:text-text"
      >
        Pular
      </button>
    </motion.div>
  )
}
