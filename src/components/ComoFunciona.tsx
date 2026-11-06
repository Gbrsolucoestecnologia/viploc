import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import { Bike, ClipboardList, MessageCircle, Tags } from 'lucide-react'
import { useRef } from 'react'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

const etapas = [
  { icon: Bike, titulo: 'Escolha sua moto', texto: 'Veja os modelos e consulte a disponibilidade.' },
  { icon: Tags, titulo: 'Escolha seu plano', texto: 'Selecione o plano semanal e confira as condições.' },
  { icon: ClipboardList, titulo: 'Preencha seus dados', texto: 'Informe os dados necessários pra solicitar a locação.' },
  { icon: MessageCircle, titulo: 'Continue pelo WhatsApp', texto: 'A equipe VIPLOC analisa a solicitação e confirma os próximos passos.' },
]

// Etapas ligadas por uma linha dourada que se preenche conforme a rolagem.
export function ComoFunciona() {
  const ref = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 60%'] })
  const progresso = useSpring(scrollYProgress, { stiffness: 120, damping: 26 })
  const largura = useTransform(progresso, (v) => `${v * 100}%`)

  return (
    <section id="como-funciona" aria-labelledby="como-titulo" className="border-y border-line bg-graphite py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 sm:px-6">
        <SectionHeading
          id="como-titulo"
          eyebrow="Como funciona"
          title={
            <>
              Da escolha à moto <span className="gold-text pr-1">em 4 passos</span>
            </>
          }
        />
        <div className="relative">
          <div aria-hidden="true" className="absolute top-8 right-[12.5%] left-[12.5%] hidden h-0.5 bg-line-2 lg:block">
            <motion.div style={{ width: largura }} className="h-full bg-gradient-to-r from-gold-dark via-gold to-orange shadow-[0_0_14px_rgba(227,168,43,0.7)]" />
          </div>
          <div aria-hidden="true" className="absolute top-8 bottom-8 left-8 w-0.5 -translate-x-1/2 bg-line-2 lg:hidden">
            <motion.div style={{ height: largura }} className="w-full bg-gradient-to-b from-gold-dark via-gold to-orange" />
          </div>
          <motion.ol ref={ref} {...inView} variants={stagger(0.05, 0.14)} className="relative grid gap-10 lg:grid-cols-4 lg:gap-6">
            {etapas.map(({ icon: Icon, titulo, texto }, i) => (
              <motion.li key={titulo} variants={fadeUp} className="flex gap-5 lg:flex-col lg:items-center lg:text-center">
                <span className="relative flex size-16 shrink-0 items-center justify-center rounded-2xl border border-gold/40 bg-night text-gold shadow-[0_0_30px_-6px_rgba(227,168,43,0.5)]">
                  <Icon size={26} />
                  <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-gold font-display text-[13px] font-black text-ink">
                    {i + 1}
                  </span>
                </span>
                <div className="flex flex-col gap-2 pt-1 lg:pt-4">
                  <h3 className="font-display text-xl font-extrabold [font-stretch:110%]">{titulo}</h3>
                  <p className="max-w-xs text-[15px] leading-relaxed text-muted">{texto}</p>
                </div>
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </div>
    </section>
  )
}
