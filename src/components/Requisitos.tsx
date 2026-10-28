import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { requisitos } from '../config'
import { fadeUp, inView, stagger } from './motion'

export function Requisitos() {
  return (
    <section id="requisitos" aria-labelledby="req-titulo" className="px-4 pb-20 sm:px-6 lg:pb-28">
      <motion.div
        {...inView}
        variants={stagger(0, 0.1)}
        className="mx-auto grid max-w-7xl gap-10 rounded-[28px] border border-line bg-card p-7 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:p-14"
      >
        <div className="flex flex-col gap-4">
          <motion.span variants={fadeUp} className="eyebrow">Requisitos</motion.span>
          <motion.h2 id="req-titulo" variants={fadeUp} className="title-display text-[clamp(28px,3.6vw,44px)]">
            O que você precisa pra alugar
          </motion.h2>
          <motion.p variants={fadeUp} className="text-base leading-relaxed text-muted">
            Processo simples e rápido. Separou os documentos, é só chamar.
          </motion.p>
        </div>
        <ul className="flex flex-col">
          {requisitos.map((r) => (
            <motion.li key={r} variants={fadeUp} className="flex items-center gap-4 border-b border-line py-4 text-[17px] font-semibold last:border-b-0">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
                <Check size={17} strokeWidth={3} />
              </span>
              {r}
            </motion.li>
          ))}
        </ul>
      </motion.div>
    </section>
  )
}
