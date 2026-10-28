import { motion } from 'framer-motion'
import { Calendar, Camera, Fuel } from 'lucide-react'
import { whatsappLink } from '../config'
import { frota } from '../data/frota'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Frota() {
  return (
    <section id="frota" aria-labelledby="frota-titulo" className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        eyebrow="Nossa frota"
        title={
          <span id="frota-titulo">
            Escolha a sua <span className="gold-text pr-1">parceira de rua</span>
          </span>
        }
        text="Motos econômicas, revisadas e prontas pra cadastrar nos apps. Consulte a disponibilidade no WhatsApp."
      />

      <motion.div {...inView} variants={stagger(0.05, 0.1)} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {frota.map((m) => (
          <motion.article
            key={m.modelo}
            variants={fadeUp}
            whileHover={{ y: -6 }}
            className="shine group flex flex-col overflow-hidden rounded-3xl border border-[#2a2a2a] bg-card transition-colors hover:border-gold-line"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-[radial-gradient(80%_70%_at_50%_100%,rgba(227,168,43,0.16),transparent),linear-gradient(180deg,#1f1f1f,#121212)]">
              {m.foto ? (
                <img src={m.foto} alt={`Moto ${m.modelo}`} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              ) : (
                <div className="absolute inset-4 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line-2 text-muted transition-colors group-hover:border-gold-line">
                  <span className="flex size-14 items-center justify-center rounded-full bg-[#2a2113] text-gold">
                    <Camera size={26} />
                  </span>
                  <span className="text-sm font-semibold">Foto da moto</span>
                </div>
              )}
              {m.disponivel && (
                <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-ink/80 px-3 py-1.5 text-[12px] font-extrabold uppercase tracking-wider text-[#4ade80] backdrop-blur">
                  <span className="size-1.5 rounded-full bg-[#4ade80]" /> Disponível
                </span>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-4 p-6">
              <h3 className="font-display text-[22px] leading-tight font-extrabold">{m.modelo}</h3>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2.5 rounded-xl bg-coal px-3 py-2.5">
                  <Calendar size={18} className="text-gold" />
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">Ano</dt>
                    <dd className="font-bold">{m.ano}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-coal px-3 py-2.5">
                  <Fuel size={18} className="text-gold" />
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">Consumo</dt>
                    <dd className="font-bold">{m.consumo}</dd>
                  </div>
                </div>
              </dl>
              <a
                href={whatsappLink(`Olá! Tenho interesse na moto ${m.modelo}. Está disponível?`)}
                target="_blank"
                rel="noopener"
                className="mt-auto inline-flex min-h-12 items-center justify-center rounded-xl border-[1.5px] border-line-2 font-bold transition hover:border-gold hover:bg-gold hover:text-ink"
              >
                Quero essa
              </a>
            </div>
          </motion.article>
        ))}
      </motion.div>
    </section>
  )
}
