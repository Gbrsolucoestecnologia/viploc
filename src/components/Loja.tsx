import { motion } from 'framer-motion'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

const fotos = [
  { src: '/img/fachada-loja.jpg', w: 1671, h: 941, tag: 'A loja', alt: 'Fachada da loja VIP Loc à noite', legenda: 'Nossa loja, pronta pra te receber.', main: true },
  { src: '/img/assinatura-contrato.jpg', w: 524, h: 657, tag: 'O contrato', alt: 'Cliente assinando o contrato de locação no balcão da VIP Loc', legenda: 'Assinatura do contrato: rápida e sem burocracia.' },
  { src: '/img/entrega-chaves.jpg', w: 511, h: 657, tag: 'As chaves', alt: 'Atendente da VIP Loc entregando a chave da moto para a cliente', legenda: 'A chave na sua mão no mesmo dia.' },
]

export function Loja() {
  return (
    <section id="a-loja" aria-labelledby="loja-titulo" className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        eyebrow="A loja"
        title={
          <span id="loja-titulo">
            Chegou, assinou, <span className="gold-text pr-1">saiu rodando</span>
          </span>
        }
        text="Atendimento presencial, motos revisadas à pronta-entrega e a chave na sua mão no mesmo dia."
      />
      <motion.div {...inView} variants={stagger(0.05, 0.12)} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr]">
        {fotos.map((f) => (
          <motion.figure key={f.src} variants={fadeUp} className={`group m-0 flex flex-col gap-3 ${f.main ? 'sm:col-span-2 lg:col-span-1' : ''}`}>
            <div
              className={`shine relative overflow-hidden rounded-3xl border border-gold-line bg-coal ${
                f.main ? 'aspect-[16/10] lg:aspect-[4/5]' : 'aspect-[4/5]'
              }`}
            >
              <img src={f.src} alt={f.alt} width={f.w} height={f.h} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              <span className="absolute top-3.5 left-3.5 rounded-full bg-ink/75 px-3 py-1.5 text-[12px] font-extrabold uppercase tracking-wider text-gold backdrop-blur">
                {f.tag}
              </span>
            </div>
            <figcaption className="text-sm font-semibold text-muted">{f.legenda}</figcaption>
          </motion.figure>
        ))}
      </motion.div>
    </section>
  )
}
