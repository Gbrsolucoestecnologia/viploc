import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Clock, ExternalLink, MapPin, Navigation } from 'lucide-react'
import { useEffect, useState } from 'react'
import { comoChegarLink, config, mapaAbrirLink, mapaEmbedLink } from '../config'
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
            <MapaLoja />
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

// Mapa do Google da loja. Enquanto carrega (ou se o navegador bloquear o mapa
// incorporado), aparece um cartão com o endereço e o botão para abrir no Google Maps.
function MapaLoja() {
  const [carregou, setCarregou] = useState(false)
  const [bloqueado, setBloqueado] = useState(false)

  useEffect(() => {
    const aoBloquear = (e: SecurityPolicyViolationEvent) => {
      if (/google\./.test(e.blockedURI)) setBloqueado(true)
    }
    document.addEventListener('securitypolicyviolation', aoBloquear)
    return () => document.removeEventListener('securitypolicyviolation', aoBloquear)
  }, [])

  const endereco = `${config.endereco}, ${config.cidade}`
  return (
    <>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full opacity-[0.18]" preserveAspectRatio="xMidYMid slice" viewBox="0 0 600 400">
          <g fill="none" stroke="currentColor" className="text-text-2" strokeLinecap="round">
            <path d="M-20 120 L620 80" strokeWidth="14" />
            <path d="M-20 300 L620 330" strokeWidth="10" />
            <path d="M180 -20 L230 420" strokeWidth="12" />
            <path d="M430 -20 L400 420" strokeWidth="8" />
            <path d="M-20 210 C150 190 300 240 620 200" strokeWidth="5" />
            <path d="M80 -20 L120 420 M520 -20 L560 420 M-20 30 L620 10 M-20 380 L620 370" strokeWidth="3" />
          </g>
        </svg>
        <span className="relative flex size-16 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-gold/25" />
          <span className="relative flex size-14 items-center justify-center rounded-full bg-gold text-ink shadow-lg shadow-gold/30">
            <MapPin size={26} />
          </span>
        </span>
        <div className="relative">
          <p className="font-display text-lg font-extrabold">VIPLOC Motos</p>
          <p className="text-text-2">{endereco}</p>
        </div>
        <a href={mapaAbrirLink} target="_blank" rel="noopener" className="btn-ghost relative min-h-12 px-5 text-[13px]">
          <ExternalLink size={17} /> Abrir no Google Maps
        </a>
      </div>
      {!bloqueado && (
        <iframe
          title={`Mapa: VIPLOC Motos — ${endereco}`}
          src={mapaEmbedLink}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          onLoad={() => setCarregou(true)}
          className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-500 [filter:invert(0.92)_hue-rotate(180deg)_saturate(0.5)_brightness(0.9)] ${carregou ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </>
  )
}
