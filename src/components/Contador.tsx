import { animate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// Valor em reais que "conta" até o número novo sempre que ele muda.
export function Contador({ valor }: { valor: number }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(valor)
  const atual = useRef(valor)

  useEffect(() => {
    if (reduce) {
      atual.current = valor
      return
    }
    const c = animate(atual.current, valor, {
      duration: 0.8,
      ease: [0.2, 0.7, 0.2, 1],
      onUpdate: (v) => {
        atual.current = v
        setN(v)
      },
    })
    return () => c.stop()
  }, [valor, reduce])

  return <span className="tabular-nums">{brl.format(reduce ? valor : n)}</span>
}
