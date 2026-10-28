import { motion } from 'framer-motion'
import { Clock, MapPin, Navigation } from 'lucide-react'
import { comoChegarLink, config, mapaEmbedLink, whatsappLink } from '../config'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'
import { WhatsAppIcon } from './WhatsAppIcon'

export function Localizacao() {
  return (
    <section id="localizacao" aria-labelledby="local-titulo" className="border-t border-line bg-coal">
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
        <SectionHeading
          eyebrow="Localização"
          title={
            <span id="local-titulo">
              Passa aqui na <span className="gold-text pr-1">loja</span>
            </span>
          }
          text="Atendimento presencial em Fortaleza. Vem conhecer a frota e tirar suas dúvidas pessoalmente."
        />
        <motion.div {...inView} variants={stagger(0, 0.12)} className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
          <motion.div variants={fadeUp} className="flex flex-col gap-6 rounded-[28px] border border-line bg-card p-7 sm:p-9">
            <div className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#2a2113] text-gold">
                <MapPin size={24} />
              </span>
              <div>
                <h3 className="font-display text-lg font-extrabold">Endereço</h3>
                <p className="mt-1 leading-relaxed text-muted">
                  {config.endereco}
                  <br />
                  {config.cidade}
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#2a2113] text-gold">
                <Clock size={24} />
              </span>
              <div>
                <h3 className="font-display text-lg font-extrabold">Horário</h3>
                {config.horario.map((h) => (
                  <p key={h} className="mt-1 text-muted">
                    {h}
                  </p>
                ))}
              </div>
            </div>
            <div className="mt-auto flex flex-col gap-3 pt-2">
              <a href={comoChegarLink} target="_blank" rel="noopener" className="btn-gold">
                <Navigation size={19} /> Como chegar
              </a>
              <a href={whatsappLink()} target="_blank" rel="noopener" className="btn-outline">
                <WhatsAppIcon size={20} /> Chamar no WhatsApp
              </a>
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="relative min-h-[340px] overflow-hidden rounded-[28px] border border-gold-line bg-card">
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted" aria-hidden="true">
              <MapPin size={36} className="text-gold" />
              <span className="text-sm font-semibold">Carregando mapa…</span>
            </div>
            <iframe
              title="Mapa com a localização da VIP Loc em Fortaleza"
              src={mapaEmbedLink}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0 [filter:invert(0.9)_hue-rotate(180deg)_saturate(0.6)_brightness(0.9)]"
            />
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
