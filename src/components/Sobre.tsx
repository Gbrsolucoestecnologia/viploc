import { motion } from 'framer-motion'
import { config } from '../config'
import { fadeUp, inView, stagger } from './motion'

export function Sobre() {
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

        {/* Emblema da logo em destaque, com a luz dourada da fachada */}
        <motion.div
          {...inView}
          variants={fadeUp}
          className="relative flex aspect-[5/4] items-center justify-center overflow-hidden rounded-[32px] border border-gold/25 bg-[radial-gradient(60%_55%_at_50%_45%,rgba(227,168,43,0.22),transparent_70%),linear-gradient(160deg,#18181b,#0b0b0c)]"
        >
          <div aria-hidden="true" className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0_46px,rgba(227,168,43,0.05)_46px_48px)]" />
          <motion.img
            src="/img/emblema.webp"
            alt="Emblema da VIPLOC: moto dourada dentro de um escudo"
            width={415}
            height={360}
            loading="lazy"
            className="relative w-[58%] drop-shadow-[0_20px_60px_rgba(227,168,43,0.45)]"
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span className="eyebrow absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-text-2">Liberdade sobre duas rodas</span>
        </motion.div>
      </div>
    </section>
  )
}
