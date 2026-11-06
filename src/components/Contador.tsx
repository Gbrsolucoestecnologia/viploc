import { animate, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

// Número que conta de 0 até o valor quando aparece na tela.
export function Contador({ valor }: { valor: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const visivel = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!visivel || reduce) return
    const c = animate(0, valor, { duration: 1.4, ease: [0.2, 0.7, 0.2, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [visivel, valor, reduce])

  return (
    <span ref={ref} className="tabular-nums">
      {reduce ? valor : n}
    </span>
  )
}
