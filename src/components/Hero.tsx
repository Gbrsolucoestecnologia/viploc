import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { useRef } from 'react'
import { config } from '../config'
import { motos } from '../data/motos'
import { NATAL, SeloNatal } from './Natal'

const palavra = {
  hidden: { opacity: 0, y: '0.5em', filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.65, ease: [0.2, 0.7, 0.2, 1] as const } },
}

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const imgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%'])
  const textoY = useTransform(scrollYProgress, [0, 1], ['0%', '30%'])
  const textoOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0])

  const disponiveis = motos.reduce((s, m) => s + m.unidades.disponiveis, 0)
  // A última palavra do título ganha o dourado.
  const palavras = config.hero.titulo.split(' ')

  return (
    <section id="inicio" ref={ref} aria-labelledby="hero-titulo" className="relative flex min-h-[min(100svh,900px)] items-end overflow-hidden bg-ink">
      <motion.div aria-hidden="true" style={{ y: imgY }} className="absolute inset-0">
        {config.hero.video ? (
          <video src={config.hero.video} poster={config.hero.imagem} autoPlay muted loop playsInline className="h-full w-full object-cover object-[60%_55%]" />
        ) : (
          <picture>
            {config.hero.imagemCelular && <source media="(max-width: 767px)" srcSet={config.hero.imagemCelular} />}
            <motion.img
              src={config.hero.imagem}
              alt=""
              className="h-full w-full object-cover object-[60%_55%] max-md:object-[50%_30%]"
              initial={{ scale: 1.15 }}
              animate={{ scale: 1.04 }}
              transition={{ duration: 2.4, ease: [0.2, 0.7, 0.2, 1] }}
            />
          </picture>
        )}
      </motion.div>
      {/* iluminação cinematográfica */}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent max-md:via-ink/55" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-night via-transparent to-ink/60" />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[32%] bg-gradient-to-b from-ink via-ink/60 to-transparent" />
      <motion.div
        aria-hidden="true"
        className="absolute -right-40 top-1/4 size-[620px] rounded-full bg-gold/20 blur-[120px]"
        animate={{ opacity: [0.5, 0.9, 0.5] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        style={{ y: textoY, opacity: textoOpacity }}
        className="relative mx-auto w-full max-w-7xl px-4 pt-32 pb-16 sm:px-6 sm:pb-24"
      >
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.25 } } }}
          className="flex max-w-4xl flex-col gap-7"
        >
          {NATAL && (
            <motion.span variants={palavra} className="self-start">
              <SeloNatal />
            </motion.span>
          )}
          <motion.span variants={palavra} className="inline-flex items-center gap-2.5 self-start rounded-full border border-white/15 bg-ink/50 px-4 py-2 text-[13px] font-bold backdrop-blur">
            <span className="relative flex size-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-ok/70" />
              <span className="relative size-2.5 rounded-full bg-ok" />
            </span>
            {disponiveis > 0 ? `${disponiveis} ${disponiveis === 1 ? 'moto disponível' : 'motos disponíveis'} agora` : 'Consulte a disponibilidade'}
          </motion.span>

          <h1 id="hero-titulo" className="display text-[clamp(42px,7vw,96px)] leading-[0.94]">
            {palavras.map((p, i) => (
              <motion.span key={i} variants={palavra} className={`mr-[0.2em] inline-block ${i === palavras.length - 1 ? 'gold-text pr-[0.08em]' : ''}`}>
                {p}
              </motion.span>
            ))}
          </h1>

          <motion.p variants={palavra} className="max-w-xl text-lg leading-relaxed text-text-2 sm:text-xl">
            {config.hero.subtitulo}
          </motion.p>

          <motion.div variants={palavra} className="flex flex-col gap-3 sm:flex-row">
            <a href="#motos" className="btn-gold">
              Ver motos disponíveis <ArrowRight size={18} />
            </a>
            <a href="#planos" className="btn-ghost">
              Conhecer os planos
            </a>
          </motion.div>
        </motion.div>
      </motion.div>

      <motion.a
        href="#motos"
        aria-label="Rolar até as motos"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-muted transition hover:text-gold md:block"
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <ArrowDown size={22} />
      </motion.a>
    </section>
  )
}
