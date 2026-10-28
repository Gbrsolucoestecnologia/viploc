import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { FileText, KeyRound, Send, Signature } from 'lucide-react'
import { useRef, useState } from 'react'
import { SectionHeading } from './SectionHeading'

const passos = [
  { icon: Send, titulo: 'Solicite o orçamento', texto: 'Preencha o formulário ou chame no WhatsApp e escolha o plano ideal.' },
  { icon: FileText, titulo: 'Envie os documentos', texto: 'CNH, documento com foto e comprovante de residência, tudo pelo celular.' },
  { icon: Signature, titulo: 'Assine o contrato', texto: 'Aprovação rápida, contrato claro e pagamento da caução.' },
  { icon: KeyRound, titulo: 'Retire e rode', texto: 'Pegue sua moto revisada e comece a faturar nos apps.' },
]

// Estrada com uma motinho dourada que avança conforme a rolagem, acendendo cada passo.
export function ComoFunciona() {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 55%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 })
  const [ativo, setAtivo] = useState(reduce ? passos.length - 1 : -1)

  useMotionValueEvent(progress, 'change', (v) => {
    if (reduce) return
    // Cada passo acende quando a moto chega na sua posição (0, 1/3, 2/3, 1).
    const i = Math.floor(v * (passos.length - 1) + 0.08)
    setAtivo(v < 0.02 ? -1 : Math.min(passos.length - 1, i))
  })

  const pos = useTransform(progress, (v) => `${(reduce ? 1 : v) * 100}%`)

  return (
    <section id="como-funciona" aria-labelledby="como-titulo" className="relative overflow-hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          eyebrow="Como funciona"
          title={
            <span id="como-titulo">
              Da conversa à corrida em <span className="gold-text pr-1">4 passos</span>
            </span>
          }
          text="Sem fila e sem papelada sem fim. Role a página e acompanhe o caminho até a sua moto."
        />

        <div ref={ref} className="relative">
          {/* Estrada horizontal (desktop) */}
          <div className="absolute inset-x-[12.5%] top-7 hidden h-3 rounded-full bg-[#1f1f1f] lg:block" aria-hidden="true">
            <div className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 bg-[repeating-linear-gradient(90deg,#4a4a4a_0_18px,transparent_18px_34px)]" />
            <motion.div style={{ width: pos }} className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold-dark via-gold to-gold-light shadow-[0_0_18px_rgba(227,168,43,0.6)]" />
            <motion.img
              src="/img/moto-emblema-160.webp"
              alt=""
              style={{ left: pos }}
              className="absolute top-1/2 w-16 -translate-x-1/2 -translate-y-[78%] drop-shadow-[0_0_14px_rgba(227,168,43,0.7)]"
            />
          </div>

          {/* Estrada vertical (celular/tablet) */}
          <div className="absolute top-7 bottom-16 left-7 w-3 -translate-x-1/2 rounded-full bg-[#1f1f1f] lg:hidden" aria-hidden="true">
            <div className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 bg-[repeating-linear-gradient(180deg,#4a4a4a_0_18px,transparent_18px_34px)]" />
            <motion.div style={{ height: pos }} className="absolute inset-x-0 top-0 rounded-full bg-gradient-to-b from-gold-dark via-gold to-gold-light shadow-[0_0_18px_rgba(227,168,43,0.6)]" />
            <motion.img
              src="/img/moto-emblema-160.webp"
              alt=""
              style={{ top: pos }}
              className="absolute left-1/2 w-12 max-w-none -translate-x-1/2 -translate-y-1/2 rotate-90 drop-shadow-[0_0_14px_rgba(227,168,43,0.7)]"
            />
          </div>

          <ol className="relative grid gap-10 lg:grid-cols-4 lg:gap-6">
            {passos.map(({ icon: Icon, titulo, texto }, i) => {
              const on = i <= ativo
              return (
                <li key={titulo} className="flex gap-5 lg:flex-col lg:items-center lg:text-center">
                  <motion.span
                    animate={{ scale: on ? 1 : 0.9 }}
                    className={`relative z-10 flex size-14 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-500 ${
                      on ? 'border-gold bg-gold text-ink shadow-[0_0_30px_rgba(227,168,43,0.55)]' : 'border-line-2 bg-night text-muted'
                    }`}
                  >
                    <Icon size={24} />
                  </motion.span>
                  <div className={`flex flex-col gap-2 pt-1 transition-opacity duration-500 lg:pt-8 ${on ? 'opacity-100' : 'opacity-70'}`}>
                    <span className={`font-display text-4xl leading-none font-black italic ${on ? 'gold-text' : 'text-[#6b6560]'}`}>
                      0{i + 1}
                    </span>
                    <h3 className="font-display text-xl font-extrabold">{titulo}</h3>
                    <p className="max-w-xs text-[15px] leading-relaxed text-muted">{texto}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
