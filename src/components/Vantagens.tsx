import { motion } from 'framer-motion'
import { FileCheck2, Headset, ShieldCheck, Wrench } from 'lucide-react'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

const itens = [
  { icon: Wrench, titulo: 'Manutenção em dia', texto: 'Revisões preventivas programadas pra moto não te deixar na mão no meio do turno.' },
  { icon: ShieldCheck, titulo: 'Rastreador GPS', texto: 'Toda moto é monitorada 24h. Mais segurança pra você e pra frota, de dia e de noite.' },
  { icon: FileCheck2, titulo: 'Documentação ok', texto: 'Documento e licenciamento em dia, prontos pra cadastrar nos aplicativos.' },
  { icon: Headset, titulo: 'Suporte rápido', texto: 'Deu problema? Chama no WhatsApp e a gente resolve sem enrolação.' },
]

export function Vantagens() {
  return (
    <section aria-labelledby="vantagens-titulo" className="border-y border-line bg-coal">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-24">
        <SectionHeading
          eyebrow="Vantagens"
          title={
            <span id="vantagens-titulo">
              Por que alugar com a <span className="gold-text pr-1">VIP Loc</span>
            </span>
          }
          text="Moto parada é dinheiro perdido. A gente cuida da moto pra você não perder nenhuma corrida."
        />
        <motion.div {...inView} variants={stagger(0.05, 0.12)} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {itens.map(({ icon: Icon, titulo, texto }) => (
            <motion.article
              key={titulo}
              variants={fadeUp}
              whileHover={{ y: -6 }}
              className="shine flex flex-col gap-4 rounded-[20px] border border-[#2a2a2a] bg-card p-7 transition-colors hover:border-gold-line"
            >
              <span className="flex size-13 items-center justify-center rounded-2xl bg-[#2a2113] text-gold">
                <Icon size={26} strokeWidth={2} />
              </span>
              <h3 className="font-display text-[21px] font-extrabold">{titulo}</h3>
              <p className="text-[15px] leading-relaxed text-muted">{texto}</p>
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
