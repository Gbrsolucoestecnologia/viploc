import { animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { fadeUp, inView, stagger } from './motion'

// Edite os números aqui. `valor` é animado de 0 até ele.
const numeros = [
  { valor: 24, sufixo: 'h', label: 'de rastreamento GPS em toda a frota' },
  { valor: 100, sufixo: '%', label: 'das motos revisadas antes da entrega' },
  { valor: 4, sufixo: '', label: 'passos simples pra sair rodando' },
  { valor: 1, sufixo: ' dia', label: 'pra pegar a chave e começar a faturar' },
]

function Contador({ valor, sufixo }: { valor: number; sufixo: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const visivel = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? valor : 0)

  useEffect(() => {
    if (!visivel || reduce) return
    const c = animate(0, valor, { duration: 1.6, ease: [0.2, 0.7, 0.2, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [visivel, valor, reduce])

  return (
    <span ref={ref} className="tabular-nums">
      {n}
      {sufixo}
    </span>
  )
}

export function Numeros() {
  return (
    <section aria-label="VIP Loc em números" className="border-y border-line bg-coal">
      <motion.div
        {...inView}
        variants={stagger(0, 0.1)}
        className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-16 sm:px-6 lg:grid-cols-4"
      >
        {numeros.map((n) => (
          <motion.div key={n.label} variants={fadeUp} className="flex flex-col gap-2 border-l-2 border-gold pl-5">
            <span className="gold-text font-display text-[clamp(40px,6vw,64px)] leading-none font-black italic">
              <Contador valor={n.valor} sufixo={n.sufixo} />
            </span>
            <span className="text-sm leading-snug font-semibold text-muted sm:text-[15px]">{n.label}</span>
          </motion.div>
        ))}
      </motion.div>
    </section>
  )
}
