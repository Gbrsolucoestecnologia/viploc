import { motion } from 'framer-motion'
import { Calculator } from 'lucide-react'
import { useState } from 'react'
import { planos, type Plano } from '../config'
import { Contador } from './Contador'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

const campo =
  'w-full min-h-13 rounded-xl border border-line-2 bg-night px-4 text-base text-text outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/30'

// Custo do plano convertido para uma semana.
const custoSemanal = (p: Plano) => (p.valorNumero > 0 ? (p.valorNumero / p.dias) * 7 : 0)

export function Simulador() {
  const [porDia, setPorDia] = useState('')
  const [dias, setDias] = useState(6)
  const [planoId, setPlanoId] = useState<Plano['id']>('mensal')

  const plano = planos.find((p) => p.id === planoId) ?? planos[0]
  const temPreco = plano.valorNumero > 0
  const faturamento = (Number(porDia.replace(',', '.')) || 0) * dias
  const custo = custoSemanal(plano)
  const sobra = faturamento - custo

  return (
    <section id="simulador" aria-labelledby="sim-titulo" className="relative overflow-hidden">
      <div className="pointer-events-none absolute -bottom-40 -left-40 size-[520px] rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          eyebrow="Simulador de ganhos"
          title={
            <span id="sim-titulo">
              Faz a conta: <span className="gold-text pr-1">quanto sobra?</span>
            </span>
          }
          text="Coloque quanto você fatura por dia nos apps e quantos dias roda na semana. A gente mostra o resto."
        />

        <motion.div {...inView} variants={stagger(0.05, 0.12)} className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <motion.div variants={fadeUp} className="flex flex-col gap-6 rounded-[28px] border border-line bg-card p-6 sm:p-8">
            <label className="flex flex-col gap-2 text-sm font-bold text-text-2">
              Quanto você fatura por dia? (R$)
              <input
                inputMode="decimal"
                placeholder="Ex.: 200"
                value={porDia}
                onChange={(e) => setPorDia(e.target.value.replace(/[^\d,.]/g, ''))}
                className={campo}
              />
            </label>

            <label className="flex flex-col gap-3 text-sm font-bold text-text-2">
              <span className="flex items-center justify-between">
                Quantos dias você roda por semana?
                <span className="font-display text-2xl font-black italic text-gold">{dias}</span>
              </span>
              <input
                type="range"
                min={1}
                max={7}
                value={dias}
                onChange={(e) => setDias(Number(e.target.value))}
                aria-valuetext={`${dias} dias`}
                className="h-11 w-full cursor-pointer accent-gold"
              />
            </label>

            <fieldset>
              <legend className="mb-3 text-sm font-bold text-text-2">Plano</legend>
              <div className="grid grid-cols-3 gap-2">
                {planos.map((p) => (
                  <label key={p.id} className="cursor-pointer">
                    <input
                      type="radio"
                      name="sim-plano"
                      value={p.id}
                      checked={planoId === p.id}
                      onChange={() => setPlanoId(p.id)}
                      className="peer sr-only"
                    />
                    <span className="flex min-h-12 items-center justify-center rounded-xl border border-line-2 text-[15px] font-bold text-text-2 transition peer-checked:border-gold peer-checked:bg-gold peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50">
                      {p.nome}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </motion.div>

          <motion.div
            variants={fadeUp}
            aria-live="polite"
            className="flex flex-col gap-4 rounded-[28px] border-2 border-gold bg-night p-6 shadow-[0_30px_80px_-30px_rgba(227,168,43,0.4)] sm:p-8"
          >
            <div className="flex items-center gap-3 text-sm font-extrabold uppercase tracking-wider text-gold">
              <Calculator size={18} /> Sua semana
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
              <span className="text-muted">Faturamento na semana</span>
              <span className="font-display text-2xl font-black italic sm:text-3xl">
                <Contador valor={faturamento} />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
              <span className="text-muted">
                Custo do plano {plano.nome.toLowerCase()} <span className="text-xs">(por semana)</span>
              </span>
              <span className="font-display text-2xl font-black italic text-[#f87171] sm:text-3xl">
                {temPreco ? (
                  <>
                    − <Contador valor={custo} />
                  </>
                ) : (
                  'R$ [VALOR]'
                )}
              </span>
            </div>
            <div className="flex flex-col gap-1 pt-2">
              <span className="text-sm font-bold uppercase tracking-wider text-text-2">Sobra pra você</span>
              <span className="gold-text font-display text-[clamp(44px,7vw,72px)] leading-none font-black italic">
                {temPreco ? <Contador valor={sobra} /> : 'R$ [VALOR]'}
              </span>
            </div>
            <p className="mt-auto pt-2 text-xs leading-relaxed text-muted">
              Simulação de referência. Não considera combustível, taxas dos apps e outros gastos do dia a dia.
              {!temPreco && ' [O cálculo da sobra aparece quando os preços dos planos forem cadastrados.]'}
            </p>
            <a href="#orcamento" className="btn-gold mt-2">
              Quero começar a rodar
            </a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
