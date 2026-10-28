import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { config, whatsappLink } from '../config'
import { planos } from '../data/planos'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Planos() {
  return (
    <section id="planos" aria-labelledby="planos-titulo" className="bg-cream text-ink">
      <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          center
          light
          eyebrow="Planos"
          title={<span id="planos-titulo">Escolha o plano que cabe na sua rotina</span>}
          text="Pagamento simples, sem surpresa. Quanto maior o período, menor o valor por semana."
        />
        <motion.div {...inView} variants={stagger(0.05, 0.12)} className="grid items-stretch gap-6 md:grid-cols-3">
          {planos.map((p) => (
            <motion.article
              key={p.nome}
              variants={fadeUp}
              whileHover={{ y: -8 }}
              className={`shine relative flex flex-col gap-6 rounded-3xl p-8 transition-shadow hover:shadow-[0_30px_60px_-28px_rgba(0,0,0,0.45)] ${
                p.destaque ? 'bg-night text-text ring-2 ring-gold md:-my-4 md:py-10' : 'border border-[#e7e2d9] bg-white'
              }`}
            >
              {p.destaque && (
                <span className="-mb-2 self-start rounded-full bg-gold px-3.5 py-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-ink">
                  Melhor custo-benefício
                </span>
              )}
              <div>
                <h3 className="font-display text-2xl font-extrabold">{p.nome}</h3>
                <p className={`mt-1.5 text-[15px] ${p.destaque ? 'text-muted' : 'text-ink-muted'}`}>{p.descricao}</p>
              </div>
              <div className={`font-display text-[clamp(30px,3.2vw,40px)] leading-none font-black italic ${p.destaque ? 'gold-text' : ''}`}>
                {p.preco}
                <span className={`ml-1 text-base font-bold not-italic ${p.destaque ? 'text-muted' : 'text-ink-muted'}`}>{p.periodo}</span>
              </div>
              <ul className="flex flex-1 flex-col gap-3 text-[15px]">
                {p.itens.map((i) => (
                  <li key={i} className="flex items-center gap-2.5">
                    <Check size={19} strokeWidth={2.6} className={p.destaque ? 'text-gold' : ''} /> {i}
                  </li>
                ))}
              </ul>
              <a
                href={whatsappLink(`Olá! Tenho interesse no plano ${p.nome} da VIP Loc.`)}
                target="_blank"
                rel="noopener"
                className={`flex min-h-13 items-center justify-center rounded-xl text-base font-extrabold transition ${
                  p.destaque ? 'bg-gold text-ink hover:bg-gold-light' : 'border-2 border-ink hover:bg-ink hover:text-text'
                }`}
              >
                Quero o {p.nome.toLowerCase()}
              </a>
            </motion.article>
          ))}
        </motion.div>
        <motion.p {...inView} variants={fadeUp} className="text-center text-sm text-ink-muted">
          Caução de {config.caucao} na retirada, devolvida ao fim do contrato. Valores sujeitos a análise.
        </motion.p>
      </div>
    </section>
  )
}
