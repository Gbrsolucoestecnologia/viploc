import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { faq } from '../data/faq'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Faq() {
  const [aberto, setAberto] = useState(0)
  return (
    <section id="duvidas" aria-labelledby="faq-titulo" className="mx-auto flex max-w-3xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading center eyebrow="Dúvidas" title={<span id="faq-titulo">Dúvidas frequentes</span>} />
      <motion.div {...inView} variants={stagger(0, 0.08)} className="flex flex-col gap-3">
        {faq.map((item, i) => {
          const open = aberto === i
          return (
            <motion.div
              key={item.q}
              variants={fadeUp}
              className={`rounded-2xl border bg-card transition-colors ${open ? 'border-gold-line' : 'border-line'}`}
            >
              <h3>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`faq-${i}`}
                  onClick={() => setAberto(open ? -1 : i)}
                  className="flex min-h-16 w-full items-center justify-between gap-4 px-6 py-4 text-left text-[17px] font-bold"
                >
                  {item.q}
                  <motion.span animate={{ rotate: open ? 45 : 0 }} className="shrink-0 text-gold">
                    <Plus size={22} strokeWidth={2.4} />
                  </motion.span>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    id={`faq-${i}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="px-6 pb-6 text-base leading-relaxed text-muted">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </motion.div>
    </section>
  )
}
