import { motion, useScroll, useTransform } from 'framer-motion'
import { Check, MapPin, Navigation, Send } from 'lucide-react'
import { useRef } from 'react'
import { comoChegarLink, config } from '../config'

const tituloBranco = ['Sua', 'moto', 'pronta', 'pra']
const tituloDourado = ['rodar', 'e', 'faturar']

const palavra = {
  hidden: { opacity: 0, y: '0.6em', rotateX: -40 },
  show: { opacity: 1, y: 0, rotateX: 0, transition: { duration: 0.6, ease: [0.2, 0.7, 0.2, 1] as const } },
}

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const imgY = useTransform(scrollYProgress, [0, 1], ['0%', '14%'])
  const imgScale = useTransform(scrollYProgress, [0, 1], [1.06, 1.16])

  return (
    <section
      id="topo"
      ref={ref}
      className="relative overflow-hidden bg-[radial-gradient(60%_50%_at_80%_30%,rgba(227,168,43,0.12),transparent)]"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-28">
        <motion.div
          className="flex flex-col gap-7"
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } } }}
        >
          <motion.span
            variants={palavra}
            className="inline-flex items-center gap-2 self-start rounded-full border border-line-2 px-3.5 py-2 text-[12px] font-bold uppercase tracking-[0.1em] text-gold sm:text-[13px]"
          >
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-gold/70" />
              <span className="relative size-2 rounded-full bg-gold" />
            </span>
            Locação de motos para aplicativos
          </motion.span>

          <h1 className="title-display text-[clamp(44px,7vw,84px)] leading-[0.95] [perspective:600px]">
            {tituloBranco.map((w) => (
              <motion.span key={w} variants={palavra} className="mr-[0.22em] inline-block">
                {w}
              </motion.span>
            ))}
            <br className="hidden sm:block" />
            {tituloDourado.map((w) => (
              <motion.span key={w} variants={palavra} className="gold-text mr-[0.22em] inline-block pr-[0.06em]">
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p variants={palavra} className="max-w-xl text-lg leading-relaxed text-muted sm:text-[19px]">
            Alugue sua moto por semana ou por mês e comece a trabalhar nos apps de entrega e corrida. Manutenção em dia,
            moto rastreada e suporte de verdade — você só se preocupa em rodar.
          </motion.p>

          <motion.div variants={palavra} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a href="#orcamento" className="btn-gold">
              <Send size={19} /> Solicite seu orçamento
            </a>
            <a href={comoChegarLink} target="_blank" rel="noopener" className="btn-outline">
              <Navigation size={19} /> Como chegar
            </a>
          </motion.div>

          <motion.div variants={palavra} className="flex flex-wrap gap-x-6 gap-y-3 text-[15px] font-semibold text-text-2">
            {['Sem consulta burocrática', 'Retirada rápida', 'Planos flexíveis'].map((t) => (
              <span key={t} className="inline-flex items-center gap-2">
                <Check size={18} className="text-gold" strokeWidth={2.6} /> {t}
              </span>
            ))}
          </motion.div>
        </motion.div>

        <motion.div
          className="relative"
          initial={{ opacity: 0, scale: 0.94, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <div className="relative aspect-[4/3.6] overflow-hidden rounded-[28px] border border-gold-line bg-coal shadow-[0_40px_80px_-30px_rgba(227,168,43,0.35)]">
            <motion.img
              src="/img/fachada-loja.webp"
              alt="Fachada da loja VIP Loc à noite, com motos expostas e iluminação dourada"
              width={1600}
              height={901}
              style={{ y: imgY, scale: imgScale }}
              className="h-full w-full object-cover object-[50%_45%]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/50 via-transparent to-transparent" />
          </div>

          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0, y: [0, -8, 0] }}
            transition={{ opacity: { delay: 0.9 }, x: { delay: 0.9 }, y: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
            className="absolute top-4 left-2 flex items-center gap-3 rounded-2xl bg-text px-4 py-3 text-ink shadow-[0_18px_40px_rgba(0,0,0,0.45)] sm:top-8 sm:-left-4"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-gold">
              <MapPin size={22} />
            </span>
            <span className="flex flex-col leading-tight">
              <strong className="text-[15px]">Moto rastreada</strong>
              <span className="text-[13px] text-ink-muted">GPS 24h na frota toda</span>
            </span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0, y: [0, -8, 0] }}
            transition={{ opacity: { delay: 1.05 }, x: { delay: 1.05 }, y: { duration: 5, delay: 2.5, repeat: Infinity, ease: 'easeInOut' } }}
            className="absolute right-2 bottom-4 flex flex-col gap-0.5 rounded-2xl bg-gold px-5 py-4 text-ink shadow-[0_18px_40px_rgba(0,0,0,0.45)] sm:-right-4 sm:bottom-9"
          >
            <span className="text-[12px] font-bold uppercase tracking-[0.08em]">A partir de</span>
            <span className="font-display text-[26px] leading-tight font-black italic sm:text-[30px]">
              {config.precoAPartirDe}
              <span className="text-[15px] font-bold not-italic">/semana</span>
            </span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
