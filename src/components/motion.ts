import type { Variants } from 'framer-motion'

// Entrada padrão das seções: fade + slide pra cima.
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.7, 0.2, 1] } },
}

// Container que escalona a entrada dos filhos (cards).
export const stagger = (delayChildren = 0, staggerChildren = 0.1): Variants => ({
  hidden: {},
  show: { transition: { delayChildren, staggerChildren } },
})

export const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.15 } } as const
