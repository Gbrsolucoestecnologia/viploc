import { motion } from 'framer-motion'
import { BadgeCheck, ExternalLink, Handshake, Store } from 'lucide-react'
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
        <motion.ul variants={fadeUp} className="grid gap-3">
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
    </section>
  )
}
