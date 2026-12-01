import { motion } from 'framer-motion'
import { BadgeCheck, CalendarDays, ExternalLink, Handshake, MapPin, Store } from 'lucide-react'
import { config, whatsappLink } from '../config'
import { fadeUp, inView, stagger } from './motion'

// Divulgação dos anúncios da loja na OLX.
export function Olx() {
  const pontos = [
    { icone: Store, titulo: 'Loja física em Fortaleza', texto: 'Veja a moto pessoalmente antes de fechar negócio.' },
    { icone: BadgeCheck, titulo: 'Motos revisadas', texto: 'Documentação em dia e procedência garantida.' },
    { icone: Handshake, titulo: 'Troca e financiamento', texto: 'Aceitamos sua moto na troca e facilitamos o pagamento.' },
  ]
  return (
    <section id="olx" aria-labelledby="olx-titulo" className="border-t border-line py-20 lg:py-24">
      <motion.div {...inView} variants={stagger(0.05, 0.1)} className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <motion.div variants={fadeUp} className="flex flex-col gap-5">
          <p className="text-[13px] font-bold uppercase tracking-[0.18em] text-gold">Também estamos na OLX</p>
          <h2 id="olx-titulo" className="display text-[clamp(32px,4.4vw,52px)] leading-[1.02]">
            Nossas motos à venda <span className="gold-text pr-1">na OLX</span>
          </h2>
          <p className="max-w-xl text-[17px] leading-relaxed text-muted">
            Confira os anúncios da VIP LOC na OLX: motos com fotos, preço e descrição. Gostou de alguma? Chame a gente no WhatsApp ou venha até a loja.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            {config.olx ? (
              <a href={config.olx} target="_blank" rel="noopener" className="btn-gold min-h-12 px-6 text-[13px]">
                Ver anúncios na OLX <ExternalLink size={16} />
              </a>
            ) : (
              <span className="btn-ghost min-h-12 cursor-default px-6 text-[13px] opacity-70">Anúncios na OLX em breve</span>
            )}
            <a href={whatsappLink('Olá! Vi os anúncios da VIP LOC na OLX e quero saber mais sobre uma moto.')} target="_blank" rel="noopener" className="btn-ghost min-h-12 px-6 text-[13px]">
              Perguntar no WhatsApp
            </a>
          </div>
        </motion.div>
        <motion.div variants={fadeUp} className="flex flex-col gap-3">
        <a
          href={config.olx || undefined}
          target="_blank"
          rel="noopener"
          aria-label="Perfil da Viploc na OLX: conta verificada, na OLX desde novembro de 2026, Granja Lisboa, Fortaleza - CE"
          className="glint card group relative flex flex-col gap-5 overflow-hidden p-6 transition hover:border-gold/50 sm:flex-row sm:items-center sm:gap-6"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-gold/10 blur-3xl" />
          <span className="relative mx-auto shrink-0 sm:mx-0">
            <span className="block rounded-full bg-[conic-gradient(from_200deg,#f6cc5c,#e3a82b,#8a5a12,#f6cc5c)] p-[3px] shadow-xl shadow-gold/20">
              <span className="flex size-28 items-center justify-center rounded-full bg-black ring-2 ring-black">
                <img src="/img/logo-viploc-600.webp" alt="" width="600" height="227" className="w-[84%] object-contain" />
              </span>
            </span>
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gold px-3 py-0.5 text-[12px] font-extrabold text-ink shadow">Conta nova</span>
          </span>
          <span className="relative flex flex-col gap-3 text-center sm:text-left">
            <span>
              <span className="flex items-center justify-center gap-1.5 text-[13px] text-muted sm:justify-start">
                Conta verificada <BadgeCheck size={17} className="fill-sky-500 text-panel" />
              </span>
              <span className="block font-display text-[28px] leading-tight font-extrabold">Viploc</span>
              <span className="text-[14px] text-muted">Perfil oficial da loja na OLX</span>
            </span>
            <span className="flex flex-col gap-1.5 text-[15px] text-text-2">
              <span className="flex items-center justify-center gap-2 sm:justify-start"><CalendarDays size={17} className="text-gold" /> Na OLX desde novembro de 2026</span>
              <span className="flex items-center justify-center gap-2 sm:justify-start"><MapPin size={17} className="text-gold" /> Granja Lisboa, Fortaleza - CE</span>
            </span>
          </span>
        </a>
        <motion.ul className="grid gap-3">
          {pontos.map(({ icone: Icone, titulo, texto }) => (
            <li key={titulo} className="card flex items-start gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold">
                <Icone size={22} />
              </span>
              <span>
                <span className="block font-bold text-text">{titulo}</span>
                <span className="block text-[15px] text-muted">{texto}</span>
              </span>
            </li>
          ))}
        </motion.ul>
        </motion.div>
      </motion.div>
    </section>
  )
}
