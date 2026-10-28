import { motion } from 'framer-motion'
import { Quote, UserRound } from 'lucide-react'
import { depoimentos } from '../config'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Depoimentos() {
  return (
    <section id="depoimentos" aria-labelledby="dep-titulo" className="border-t border-line bg-coal">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          eyebrow="Depoimentos"
          title={
            <span id="dep-titulo">
              Quem roda com a gente, <span className="gold-text pr-1">fala</span>
            </span>
          }
        />
        <motion.div {...inView} variants={stagger(0.05, 0.12)} className="grid gap-5 md:grid-cols-3">
          {depoimentos.map((d, i) => (
            <motion.figure
              key={i}
              variants={fadeUp}
              whileHover={{ y: -6 }}
              className="shine m-0 flex flex-col gap-5 rounded-3xl border border-[#2a2a2a] bg-card p-7 transition-colors hover:border-gold-line"
            >
              <Quote size={32} className="text-gold" fill="currentColor" aria-hidden="true" />
              <blockquote className="m-0 flex-1 text-[17px] leading-relaxed text-text-2">“{d.texto}”</blockquote>
              <figcaption className="flex items-center gap-4 border-t border-line pt-5">
                {d.foto ? (
                  <img src={d.foto} alt={`Foto de ${d.nome}`} loading="lazy" className="size-14 rounded-full border-2 border-gold object-cover" />
                ) : (
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-line-2 text-muted" aria-label="Espaço para foto do cliente" role="img">
                    <UserRound size={24} />
                  </span>
                )}
                <span className="flex flex-col">
                  <strong className="font-display text-base font-extrabold">{d.nome}</strong>
                  <span className="text-sm text-muted">{d.info}</span>
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
