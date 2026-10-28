import { motion } from 'framer-motion'
import { config, whatsappLink } from '../config'
import { fadeUp, inView, stagger } from './motion'
import { WhatsAppIcon } from './WhatsAppIcon'

export function CtaFinal() {
  return (
    <section aria-labelledby="cta-titulo" className="relative overflow-hidden bg-gold text-ink">
      <motion.img
        src="/img/moto-emblema.webp"
        alt=""
        aria-hidden="true"
        initial={{ x: 120, opacity: 0 }}
        whileInView={{ x: 0, opacity: 0.12 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }}
        className="pointer-events-none absolute -right-10 -bottom-16 w-[380px] brightness-0"
      />
      <motion.div
        {...inView}
        variants={stagger(0, 0.1)}
        className="relative mx-auto flex max-w-7xl flex-col gap-8 px-4 py-20 sm:px-6 md:flex-row md:items-center md:justify-between"
      >
        <div className="flex max-w-2xl flex-col gap-4">
          <motion.h2 id="cta-titulo" variants={fadeUp} className="title-display text-[clamp(40px,6vw,72px)] leading-[0.95]">
            Bora rodar?
          </motion.h2>
          <motion.p variants={fadeUp} className="text-lg leading-relaxed font-semibold">
            Mais mobilidade para o seu dia a dia. Chama a VIP Loc no WhatsApp e saia de moto ainda esta semana.
          </motion.p>
        </div>
        <motion.div variants={fadeUp} className="flex flex-col items-start gap-3">
          <a href={whatsappLink()} target="_blank" rel="noopener" className="btn bg-ink text-text hover:shadow-[0_14px_30px_-12px_rgba(0,0,0,0.6)]">
            <WhatsAppIcon size={22} /> Falar no WhatsApp
          </a>
          <span className="font-bold">{config.whatsappExibicao}</span>
        </motion.div>
      </motion.div>
    </section>
  )
}
