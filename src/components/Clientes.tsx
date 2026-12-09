import { motion } from 'framer-motion'
import { conteudo } from '../lib/conteudo'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

// Posts "Mais um cliente satisfeito".
const fotos = [
  { src: '/img/cliente-cg160-2.webp', alt: 'Cliente VIPLOC recebendo a Honda CG 160 Start vermelha na loja' },
  { src: '/img/cliente-bros-2.webp', alt: 'Cliente VIPLOC recebendo a Honda Bros vermelha na loja' },
]

export function Clientes() {
  return (
    <section id="clientes" aria-labelledby="clientes-titulo" className="border-t border-line py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6">
        <SectionHeading
          id="clientes-titulo"
          eyebrow="Clientes VIPLOC"
          title={
            <>
              Mais um cliente <span className="gold-text pr-1">satisfeito</span>
            </>
          }
          text="Cada moto entregue é uma conquista. Obrigado a todos que confiam na VIPLOC."
        />
        <motion.div {...inView} variants={stagger(0.05, 0.12)} className="vl-clientes">
          {(conteudo.clientes ?? fotos).map((f) => (
            <motion.figure key={f.src} variants={fadeUp} className="vl-cliente">
              <img src={f.src} alt={f.alt} loading="lazy" decoding="async" />
            </motion.figure>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
