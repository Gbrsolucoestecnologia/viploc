import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Clock, MapPin, Navigation } from 'lucide-react'
import { useState } from 'react'
import { comoChegarLink, config, mapaEmbedLink } from '../config'
import { Modal } from './Modal'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

export function Estrutura() {
  const [foto, setFoto] = useState<number | null>(null)
  const [principal, ...demais] = config.estrutura
  const atual = foto !== null ? config.estrutura[foto] : null

  return (
    <section id="localizacao" aria-labelledby="estrutura-titulo" className="border-t border-line bg-graphite py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6">
        <SectionHeading
          id="estrutura-titulo"
          eyebrow="Fachada e estrutura"
          title={
            <>
              Venha conhecer <span className="gold-text pr-1">a loja</span>
            </>
          }
          text="Atendimento e retirada das motos na nossa estrutura em Fortaleza."
        />

        <motion.div {...inView} variants={stagger(0.05, 0.1)} className="grid gap-4 md:grid-cols-4 md:grid-rows-[220px_220px]">
          {principal && (
            <motion.button
              type="button"
              variants={fadeUp}
              onClick={() => setFoto(0)}
              className="glint group relative overflow-hidden rounded-[26px] border border-gold/30 text-left md:col-span-2 md:row-span-2"
              aria-label={`Ampliar foto: ${principal.titulo}`}
            >
              {principal.foto && (
                <img src={principal.foto} alt={principal.alt} loading="lazy" className="aspect-[16/10] h-full w-full object-cover transition duration-700 group-hover:scale-105 md:aspect-auto" />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-5 font-display text-lg font-extrabold">{principal.titulo}</span>
            </motion.button>
          )}
          {demais.map((e, k) =>
            e.foto ? (
              <motion.button
                key={e.titulo}
                type="button"
                variants={fadeUp}
                onClick={() => setFoto(k + 1)}
                className={`glint group relative aspect-[4/3] overflow-hidden rounded-[26px] border border-line text-left md:aspect-auto ${k === 2 ? 'md:col-span-2' : ''}`}
                aria-label={`Ampliar foto: ${e.titulo}`}
              >
                <img src={e.foto} alt={e.alt} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-4 text-[15px] font-bold">{e.titulo}</span>
              </motion.button>
            ) : (
              <motion.div
                key={e.titulo}
                variants={fadeUp}
                className={`flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-[26px] border border-dashed border-line-2 bg-panel text-muted md:aspect-auto ${k === 2 ? 'md:col-span-2' : ''}`}
              >
                <Camera size={24} className="text-gold" />
                <span className="text-sm font-semibold">{e.titulo}</span>
                <span className="text-xs">[foto a enviar]</span>
              </motion.div>
            ),
          )}
        </motion.div>

        <motion.div {...inView} variants={stagger(0, 0.12)} className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
          <motion.div variants={fadeUp} className="card flex flex-col gap-6 p-7">
            <div className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold">
                <MapPin size={22} />
              </span>
              <div>
                <h3 className="font-display text-lg font-extrabold">Endereço</h3>
                <p className="mt-1 text-text-2">{config.endereco}</p>
                <p className="text-muted">{config.cidade}</p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gold/12 text-gold">
                <Clock size={22} />
              </span>
              <div>
                <h3 className="font-display text-lg font-extrabold">Horário de funcionamento</h3>
                {config.horarios.map((h) => (
                  <p key={h} className="mt-1 text-text-2">
                    {h}
                  </p>
                ))}
              </div>
            </div>
            <a href={comoChegarLink} target="_blank" rel="noopener" className="btn-gold mt-auto min-h-14">
              <Navigation size={19} /> Como chegar
            </a>
          </motion.div>
          <motion.div variants={fadeUp} className="relative min-h-[340px] overflow-hidden rounded-[26px] border border-line bg-panel">
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted" aria-hidden="true">
              <MapPin size={34} className="text-gold" />
              <span className="text-sm font-semibold">Mapa da loja</span>
            </div>
            <iframe
              title={`Mapa: VIPLOC Motos — ${config.endereco}, ${config.cidade}`}
              src={mapaEmbedLink}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0 [filter:invert(0.92)_hue-rotate(180deg)_saturate(0.5)_brightness(0.9)]"
            />
          </motion.div>
          <motion.div variants={fadeUp} id="como-chegar" className="card vl-video">
            <div className="vl-video-texto">
              <p className="eyebrow">Como chegar</p>
              <h3 className="display vl-video-titulo">Veja o caminho até a loja</h3>
              <p className="vl-video-desc">Assista ao vídeo com o trajeto até a VIPLOC e chegue sem erro.</p>
            </div>
            <video
              src="/video/como-chegar-hd.mp4"
              poster="/img/como-chegar-capa.webp"
              controls
              playsInline
              preload="none"
              className="vl-video-player"
              aria-label="Vídeo: como chegar até a loja VIPLOC"
            />
          </motion.div>
        </motion.div>
      </div>

      <Modal open={!!atual} onClose={() => setFoto(null)} label={atual ? `Foto: ${atual.titulo}` : 'Foto'} size="lg">
        <AnimatePresence mode="wait">
          {atual?.foto && (
            <motion.figure key={atual.foto} className="m-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <img src={atual.foto} alt={atual.alt} className="max-h-[78dvh] w-full object-contain" />
              <figcaption className="p-4 text-center font-semibold text-text-2">{atual.titulo}</figcaption>
            </motion.figure>
          )}
        </AnimatePresence>
      </Modal>
    </section>
  )
}
