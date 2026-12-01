import { motion } from 'framer-motion'
import { Check, Clock } from 'lucide-react'
import { brl } from '../config'
import { planos } from '../data/planos'
import { useAcoes } from './acoes'
import { fadeUp, inView, stagger } from './motion'
import { CompramosFaixa } from './Compramos'
import { SectionHeading } from './SectionHeading'

export function Planos() {
  const { alugar } = useAcoes()
  return (
    <section id="planos" aria-labelledby="planos-titulo" className="relative overflow-hidden py-20 lg:py-28">
      {/* luz dourada que sobe por trás dos cartões */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(50%_60%_at_50%_100%,rgba(227,168,43,0.28),transparent)]" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-14 px-4 sm:px-6">
        <SectionHeading
          id="planos-titulo"
          center
          eyebrow="Planos de locação"
          title={
            <>
              Planos <span className="gold-text pr-1">semanais</span>
            </>
          }
          text="Locação semanal com opção de compra. Sem consulta ao SPC e Serasa, aprovamos negativados."
        />
        <motion.div {...inView} variants={stagger(0.05, 0.12)} className="grid items-stretch gap-5 md:grid-cols-3">
          {planos.map((p) => {
            const d = p.destaque
            return (
              <motion.article
                key={p.id}
                variants={fadeUp}
                whileHover={{ y: -8 }}
                className={`glint relative flex flex-col gap-6 rounded-[28px] p-7 sm:p-8 ${
                  d
                    ? 'bg-gold text-ink shadow-[0_40px_90px_-30px_rgba(227,168,43,0.75)] md:-my-5 md:py-12'
                    : 'border border-line bg-panel/90 backdrop-blur'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`rounded-full border px-4 py-1.5 text-[13px] font-extrabold ${d ? 'border-ink/30' : 'border-line-2 text-text-2'}`}
                  >
                    {p.nome}
                  </span>
                  {d && <span className="rounded-full bg-ink px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-gold">Mais procurado</span>}
                </div>
                <div>
                  <p className="vl-apartir">A partir de</p>
                  <p className={`display text-[clamp(30px,3vw,40px)] not-italic leading-none whitespace-nowrap ${d ? '' : 'text-text'}`}>
                    {brl(p.precoSemanal)}
                    <span className={`ml-1 font-sans text-[15px] font-bold normal-case ${d ? 'text-ink/70' : 'text-muted'}`}>/semana</span>
                  </p>
                  <p className={`mt-3 text-[14px] font-semibold ${d ? 'text-ink/80' : 'text-muted'}`}>{p.categoria}</p>
                  <p className={`mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold ${d ? 'text-ink/80' : 'text-muted'}`}>
                    <Clock size={15} /> {p.duracao}
                  </p>
                </div>
                <div className={`h-px ${d ? 'bg-ink/15' : 'bg-line'}`} />
                <ul className="flex flex-1 flex-col gap-3 text-[15px]">
                  {[...p.beneficios, ...p.condicoes].map((b, k) => (
                    <li key={k} className="flex items-start gap-2.5">
                      <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${d ? 'bg-ink text-gold' : 'bg-gold/15 text-gold'}`}>
                        <Check size={12} strokeWidth={3.5} />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
                {p.infoAdicional && <p className={`text-[13px] ${d ? 'text-ink/75' : 'text-muted'}`}>{p.infoAdicional}</p>}
                <button
                  type="button"
                  onClick={() => alugar({ planoId: p.id })}
                  className={`btn w-full ${d ? 'bg-ink text-text hover:bg-panel' : 'bg-gold text-ink hover:bg-gold-light'}`}
                >
                  Escolher este plano
                </button>
              </motion.article>
            )
          })}
        </motion.div>
        <CompramosFaixa />
      </div>
    </section>
  )
}
