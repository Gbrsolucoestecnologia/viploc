import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { disponivel, motos } from '../data/motos'
import { useAcoes } from './acoes'
import { Contador } from './Contador'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Disponibilidade() {
  const { alugar } = useAcoes()
  const total = motos.reduce((s, m) => s + m.unidades.total, 0)
  const disp = motos.reduce((s, m) => s + m.unidades.disponiveis, 0)
  const alug = motos.reduce((s, m) => s + m.unidades.alugadas, 0)
  const modelosDisp = motos.filter(disponivel).length

  return (
    <section id="disponibilidade" aria-labelledby="disp-titulo" className="border-y border-line bg-graphite py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6">
        <SectionHeading
          id="disp-titulo"
          eyebrow="Disponibilidade da frota"
          title={
            <>
              Encontre sua <span className="gold-text pr-1">próxima moto</span>
            </>
          }
          text="Os números mostram a frota agora. Moto sem unidade livre fica marcada como indisponível."
        />

        <motion.div {...inView} variants={stagger(0.05, 0.1)} className="grid gap-4 lg:grid-cols-[1.1fr_1fr_1fr]">
          <motion.div
            variants={fadeUp}
            className="relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[26px] bg-gold p-7 text-ink lg:row-span-2"
          >
            <div aria-hidden="true" className="absolute -right-16 -bottom-20 size-72 rounded-full bg-gold-light blur-2xl" />
            <div className="relative flex items-start justify-between">
              <span className="font-display text-[13px] font-extrabold uppercase tracking-[0.16em] [font-stretch:110%]">Disponíveis agora</span>
              <span className="flex size-10 items-center justify-center rounded-full bg-ink text-gold">
                <ArrowUpRight size={20} />
              </span>
            </div>
            <div className="relative">
              <p className="display text-[clamp(84px,12vw,140px)] not-italic leading-none">
                <Contador valor={disp} />
              </p>
              <p className="mt-2 text-[15px] font-bold">
                {modelosDisp} {modelosDisp === 1 ? 'modelo disponível' : 'modelos disponíveis'} pra locação
              </p>
            </div>
            <button type="button" onClick={() => alugar()} disabled={disp === 0} className="btn relative mt-6 self-start bg-ink text-text hover:bg-panel disabled:opacity-50">
              Solicitar agora
            </button>
          </motion.div>

          <motion.div variants={fadeUp} className="card flex flex-col justify-between p-7">
            <span className="eyebrow text-muted">Motos na frota</span>
            <p className="display mt-6 text-[64px] not-italic leading-none">
              <Contador valor={total} />
            </p>
          </motion.div>
          <motion.div variants={fadeUp} className="card flex flex-col justify-between p-7">
            <span className="eyebrow text-muted">Alugadas</span>
            <p className="display mt-6 text-[64px] not-italic leading-none text-text-2">
              <Contador valor={alug} />
            </p>
          </motion.div>

          <motion.div variants={fadeUp} className="card p-7 lg:col-span-2">
            <span className="eyebrow text-muted">Disponíveis por modelo</span>
            <ul className="mt-5 flex flex-col gap-4">
              {motos.map((m) => {
                const pct = m.unidades.total ? (m.unidades.disponiveis / m.unidades.total) * 100 : 0
                return (
                  <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
                    <span className="truncate text-[15px] font-semibold">
                      {m.marca} {m.modelo}
                    </span>
                    <span className={`text-[14px] font-bold tabular-nums ${m.unidades.disponiveis ? 'text-ok' : 'text-bad'}`}>
                      {m.unidades.disponiveis ? `${m.unidades.disponiveis} de ${m.unidades.total}` : 'Indisponível'}
                    </span>
                    <span className="col-span-2 h-2 overflow-hidden rounded-full bg-panel-2" aria-hidden="true">
                      <motion.span
                        className="block h-full rounded-full bg-gradient-to-r from-gold-dark via-gold to-orange"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${pct}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
                      />
                    </span>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
