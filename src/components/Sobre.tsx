import { motion } from 'framer-motion'
import { config } from '../config'
import { fadeUp, inView, stagger } from './motion'

export function Sobre() {
  const fotos = config.estrutura.filter((e) => e.foto).slice(1, 3)
  return (
    <section id="sobre" aria-labelledby="sobre-titulo" className="py-20 lg:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="flex flex-col gap-6">
          <motion.span variants={fadeUp} className="eyebrow flex items-center gap-3">
            <span className="h-px w-8 bg-gold" aria-hidden="true" /> Sobre a VIPLOC
          </motion.span>
          <motion.h2 id="sobre-titulo" variants={fadeUp} className="display text-[clamp(30px,4.6vw,56px)]">
            Mobilidade <span className="gold-text pr-1">sem complicação</span>
          </motion.h2>
          <motion.p variants={fadeUp} className="max-w-xl text-lg leading-relaxed text-text-2">
            {config.sobre.texto}
          </motion.p>
          <motion.ul variants={stagger(0, 0.08)} className="mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {config.sobre.diferenciais.map((d) => (
              <motion.li key={d.titulo} variants={fadeUp} className="card glint p-5">
                <h3 className="font-display text-[17px] font-extrabold [font-stretch:110%]">{d.titulo}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{d.texto}</p>
              </motion.li>
            ))}
          </motion.ul>
        </motion.div>

        <motion.div {...inView} variants={stagger(0.1, 0.15)} className="grid grid-cols-2 gap-4">
          {fotos.map((f, k) => (
            <motion.figure
              key={f.titulo}
              variants={fadeUp}
              className={`m-0 overflow-hidden rounded-[26px] border border-line ${k === 1 ? 'mt-12' : ''}`}
            >
              <img src={f.foto} alt={f.alt} loading="lazy" decoding="async" className="aspect-[4/5] h-full w-full object-cover transition duration-700 hover:scale-105" />
            </motion.figure>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
