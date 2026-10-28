import { motion } from 'framer-motion'
import { Check, X } from 'lucide-react'
import { comparativo } from '../config'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Comparativo() {
  return (
    <section id="alugar-x-comprar" aria-labelledby="comp-titulo" className="border-y border-line bg-coal">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          eyebrow="Alugar x Comprar"
          title={
            <span id="comp-titulo">
              Pra que se <span className="gold-text pr-1">endividar?</span>
            </span>
          }
          text="Comprar moto é entrada, parcela e um monte de conta por fora. Alugando, você paga o plano e roda."
        />

        <motion.div {...inView} variants={stagger(0.05, 0.15)} className="grid gap-5 md:grid-cols-2">
          <motion.div variants={fadeUp} className="flex flex-col rounded-[28px] border border-line bg-card p-6 sm:p-8">
            <h3 className="title-display text-2xl text-text-2">Comprar moto</h3>
            <p className="mt-1 text-sm text-muted">O que vem junto com a moto própria</p>
            <ul className="mt-6 flex flex-col">
              {comparativo.map((c) => (
                <li key={c.item} className="flex gap-4 border-t border-line py-4">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#3a1d1d] text-[#f87171]">
                    <X size={16} strokeWidth={3} />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-muted">{c.item}</p>
                    <p className="mt-0.5 font-semibold text-text-2">{c.comprar}</p>
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            variants={fadeUp}
            className="relative flex flex-col overflow-hidden rounded-[28px] border-2 border-gold bg-night p-6 shadow-[0_30px_80px_-30px_rgba(227,168,43,0.45)] sm:p-8"
          >
            <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-gold/15 blur-3xl" aria-hidden="true" />
            <h3 className="title-display relative text-2xl">
              Alugar na <span className="gold-text pr-1">VIP Loc</span>
            </h3>
            <p className="relative mt-1 text-sm text-muted">Só o plano. O resto é com a gente</p>
            <ul className="relative mt-6 flex flex-col">
              {comparativo.map((c) => (
                <li key={c.item} className="flex gap-4 border-t border-line py-4">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
                    <Check size={16} strokeWidth={3} />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-gold">{c.item}</p>
                    <p className="mt-0.5 font-semibold">{c.vip}</p>
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
